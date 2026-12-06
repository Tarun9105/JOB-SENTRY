import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building,
  Check,
  ClipboardPaste,
  DollarSign,
  Loader2,
  Mail,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { JobCheckInput } from '../../shared/contracts';
import { EXAMPLE_JOBS } from '../data/examples';
import { ScanPipelineState } from '../services/api';
import { ScanPipelineTracker } from './ScanPipelineTracker';
import {
  FlipLabel,
  HeroCopyConfig,
  HeroMetricItem,
  HeroSection,
  HeroStageItem,
} from './ui/syntra-hero';

interface HeroAndFormProps {
  formData: JobCheckInput;
  setFormData: React.Dispatch<React.SetStateAction<JobCheckInput>>;
  onAnalyze: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  fieldErrors: { [key: string]: string };
  onClear: () => void;
  pipeline: ScanPipelineState;
}

const JOBSENTRY_HERO_COPY: HeroCopyConfig = {
  eyebrow: 'Hybrid ML, Gemini & Rule Engine · Advisory Check',
  headline: ['Verify every job', 'posting before', 'you share'],
  accentWord: 'anything.',
  body: 'Inspect raw job descriptions, recruiter email domains, compensation promises, and chat-channel traps before transferring fees or identity documents.',
  primaryCta: 'Scan a Posting',
  primaryHref: '#scanner',
  secondaryCta: 'Inspect Research',
  secondaryHref: '#research',
};

// Grounded verbatim in public/research-metrics.json & national reporting guidance
const JOBSENTRY_HERO_METRICS: readonly HeroMetricItem[] = [
  { value: '3,200', label: 'Held-out test postings', icon: 'chart' },
  { value: '0.9863', label: 'Research ROC-AUC', icon: 'shield' },
  { value: '1930', label: 'National fraud helpline', icon: 'alert' },
];

const JOBSENTRY_CORE_STAGES: readonly HeroStageItem[] = [
  {
    title: 'Posting Ingress',
    items: ['Job Description', 'Recruiter Email', 'Stated Compensation'],
    apps: ['Text', 'Email', 'Salary'],
    icon: 'ingress',
    side: 'right',
  },
  {
    title: 'Pattern Extraction',
    items: ['Free-mail Spoofing', 'Fee & Deposit Demands', 'Private Chat Redirects'],
    apps: ['Domain', 'Rules', 'TF-IDF'],
    icon: 'scan',
    side: 'left',
  },
  {
    title: 'Hybrid Risk Core',
    items: ['Gemini + TF-IDF', 'Deterministic Rules', 'High-Risk Floor'],
    apps: ['Gemini', 'TF-IDF', 'Rules'],
    side: 'right',
    main: true,
  },
  {
    title: 'Threshold Calibration',
    items: ['Validation Selected', 'Grouped Cross-Check', 'Audit Persistence'],
    apps: ['Audit', 'Lock', 'Alert'],
    icon: 'calibration',
    side: 'left',
  },
  {
    title: 'Advisory Outcome',
    items: ['Risk Level Rating', 'Evidence Red Flags', 'Helpline 1930 Steps'],
    apps: ['Shield', 'Audit', 'Helpline'],
    icon: 'shield',
    side: 'right',
  },
];

