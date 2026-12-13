import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Mail, Wrench } from 'lucide-react';

export default function ContactPage() {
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
          Support &amp; Feedback
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl">
          Contact CodeArena
        </h1>
        <p className="text-sm text-[#20283D]/75">
          Need help with an account, found a problem bug, or want to report an issue?
          Review the project contact details below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border border-[#D9D5CB] bg-white p-6">
          <Mail className="h-5 w-5 text-[#4059C7]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-xl font-semibold text-[#20283D]">
            Maintainer Email
          </h2>
          <p className="mt-2 font-mono text-xs text-[#4059C7]">
            <a
              href="mailto:aryansingh12706@gmail.com"
              className="underline hover:text-[#20283D]"
            >
              aryansingh12706@gmail.com
            </a>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#20283D]/75">
            Contact the project maintainer directly for account deactivation requests or
            project inquiries.
          </p>
        </div>

        <div className="border border-[#D9D5CB] bg-white p-6">
          <Wrench className="h-5 w-5 text-[#D8785B]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-xl font-semibold text-[#20283D]">
            Issue Tracking
          </h2>
          <p className="mt-2 font-mono text-xs text-[#20283D]">
            [GitHub Issues / Repository URL Placeholder]
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#20283D]/75">
            Include the problem slug, selected language, and error message when reporting
            test-case or workspace bugs.
          </p>
        </div>
      </div>

      <div className="border border-[#D9D5CB] bg-white p-6 text-xs leading-relaxed text-[#20283D]/80">
        <div className="flex items-center gap-2 font-semibold text-[#20283D]">
          <BookOpen className="h-4 w-4 text-[#4059C7]" aria-hidden="true" />
          <span>Note on Password Recovery</span>
        </div>
        <p className="mt-2">
          Automated email password recovery is not currently enabled on this zero-budget
          build. If you lose access to a test account, please contact the maintainer listed
          above or register a fresh student account on{' '}
          <Link to="/auth?mode=signup" className="font-semibold text-[#4059C7] underline">
            Create Account
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
