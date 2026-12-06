import React, { CSSProperties, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroAndForm } from './components/HeroAndForm';
import { ResultCard } from './components/ResultCard';
import { ResearchDashboard } from './components/ResearchDashboard';
import { HowItWorks } from './components/HowItWorks';
import { CommonScams } from './components/CommonScams';
import { ScamHelpline } from './components/ScamHelpline';
import { HistoryTable } from './components/HistoryTable';
import { Disclaimer } from './components/Disclaimer';
import { BLOCK_CSS } from './components/ui/syntra-hero';
import {
  AppStage,
  JobAuditRecord,
  JobCheckInput,
  JobCheckOutput,
} from '../shared/contracts';
import {
  analyzeJobStreamAPI,
  clearHistoryAPI,
  createInitialPipelineState,
  fetchHistoryAPI,
  ScanPipelineState,
  validateClientInput,
} from './services/api';

const HERO_MOTION_VARS = {
  '--n3-float': 10,
  '--n3-float-seconds': '6.5s',
} as CSSProperties;

export const App: React.FC = () => {
  const [stage, setStage] = useState<AppStage>('production');
  const [simulateOffline, setSimulateOffline] = useState(false);

  const [formData, setFormData] = useState<JobCheckInput>({
    jobText: '',
    email: '',
    company: '',
    salary: '',
    stage: 'production',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});

  const [result, setResult] = useState<JobCheckOutput | null>(null);
  const [lastSavedRecord, setLastSavedRecord] = useState<JobAuditRecord | null>(null);
  const [historyRecords, setHistoryRecords] = useState<JobAuditRecord[]>([]);
  const [pipeline, setPipeline] = useState<ScanPipelineState>(createInitialPipelineState);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    const records = await fetchHistoryAPI();
    setHistoryRecords(records);
  };

  const handleClearForm = () => {
    setFormData({
      jobText: '',
      email: '',
      company: '',
      salary: '',
      stage,
    });
    setFieldErrors({});
    setErrorMessage(null);
    setPipeline(createInitialPipelineState());
  };

  const handleAnalyze = async () => {
    setErrorMessage(null);
    setFieldErrors({});

    const validation = validateClientInput(formData);
    if (!validation.isValid) {
      if (validation.field) {
        setFieldErrors({ [validation.field]: validation.error || 'Invalid parameter' });
      }
      setErrorMessage(validation.error || 'Please review your input values.');
      return;
    }

    setIsLoading(true);

    try {
      const outcome = await analyzeJobStreamAPI(
        formData,
        {
          simulateOffline,
          stage,
        },
        setPipeline
      );

      setResult(outcome.output);
      setLastSavedRecord(outcome.record);

      await loadHistory();

      setTimeout(() => {
        const resultEl = document.getElementById('result-section');
        if (resultEl) {
          resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 100);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    await clearHistoryAPI();
    setHistoryRecords([]);
  };

  const handleSelectRecord = (record: JobAuditRecord) => {
    setFormData({
      jobText: record.jobText,
      email: record.email || '',
      company: record.company || '',
      salary: record.salary || '',
      stage: record.stage,
    });
    setResult({
      riskLevel: record.riskLevel,
      risk_level: record.riskLevel,
      score: record.score,
      redFlags: record.redFlags,
      red_flags: record.redFlags,
      advice: record.advice,
      modelType: 'deterministic-nlp-rules',
      stage: record.stage,
      evaluatedAt: record.createdAt,
    });
    setLastSavedRecord(record);

    const scannerEl = document.getElementById('scanner');
    if (scannerEl) {
      scannerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <style>{BLOCK_CSS}</style>
      <div
        style={HERO_MOTION_VARS}
        className="n3-root n3-bg min-h-dvh flex flex-col font-(family-name:--font-n3-sans) text-[#171717] antialiased"
      >
        <a href="#scanner" className="skip-link">
          Skip to job scanner
        </a>

        <Navbar
          stage={stage}
          setStage={(s) => {
            setStage(s);
            setFormData((prev) => ({ ...prev, stage: s }));
          }}
          simulateOffline={simulateOffline}
          setSimulateOffline={setSimulateOffline}
        />

        <main id="main-content" className="flex-1">
          <HeroAndForm
            formData={formData}
            setFormData={setFormData}
            onAnalyze={handleAnalyze}
            isLoading={isLoading}
            errorMessage={errorMessage}
            fieldErrors={fieldErrors}
            onClear={handleClearForm}
            pipeline={pipeline}
          />

          <ResultCard result={result} lastRecord={lastSavedRecord} />

          <ResearchDashboard />

          <HowItWorks />

          <CommonScams />

          <ScamHelpline />

          <HistoryTable
            records={historyRecords}
            onClearHistory={handleClearHistory}
            onSelectRecord={handleSelectRecord}
          />
        </main>

        <Disclaimer />
      </div>
    </>
  );
};