export const HeroAndForm: React.FC<HeroAndFormProps> = ({
  formData,
  setFormData,
  onAnalyze,
  isLoading,
  errorMessage,
  fieldErrors,
  onClear,
  pipeline,
}) => {
  const [showExampleMenu, setShowExampleMenu] = useState(false);
  const [pasteSuccess, setPasteSuccess] = useState(false);
  const exampleMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exampleMenuRef.current && !exampleMenuRef.current.contains(event.target as Node)) {
        setShowExampleMenu(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowExampleMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleInputChange = (field: keyof JobCheckInput, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleApplyExample = (index: number) => {
    const ex = EXAMPLE_JOBS[index];
    setFormData({
      jobText: ex.data.job_text,
      email: ex.data.email,
      company: ex.data.company,
      salary: ex.data.salary,
      stage: formData.stage,
    });
    setShowExampleMenu(false);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setFormData((prev) => ({
          ...prev,
          jobText: text,
        }));
        setPasteSuccess(true);
        setTimeout(() => setPasteSuccess(false), 2000);
      }
    } catch {
      // Clipboard read permission denied or unsupported in this browser context
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAnalyze();
  };

  const hasAnyInput = Boolean(
    formData.jobText || formData.email || formData.company || formData.salary
  );

  return (
    <>
      <HeroSection
        copy={JOBSENTRY_HERO_COPY}
        metrics={JOBSENTRY_HERO_METRICS}
        stages={JOBSENTRY_CORE_STAGES}
        coreLabel="JobSentry Core"
      />

      <section
        id="scanner"
        aria-labelledby="scanner-heading"
        className="n3-section-anchor relative border-t border-[#d9d6d0] py-12 sm:py-16"
      >
        <div className="n3-frame mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#63605b]">
                01 · Interactive Posting Scanner
              </p>
              <h2
                id="scanner-heading"
                className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
              >
                Review a job posting before you apply
              </h2>
            </div>
            <p className="text-sm text-[#63605b] max-w-md">
              Results are advisory risk indicators combining rule-based checks, TF-IDF features, and AI evaluation.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-6 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-rose-900 flex items-start gap-3 animate-fade-in text-sm"
            >
              <AlertCircle className="size-5 text-rose-700 shrink-0 mt-0.5" aria-hidden />
              <div>
                <strong className="font-semibold block">Unable to complete scan</strong>
                <span className="mt-0.5 block text-rose-800">{errorMessage}</span>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="n3-paper-card rounded-[24px] p-5 sm:p-8"
          >
            {/* Label row & utility controls */}
            <div className="relative flex flex-wrap items-center justify-between gap-3 mb-3">
              <label
                htmlFor="jobText"
                className="flex items-center gap-2 text-sm font-semibold text-[#171717] cursor-pointer"
              >
                <Briefcase className="size-4 text-[#63605b]" aria-hidden />
                <span>Job Description / Posting Text</span>
                <span className="rounded-full bg-[#ff7a2f]/20 px-2.5 py-0.5 text-xs font-semibold text-[#171717]">
                  Required
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2" ref={exampleMenuRef}>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  aria-label="Paste job description from clipboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-[#f8f7f3] px-4 text-xs font-medium text-[#171717] hover:bg-[#f2f0ea] transition-colors cursor-pointer"
                >
                  {pasteSuccess ? (
                    <>
                      <Check className="size-3.5 text-emerald-700" aria-hidden />
                      <span className="text-emerald-800 font-semibold">Pasted</span>
                    </>
                  ) : (
                    <>
                      <ClipboardPaste className="size-3.5 text-[#63605b]" aria-hidden />
                      <span>Paste</span>
                    </>
                  )}
                </button>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowExampleMenu((v) => !v)}
                    aria-label="Load an example job posting scenario"
                    aria-haspopup="menu"
                    aria-expanded={showExampleMenu}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#171717] bg-white px-4 text-xs font-semibold text-[#171717] hover:bg-[#f2f0ea] transition-colors cursor-pointer"
                  >
                    <Sparkles className="size-3.5 text-[#c94a06]" aria-hidden />
                    <span>Try Example</span>
                  </button>

                  {showExampleMenu && (
                    <div
                      role="menu"
                      aria-label="Example job posting scenarios"
                      className="absolute inset-x-0 sm:inset-x-auto sm:right-0 top-full mt-2 sm:w-80 rounded-2xl border border-[#d9d6d0] bg-white p-2 shadow-[0_24px_48px_-20px_rgba(23,23,23,0.22)] z-40 space-y-1 animate-fade-in"
                    >
                      <div className="px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#63605b] border-b border-[#d9d6d0]">
                        Test Scenarios
                      </div>
                      {EXAMPLE_JOBS.map((ex, idx) => (
                        <button
                          key={ex.title}
                          type="button"
                          role="menuitem"
                          onClick={() => handleApplyExample(idx)}
                          className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#f8f7f3] transition-colors flex flex-col gap-0.5 min-h-[44px] cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-[#171717]">{ex.title}</span>
                          <span className="text-[11px] text-[#63605b]">{ex.subtitle}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {hasAnyInput && (
                  <button
                    type="button"
                    onClick={onClear}
                    aria-label="Clear all form fields"
                    title="Clear all fields"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#d9d6d0] bg-white text-[#63605b] hover:text-[#171717] hover:bg-[#f2f0ea] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </div>

            {/* Job Description Textarea */}
            <div className="mb-5">
              <textarea
                id="jobText"
                name="jobText"
                rows={6}
                required
                value={formData.jobText || ''}
                onChange={(e) => handleInputChange('jobText', e.target.value)}
                aria-invalid={Boolean(fieldErrors.jobText)}
                aria-describedby={
                  fieldErrors.jobText ? 'jobText-help jobText-error' : 'jobText-help'
                }
                placeholder="Paste the full job posting, email offer, LinkedIn message, or recruiter instructions here..."
                className={`w-full rounded-2xl border bg-[#f8f7f3] px-4 py-3.5 text-[1rem] leading-relaxed text-[#171717] placeholder:text-[#63605b]/75 resize-y transition-colors ${
                  fieldErrors.jobText
                    ? 'border-rose-600'
                    : 'border-[#d9d6d0] hover:border-[#b9b4aa] focus:bg-white'
                }`}
              />
              <p id="jobText-help" className="mt-1.5 text-xs text-[#63605b]">
                Include interview channel instructions (WhatsApp, Telegram, Teams) and any fee or equipment mentions for stronger detection.
              </p>
              {fieldErrors.jobText && (
                <p
                  id="jobText-error"
                  className="mt-1.5 text-xs font-medium text-rose-800 flex items-center gap-1.5"
                >
                  <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                  <span>{fieldErrors.jobText}</span>
                </p>
              )}
            </div>

            {/* Optional Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div>
                <label
                  htmlFor="email"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#171717] mb-1.5"
                >
                  <Mail className="size-3.5 text-[#63605b]" aria-hidden />
                  <span>Recruiter Email</span>
                  <span className="font-normal text-[#63605b]">(optional)</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={formData.email || ''}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                  placeholder="recruiter@company.com"
                  className={`w-full min-h-[46px] rounded-xl border bg-[#f8f7f3] px-3.5 py-2.5 text-[1rem] text-[#171717] placeholder:text-[#63605b]/70 focus:bg-white transition-colors ${
                    fieldErrors.email ? 'border-rose-600' : 'border-[#d9d6d0]'
                  }`}
                />
                {fieldErrors.email && (
                  <p
                    id="email-error"
                    className="mt-1.5 text-xs font-medium text-rose-800 flex items-center gap-1"
                  >
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                    <span>{fieldErrors.email}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="company"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#171717] mb-1.5"
                >
                  <Building className="size-3.5 text-[#63605b]" aria-hidden />
                  <span>Company Name</span>
                  <span className="font-normal text-[#63605b]">(optional)</span>
                </label>
                <input
                  id="company"
                  name="company"
                  type="text"
                  autoComplete="organization"
                  value={formData.company || ''}
                  onChange={(e) => handleInputChange('company', e.target.value)}
                  placeholder="e.g. Stripe, Acme Corp"
                  className="w-full min-h-[46px] rounded-xl border border-[#d9d6d0] bg-[#f8f7f3] px-3.5 py-2.5 text-[1rem] text-[#171717] placeholder:text-[#63605b]/70 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="salary"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#171717] mb-1.5"
                >
                  <DollarSign className="size-3.5 text-[#63605b]" aria-hidden />
                  <span>Stated Salary / Pay</span>
                  <span className="font-normal text-[#63605b]">(optional)</span>
                </label>
                <input
                  id="salary"
                  name="salary"
                  type="text"
                  inputMode="decimal"
                  value={formData.salary || ''}
                  onChange={(e) => handleInputChange('salary', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.salary)}
                  aria-describedby={fieldErrors.salary ? 'salary-error' : undefined}
                  placeholder="e.g. 85000 or $85,000"
                  className={`w-full min-h-[46px] rounded-xl border bg-[#f8f7f3] px-3.5 py-2.5 text-[1rem] text-[#171717] placeholder:text-[#63605b]/70 focus:bg-white transition-colors ${
                    fieldErrors.salary ? 'border-rose-600' : 'border-[#d9d6d0]'
                  }`}
                />
                {fieldErrors.salary && (
                  <p
                    id="salary-error"
                    className="mt-1.5 text-xs font-medium text-rose-800 flex items-center gap-1"
                  >
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                    <span>{fieldErrors.salary}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Live 4-Stage Horizontal Pipeline Tracker */}
            <ScanPipelineTracker pipeline={pipeline} />

            {/* Submit Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t border-[#d9d6d0]">
              <p className="text-xs text-[#63605b] order-2 sm:order-1">
                Analyzed postings are logged in your audit history for review and JSON export.
              </p>

              <button
                type="submit"
                disabled={isLoading}
                className={`n3-flip order-1 sm:order-2 w-full sm:w-auto inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#ff7a2f] px-7 text-[15px] font-semibold text-[#171717] transition-opacity cursor-pointer ${
                  isLoading ? 'opacity-75 cursor-not-allowed' : ''
                }`}
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    <span>Analyzing Posting...</span>
                  </span>
                ) : (
                  <FlipLabel className="gap-2">
                    Analyze Job Posting
                    <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
                  </FlipLabel>
                )}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
};
