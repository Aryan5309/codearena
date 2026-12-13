import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3 border-b border-[#D9D5CB] pb-6">
        <Link
          to="/"
          className="inline-flex min-h-[38px] items-center gap-2 border border-[#D9D5CB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#20283D] hover:border-[#4059C7] hover:text-[#4059C7]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to CodeArena</span>
        </Link>

        <p className="pt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#D8785B]">
          Usage Guidelines
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl">
          Terms of Service
        </h1>
        <p className="text-xs text-[#20283D]/70">
          Educational prototype operated by [Project Owner / Institution Placeholder].
        </p>
      </div>

      <div className="space-y-6 border border-[#D9D5CB] bg-white p-6 text-sm leading-relaxed text-[#20283D]/85">
        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            1. Educational Purpose
          </h2>
          <p>
            CodeArena is provided as a free educational platform for practicing
            programming concepts and computer science problems. By registering an account,
            you agree to use the platform respectfully for learning and fair practice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            2. Acceptable Code &amp; Rate Limits
          </h2>
          <p>
            You must not submit malicious code intended to probe, bypass, overload, or
            disrupt CodeArena&apos;s backend or its third-party execution provider
            (OnlineCompiler.io). Automated scraping, credential brute-forcing, or
            circumventing rate limits may result in account deactivation.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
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
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            4. Contact
          </h2>
          <p>
            Questions regarding these terms may be sent to{' '}
            <a
              href="mailto:aryansingh12706@gmail.com"
              className="font-mono text-xs text-[#4059C7] underline hover:text-[#20283D]"
            >
              aryansingh12706@gmail.com
            </a>{' '}
            (Location/Jurisdiction: [Owner Jurisdiction Placeholder]).
          </p>
        </section>
      </div>
    </div>
  );
}
