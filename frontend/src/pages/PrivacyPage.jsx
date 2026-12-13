import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

export default function PrivacyPage() {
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
          Transparency Notice
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="text-xs text-[#20283D]/70">
          Student educational project maintained by [Project Owner / Maintainer Name Placeholder].
        </p>
      </div>

      <div className="space-y-6 border border-[#D9D5CB] bg-white p-6 text-sm leading-relaxed text-[#20283D]/85">
        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            1. Information We Collect and Store
          </h2>
          <p>
            When you create a student account, CodeArena stores your full name, username,
            email address, a BCrypt-hashed password (never plain text), problem
            submission history (selected language, source code, execution verdicts, timing,
            and memory telemetry), solved-problem records, and cumulative XP in our
            database (TiDB Cloud).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            2. Public Leaderboard Visibility
          </h2>
          <p>
            Active student accounts appear on the public leaderboard with full name,
            username, solved count, and total XP. Email addresses, password hashes, and
            submitted source code are not displayed publicly.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            3. Third-Party Code Execution Provider
          </h2>
          <div className="border-l-[3px] border-[#D8785B] bg-[#FAF7F2] p-4 text-xs leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-[#20283D]">
              <ShieldAlert className="h-4 w-4 text-[#D8785B]" aria-hidden="true" />
              <span>Important Sandbox Disclosure</span>
            </div>
            <p className="mt-1.5 text-[#20283D]/80">
              When live code execution is enabled, code you submit through Run Code or
              Submit Solution (together with test inputs and outputs) is transmitted by our
              Spring Boot backend to our third-party sandbox provider,{' '}
              <strong>OnlineCompiler.io</strong> (Judge0-compatible API), for compilation
              and isolated execution. Do not include personal secrets, credentials, or
              confidential information inside submitted code. CodeArena cannot guarantee
              that submitted code or execution metadata is never logged or temporarily
              retained by third-party sandbox or hosting providers.
            </p>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            4. Browser Storage &amp; Authentication Tokens
          </h2>
          <p>
            CodeArena stores your JSON Web Token (JWT) in{' '}
            <code className="bg-[#F2EFE7] px-1 py-0.5 font-mono text-xs">
              sessionStorage
            </code>{' '}
            by default, or{' '}
            <code className="bg-[#F2EFE7] px-1 py-0.5 font-mono text-xs">
              localStorage
            </code>{' '}
            if you select &ldquo;Remember me for 30 days&rdquo;. Signing out clears stored
            tokens from your browser.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#20283D]">
            5. Account Deletion &amp; Data Requests
          </h2>
          <p>
            Self-service account deletion and automated data-export tools are not yet
            implemented in this version. To request account deactivation or manual data
            removal, contact the project maintainer at{' '}
            <a
              href="mailto:aryansingh12706@gmail.com"
              className="font-mono text-xs text-[#4059C7] underline hover:text-[#20283D]"
            >
              aryansingh12706@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
