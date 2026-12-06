import React from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  Cpu,
  Loader2,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { PipelineStepStatus, ScanPipelineState } from '../services/api';

interface ScanPipelineTrackerProps {
  pipeline: ScanPipelineState;
}

const STEP_ICONS = [Send, Cpu, Cloud, ShieldCheck] as const;

function renderStatusBadge(status: PipelineStepStatus, StepIcon: typeof Send) {
  switch (status) {
    case 'completed':
      return (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-emerald-700 text-white shrink-0">
          <Check className="size-4" aria-hidden />
        </span>
      );
    case 'fallback':
      return (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-amber-600 text-white shrink-0">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-rose-700 text-white shrink-0">
          <XCircle className="size-4" aria-hidden />
        </span>
      );
    case 'active':
      return (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#ff7a2f] text-[#171717] ring-4 ring-[#ff7a2f]/20 shrink-0">
          <Loader2 className="size-4 animate-spin" aria-hidden />
        </span>
      );
    case 'pending':
    default:
      return (
        <span className="inline-flex size-8 items-center justify-center rounded-full border border-[#d9d6d0] bg-white text-[#63605b] shrink-0">
          <StepIcon className="size-4" aria-hidden />
        </span>
      );
  }
}

export const ScanPipelineTracker: React.FC<ScanPipelineTrackerProps> = ({ pipeline }) => {
  if (!pipeline.visible) return null;

  return (
    <div
      className="mt-5 mb-2 rounded-2xl border border-[#d9d6d0] bg-[#f8f7f3] p-4 sm:p-5 space-y-4 animate-fade-in"
      aria-label="Live request delivery and analysis pipeline"
    >
      {/* Top Status & Telemetry Line */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={`size-2 rounded-full ${
              pipeline.progress >= 100 ? 'bg-emerald-700' : 'bg-[#ff7a2f]'
            }`}
          />
          <p role="status" aria-live="polite" className="text-xs sm:text-sm font-semibold text-[#171717]">
            {pipeline.statusMessage}
          </p>
        </div>

        <div className="flex items-center gap-2.5 text-[11px] font-mono text-[#63605b] tabular-nums">
          {pipeline.traceId && (
            <span className="rounded-md border border-[#d9d6d0] bg-white px-2 py-0.5 text-[#171717]">
              {pipeline.traceId}
            </span>
          )}
          <span className="font-semibold text-[#171717]">{Math.round(pipeline.progress)}%</span>
        </div>
      </div>

      {/* Native Styled <progress> Horizontal Line */}
      <progress
        className="n3-progress"
        max={100}
        value={pipeline.progress}
        aria-label="Analysis pipeline completion percentage"
      />

      {/* 4 Dynamic Horizontal Stages */}
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        {pipeline.steps.map((step, idx) => {
          const StepIcon = STEP_ICONS[idx] || Send;
          const borderClass =
            step.status === 'active'
              ? 'border-[#ff7a2f] bg-white shadow-xs'
              : step.status === 'completed'
                ? 'border-emerald-300 bg-white'
                : step.status === 'fallback'
                  ? 'border-amber-300 bg-white'
                  : step.status === 'error'
                    ? 'border-rose-300 bg-rose-50/70'
                    : 'border-[#d9d6d0] bg-white/60';

          return (
            <li
              key={step.id}
              className={`relative rounded-xl border p-3 transition-colors flex items-start gap-2.5 ${borderClass}`}
            >
              {renderStatusBadge(step.status, StepIcon)}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#63605b]">
                    0{step.step}
                  </span>
                  {step.durationMs !== undefined && (
                    <span className="font-mono text-[10px] tabular-nums text-[#63605b]">
                      {step.durationMs}ms
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#171717] truncate mt-0.5">
                  {step.title}
                </p>
                <p className="text-[11px] text-[#63605b] leading-snug line-clamp-2 mt-0.5">
                  {step.subtitle}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
