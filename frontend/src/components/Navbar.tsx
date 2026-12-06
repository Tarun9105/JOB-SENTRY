import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
} from 'motion/react';
import {
  Activity,
  ArrowRight,
  Check,
  Menu,
  RotateCcw,
  Server,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AppStage } from '../../shared/contracts';
import { getApiBaseUrl, setCustomApiUrl } from '../services/api';
import { EASE, FlipLabel, SyntraMark } from './ui/syntra-hero';

interface NavbarProps {
  stage: AppStage;
  setStage: (s: AppStage) => void;
  simulateOffline: boolean;
  setSimulateOffline: (val: boolean) => void;
}

interface HealthCheckState {
  status: 'idle' | 'checking' | 'ok' | 'error';
  message: string;
}

const NAV_LINKS = [
  { label: 'Scanner', href: '#scanner' },
  { label: 'Research', href: '#research' },
  { label: 'Workflow', href: '#how-it-works' },
  { label: 'Scam Patterns', href: '#common-scams' },
  { label: 'Helpline 1930', href: '#helpline' },
  { label: 'History', href: '#history' },
] as const;

export const Navbar: React.FC<NavbarProps> = ({
  stage,
  setStage,
  simulateOffline,
  setSimulateOffline,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState<string>(() => getApiBaseUrl());
  const [healthState, setHealthState] = useState<HealthCheckState>({
    status: 'idle',
    message: '',
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    const root = el?.closest<HTMLElement>('.n3-root');
    if (!el || !root) return;

    const measure = () => {
      root.style.setProperty('--n3-nav-space', `${el.getBoundingClientRect().height}px`);
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(el);
    document.fonts?.ready.then(measure);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSettingsOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const testBackendConnection = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl !== undefined ? overrideUrl : apiUrlInput)
      .trim()
      .replace(/\/+$/, '');
    setCustomApiUrl(targetUrl);
    setApiUrlInput(targetUrl || getApiBaseUrl());

    const activeBase = targetUrl || getApiBaseUrl();
    setHealthState({ status: 'checking', message: 'Checking /api/health...' });

    try {
      const res = await fetch(`${activeBase}/api/health`);
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setHealthState({
          status: 'error',
          message: `HTTP ${res.status} (${contentType || 'non-JSON response'})`,
        });
        return;
      }
      const data = await res.json();
      const modelLabel = data.geminiModel ? `${data.geminiModel} + rules` : 'Gemini + rules';
      setHealthState({
        status: 'ok',
        message: `Connected (${data.hasGeminiKey ? modelLabel : 'Deterministic rules'})`,
      });
    } catch (err) {
      setHealthState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Unable to reach backend endpoint.',
      });
    }
  };

  const handleResetEndpoint = () => {
    setCustomApiUrl('');
    const fallback = getApiBaseUrl();
    setApiUrlInput(fallback);
    setHealthState({
      status: 'idle',
      message: fallback ? `Reset to ${fallback}` : 'Using same-origin /api routes',
    });
  };

  const diagnosticsActive = stage === 'staging' || simulateOffline;

  return (
    <LazyMotion features={domAnimation}>
      <header ref={wrapRef} className="sticky top-0 z-50">
        <div
          className={`n3-nav-bar ${
            scrolled || mobileMenuOpen || settingsOpen ? 'n3-nav-bar-scrolled' : ''
          }`}
        >
          <nav
            aria-label="Primary navigation"
            className="n3-frame mx-auto flex h-[64px] max-w-360 items-center justify-between gap-4 lg:h-[72px]"
          >
            {/* Brand Wordmark */}
            <a
              href="#top"
              aria-label="JobSentry home"
              className="text-[#171717] flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-full py-1 pr-2"
            >
              <SyntraMark className="size-8 sm:size-9 shrink-0" />
              <span className="text-[21px] sm:text-[24px] font-semibold tracking-[-0.035em] text-[#171717]">
                JobSentry
              </span>
            </a>

            {/* Desktop Navigation */}
            <ul className="hidden lg:flex items-center gap-7 xl:gap-9">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="text-[#171717] hover:text-[#b84708] inline-flex min-h-[44px] items-center py-2 text-[15px] font-medium whitespace-nowrap transition-colors duration-150"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Diagnostics & Endpoint Settings Popover */}
              <div className="relative" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  aria-label="Open runtime diagnostics and API endpoint settings"
                  aria-expanded={settingsOpen}
                  aria-controls="runtime-settings-popover"
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-colors cursor-pointer ${
                    settingsOpen || diagnosticsActive
                      ? 'border-[#171717] bg-[#f2f0ea] text-[#171717]'
                      : 'border-[#d9d6d0] bg-white/85 text-[#171717] hover:bg-[#f2f0ea]'
                  }`}
                >
                  <SlidersHorizontal className="size-4 shrink-0" aria-hidden />
                  <span className="hidden xl:inline whitespace-nowrap">Settings</span>
                  {diagnosticsActive && (
                    <span
                      className="size-2 rounded-full bg-[#ff7a2f]"
                      aria-label="Diagnostics mode active"
                    />
                  )}
                </button>

                {settingsOpen && (
                  <div
                    id="runtime-settings-popover"
                    role="dialog"
                    aria-label="Runtime diagnostics and backend settings"
                    className="absolute right-0 top-full mt-2.5 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#d9d6d0] bg-white p-4 shadow-[0_24px_48px_-20px_rgba(23,23,23,0.22)] z-50 space-y-4 text-left animate-fade-in"
                  >
                    <div className="flex items-center justify-between border-b border-[#d9d6d0] pb-2.5">
                      <div>
                        <p className="text-sm font-semibold text-[#171717]">
                          Runtime & Endpoint Settings
                        </p>
                        <p className="text-xs text-[#63605b]">
                          Diagnostics & Render backend override
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        aria-label="Close settings popover"
                        className="inline-flex size-8 items-center justify-center rounded-full text-[#63605b] hover:bg-[#f2f0ea] hover:text-[#171717] cursor-pointer"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>

                    {/* Response Stage */}
                    <div>
                      <p className="text-xs font-semibold text-[#171717] mb-1.5">
                        Response Detail
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d9d6d0] bg-[#f8f7f3] p-1">
                        <button
                          type="button"
                          onClick={() => setStage('production')}
                          className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            stage === 'production'
                              ? 'bg-white text-[#171717] shadow-xs border border-[#d9d6d0]'
                              : 'text-[#63605b] hover:text-[#171717]'
                          }`}
                        >
                          {stage === 'production' && <Check className="size-3.5" aria-hidden />}
                          <span>Standard</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStage('staging')}
                          className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            stage === 'staging'
                              ? 'bg-white text-[#171717] shadow-xs border border-[#d9d6d0]'
                              : 'text-[#63605b] hover:text-[#171717]'
                          }`}
                        >
                          {stage === 'staging' && <Check className="size-3.5" aria-hidden />}
                          <span>Diagnostics</span>
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#63605b]">
                        Diagnostics includes matched rule factor IDs and weight breakdown.
                      </p>
                    </div>

                    {/* Render API URL Configuration */}
                    <div className="border-t border-[#d9d6d0] pt-3 space-y-2">
                      <label
                        htmlFor="render-api-url"
                        className="block text-xs font-semibold text-[#171717]"
                      >
                        Render Backend API URL
                      </label>
                      <input
                        id="render-api-url"
                        type="url"
                        value={apiUrlInput}
                        onChange={(e) => setApiUrlInput(e.target.value)}
                        placeholder="https://your-backend-api.onrender.com"
                        className="w-full rounded-xl border border-[#d9d6d0] bg-[#f8f7f3] px-3 py-2 text-[max(1rem,0.875rem)] sm:text-xs font-mono text-[#171717] placeholder:text-[#63605b]/70"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => testBackendConnection()}
                          className="flex-1 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 text-xs font-semibold text-white hover:bg-[#2c2c2c] cursor-pointer"
                        >
                          <Activity className="size-3.5" aria-hidden />
                          <span>Save & Test</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleResetEndpoint}
                          aria-label="Reset backend endpoint to default"
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#d9d6d0] bg-white px-2.5 text-xs font-medium text-[#171717] hover:bg-[#f2f0ea] cursor-pointer"
                        >
                          <RotateCcw className="size-3.5" aria-hidden />
                          <span>Reset</span>
                        </button>
                      </div>
                      {healthState.status !== 'idle' && (
                        <p
                          role="status"
                          aria-live="polite"
                          className={`text-[11px] font-medium ${
                            healthState.status === 'ok'
                              ? 'text-emerald-800'
                              : healthState.status === 'error'
                                ? 'text-rose-800'
                                : 'text-[#63605b]'
                          }`}
                        >
                          {healthState.message}
                        </p>
                      )}
                    </div>

                    {/* Offline Error Simulator */}
                    <div className="border-t border-[#d9d6d0] pt-3">
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                          <Server className="size-3.5 text-[#63605b]" aria-hidden />
                          <span>Simulate Offline Error (503)</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={simulateOffline}
                          onChange={(e) => setSimulateOffline(e.target.checked)}
                          className="size-4 accent-[#171717] cursor-pointer"
                        />
                      </label>
                      <p className="mt-1 text-[11px] text-[#63605b]">
                        Tests frontend resilience when the API service is unreachable.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary CTA */}
              <a
                href="#scanner"
                className="n3-flip hidden sm:inline-flex min-h-[44px] lg:min-h-[48px] items-center rounded-full bg-[#171717] px-5 lg:px-6 text-[14px] lg:text-[15px] font-medium text-white whitespace-nowrap"
              >
                <FlipLabel className="gap-2">
                  Scan Posting
                  <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
                </FlipLabel>
              </a>

              {/* Mobile Menu Button */}
              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls="n3-mobile-menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-grid lg:hidden size-[44px] place-items-center rounded-full border border-[#d9d6d0] bg-white/85 text-[#171717] cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="size-5" strokeWidth={1.7} aria-hidden />
                ) : (
                  <Menu className="size-5" strokeWidth={1.7} aria-hidden />
                )}
              </button>
            </div>
          </nav>

          {/* Mobile Menu Drawer */}
          <AnimatePresence initial={false}>
            {mobileMenuOpen && (
              <m.div
                id="n3-mobile-menu"
                initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="n3-frame pb-5 lg:hidden"
              >
                <ul className="border-t border-[#d9d6d0] flex flex-col pt-2">
                  {NAV_LINKS.map(({ label, href }) => (
                    <li key={href}>
                      <a
                        href={href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex min-h-[48px] items-center text-[16px] font-medium text-[#171717]"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                  <li className="pt-2">
                    <a
                      href="#scanner"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-[15px] font-semibold text-white"
                    >
                      <span>Scan Posting</span>
                      <ArrowRight className="size-4" aria-hidden />
                    </a>
                  </li>
                </ul>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </LazyMotion>
  );
};
