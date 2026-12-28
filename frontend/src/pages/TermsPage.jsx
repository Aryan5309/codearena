import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';

export default function TermsPage() {
  const { maintainerEmail, maintainerName, governingJurisdiction } = SITE_CONFIG;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3 border-b border-[#E6E0D6] pb-6">
        <Link
          to="/"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to CodeArena</span>
        </Link>

        <p className="pt-2 eyebrow-label text-[#D95D24]">
          Usage Guidelines
        </p>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-4xl">
          Terms of Service
        </h1>
        <p className="font-sans text-[13px] text-[#57534E]">
          {maintainerName
            ? `Educational coding practice platform operated by ${maintainerName}.`
            : 'Educational coding practice platform operated by [Project Owner / Institution — Owner Input Required].'}
        </p>
      </div>

      <div className="space-y-6 rounded-xl border border-[#E6E0D6] bg-white p-6 font-sans text-[14.5px] leading-[1.7] text-[#44403C]">
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            1. Educational Purpose
          </h2>
          <p>
            CodeArena is provided as a free educational platform for practicing
            programming concepts and computer science problems. By registering an account,
            you agree to use the platform respectfully for learning and fair practice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            2. Acceptable Code &amp; Rate Limits
          </h2>
          <p>
            You must not submit malicious code intended to probe, bypass, overload, or
            disrupt CodeArena&apos;s backend or its third-party execution providers
            (OnlineCompiler.io / OneCompiler). Automated scraping, credential brute-forcing, or
            circumventing rate limits may result in account deactivation.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            3. Best-Effort Availability (No SLA)
          </h2>
          <p>
            CodeArena runs on free-tier cloud infrastructure and external sandbox APIs.
            Continuous uptime, uninterrupted execution availability, or preservation of
            historical showcase data cannot be guaranteed. Features marked &ldquo;Coming
            Soon&rdquo; may evolve or change without prior notice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            4. Contact
          </h2>
          <p>
            Questions regarding these terms may be sent to{' '}
            <a
              href={`mailto:${maintainerEmail}`}
              className="font-mono text-xs font-medium text-[#D95D24] underline underline-offset-4 hover:text-[#18181B]"
            >
              {maintainerEmail}
            </a>{' '}
            (Governing Jurisdiction:{' '}
            {governingJurisdiction || '[Owner Jurisdiction — Owner Input Required]'}).
          </p>
        </section>
      </div>
    </div>
  );
}
