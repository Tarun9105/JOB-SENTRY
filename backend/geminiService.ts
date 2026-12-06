import { GoogleGenAI } from '@google/genai';
import { NormalizedJobRequest, JobCheckOutput, RiskLevel } from './shared/contracts';
import { evaluateJobRisk as evaluateRules } from './riskEngine';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 12_000;

export interface GeminiProgressEvent {
  phase: 'google_sending' | 'google_responded' | 'google_fallback';
  model: string;
  message: string;
  durationMs?: number;
}

export interface AnalyzeGeminiOptions {
  traceId?: string;
  onProgress?: (event: GeminiProgressEvent) => void;
}

let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getConfiguredGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  if (!aiClient || cachedApiKey !== apiKey) {
    aiClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return aiClient;
}

function sanitizeForLog(text: string, maxLen = 1200): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  return singleLine.length > maxLen ? `${singleLine.slice(0, maxLen)}…` : singleLine;
}

function normalizeGeminiScore(rawScore: unknown, fallbackScore: number): number {
  if (typeof rawScore !== 'number' || Number.isNaN(rawScore)) {
    return fallbackScore;
  }
  if (rawScore > 1 && rawScore <= 10) {
    return rawScore / 10;
  }
  if (rawScore > 10 && rawScore <= 100) {
    return rawScore / 100;
  }
  return rawScore;
}

const JOB_ANALYSIS_SCHEMA = {
  type: 'object',
  required: ['riskLevel', 'score', 'redFlags', 'advice'],
  properties: {
    riskLevel: {
      type: 'string',
      enum: ['Low', 'Medium', 'High'],
      description: 'Risk classification: strictly one of Low, Medium, or High',
    },
    score: {
      type: 'number',
      minimum: 0,
      maximum: 1,
      description: 'Normalized decimal probability score strictly between 0.00 (safe) and 1.00 (critical scam)',
    },
    redFlags: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of concrete deceptive red flag markers observed in the posting',
    },
    advice: {
      type: 'array',
      items: { type: 'string' },
      description: 'Actionable candidate verification steps',
    },
  },
};

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Server-Side Gemini Evaluation via Google GenAI Interactions API (`v1`)
 * Combines fast LLM reasoning (`gemini-3.5-flash-lite`) with deterministic rule guardrails.
 */
