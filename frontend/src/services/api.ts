import {
  JobCheckInput,
  JobCheckOutput,
  JobAuditRecord,
  AppStage,
  JobCheckInputSchema,
} from '../../shared/contracts';

const STORAGE_FALLBACK_KEY = 'jobsentry_checks_audit_v2';
const RENDER_URL_KEY = 'jobsentry_render_url';

export type PipelineStepStatus = 'pending' | 'active' | 'completed' | 'fallback' | 'error';

export interface PipelineStepView {
  step: 1 | 2 | 3 | 4;
  id: 'backend_ingress' | 'rules_ml' | 'google_gemini' | 'google_response';
  title: string;
  subtitle: string;
  status: PipelineStepStatus;
  durationMs?: number;
}

export interface ScanPipelineState {
  visible: boolean;
  progress: number;
  statusMessage: string;
  traceId?: string;
  steps: PipelineStepView[];
}

export interface StreamEventPayload {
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

export function createInitialPipelineState(): ScanPipelineState {
  return {
    visible: false,
    progress: 0,
    statusMessage: '',
    steps: [
      {
        step: 1,
        id: 'backend_ingress',
        title: 'Client → Backend',
        subtitle: 'Waiting to send posting',
        status: 'pending',
      },
      {
        step: 2,
        id: 'rules_ml',
        title: 'Rules & ML Scan',
        subtitle: 'Pattern & domain checks',
        status: 'pending',
      },
      {
        step: 3,
        id: 'google_gemini',
        title: 'Backend → Google',
        subtitle: 'Prompting Gemini AI',
        status: 'pending',
      },
      {
        step: 4,
        id: 'google_response',
        title: 'Google → Result',
        subtitle: 'Verified assessment',
        status: 'pending',
      },
    ],
  };
}

/**
 * Dynamically resolves the active Backend API base URL:
 * 1. User manual override stored in browser localStorage
 * 2. Static Vite build-time environment variable (import.meta.env.VITE_API_URL)
 * 3. Same-origin fallback ('') for local Express/Vite dev
 */
export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem(RENDER_URL_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  }

  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return '';
}

export function setCustomApiUrl(url: string): void {
  if (typeof window !== 'undefined') {
    if (!url || !url.trim()) {
      localStorage.removeItem(RENDER_URL_KEY);
    } else {
      localStorage.setItem(RENDER_URL_KEY, url.trim().replace(/\/+$/, ''));
    }
  }
}

export const API_BASE = getApiBaseUrl();

export function validateClientInput(data: Partial<JobCheckInput>): {
  isValid: boolean;
  error?: string;
  field?: string;
} {
  const result = JobCheckInputSchema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      isValid: false,
      error: firstIssue.message,
      field: firstIssue.path[0]?.toString() || 'jobText',
    };
  }
  return { isValid: true };
}

function syncRecordToLocalStorage(record: JobAuditRecord): void {
  try {
    const existing = getLocalHistory();
    const updated = [record, ...existing.filter((r) => r.id !== record.id)];
    localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Storage sync notice:', err);
  }
}

async function parseErrorResponse(response: Response): Promise<never> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.status === 405) {
      throw new Error(
        `Backend API returned HTTP 405 (Method Not Allowed). Requests are hitting static frontend hosting instead of your backend API. Configure VITE_API_URL in your frontend build environment variables, or click Settings in the navbar to enter your backend URL.`
      );
    }
    const textSnippet = await response.text();
    throw new Error(`Server returned HTTP ${response.status}: ${textSnippet.slice(0, 80)}`);
  }

  const body = await response.json();
  const errorMsg = body?.error?.message || 'Server rejected the request.';
  const details = body?.error?.details
    ? body.error.details.map((d: any) => `${d.path}: ${d.message}`).join(', ')
    : '';
  throw new Error(details ? `${errorMsg} (${details})` : errorMsg);
}

/**
 * Standard JSON POST /api/analyze endpoint
 */
export async function analyzeJobAPI(
  payload: JobCheckInput,
  options: {
    simulateOffline?: boolean;
    stage?: AppStage;
  } = {}
): Promise<{ output: JobCheckOutput; record: JobAuditRecord }> {
  const { simulateOffline = false, stage = 'production' } = options;

  if (simulateOffline) {
    throw new Error('Network connection failed: Express backend service is simulated offline (HTTP 503).');
  }

  const apiBase = getApiBaseUrl();
  const endpoint = `${apiBase}/api/analyze`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, stage }),
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : String(netErr);
    throw new Error(
      `Cannot connect to Backend (${apiBase || 'current domain'}). Ensure your backend service is Live or check Settings. (${msg})`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok || !contentType.includes('application/json')) {
    return parseErrorResponse(response);
  }

  const body = await response.json();
  syncRecordToLocalStorage(body.record);

  return {
    output: body.data,
    record: body.record,
  };
}

/**
 * Streaming NDJSON POST /api/analyze/stream endpoint with fallback to /api/analyze
 */
