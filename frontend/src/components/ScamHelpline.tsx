import React from 'react';
import { ArrowUpRight, Globe, PhoneCall } from 'lucide-react';

const DAMAGE_STEPS = [
  {
    step: '1. Freeze Bank Channels',
    body: 'Call your bank fraud desk immediately to freeze compromised UPI handles, debit cards, and net-banking access.',
  },
  {
    step: '2. Preserve Unedited Evidence',
    body: 'Capture full screenshots of recruiter threads, UPI/bank UTR reference IDs, emails, and wallet addresses.',
  },
  {
    step: '3. Report on cybercrime.gov.in',
    body: 'Submit the incident narrative and UTR receipts to obtain a formal National Cyber Crime acknowledgment ID.',
  },
  {
    step: '4. Protect Identity Documents',
    body: 'If Aadhaar, PAN, or passport copies were shared, document the exposure to guard against unauthorized credit activity.',
  },
] as const;

export const ScamHelpline: React.FC = () => {
  return (
    <section
      id="helpline"
      aria-labelledby="helpline-heading"
      className="n3-section-anchor py-14 sm:py-16 border-t border-[#d9d6d0]"
    >
      <div className="n3-frame mx-auto max-w-6xl">
        <div className="rounded-[26px] bg-[#171717] text-[#f8f7f3] p-6 sm:p-10 shadow-[0_24px_60px_-28px_rgba(23,23,23,0.45)] border border-[#2c2a27]">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#ff7a2f] mb-2">
            05 · Incident Response & Reporting
          </p>

          <h2
            id="helpline-heading"
            className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-white mb-2.5"
          >
            What to Do If You Have Already Transferred Money
          </h2>
          <p className="text-sm text-[#c7c3ba] max-w-2xl mb-8 leading-relaxed">
            Act immediately during the inter-bank reporting window so beneficiary accounts can be flagged before funds are withdrawn.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            <div className="rounded-2xl border border-[#34312d] bg-[#22211e] p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-2 text-[#ff7a2f] text-xs font-mono uppercase tracking-wider">
                <PhoneCall className="size-4" aria-hidden />
                <span>National Cyber Crime Helpline (India)</span>
              </div>
              <a
                href="tel:1930"
                className="inline-flex min-h-[44px] items-center text-3xl sm:text-4xl font-bold font-mono tracking-tight text-white hover:text-[#ff7a2f] transition-colors"
              >
                1930
              </a>
              <p className="text-xs sm:text-sm text-[#c7c3ba] leading-relaxed mt-2">
                Dial <strong className="text-white">1930</strong> immediately after any fraudulent payment so transaction holds can be initiated quickly.
              </p>
            </div>

            <div className="rounded-2xl border border-[#34312d] bg-[#22211e] p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-2 text-[#ff7a2f] text-xs font-mono uppercase tracking-wider">
                <Globe className="size-4" aria-hidden />
                <span>Official Reporting Portal</span>
              </div>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xl sm:text-2xl font-bold font-mono tracking-tight text-white hover:text-[#ff7a2f] transition-colors"
              >
                <span>cybercrime.gov.in</span>
                <ArrowUpRight className="size-5 shrink-0" aria-hidden />
              </a>
              <p className="text-xs sm:text-sm text-[#c7c3ba] leading-relaxed mt-2">
                Log transaction UTR numbers, suspect phone numbers, and chat screenshots for official cyber-cell tracking.
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-[#34312d]">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#f8f7f3] mb-4">
              Immediate Damage Control Checklist
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {DAMAGE_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#34312d] bg-[#1c1b19] p-4 text-xs sm:text-sm text-[#c7c3ba] leading-relaxed"
                >
                  <strong className="block text-white font-semibold mb-1">
                    {item.step}
                  </strong>
                  {item.body}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