export async function analyzeJobWithGemini(
  req: NormalizedJobRequest,
  options: AnalyzeGeminiOptions = {}
): Promise<JobCheckOutput> {
  const { traceId = 'scan', onProgress } = options;
  const model = getConfiguredGeminiModel();
  const ai = getGeminiClient();

  // Baseline rule analysis for hybrid ensemble and deterministic fallback
  const ruleResult = evaluateRules(req);

  if (!ai) {
    console.warn(`[JobSentry][${traceId}] [3/4 -> Google Server] GEMINI_API_KEY not configured; using deterministic rules.`);
    onProgress?.({
      phase: 'google_fallback',
      model: 'deterministic-nlp-rules',
      message: 'GEMINI_API_KEY unset on backend; verified with deterministic rule engine.',
    });
    return {
      ...ruleResult,
      modelType: 'deterministic-nlp-rules',
    };
  }

  const prompt = `Analyze the following job posting submission for employment fraud, scam markers, unverified recruiter contact methods, and upfront fee demands.

Job Description Text:
"""
${req.jobText}
"""

Recruiter Email: ${req.email || 'Not provided'}
Company Name: ${req.company || 'Not provided'}
Salary / Pay: ${req.salary || 'Not provided'}

Evaluate the riskLevel (strictly "Low", "Medium", or "High"), calculate a decimal risk score strictly between 0.00 (Safe) and 1.00 (Critical Scam), list concise redFlags, and provide verification advice.`;

  onProgress?.({
    phase: 'google_sending',
    model,
    message: `Sending prompt to Google Gemini (${model})...`,
  });

  console.log(
    `[JobSentry][${traceId}] [3/4 -> Google Server] Sending prompt (${prompt.length} chars) to ${model} (company="${req.company || 'N/A'}", email="${req.email || 'N/A'}")`
  );
  console.log(`[JobSentry][${traceId}] [Prompt Sent to Google] ${sanitizeForLog(prompt)}`);

  const googleStart = Date.now();
  let responseText: string | null = null;
  const maxRetries = 1;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model,
          store: false,
          system_instruction:
            'You are an expert cybersecurity analyst and employment fraud detector. Analyze job postings for phishing, upfront fee traps, task scams, and unverified chat channels. Return valid JSON matching the schema with score strictly between 0.00 and 1.00.',
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: JOB_ANALYSIS_SCHEMA,
          },
        }),
        GEMINI_TIMEOUT_MS,
        `Google Gemini (${model})`
      );

      responseText = interaction.output_text?.trim() || null;
      break;
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const msg = errObj?.message || String(err);
      const isTransient =
        errObj?.status === 503 ||
        errObj?.status === 429 ||
        msg.includes('high demand') ||
        msg.includes('UNAVAILABLE');

      if (isTransient && attempt < maxRetries) {
        const delayMs = 600;
        console.warn(
          `[JobSentry][${traceId}] [Google Retry] ${model} transient error (${errObj?.status || 'retry'}), retrying in ${delayMs}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      const elapsedMs = Date.now() - googleStart;
      console.warn(
        `[JobSentry][${traceId}] [4/4 <- Google Server Fallback] ${model} failed after ${elapsedMs}ms (${msg}); returning deterministic rules.`
      );
      onProgress?.({
        phase: 'google_fallback',
        model: 'deterministic-nlp-rules',
        durationMs: elapsedMs,
        message: `Google AI unavailable (${elapsedMs}ms); completed via deterministic rule engine.`,
      });
      return {
        ...ruleResult,
        modelType: 'deterministic-nlp-rules',
      };
    }
  }

  const elapsedMs = Date.now() - googleStart;

  if (!responseText) {
    console.warn(`[JobSentry][${traceId}] [4/4 <- Google Server Fallback] Empty output_text after ${elapsedMs}ms.`);
    onProgress?.({
      phase: 'google_fallback',
      model: 'deterministic-nlp-rules',
      durationMs: elapsedMs,
      message: `Google returned empty response (${elapsedMs}ms); using deterministic rules.`,
    });
    return { ...ruleResult, modelType: 'deterministic-nlp-rules' };
  }

  try {
    const parsed = JSON.parse(responseText) as {
      score?: unknown;
      redFlags?: unknown[];
      advice?: unknown[];
    };

    let aiScore = normalizeGeminiScore(parsed.score, ruleResult.score);
    if (ruleResult.riskLevel === 'High') {
      aiScore = Math.max(aiScore, ruleResult.score);
    }
    aiScore = Math.min(0.98, Math.max(0.08, parseFloat(aiScore.toFixed(2))));

    let aiRiskLevel: RiskLevel = 'Low';
    if (aiScore >= 0.65) {
      aiRiskLevel = 'High';
    } else if (aiScore >= 0.35) {
      aiRiskLevel = 'Medium';
    }

    const aiFlags = Array.isArray(parsed.redFlags)
      ? parsed.redFlags.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
      : [];
    const aiAdvice = Array.isArray(parsed.advice)
      ? parsed.advice.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
      : [];

    const mergedFlags = Array.from(new Set([...aiFlags, ...ruleResult.redFlags]));
    const mergedAdvice = Array.from(new Set([...aiAdvice, ...ruleResult.advice]));

    console.log(
      `[JobSentry][${traceId}] [4/4 <- Google Server] ${model} responded in ${elapsedMs}ms -> riskLevel=${aiRiskLevel}, score=${aiScore}, flags=${mergedFlags.length}`
    );

    onProgress?.({
      phase: 'google_responded',
      model,
      durationMs: elapsedMs,
      message: `Google Gemini (${model}) responded in ${(elapsedMs / 1000).toFixed(2)}s (${aiRiskLevel}, ${Math.round(aiScore * 100)}%).`,
    });

    return {
      riskLevel: aiRiskLevel,
      risk_level: aiRiskLevel,
      score: aiScore,
      redFlags: mergedFlags.length > 0 ? mergedFlags : ['No primary high-risk triggers detected'],
      red_flags: mergedFlags.length > 0 ? mergedFlags : ['No primary high-risk triggers detected'],
      advice: mergedAdvice,
      factors: req.stage === 'staging' ? ruleResult.factors : undefined,
      modelType: `hybrid-${model}`,
      stage: req.stage,
      evaluatedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn(`[JobSentry][${traceId}] [4/4 <- Google Server Fallback] JSON parse error after ${elapsedMs}ms:`, err);
    onProgress?.({
      phase: 'google_fallback',
      model: 'deterministic-nlp-rules',
      durationMs: elapsedMs,
      message: 'Gemini response parse notice; verified with deterministic rule engine.',
    });
    return {
      ...ruleResult,
      modelType: 'deterministic-nlp-rules',
    };
  }
}