export async function analyzeJobStreamAPI(
  payload: JobCheckInput,
  options: {
    simulateOffline?: boolean;
    stage?: AppStage;
  } = {},
  onPipelineUpdate: (state: ScanPipelineState) => void
): Promise<{ output: JobCheckOutput; record: JobAuditRecord }> {
  const { simulateOffline = false, stage = 'production' } = options;

  const current = createInitialPipelineState();
  current.visible = true;
  current.progress = 14;
  current.statusMessage = 'Sending posting details to backend server...';
  current.steps[0] = {
    ...current.steps[0],
    status: 'active',
    subtitle: 'Uploading request to Render API',
  };
  onPipelineUpdate({ ...current, steps: [...current.steps] });

  if (simulateOffline) {
    current.steps[0] = {
      ...current.steps[0],
      status: 'error',
      subtitle: 'Simulated offline (503)',
    };
    current.statusMessage = 'Backend outage simulated (HTTP 503).';
    onPipelineUpdate({ ...current, steps: [...current.steps] });
    throw new Error('Network connection failed: Express backend service is simulated offline (HTTP 503).');
  }

  const apiBase = getApiBaseUrl();
  const streamEndpoint = `${apiBase}/api/analyze/stream`;

  let response: Response;
  try {
    response = await fetch(streamEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, stage }),
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : String(netErr);
    current.steps[0] = { ...current.steps[0], status: 'error', subtitle: 'Connection failed' };
    current.statusMessage = `Cannot reach backend (${apiBase || 'same origin'}).`;
    onPipelineUpdate({ ...current, steps: [...current.steps] });
    throw new Error(
      `Cannot connect to Backend (${apiBase || 'current domain'}). Ensure your backend service is Live or check Settings. (${msg})`
    );
  }

  // Fallback to classic /api/analyze if /stream is not yet deployed (404) or lacks readable body
  if (response.status === 404 || !response.body) {
    current.progress = 55;
    current.statusMessage = 'Sending prompt through backend analysis service...';
    current.steps[0] = { ...current.steps[0], status: 'completed', subtitle: 'Connected to backend' };
    current.steps[1] = { ...current.steps[1], status: 'completed', subtitle: 'Pattern checks queued' };
    current.steps[2] = { ...current.steps[2], status: 'active', subtitle: 'Calling Google Gemini & rules' };
    onPipelineUpdate({ ...current, steps: [...current.steps] });

    const fallbackOutcome = await analyzeJobAPI(payload, options);
    current.progress = 100;
    current.statusMessage = `Completed (${fallbackOutcome.output.riskLevel} Risk).`;
    current.steps[2] = { ...current.steps[2], status: 'completed', subtitle: 'Model inference complete' };
    current.steps[3] = { ...current.steps[3], status: 'completed', subtitle: 'Report verified & saved' };
    onPipelineUpdate({ ...current, steps: [...current.steps] });
    return fallbackOutcome;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok && !contentType.includes('application/x-ndjson')) {
    return parseErrorResponse(response);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: { output: JobCheckOutput; record: JobAuditRecord } | null = null;

  const applyStreamEvent = (ev: StreamEventPayload) => {
    current.progress = ev.progress;
    current.statusMessage = ev.message;
    current.traceId = ev.traceId;

    const idx = ev.step - 1;
    for (let i = 0; i < current.steps.length; i++) {
      if (i < idx && current.steps[i].status === 'pending') {
        current.steps[i] = { ...current.steps[i], status: 'completed' };
      }
    }
    if (idx >= 0 && idx < current.steps.length) {
      current.steps[idx] = {
        ...current.steps[idx],
        status: ev.status,
        subtitle: ev.message,
        durationMs: ev.durationMs ?? current.steps[idx].durationMs,
      };
    }

    onPipelineUpdate({ ...current, steps: [...current.steps] });

    if (ev.done) {
      if (ev.error) {
        throw new Error(ev.error);
      }
      if (ev.data && ev.record) {
        syncRecordToLocalStorage(ev.record);
        finalResult = { output: ev.data, record: ev.record };
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      applyStreamEvent(JSON.parse(trimmed) as StreamEventPayload);
    }
  }

  if (buffer.trim()) {
    applyStreamEvent(JSON.parse(buffer.trim()) as StreamEventPayload);
  }

  if (!finalResult) {
    throw new Error('Analysis stream closed before returning a verified report.');
  }

  return finalResult;
}

export async function fetchHistoryAPI(): Promise<JobAuditRecord[]> {
  try {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/history`);
    const contentType = res.headers.get('content-type') || '';

    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data.records)) {
        localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(data.records));
        return data.records;
      }
    }
  } catch (err) {
    console.warn('Backend history fetch notice, using local cache:', err);
  }
  return getLocalHistory();
}

export async function clearHistoryAPI(): Promise<void> {
  try {
    const apiBase = getApiBaseUrl();
    await fetch(`${apiBase}/api/history`, { method: 'DELETE' });
  } catch (err) {
    console.warn('Backend history delete failed:', err);
  }
  localStorage.removeItem(STORAGE_FALLBACK_KEY);
}

function getLocalHistory(): JobAuditRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
