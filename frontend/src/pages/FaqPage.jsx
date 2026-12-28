import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const FAQ_ITEMS = [
  {
    question: 'Which subjects currently have problems on CodeArena?',
    answer:
      'CodeArena includes 11 active subjects covering DSA, Java, C, C++, Python, JavaScript, HTML, CSS, DBMS, Operating Systems, and Computer Networks—alongside topic-wise MCQs and practical frontend exercises. Availability of interactive SQL execution depends on whether the isolated SQL sandbox is enabled.',
  },
  {
    question: 'How do HTML, CSS, and DBMS/SQL challenges work?',
    answer:
      'Console coding problems run in Java, C, C++, Python, and JavaScript via the configured sandbox judge. HTML and CSS practical exercises provide a sandboxed live preview and acceptance checklist, while DBMS includes SQL practice challenges whose live execution stays disabled until the isolated SQL sandbox is enabled.',
  },
  {
    question: 'What is the difference between Run Code and Submit Solution?',
    answer:
      'Run Code tests your program against the visible sample cases only and never affects your submission history or XP. Submit Solution checks your code against all sample and hidden test cases, saves your attempt, and awards XP on your first Accepted solution.',
  },
  {
    question: 'How much XP do I earn per problem?',
    answer:
      'Easy problems award 10 XP, Medium problems award 20 XP, and Hard problems award 35 XP. Re-submitting a problem you already solved updates your history without awarding duplicate XP.',
  },
  {
    question: 'Why might code execution show "Code Runner Unavailable"?',
    answer:
      'Live code checking may be temporarily turned off or busy due to high traffic. Failed checks never penalize your XP or save false attempts—please wait a few minutes and try again.',
  },
  {
    question: 'Can I reset my password if I forget it?',
    answer:
      'Yes. Select "Forgot password?" on the Sign In page to request a 6-digit email verification code (OTP). If email delivery is temporarily disabled on the deployment, see our Contact page for maintainer support options.',
  },
];

export default function FaqPage() {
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
          Student Guide
        </p>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-4xl">
          Help &amp; Frequently Asked Questions
        </h1>
      </div>

      <div className="divide-y divide-[#E6E0D6] overflow-hidden rounded-xl border border-[#E6E0D6] bg-white">
        {FAQ_ITEMS.map((item) => (
          <section key={item.question} className="p-6">
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#18181B]">
              {item.question}
            </h2>
            <p className="mt-2 font-sans text-[14.5px] leading-[1.7] text-[#44403C]">
              {item.answer}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
