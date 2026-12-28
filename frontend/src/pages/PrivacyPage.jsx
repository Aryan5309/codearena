import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';

export default function PrivacyPage() {
  const { maintainerEmail, maintainerName } = SITE_CONFIG;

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
          Transparency Notice
        </p>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="font-sans text-[13px] text-[#57534E]">
          {maintainerName
            ? `Educational coding practice project maintained by ${maintainerName}.`
            : 'Educational coding practice project maintained by [Project Owner / Maintainer Name — Owner Input Required].'}
        </p>
      </div>

      <div className="space-y-6 rounded-xl border border-[#E6E0D6] bg-white p-6 font-sans text-[14.5px] leading-[1.7] text-[#44403C]">
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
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
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            2. Public Leaderboard Visibility
          </h2>
          <p>
            Active student accounts appear on the public leaderboard with full name,
            username, solved count, and total XP. Email addresses, password hashes, and
            submitted source code are not displayed publicly.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            3. Third-Party Code Execution Provider
          </h2>
          <div className="rounded-r-lg border-l-[3px] border-[#D95D24] bg-[#FAF7F2] p-4 text-[13.5px] leading-[1.65]">
            <div className="flex items-center gap-2 font-display font-semibold text-[#18181B]">
              <ShieldAlert className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
              <span>Important Sandbox Disclosure</span>
            </div>
            <p className="mt-1.5 text-[#44403C]">
              When live code execution is enabled, code you submit through Run Code or
              Submit Solution (together with test inputs and outputs) is transmitted by our
              Spring Boot backend to our configured third-party sandbox provider (
              <strong>OnlineCompiler.io</strong> or <strong>OneCompiler</strong>), for
              compilation and isolated execution. Do not include personal secrets, credentials,
              or confidential information inside submitted code. CodeArena cannot guarantee
              that submitted code or execution metadata is never logged or temporarily
              retained by third-party sandbox or hosting providers.
            </p>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            4. Browser Storage &amp; Authentication Tokens
          </h2>
          <p>
            CodeArena keeps your short-lived access JSON Web Token (JWT) strictly in{' '}
            <strong>frontend application memory</strong> while the page is open. Access JWTs
            are never stored in{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              localStorage
            </code>{' '}
            or{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              sessionStorage
            </code>
            .
          </p>
          <p>
            To keep you signed in across page reloads and browser restarts, the backend issues
            a rotating refresh token inside an{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              HttpOnly
            </code>{' '}
            cookie named{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              codearena_refresh_token
            </code>{' '}
            (scoped to <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">/api/auth</code>,
            transmitted with <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">Secure</code> and{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">SameSite=None</code>{' '}
            in HTTPS production, and stored hashed in our database).
          </p>
          <p>
            Your browser also stores a non-secret flag in{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              localStorage
            </code>{' '}
            under the key{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              codearena_session_hint
            </code>
            . This key holds only a simple presence indicator so tabs know whether to restore
            an existing session and coordinate sign-out; it contains no tokens, passwords, or
            personal information. Signing out clears the in-memory JWT, removes{' '}
            <code className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
              codearena_session_hint
            </code>
            , and revokes the server-side refresh session cookie.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            5. Account Deletion &amp; Data Requests
          </h2>
          <p>
            Self-service account deletion and automated data-export tools are not yet
            implemented in this version. To request account deactivation or manual data
            removal, contact the project maintainer at{' '}
            <a
              href={`mailto:${maintainerEmail}`}
              className="font-mono text-xs font-medium text-[#D95D24] underline underline-offset-4 hover:text-[#18181B]"
            >
              {maintainerEmail}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
