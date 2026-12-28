import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Mail, Wrench } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';

export default function ContactPage() {
  const { maintainerEmail, issuesUrl, repositoryUrl } = SITE_CONFIG;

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
          Support &amp; Feedback
        </p>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-4xl">
          Contact CodeArena
        </h1>
        <p className="font-sans text-[15px] leading-[1.68] text-[#44403C]">
          Need help with an account, found a problem bug, or want to report an issue?
          Review the project contact details below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E6E0D6] bg-white p-6">
          <Mail className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            Maintainer Email
          </h2>
          <p className="mt-2 font-mono text-xs font-medium text-[#D95D24]">
            <a
              href={`mailto:${maintainerEmail}`}
              className="underline underline-offset-4 hover:text-[#18181B]"
            >
              {maintainerEmail}
            </a>
          </p>
          <p className="mt-2 font-sans text-[13.5px] leading-[1.65] text-[#57534E]">
            Contact the project maintainer directly for account deactivation requests or
            project inquiries.
          </p>
        </div>

        <div className="rounded-xl border border-[#E6E0D6] bg-white p-6">
          <Wrench className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
            Issue Tracking
          </h2>
          <p className="mt-2 font-mono text-xs font-medium text-[#D95D24]">
            <a
              href={issuesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all underline underline-offset-4 hover:text-[#18181B]"
            >
              {issuesUrl || repositoryUrl}
            </a>
          </p>
          <p className="mt-2 font-sans text-[13.5px] leading-[1.65] text-[#57534E]">
            Include the problem slug, selected language, and error message when reporting
            test-case or workspace bugs.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#E6E0D6] bg-white p-6 font-sans text-[13.5px] leading-[1.68] text-[#44403C]">
        <div className="flex items-center gap-2 font-display font-semibold text-[#18181B]">
          <BookOpen className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <span>Note on Password Recovery</span>
        </div>
        <p className="mt-2">
          If you forget your password, use the{' '}
          <Link to="/auth?mode=forgot" className="font-semibold text-[#D95D24] underline underline-offset-4 hover:text-[#18181B]">
            Forgot Password
          </Link>{' '}
          flow to request a 6-digit verification code by email. If email delivery is temporarily
          unavailable on this server, contact the maintainer listed above for assistance or register a
          fresh student account on{' '}
          <Link to="/auth?mode=signup" className="font-semibold text-[#D95D24] underline underline-offset-4 hover:text-[#18181B]">
            Create Account
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
