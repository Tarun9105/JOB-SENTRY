import React, { useState } from 'react';
import {
  AlertTriangle,
  Building,
  Check,
  Clock,
  Copy,
  Cpu,
  DollarSign,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { JobAuditRecord, JobCheckOutput, RiskLevel } from '../../shared/contracts';

interface ResultCardProps {
  result: JobCheckOutput | null;
  lastRecord: JobAuditRecord | null;
}

const MODEL_LABELS: Record<string, string> = {
  'hybrid-gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite + Rules',
  'hybrid-gemini-4-hydrogen': 'Gemini 4 Hydrogen + Rules',
  'hybrid-gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite + Rules',
  'hybrid-gemini-3.8-flash': 'Gemini 3.8 + Rules',
  'hybrid-gemini-2.5-flash': 'Gemini + Rules',
  'gemini-2.5-flash': 'Gemini + Rules',
  'scikit-learn-tfidf': 'TF-IDF Linear Classifier',
  'deterministic-nlp-rules': 'Deterministic Rule Engine',
};

export const ResultCard: React.FC<ResultCardProps> = ({ result, lastRecord }) => {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  if (!result) return null;

  const scorePercentage = Math.round(result.score * 100);

  const riskThemes: Record<
    RiskLevel,
    {
      label: string;
      badgeStyle: string;
      barColor: string;
      icon: React.ComponentType<{ className?: string }>;
      headline: string;
      descriptor: string;
    }
  > = {
    Low: {
      label: 'Low Risk',
      badgeStyle: 'bg-emerald-50 text-emerald-900 border-emerald-300',
      barColor: 'bg-emerald-700',
      icon: ShieldCheck,
      headline: 'No strong risk indicators were detected. Verify the offer independently.',
      descriptor: 'Fewer Risk Indicators Found',
    },
    Medium: {
      label: 'Medium Risk',
      badgeStyle: 'bg-amber-50 text-amber-950 border-amber-300',
      barColor: 'bg-amber-600',
      icon: AlertTriangle,
      headline: 'Unusual communication or identity patterns found. Verify before applying.',
      descriptor: 'Caution Advised · Review Red Flags',
    },
    High: {
      label: 'High Risk',
      badgeStyle: 'bg-rose-50 text-rose-900 border-rose-300',
      barColor: 'bg-rose-700',
      icon: ShieldAlert,
      headline:
        'Elevated risk indicators were detected. Do not send money or sensitive data before verification.',
      descriptor: 'Elevated Risk Indicators',
    },
  };

  const themeConfig = riskThemes[result.riskLevel];
  const RiskIcon = themeConfig.icon;
  const modelLabel =
    MODEL_LABELS[result.modelType || 'deterministic-nlp-rules'] ||
    result.modelType ||
    'Hybrid Risk Engine';

  const handleCopyReport = async () => {
    try {
      const reportText = `JobSentry Risk Analysis Report
================================
Risk Level: ${result.riskLevel} (${scorePercentage}%)
Risk Score: ${result.score} (0.00 Safe to 1.00 Critical)
Model Pipeline: ${modelLabel}
Evaluated At: ${new Date(result.evaluatedAt).toLocaleString()}
Company: ${lastRecord?.company || 'Not provided'}
Email: ${lastRecord?.email || 'Not provided'}
Salary: ${lastRecord?.salary || 'Not provided'}

Identified Red Flags:
${result.redFlags.map((rf) => `- ${rf}`).join('\n')}

Recommended Action Steps:
${result.advice.map((adv) => `- ${adv}`).join('\n')}

Advisory Notice: This is an advisory risk indicator, not proof of fraud.`;

      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setCopyError(null);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError('Unable to copy automatically. Please copy manually.');
      setTimeout(() => setCopyError(null), 3000);
    }
  };

  const formatSalary = (rawSalary: string | null | undefined) => {
    if (!rawSalary) return null;
    const trimmed = rawSalary.trim();
    const hasCurrency = /^[\$\₹\€\£\¥\A\C]/i.test(trimmed);
    return hasCurrency ? trimmed : `$${trimmed}`;
  };

  return (
    <section
      id="result-section"
      aria-labelledby="result-heading"
      className="n3-section-anchor py-10 sm:py-12 border-t border-[#d9d6d0] bg-[#f2f0ea]/65"
    >
      <div className="n3-frame mx-auto max-w-6xl animate-fade-in">
        <div className="n3-paper-card rounded-[24px] p-6 sm:p-9">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#d9d6d0]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#63605b] font-mono mb-2">
                <span className="rounded-md bg-[#f2f0ea] px-2 py-0.5 text-[#171717]">
                  Assessment Outcome
                </span>
                <span className="rounded-md bg-[#f2f0ea] px-2 py-0.5">
                  {result.stage === 'staging' ? 'Diagnostics' : 'Standard Check'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#f2f0ea] px-2 py-0.5 text-[#171717]">
                  <Cpu className="size-3.5 text-[#63605b] shrink-0" aria-hidden />
                  <span>{modelLabel}</span>
                </span>
                {lastRecord && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#f2f0ea] px-2 py-0.5 tabular-nums">
                    <Clock className="size-3.5 text-[#63605b] shrink-0" aria-hidden />
                    <span>
                      {new Date(result.evaluatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                )}
              </div>
              <h2
                id="result-heading"
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
              >
                Job Posting Risk Assessment
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-semibold tracking-wide ${themeConfig.badgeStyle}`}
                role="status"
                aria-label={`Assessed risk level: ${themeConfig.label}`}
              >
                <RiskIcon className="size-4 shrink-0" aria-hidden />
                <span>{themeConfig.label}</span>
              </div>

              <button
                type="button"
                onClick={handleCopyReport}
                aria-label="Copy full assessment report to clipboard"
                title="Copy assessment report"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-[#f8f7f3] px-4 text-xs font-medium text-[#171717] hover:bg-[#f2f0ea] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="size-4 text-emerald-700" aria-hidden />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4 text-[#63605b]" aria-hidden />
                    <span>Copy Report</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {copied && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-medium flex items-center gap-2 animate-fade-in"
            >
              <Check className="size-4 text-emerald-700 shrink-0" aria-hidden />
              <span>Full advisory report copied to clipboard.</span>
            </div>
          )}

          {copyError && (
            <div
              role="alert"
              className="mt-4 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-medium"
            >
              {copyError}
            </div>
          )}

          {/* Metadata Strip */}
          {lastRecord && (lastRecord.company || lastRecord.email || lastRecord.salary) && (
            <div className="mt-5 py-3 px-4 rounded-2xl bg-[#f8f7f3] border border-[#d9d6d0] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#171717]">
              {lastRecord.company && (
                <div className="flex items-center gap-1.5">
                  <Building className="size-3.5 text-[#63605b]" aria-hidden />
                  <span className="text-[#63605b]">Company:</span>
                  <span className="font-semibold">{lastRecord.company}</span>
                </div>
              )}
              {lastRecord.email && (
                <div className="flex items-center gap-1.5 font-mono">
                  <Mail className="size-3.5 text-[#63605b]" aria-hidden />
                  <span className="text-[#63605b] font-sans">Email:</span>
                  <span>{lastRecord.email}</span>
                </div>
              )}
              {lastRecord.salary && (
                <div className="flex items-center gap-1.5 font-mono tabular-nums">
                  <DollarSign className="size-3.5 text-[#63605b]" aria-hidden />
                  <span className="text-[#63605b] font-sans">Compensation:</span>
                  <span>{formatSalary(lastRecord.salary)}</span>
                </div>
              )}
            </div>
          )}

          {/* Risk Score Progress Meter */}
          <div className="my-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-sm">
              <div className="font-semibold text-[#171717] flex items-center gap-2">
                <span>Calculated Risk Score:</span>
                <strong className="font-mono text-base tabular-nums">{result.score}</strong>
                <span className="text-[#63605b] font-normal tabular-nums">
                  ({scorePercentage}%)
                </span>
              </div>

              <span className="text-xs font-semibold text-[#63605b] uppercase tracking-wider font-mono">
                {themeConfig.descriptor}
              </span>
            </div>

            <div
              className="w-full h-3.5 rounded-full bg-[#f2f0ea] overflow-hidden border border-[#d9d6d0] p-0.5"
              role="progressbar"
              aria-valuenow={scorePercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Risk score ${scorePercentage} percent, ${themeConfig.label}`}
            >
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${themeConfig.barColor}`}
                style={{ width: `${Math.min(100, Math.max(6, scorePercentage))}%` }}
              />
            </div>

            <p className="mt-2.5 text-sm text-[#63605b]">{themeConfig.headline}</p>
          </div>

          {/* Red Flags & Verification Advice */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-5 border-t border-[#d9d6d0]">
            <div className="rounded-2xl bg-[#f8f7f3] border border-[#d9d6d0] p-5">
              <div className="flex items-center gap-2 mb-3 text-xs font-semibold uppercase tracking-wider text-[#171717]">
                <AlertTriangle className="size-4 text-rose-700 shrink-0" aria-hidden />
                <span>Detected Red Flags ({result.redFlags.length})</span>
              </div>
              <ul className="space-y-2.5 text-sm text-[#171717]">
                {result.redFlags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-rose-700 mt-2 shrink-0"
                    />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#f8f7f3] border border-[#d9d6d0] p-5">
              <div className="flex items-center gap-2 mb-3 text-xs font-semibold uppercase tracking-wider text-[#171717]">
                <ShieldCheck className="size-4 text-emerald-800 shrink-0" aria-hidden />
                <span>Recommended Verification Steps ({result.advice.length})</span>
              </div>
              <ul className="space-y-2.5 text-sm text-[#171717]">
                {result.advice.map((adv, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-emerald-700 mt-2 shrink-0"
                    />
                    <span>{adv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Staging Diagnostic Rule Breakdown */}
          {result.factors && result.factors.length > 0 && (
            <div className="mt-5 p-4 sm:p-5 rounded-2xl border border-[#d9d6d0] bg-[#f2f0ea]">
              <div className="font-mono text-xs font-semibold text-[#171717] uppercase tracking-wider mb-2.5">
                Diagnostics Rule Factor Breakdown
              </div>
              <div className="space-y-1.5 font-mono text-xs text-[#171717]">
                {result.factors.map((factor, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#171717]">{factor.id}</span>
                    <span className="rounded-md border border-[#d9d6d0] bg-white px-2 py-0.5 text-[11px] text-[#63605b]">
                      {factor.severity}
                    </span>
                    <span className="text-[#63605b]">{factor.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
