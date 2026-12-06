import React, { useEffect, useState } from 'react';
import { ResearchMetricsExport } from '../../shared/contracts';
import { getApiBaseUrl } from '../services/api';

interface ResearchMetricsResponse {
  success: boolean;
  data?: ResearchMetricsExport;
  error?: string;
}

type ResearchTab = 'overview' | 'ablation' | 'coefficients';

function formatThreshold(row: { threshold_name: string; threshold: number }): string {
  const digits = row.threshold_name === 'default_0.5' ? 2 : 4;
  return row.threshold.toFixed(digits);
}

function MetricTable({
  caption,
  rows,
}: {
  caption: string;
  rows: Array<{
    threshold_name: string;
    threshold: number;
    precision: number;
    recall: number;
    f1: number;
    roc_auc: number;
    confusion: { tn: number; fp: number; fn: number; tp: number };
  }>;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs font-mono tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-[#63605b] uppercase border-b border-[#d9d6d0]">
          <tr>
            <th scope="col" className="py-2.5 pr-4 whitespace-nowrap">Threshold</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Precision</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Recall</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">F1</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">ROC-AUC</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">TN</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">FP</th>
            <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">FN</th>
            <th scope="col" className="py-2.5 pl-2.5 whitespace-nowrap">TP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#d9d6d0]/70 text-[#171717]">
          {rows.map((row) => (
            <tr key={row.threshold_name}>
              <td className="py-3 pr-4">
                <span className="block font-sans text-xs font-semibold text-[#171717]">
                  {row.threshold_name === 'validation_tuned'
                    ? 'Validation-selected threshold'
                    : 'Default threshold'}
                </span>
                <span className="text-[#63605b]">{formatThreshold(row)}</span>
              </td>
              <td className="py-3 px-2.5">{row.precision.toFixed(4)}</td>
              <td className="py-3 px-2.5">{row.recall.toFixed(4)}</td>
              <td className="py-3 px-2.5 font-semibold">{row.f1.toFixed(4)}</td>
              <td className="py-3 px-2.5">{row.roc_auc.toFixed(4)}</td>
              <td className="py-3 px-2.5">{row.confusion.tn}</td>
              <td className="py-3 px-2.5">{row.confusion.fp}</td>
              <td className="py-3 px-2.5">{row.confusion.fn}</td>
              <td className="py-3 pl-2.5">{row.confusion.tp}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const ResearchDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<ResearchMetricsExport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResearchTab>('overview');
  const [sourceLabel, setSourceLabel] = useState<'api' | 'static'>('api');

  useEffect(() => {
    let cancelled = false;

    async function loadMetrics() {
      const apiBase = getApiBaseUrl();
      try {
        const response = await fetch(`${apiBase}/api/research/metrics`);
        const contentType = response.headers.get('content-type') || '';
        if (response.ok && contentType.includes('application/json')) {
          const payload = (await response.json()) as ResearchMetricsResponse;
          if (payload.success && payload.data) {
            if (!cancelled) {
              setMetrics(payload.data);
              setSourceLabel('api');
            }
            return;
          }
        }
      } catch {
        // Fallback to checked-in static snapshot if API backend is cold or unreachable
      }

      try {
        const staticRes = await fetch('/research-metrics.json');
        const staticType = staticRes.headers.get('content-type') || '';
        if (!staticRes.ok || !staticType.includes('application/json')) {
          throw new Error(`Research metrics request failed (HTTP ${staticRes.status}).`);
        }
        const data = (await staticRes.json()) as ResearchMetricsExport;
        if (!cancelled) {
          setMetrics(data);
          setSourceLabel('static');
        }
      } catch (loadError: unknown) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Research metrics could not be loaded.'
          );
        }
      }
    }

    loadMetrics();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const order: ResearchTab[] = ['overview', 'ablation', 'coefficients'];
    const idx = order.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(order[(idx + 1) % order.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(order[(idx - 1 + order.length) % order.length]);
    }
  };

  if (error) {
    return (
      <section
        id="research"
        aria-labelledby="research-heading"
        className="n3-section-anchor py-14 border-t border-[#d9d6d0]"
      >
        <div className="n3-frame mx-auto max-w-5xl">
          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-sm text-rose-900">
            Research metrics unavailable: {error}
          </div>
        </div>
      </section>
    );
  }

  if (!metrics) {
    return (
      <section
        id="research"
        aria-labelledby="research-heading"
        className="n3-section-anchor py-14 border-t border-[#d9d6d0]"
      >
        <div className="n3-frame mx-auto max-w-5xl">
          <div className="n3-paper-card rounded-[24px] p-8 min-h-[360px] flex items-center text-sm text-[#63605b]">
            Loading reported validation and test benchmarks...
          </div>
        </div>
      </section>
    );
  }

  const researchTuned =
    metrics.researchModel.test_metrics.find((m) => m.threshold_name === 'validation_tuned') ||
    metrics.researchModel.test_metrics[0];
  const deployedTuned =
    metrics.deployed_metrics.find((m) => m.threshold_name === 'validation_tuned') ||
    metrics.deployed_metrics[0];

  const coefficientGroups = [
    { heading: 'Positive fraud-signal weights', items: metrics.deployed_coefficients.positive },
    { heading: 'Negative benign-signal weights', items: metrics.deployed_coefficients.negative },
  ];

  const tabs: { id: ResearchTab; label: string }[] = [
    { id: 'overview', label: 'Threshold Metrics' },
    { id: 'ablation', label: 'Ablations & Cross-Validation' },
    { id: 'coefficients', label: 'Model Feature Weights' },
  ];

  return (
    <section
      id="research"
      aria-labelledby="research-heading"
      className="n3-section-anchor py-14 sm:py-16 border-t border-[#d9d6d0] bg-[#f2f0ea]/50"
    >
      <div className="n3-frame mx-auto max-w-6xl space-y-8">
        {/* Section Heading */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#63605b]">
              02 · Model Benchmarks
            </p>
            <h2
              id="research-heading"
              className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
            >
              Reported Validation and Held-Out Test Metrics
            </h2>
          </div>
          <p className="text-xs font-mono text-[#63605b]">
            Source: {sourceLabel === 'api' ? '/api/research/metrics' : 'research-metrics.json'}
          </p>
        </div>

        {/* Grounded Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="n3-paper-card rounded-2xl p-5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#63605b]">
              Held-out test split
            </span>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[#171717]">
              {metrics.testSet.total_postings.toLocaleString()} postings
            </p>
            <p className="mt-1 text-xs text-[#63605b] tabular-nums">
              {metrics.testSet.fraudulent.toLocaleString()} fraudulent cases (
              {((metrics.testSet.fraudulent / metrics.testSet.total_postings) * 100).toFixed(2)}%)
            </p>
          </div>

          {researchTuned && (
            <div className="n3-paper-card rounded-2xl p-5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#c94a06]">
                Research model ({metrics.researchModel.config})
              </span>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#171717]">
                {researchTuned.roc_auc.toFixed(4)} ROC-AUC
              </p>
              <p className="mt-1 text-xs text-[#63605b] tabular-nums">
                F1 {researchTuned.f1.toFixed(4)} · Recall {researchTuned.recall.toFixed(4)} at{' '}
                {formatThreshold(researchTuned)}
              </p>
            </div>
          )}

          {deployedTuned && (
            <div className="n3-paper-card rounded-2xl p-5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#63605b]">
                Deployed text-only prototype
              </span>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#171717]">
                {deployedTuned.roc_auc.toFixed(4)} ROC-AUC
              </p>
              <p className="mt-1 text-xs text-[#63605b] tabular-nums">
                Recall {deployedTuned.recall.toFixed(4)} · Precision{' '}
                {deployedTuned.precision.toFixed(4)} at {formatThreshold(deployedTuned)}
              </p>
            </div>
          )}
        </div>

        {/* Accessible View Tabs */}
        <div className="n3-paper-card rounded-[24px] p-5 sm:p-8 space-y-6">
          <div
            role="tablist"
            aria-label="Research benchmark sections"
            onKeyDown={handleTabKeyDown}
            className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#d9d6d0] bg-[#f8f7f3] p-1.5"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`research-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`research-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] rounded-xl px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#171717] text-white'
                      : 'text-[#63605b] hover:text-[#171717] hover:bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'overview' && (
            <div
              id="research-panel-overview"
              role="tabpanel"
              aria-labelledby="research-tab-overview"
              className="space-y-8 animate-fade-in"
            >
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-[#171717]">
                    Research Model Evaluation
                  </h3>
                  <span className="font-mono text-xs text-[#63605b]">
                    Config: {metrics.researchModel.config}
                  </span>
                </div>
                <MetricTable
                  caption="Research model test metrics across tuned and default thresholds"
                  rows={metrics.researchModel.test_metrics}
                />
              </div>

              <div className="pt-6 border-t border-[#d9d6d0]">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-[#171717]">
                    Deployed Text-Only Prototype
                  </h3>
                  <span className="font-mono text-xs text-[#63605b]">
                    Production TF-IDF Linear Classifier
                  </span>
                </div>
                <MetricTable
                  caption="Deployed text-only classifier test metrics across tuned and default thresholds"
                  rows={metrics.deployed_metrics}
                />
              </div>
            </div>
          )}

          {activeTab === 'ablation' && (
            <div
              id="research-panel-ablation"
              role="tabpanel"
              aria-labelledby="research-tab-ablation"
              className="space-y-8 animate-fade-in"
            >
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-[#171717] mb-3">
                  Ablation Study Results
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <caption className="sr-only">
                      Ablation metrics across validation and test splits
                    </caption>
                    <thead className="text-[#63605b] uppercase border-b border-[#d9d6d0]">
                      <tr>
                        <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">Split</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Configuration</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Threshold</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Precision</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Recall</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">F1</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">ROC-AUC</th>
                        <th scope="col" className="py-2.5 pl-2.5 whitespace-nowrap">PR-AUC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d9d6d0]/70 text-[#171717]">
                      {metrics.ablation_metrics.map((row, index) => (
                        <tr key={`${row.split}-${row.config}-${row.threshold_name}-${index}`}>
                          <td className="py-2.5 pr-3">{row.split}</td>
                          <td className="py-2.5 px-2.5 font-semibold" title={row.description}>
                            {row.config}
                          </td>
                          <td className="py-2.5 px-2.5">{formatThreshold(row)}</td>
                          <td className="py-2.5 px-2.5">{row.precision.toFixed(4)}</td>
                          <td className="py-2.5 px-2.5">{row.recall.toFixed(4)}</td>
                          <td className="py-2.5 px-2.5 font-semibold">{row.f1.toFixed(4)}</td>
                          <td className="py-2.5 px-2.5">{row.roc_auc.toFixed(4)}</td>
                          <td className="py-2.5 pl-2.5">{row.pr_auc.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-6 border-t border-[#d9d6d0]">
                <h3 className="text-base sm:text-lg font-semibold text-[#171717] mb-3">
                  Grouped Cross-Validation
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <caption className="sr-only">
                      Grouped cross-validation mean and standard deviation metrics
                    </caption>
                    <thead className="text-[#63605b] uppercase border-b border-[#d9d6d0]">
                      <tr>
                        <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">Split method</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Precision mean ± std</th>
                        <th scope="col" className="py-2.5 px-2.5 whitespace-nowrap">Recall mean ± std</th>
                        <th scope="col" className="py-2.5 pl-2.5 whitespace-nowrap">F1 mean ± std</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d9d6d0]/70 text-[#171717]">
                      {metrics.grouped_cv.map((row) => (
                        <tr key={row.cv_type}>
                          <td className="py-2.5 pr-3 font-semibold">{row.cv_type}</td>
                          <td className="py-2.5 px-2.5">
                            {row.precision_mean.toFixed(4)} ± {row.precision_std.toFixed(4)}
                          </td>
                          <td className="py-2.5 px-2.5">
                            {row.recall_mean.toFixed(4)} ± {row.recall_std.toFixed(4)}
                          </td>
                          <td className="py-2.5 pl-2.5 font-semibold">
                            {row.f1_mean.toFixed(4)} ± {row.f1_std.toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'coefficients' && (
            <div
              id="research-panel-coefficients"
              role="tabpanel"
              aria-labelledby="research-tab-coefficients"
              className="grid gap-6 md:grid-cols-2 animate-fade-in"
            >
              {coefficientGroups.map(({ heading, items }) => (
                <div
                  key={heading}
                  className="rounded-2xl border border-[#d9d6d0] bg-[#f8f7f3] p-5"
                >
                  <h3 className="font-semibold text-sm text-[#171717] mb-3">{heading}</h3>
                  <ol className="space-y-1.5 text-xs font-mono tabular-nums text-[#171717]">
                    {items.map((item) => (
                      <li
                        key={item.feature}
                        className="flex justify-between gap-3 border-b border-[#d9d6d0]/70 py-1.5"
                      >
                        <span className="truncate">{item.feature}</span>
                        <span className="shrink-0 font-semibold">{item.coefficient.toFixed(6)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
