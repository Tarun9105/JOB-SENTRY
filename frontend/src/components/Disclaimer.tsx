import React from 'react';

export const Disclaimer: React.FC = () => {
  return (
    <footer className="border-t border-[#d9d6d0] bg-[#f2f0ea] py-12 text-[#63605b]">
      <div className="n3-frame mx-auto max-w-6xl">
        <div className="rounded-2xl border border-[#d9d6d0] bg-white p-6 sm:p-8">
          <div className="space-y-2.5">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#171717]">
              Legal &amp; Advisory Notice
            </h2>
            <p className="text-base font-semibold text-[#171717]">
              &ldquo;This is an advisory risk indicator, not proof of fraud.&rdquo;
            </p>
            <p className="text-xs sm:text-sm text-[#63605b] leading-relaxed max-w-3xl">
              JobSentry combines rule-based posting checks, a scikit-learn TF-IDF model, and optional Gemini analysis. Its output is strictly advisory and does not constitute legal proof of fraud or legitimacy. Verify job offers independently with the named employer.
            </p>
            <div className="pt-3 mt-3 border-t border-[#d9d6d0] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#63605b]">
              <span>JobSentry Advisory System</span>
              <span>Emergency Helpline: 1930 · cybercrime.gov.in</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
