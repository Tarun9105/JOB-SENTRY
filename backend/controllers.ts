import { Request, Response as ExpressResponse } from 'express';
import { readFile } from 'node:fs/promises';
import {
  JobCheckInputSchema,
  normalizeJobRequest,
  JobCheckOutputSchema,
  ApiErrorResponse,
  ResearchMetricsExport,
  NormalizedJobRequest,
  JobCheckOutput,
  JobAuditRecord,
} from './shared/contracts';
import { analyzeJobWithGemini } from './geminiService';
import { auditStorage } from './storage';

const ML_SERVICE_TIMEOUT_MS = 5_000;

export interface PipelineStreamEvent {
  step: 1 | 2 | 3 | 4;
  id: 'backend_ingress' | 'rules_ml' | 'google_gemini' | 'google_response';
  status: 'active' | 'completed' | 'fallback' | 'error';
  progress: number;
  label: string;
  message: string;
  traceId: string;
  durationMs?: number;
  done?: boolean;
  data?: JobCheckOutput;
  record?: JobAuditRecord;
  error?: string;
}

function getMlServiceUrl(): string | null {
  const configured = process.env.ML_SERVICE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);
  return isProd ? null : 'http://localhost:8000';
}

async function requestMlPrediction(
  mlUrl: string,
  normalized: NormalizedJobRequest
): Promise<globalThis.Response> {
  return fetch(`${mlUrl}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(normalized),
    signal: AbortSignal.timeout(ML_SERVICE_TIMEOUT_MS),
  });
}

function isMlServiceUnavailable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'AbortError' ||
    error.name === 'TimeoutError' ||
    error instanceof TypeError ||
    error.message.startsWith('ML service returned HTTP 5')
  );
}

function createTraceId(): string {
  return `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

async function runAnalysisPipeline(
  normalized: NormalizedJobRequest,
  traceId: string,
  onEvent?: (event: PipelineStreamEvent) => void
): Promise<
  | { ok: true; evaluation: JobCheckOutput; record: JobAuditRecord }
  | { ok: false; status: number; payload: ApiErrorResponse }
> {
  const pipelineStart = Date.now();
  const promptExcerpt = normalized.jobText.replace(/\s+/g, ' ').trim().slice(0, 600);

  console.log(
    `[JobSentry][${traceId}] [1/4 <- Client] Scan request received | company="${normalized.company || 'N/A'}" | email="${normalized.email || 'N/A'}" | salary="${normalized.salary || 'N/A'}" | stage=${normalized.stage} | chars=${normalized.jobText.length}`
  );
  console.log(`[JobSentry][${traceId}] [User Posting Prompt] ${promptExcerpt}${normalized.jobText.length > 600 ? '…' : ''}`);

  onEvent?.({
    step: 1,
    id: 'backend_ingress',
    status: 'completed',
    progress: 25,
    label: 'Backend Received',
    message: `Render backend logged request (${normalized.jobText.length} chars).`,
    traceId,
    durationMs: Date.now() - pipelineStart,
  });

  onEvent?.({
    step: 2,
    id: 'rules_ml',
    status: 'active',
    progress: 40,
    label: 'Rules & ML Scan',
    message: 'Inspecting scam phrases, domain flags, and ML checks...',
    traceId,
  });

  const stage2Start = Date.now();
  let evaluation: JobCheckOutput | null = null;
  const mlUrl = getMlServiceUrl();

  console.log(
    `[JobSentry][${traceId}] [2/4 Rules & ML] ML service ${mlUrl ? `configured (${mlUrl})` : 'not configured; routing to Gemini hybrid + rules'}`
  );

  if (mlUrl) {
    try {
      const mlResponse = await requestMlPrediction(mlUrl, normalized);
      if (mlResponse.status >= 500) {
        throw new Error(`ML service returned HTTP ${mlResponse.status}`);
      }
      if (!mlResponse.ok) {
        return {
          ok: false,
          status: 502,
          payload: {
            error: {
              code: 'ML_SERVICE_REQUEST_FAILED',
              message: `ML service rejected the request with HTTP ${mlResponse.status}.`,
            },
            stage: normalized.stage,
            timestamp: new Date().toISOString(),
          },
        };
      }

      const rawMlResponse = await mlResponse.text();
      let mlPayload: unknown;
      try {
        mlPayload = JSON.parse(rawMlResponse);
      } catch {
        console.error(`[JobSentry][${traceId}] [CRITICAL] ML service returned invalid JSON:`, rawMlResponse);
        return {
          ok: false,
          status: 502,
          payload: {
            error: {
              code: 'ML_CONTRACT_EGRESS_VIOLATION',
              message: 'ML service returned a payload incompatible with the shared contract.',
            },
            stage: normalized.stage,
            timestamp: new Date().toISOString(),
          },
        };
      }

      if (typeof mlPayload === 'object' && mlPayload !== null && !('modelType' in mlPayload)) {
        (mlPayload as Record<string, unknown>).modelType = 'scikit-learn-tfidf';
      }

      const mlEgressCheck = JobCheckOutputSchema.safeParse(mlPayload);
      if (!mlEgressCheck.success) {
        console.error(`[JobSentry][${traceId}] [CRITICAL] ML service contract breach:`, {
          issues: mlEgressCheck.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
        return {
          ok: false,
          status: 502,
          payload: {
            error: {
              code: 'ML_CONTRACT_EGRESS_VIOLATION',
              message: 'ML service returned a payload incompatible with the shared contract.',
            },
            stage: normalized.stage,
            timestamp: new Date().toISOString(),
          },
        };
      }
      evaluation = mlEgressCheck.data;
    } catch (error: unknown) {
      if (!isMlServiceUnavailable(error)) {
        throw error;
      }
      console.warn(`[JobSentry][${traceId}] [ML Service] Unavailable; using Gemini hybrid + rules.`);
    }
  }

  onEvent?.({
    step: 2,
    id: 'rules_ml',
    status: 'completed',
    progress: 55,
    label: 'Rules & ML Scan',
    message: evaluation
      ? 'Python ML classifier returned structured prediction.'
      : 'Pattern & heuristic rule extraction complete.',
    traceId,
    durationMs: Date.now() - stage2Start,
  });

  if (!evaluation) {
    evaluation = await analyzeJobWithGemini(normalized, {
      traceId,
      onProgress: (geminiEvent) => {
        if (geminiEvent.phase === 'google_sending') {
          onEvent?.({
            step: 3,
            id: 'google_gemini',
            status: 'active',
            progress: 72,
            label: 'Google Gemini Inference',
            message: geminiEvent.message,
            traceId,
          });
        } else if (geminiEvent.phase === 'google_responded') {
          onEvent?.({
            step: 3,
            id: 'google_gemini',
            status: 'completed',
            progress: 88,
            label: 'Google Gemini Inference',
            message: geminiEvent.message,
            traceId,
            durationMs: geminiEvent.durationMs,
          });
        } else if (geminiEvent.phase === 'google_fallback') {
          onEvent?.({
            step: 3,
            id: 'google_gemini',
            status: 'fallback',
            progress: 88,
            label: 'Google / Rules Fallback',
            message: geminiEvent.message,
            traceId,
            durationMs: geminiEvent.durationMs,
          });
        }
      },
    });
  } else {
    onEvent?.({
      step: 3,
      id: 'google_gemini',
      status: 'completed',
      progress: 85,
      label: 'ML Model Scoring',
      message: 'Scored by TF-IDF service; skipping external LLM.',
      traceId,
    });
  }

  // Egress Validation (Zero Fallback Guarantee)
  const egressCheck = JobCheckOutputSchema.safeParse(evaluation);
  if (!egressCheck.success) {
    console.error(`[JobSentry][${traceId}] [CRITICAL] Egress Contract Breach:`, egressCheck.error);
    return {
      ok: false,
      status: 500,
      payload: {
        error: {
          code: 'CONTRACT_EGRESS_VIOLATION',
          message: 'Backend produced a payload incompatible with the shared contract.',
        },
        stage: normalized.stage,
        timestamp: new Date().toISOString(),
      },
    };
  }

  const record = auditStorage.saveCheck(normalized, evaluation);
  const totalMs = Date.now() - pipelineStart;
  console.log(
    `[JobSentry][${traceId}] [Done] Saved ${record.id} | model=${evaluation.modelType} | risk=${evaluation.riskLevel} (${evaluation.score}) | total=${totalMs}ms`
  );

  onEvent?.({
    step: 4,
    id: 'google_response',
    status: 'completed',
    progress: 100,
    label: 'Response Returned',
    message: `Returned ${evaluation.riskLevel} Risk (${Math.round(evaluation.score * 100)}%) in ${(totalMs / 1000).toFixed(2)}s.`,
    traceId,
    durationMs: totalMs,
    done: true,
    data: evaluation,
    record,
  });

  return { ok: true, evaluation, record };
}

/**
 * Controller: POST /api/analyze (and legacy POST /analyze)
 */
export async function analyzeJobController(req: Request, res: ExpressResponse) {
  try {
    const parseResult = JobCheckInputSchema.safeParse(req.body);
    if (!parseResult.success) {
      const errorDetails = parseResult.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));

      const errorPayload: ApiErrorResponse = {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'The submitted request violated the hard schema contract.',
          details: errorDetails,
        },
        stage: (req.body?.stage as any) === 'staging' ? 'staging' : 'production',
        timestamp: new Date().toISOString(),
      };

      return res.status(400).json(errorPayload);
    }

    const normalized = normalizeJobRequest(parseResult.data);
    const traceId = createTraceId();
    const outcome = await runAnalysisPipeline(normalized, traceId);

    if (!outcome.ok) {
      return res.status(outcome.status).json(outcome.payload);
    }

    return res.status(200).json({
      success: true,
      data: outcome.evaluation,
      record: outcome.record,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown server error';
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: errorMsg,
      },
      stage: 'production',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Controller: POST /api/analyze/stream
 * Streams NDJSON pipeline stage events (Ingress -> Rules/ML -> Google Gemini -> Result)
 */
export async function analyzeJobStreamController(req: Request, res: ExpressResponse) {
  const parseResult = JobCheckInputSchema.safeParse(req.body);
  if (!parseResult.success) {
    const errorDetails = parseResult.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));

    const errorPayload: ApiErrorResponse = {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'The submitted request violated the hard schema contract.',
        details: errorDetails,
      },
      stage: (req.body?.stage as any) === 'staging' ? 'staging' : 'production',
      timestamp: new Date().toISOString(),
    };

    return res.status(400).json(errorPayload);
  }

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const normalized = normalizeJobRequest(parseResult.data);
  const traceId = createTraceId();

  const writeLine = (payload: PipelineStreamEvent) => {
    if (!res.writableEnded) {
      res.write(`${JSON.stringify(payload)}\n`);
    }
  };

  try {
    const outcome = await runAnalysisPipeline(normalized, traceId, writeLine);
    if (!outcome.ok) {
      writeLine({
        step: 4,
        id: 'google_response',
        status: 'error',
        progress: 100,
        label: 'Pipeline Error',
        message: outcome.payload.error.message,
        traceId,
        done: true,
        error: outcome.payload.error.message,
      });
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown server error';
    console.error(`[JobSentry][${traceId}] Stream pipeline exception:`, err);
    writeLine({
      step: 4,
      id: 'google_response',
      status: 'error',
      progress: 100,
      label: 'Pipeline Error',
      message: errorMsg,
      traceId,
      done: true,
      error: errorMsg,
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
}

/**
 * Controller: GET /api/history (and legacy GET /history)
 */
export async function getHistoryController(req: Request, res: ExpressResponse) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
    const records = auditStorage.listChecks(limit);
    return res.status(200).json({
      success: true,
      count: records.length,
      records,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: {
        code: 'HISTORY_FETCH_FAILED',
        message: err instanceof Error ? err.message : 'Failed to retrieve audit history',
      },
      stage: 'production',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Controller: DELETE /api/history
 */
export async function clearHistoryController(_req: Request, res: ExpressResponse) {
  try {
    auditStorage.clear();
    return res.status(200).json({
      success: true,
      message: 'Inspection history database cleared successfully',
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: {
        code: 'CLEAR_FAILED',
        message: err instanceof Error ? err.message : 'Failed to clear history',
      },
      stage: 'production',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Controller: GET /api/research/metrics
 * Supplies empirical validation and test metrics exported from ml_service/reports/
 */
export async function getResearchMetricsController(_req: Request, res: ExpressResponse) {
  try {
    const report = await readFile(
      new URL('../public/research-metrics.json', import.meta.url),
      'utf8'
    );
    const metrics = JSON.parse(report) as ResearchMetricsExport;
    return res.status(200).json({ success: true, data: metrics });
  } catch (error) {
    console.error('Failed to load exported research metrics:', error);
    return res.status(503).json({
      success: false,
      error: 'Research metrics are unavailable. Export the reports before serving them.',
    });
  }
}

/**
 * Controller: GET /api/health
 */
export async function getHealthController(_req: Request, res: ExpressResponse) {
  return res.status(200).json({
    status: 'healthy',
    service: 'JobSentry Backend Service',
    contractVersion: '2.0.0-zero-fallback',
    stagesSupported: ['staging', 'production'],
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    hasMlServiceUrl: Boolean(process.env.ML_SERVICE_URL),
    sharedSource: '/backend/shared/contracts',
    timestamp: new Date().toISOString(),
  });
}
