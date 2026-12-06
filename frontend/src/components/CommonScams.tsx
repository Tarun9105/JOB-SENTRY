import React from 'react';

const SCAM_PATTERNS = [
  {
    category: 'Financial Extortion',
    title: 'Upfront Registration & Training Fees',
    summary:
      'Suspicious postings request payment for documentation, background verification, laptops, or onboarding before work begins.',
    rule: 'Treat upfront payment requests as a high-risk signal and verify independently.',
  },
  {
    category: 'Banking / Money Mule',
    title: 'Fake Cheque & Equipment Overpayment',
    summary:
      'A posting asks an applicant to deposit a cheque and forward part of the cleared balance to a third-party equipment vendor.',
    rule: 'Never forward funds from a deposited cheque until your bank confirms final settlement.',
  },
  {
    category: 'Crypto / Click Farming',
    title: 'Telegram & WhatsApp "Task Rating" Schemes',
    summary:
      'Unsolicited messages promise unusually high daily pay for simple taps or reviews, then require wallet deposits to unlock withdrawals.',
    rule: 'Avoid recruiters routing interviews exclusively to encrypted chat or demanding recharge fees.',
  },
  {
    category: 'Identity Theft',
    title: 'Brand Impersonation & Lookalike Domains',
    summary:
      'Attackers mimic well-known employers while writing from free webmail addresses or newly registered lookalike domains.',
    rule: 'Confirm the vacancy on the official company careers page using contact channels you find yourself.',
  },
] as const;

export const CommonScams: React.FC = () => {
  return (
    <section
      id="common-scams"
      aria-labelledby="scams-heading"
      className="n3-section-anchor py-14 sm:py-16 border-t border-[#d9d6d0] bg-[#f2f0ea]/60"
    >
      <div className="n3-frame mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#63605b]">
              04 · Field Notes
            </p>
            <h2
              id="scams-heading"
              className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#171717]"
            >
              Common Employment Scam Patterns
            </h2>
          </div>
          <p className="text-sm text-[#63605b] max-w-md">
            Recurring fraud mechanics inspected by our ruleset. No single indicator proves fraud on its own.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {SCAM_PATTERNS.map((scam) => (
            <article
              key={scam.title}
              className="n3-paper-card rounded-[22px] p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c94a06] block mb-2">
                  {scam.category}
                </span>
                <h3 className="text-base sm:text-lg font-semibold text-[#171717] mb-2">
                  {scam.title}
                </h3>
                <p className="text-sm text-[#63605b] leading-relaxed">
                  {scam.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-[#d9d6d0] text-xs sm:text-sm text-[#171717] leading-relaxed">
                <span className="font-mono font-semibold text-[#171717] uppercase text-[11px] tracking-wider mr-2">
                  Defense:
                </span>
                {scam.rule}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
