import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Eye,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { JobAuditRecord, RiskLevel } from '../../shared/contracts';

interface HistoryTableProps {
  records: JobAuditRecord[];
  onClearHistory: () => void;
  onSelectRecord: (record: JobAuditRecord) => void;
}

export const HistoryTable: React.FC<HistoryTableProps> = ({
  records,
  onClearHistory,
  onSelectRecord,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRisk, setFilterRisk] = useState('ALL');
  const [activeRecord, setActiveRecord] = useState<JobAuditRecord | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeRecord) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeRecord]);

  const handleOpenDialog = (rec: JobAuditRecord) => {
    setActiveRecord(rec);
  };

  const handleCloseDialog = () => {
    const closedId = activeRecord?.id;
    setActiveRecord(null);
    requestAnimationFrame(() => {
      if (closedId && triggerButtonRefs.current[closedId]) {
        triggerButtonRefs.current[closedId]?.focus();
      }
    });
  };

  const filteredRecords = records.filter((rec) => {
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !query ||
      rec.jobText.toLowerCase().includes(query) ||
      (rec.company && rec.company.toLowerCase().includes(query)) ||
      (rec.email && rec.email.toLowerCase().includes(query)) ||
      rec.id.toLowerCase().includes(query);

    const matchesRisk = filterRisk === 'ALL' || rec.riskLevel === filterRisk;
    return matchesSearch && matchesRisk;
  });

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobsentry_scan_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatSalary = (salary: string | null | undefined) => {
    if (!salary) return '—';
    const trimmed = salary.trim();
    return /^[\$\₹\€\£\¥\A\C]/i.test(trimmed) ? trimmed : `$${trimmed}`;
  };

  const formatDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return (
      date.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }) +
      ' · ' +
      date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  };

  const renderRiskBadge = (level: RiskLevel) => {
    switch (level) {
      case 'High':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-900 border border-rose-300 text-[11px] font-semibold">
            <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
            <span>High Risk</span>
          </span>
        );
      case 'Medium':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-950 border border-amber-300 text-[11px] font-semibold">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
            <span>Medium Risk</span>
          </span>
        );
      case 'Low':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-300 text-[11px] font-semibold">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
            <span>Low Risk</span>
          </span>
        );
    }
  };

  return (
    <section
      id="history"
      aria-labelledby="history-heading"
      className="n3-section-anchor py-14 sm:py-16 border-t border-[#d9d6d0]"
    >
      <div className="n3-frame mx-auto max-w-6xl">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#63605b]">
              06 · Persistent Log
            </p>
            <h2
              id="history-heading"
              className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
            >
              Audit History &amp; Previous Scans
            </h2>
            <p className="text-sm text-[#63605b] mt-1">
              Every analyzed job posting is logged with extracted risk signals and score history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportJSON}
              disabled={records.length === 0}
              aria-label="Download scan history as JSON"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-white px-4 text-xs font-medium text-[#171717] hover:bg-[#f2f0ea] transition-colors disabled:opacity-45 cursor-pointer"
            >
              <Download className="size-3.5 text-[#63605b]" aria-hidden />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Clear all stored scan history entries?')) {
                  onClearHistory();
                }
              }}
              disabled={records.length === 0}
              aria-label="Clear all scan history entries"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-white px-4 text-xs font-medium text-[#171717] hover:bg-rose-50 hover:text-rose-900 hover:border-rose-300 transition-colors disabled:opacity-45 cursor-pointer"
            >
              <Trash2 className="size-3.5" aria-hidden />
              <span>Clear History</span>
            </button>
          </div>
        </div>

        {/* Semantic Search & Filter Controls */}
        <search
          aria-label="Filter scan history"
          className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5"
        >
          <div className="relative w-full sm:w-80">
            <Search
              className="size-4 text-[#63605b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden
            />
            <input
              id="history-search"
              name="historySearch"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search company, email, notes..."
              aria-label="Filter scan history by company, email, or keywords"
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-full border border-[#d9d6d0] bg-white text-[1rem] sm:text-sm text-[#171717] placeholder:text-[#63605b]/75"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex size-8 items-center justify-center rounded-full text-[#63605b] hover:text-[#171717] cursor-pointer"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
            <span className="text-xs font-medium text-[#63605b] shrink-0">Risk Filter:</span>
            <div className="inline-flex items-center p-1 rounded-full border border-[#d9d6d0] bg-white">
              {['ALL', 'High', 'Medium', 'Low'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFilterRisk(lvl)}
                  aria-pressed={filterRisk === lvl}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    filterRisk === lvl
                      ? 'bg-[#171717] text-white'
                      : 'text-[#63605b] hover:text-[#171717]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </search>

        {/* Desktop Data Table */}
        <div className="hidden md:block n3-paper-card rounded-[22px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#171717]">
              <caption className="sr-only">
                Previously analyzed job postings and risk outcomes
              </caption>
              <thead className="bg-[#f2f0ea] text-[#63605b] uppercase tracking-wider text-[11px] font-mono border-b border-[#d9d6d0]">
                <tr>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Scanned</th>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Company &amp; Posting</th>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Recruiter Email</th>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Pay</th>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Risk Level</th>
                  <th scope="col" className="px-3.5 py-3.5 font-semibold whitespace-nowrap">Score</th>
                  <th scope="col" className="px-3.5 py-3.5 text-right font-semibold whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d9d6d0]/70">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-[#63605b]">
                      <div className="max-w-sm mx-auto space-y-3">
                        <Sparkles className="size-6 text-[#c94a06] mx-auto" aria-hidden />
                        <p className="font-semibold text-[#171717] text-sm">
                          No job postings analyzed yet
                        </p>
                        <p className="text-xs text-[#63605b]">
                          Paste a job description above or pick an example scenario to generate your first audit entry.
                        </p>
                        <a
                          href="#scanner"
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#171717] px-5 text-xs font-semibold text-white"
                        >
                          Scan First Job
                        </a>
                      </div>
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#63605b]">
                      <div className="max-w-sm mx-auto space-y-2.5">
                        <p className="font-semibold text-[#171717] text-sm">
                          No scans match your search filter
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchTerm('');
                            setFilterRisk('ALL');
                          }}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-[#f8f7f3] px-4 text-xs font-semibold text-[#171717] hover:bg-[#f2f0ea] cursor-pointer"
                        >
                          <RotateCcw className="size-3.5" aria-hidden />
                          <span>Clear Filters</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#f8f7f3] transition-colors">
                      <td className="px-3.5 py-3.5 whitespace-nowrap font-mono text-[11px] text-[#63605b] tabular-nums">
                        {formatDateTime(rec.createdAt)}
                      </td>
                      <td className="px-3.5 py-3.5">
                        <div className="max-w-[230px]">
                          <div
                            className="truncate font-semibold text-[#171717]"
                            title={rec.company || undefined}
                          >
                            {rec.company || (
                              <span className="text-[#63605b] font-normal italic">Undisclosed Company</span>
                            )}
                          </div>
                          <div
                            className="truncate text-[11px] text-[#63605b] mt-0.5"
                            title={rec.jobText}
                          >
                            {rec.jobText}
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 font-mono text-[11px]">
                        <div className="max-w-[185px] truncate" title={rec.email || undefined}>
                          {rec.email || <span className="text-[#63605b] font-sans italic">None</span>}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap font-mono tabular-nums">
                        {formatSalary(rec.salary)}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        {renderRiskBadge(rec.riskLevel)}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap font-mono font-bold tabular-nums">
                        {rec.score}
                      </td>
                      <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                        <button
                          ref={(el) => {
                            triggerButtonRefs.current[rec.id] = el;
                          }}
                          type="button"
                          onClick={() => handleOpenDialog(rec)}
                          aria-label={`Inspect full assessment details for scan ${rec.id}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#d9d6d0] bg-white px-3.5 text-xs font-medium text-[#171717] hover:bg-[#f2f0ea] transition-colors cursor-pointer"
                        >
                          <Eye className="size-3.5 text-[#63605b]" aria-hidden />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-3">
          {records.length === 0 ? (
            <div className="n3-paper-card p-8 rounded-2xl text-center space-y-3">
              <Sparkles className="size-6 text-[#c94a06] mx-auto" aria-hidden />
              <p className="font-semibold text-[#171717] text-sm">
                No job postings analyzed yet
              </p>
              <a
                href="#scanner"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#171717] px-5 text-xs font-semibold text-white"
              >
                Scan First Job
              </a>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="n3-paper-card p-6 rounded-2xl text-center space-y-3">
              <p className="font-semibold text-[#171717] text-sm">
                No scans match your search filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterRisk('ALL');
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9d6d0] px-4 text-xs font-semibold text-[#171717]"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                <span>Reset Filters</span>
              </button>
            </div>
          ) : (
            filteredRecords.map((rec) => (
              <article
                key={rec.id}
                className="n3-paper-card p-4 rounded-2xl space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  {renderRiskBadge(rec.riskLevel)}
                  <span className="font-mono text-xs font-bold tabular-nums text-[#171717]">
                    Score: {rec.score}
                  </span>
                </div>

                <div>
                  <h3 className="font-semibold text-sm text-[#171717]">
                    {rec.company || 'Undisclosed Company'}
                  </h3>
                  <div className="text-[11px] font-mono text-[#63605b] flex items-center gap-1 mt-0.5 tabular-nums">
                    <Calendar className="size-3 shrink-0" aria-hidden />
                    <span>{formatDateTime(rec.createdAt)}</span>
                  </div>
                </div>

                <p className="text-xs text-[#63605b] line-clamp-2 leading-relaxed">
                  {rec.jobText}
                </p>

                <div className="pt-2.5 border-t border-[#d9d6d0] flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#63605b] truncate text-[11px]">
                    {rec.salary ? formatSalary(rec.salary) : rec.email || 'No email'}
                  </span>
                  <button
                    ref={(el) => {
                      triggerButtonRefs.current[rec.id] = el;
                    }}
                    type="button"
                    onClick={() => handleOpenDialog(rec)}
                    aria-label={`View details for scan ${rec.id}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#171717] px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Eye className="size-3.5" aria-hidden />
                    <span>Inspect</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Native Top-Layer Accessible Dialog */}
        <dialog
          ref={dialogRef}
          aria-labelledby="history-dialog-title"
          onClose={handleCloseDialog}
          onClick={(e) => {
            if (e.target === dialogRef.current) {
              handleCloseDialog();
            }
          }}
          {...({ closedby: 'any' } as Record<string, string>)}
          className="n3-dialog"
        >
          {activeRecord && (
            <div className="p-5 sm:p-7 space-y-5">
              <div className="flex items-start justify-between pb-4 border-b border-[#d9d6d0] gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 mb-2">
                    {renderRiskBadge(activeRecord.riskLevel)}
                    <span className="font-mono text-xs font-bold tabular-nums text-[#171717]">
                      Score: {activeRecord.score}
                    </span>
                  </div>
                  <h3 id="history-dialog-title" className="text-lg font-semibold text-[#171717]">
                    Scan Report Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseDialog}
                  aria-label="Close scan report dialog"
                  className="inline-flex size-[44px] items-center justify-center rounded-full border border-[#d9d6d0] bg-[#f8f7f3] text-[#171717] hover:bg-[#f2f0ea] cursor-pointer"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 p-4 rounded-2xl bg-[#f8f7f3] border border-[#d9d6d0] text-xs">
                <div>
                  <span className="text-[#63605b] block text-[10px] uppercase font-mono">
                    Company
                  </span>
                  <strong className="text-[#171717] font-semibold">
                    {activeRecord.company || 'Not provided'}
                  </strong>
                </div>
                <div className="sm:col-span-2 lg:col-span-2 min-w-0">
                  <span className="text-[#63605b] block text-[10px] uppercase font-mono">
                    Recruiter Email
                  </span>
                  <strong className="text-[#171717] font-mono break-words block">
                    {activeRecord.email || 'None'}
                  </strong>
                </div>
                <div>
                  <span className="text-[#63605b] block text-[10px] uppercase font-mono">
                    Compensation · Date
                  </span>
                  <strong className="text-[#171717] font-mono tabular-nums block">
                    {formatSalary(activeRecord.salary)} ·{' '}
                    {new Date(activeRecord.createdAt).toLocaleDateString()}
                  </strong>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#171717] block mb-1.5">
                  Submitted Job Description
                </span>
                <div className="p-4 rounded-2xl bg-[#f2f0ea] border border-[#d9d6d0] text-[#171717] whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-56 overflow-y-auto">
                  {activeRecord.jobText}
                </div>
              </div>

              {activeRecord.redFlags && activeRecord.redFlags.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-[#171717] block mb-1.5">
                    Flagged Concerns ({activeRecord.redFlags.length})
                  </span>
                  <ul className="space-y-1.5 text-xs text-[#171717] list-disc list-inside">
                    {activeRecord.redFlags.map((flag, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-[#d9d6d0] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-[11px] text-[#63605b] font-mono order-2 sm:order-1">
                  Recorded on {formatDateTime(activeRecord.createdAt)}
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto order-1 sm:order-2">
                  <button
                    type="button"
                    onClick={handleCloseDialog}
                    className="w-full sm:w-auto min-h-[44px] px-5 rounded-full border border-[#d9d6d0] bg-white text-xs font-semibold text-[#171717] hover:bg-[#f2f0ea] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectRecord(activeRecord);
                      handleCloseDialog();
                    }}
                    className="w-full sm:w-auto min-h-[44px] px-5 rounded-full bg-[#ff7a2f] text-xs font-semibold text-[#171717] cursor-pointer whitespace-nowrap"
                  >
                    Load into Scanner
                  </button>
                </div>
              </div>
            </div>
          )}
        </dialog>
      </div>
    </section>
  );
};
