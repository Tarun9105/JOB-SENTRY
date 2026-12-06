import React from 'react';

const STEPS = [
  {
    num: '01',
    title: 'Submit Posting Details',
    desc: 'Paste the raw job description, recruiter email address, company name, and stated compensation into the scanner.',
  },
  {
    num: '02',
    title: 'Scan for Scam Patterns',
    desc: 'The hybrid engine inspects email domain legitimacy, upfront fee demands, private chat redirects, and salary anomalies.',
  },
  {
    num: '03',
    title: 'Review Advisory Outcome',
    desc: 'Receive an advisory risk rating, itemized red flags, and concrete verification steps before replying or sharing documents.',
  },
] as const;

export const HowItWorks: React.FC = () => {
  return (
    <section
      id="how-it-works"
      aria-labelledby="workflow-heading"
      className="n3-section-anchor py-14 sm:py-16 border-t border-[#d9d6d0]"
    >
      <div className="n3-frame mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#63605b]">
              03 · Verification Workflow
            </p>
            <h2
              id="workflow-heading"
              className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
            >
              How It Works in 3 Steps
            </h2>
          </div>
          <p className="text-sm text-[#63605b] max-w-md">
            A structured pre-check that surfaces verifiable warning signs before you transfer funds or identity records.
          </p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map((step) => (
            <li
              key={step.num}
              className="n3-paper-card rounded-[22px] p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#c94a06]">
                    STAGE {step.num}
                  </span>
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full bg-[#ff7a2f]"
                  />
                </div>
                <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#171717] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#63605b] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
