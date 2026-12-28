import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail, Send, Wrench } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { submitSupportMessage } from '../services/supportService';
import { SITE_CONFIG } from '../config/siteConfig';

const SUPPORT_EMAIL = 'codearenasupport53@gmail.com';

export default function ContactPage() {
  const { user } = useAuth();
  const { issuesUrl, repositoryUrl } = SITE_CONFIG;

  const [name, setName] = useState(() => user?.fullName || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot spam trap
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successData, setSuccessData] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage('');
    setSuccessData(null);
    setSubmitting(true);
    try {
      const res = await submitSupportMessage({ name, subject, message, website });
      setSuccessData({
        title: res?.title || 'Message Sent Successfully!',
        message:
          res?.message ||
          'Thank you for contacting CodeArena Support. Our team has received your message.',
      });
      setSubject('');
      setMessage('');
      setWebsite('');
    } catch (error) {
      setErrorMessage(
        error.message || 'Unable to send your message right now. Please try again later.',
      );
    } finally {
      setSubmitting(false);
    }
  };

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
          Contact Support
        </h1>
        <p className="font-sans text-[15px] leading-[1.68] text-[#44403C]">
          Need help with your account, reporting a bug, or requesting account review? Send a
          message directly to CodeArena Support.
        </p>
      </div>

      <section className="rounded-xl border border-[#E6E0D6] bg-white p-6 sm:p-7">
        {successData ? (
          <div
            role="status"
            className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center"
          >
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-700" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-emerald-950">
              {successData.title}
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-emerald-900">
              {successData.message}
            </p>
            <button
              type="button"
              onClick={() => setSuccessData(null)}
              className="mt-2 inline-flex min-h-[40px] items-center rounded-lg border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
            >
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Hidden honeypot field to deter bots */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="support-website">Website</label>
              <input
                id="support-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="support-name" className="block text-xs font-semibold text-[#18181B]">
                Name
              </label>
              <input
                id="support-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                required
                className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="support-subject" className="block text-xs font-semibold text-[#18181B]">
                Subject
              </label>
              <input
                id="support-subject"
                name="subject"
                type="text"
                maxLength={150}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="What is your problem related to?"
                required
                className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="support-message" className="block text-xs font-semibold text-[#18181B]">
                Message
              </label>
              <textarea
                id="support-message"
                name="message"
                rows={5}
                maxLength={4000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue in detail..."
                required
                className="mt-1.5 w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
              <p className="mt-1 text-right font-mono text-[11px] text-[#78716C]">
                {message.length} / 4000
              </p>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto sm:min-w-[160px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Send Now</span>
                </>
              )}
            </button>
          </form>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E6E0D6] bg-white p-5">
          <Mail className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
          <h2 className="mt-2.5 font-display text-lg font-semibold tracking-[-0.02em] text-[#18181B]">
            Support Email
          </h2>
          <p className="mt-1.5 font-mono text-xs font-medium text-[#D95D24]">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="break-all underline underline-offset-4 hover:text-[#18181B]"
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>

        <div className="rounded-xl border border-[#E6E0D6] bg-white p-5">
          <Wrench className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
          <h2 className="mt-2.5 font-display text-lg font-semibold tracking-[-0.02em] text-[#18181B]">
            Issue Tracking
          </h2>
          <p className="mt-1.5 font-mono text-xs font-medium text-[#D95D24]">
            <a
              href={issuesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all underline underline-offset-4 hover:text-[#18181B]"
            >
              {issuesUrl || repositoryUrl}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
