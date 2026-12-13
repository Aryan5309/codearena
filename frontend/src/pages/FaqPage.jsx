import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const FAQ_ITEMS = [
  {
    question: 'Why do only DSA and Java currently have problems?',
    answer:
      'CodeArena launches with 10 curated challenges across DSA (5) and Java (5), each backed by sample and hidden test cases. The other 9 subjects remain visible on the roadmap and are marked Coming Soon until verified challenge sets or specialized evaluators are completed.',
  },
  {
    question: 'Why are HTML, CSS, DBMS, OS, and Computer Networks marked Coming Soon?',
    answer:
      'Our current execution sandbox evaluates console stdin/stdout programs (C, C++, Java, Python, JavaScript). HTML/CSS require DOM rendering checks and DBMS requires isolated SQL query evaluation, so we intentionally avoid routing them through a console judge.',
  },
  {
    question: 'What is the difference between Run Code and Submit Solution?',
    answer:
      'Run Code tests your program against visible sample test cases only and never writes to your submission history or awards XP. Submit Solution checks all sample and hidden test cases, saves the submission verdict, and awards XP if it is your first Accepted solution for that problem.',
  },
  {
    question: 'How much XP do I earn per problem?',
    answer:
      'Easy problems award 10 XP, Medium problems award 20 XP, and Hard problems award 30 XP. Re-submitting an already solved problem updates your history cleanly but awards 0 additional XP.',
  },
  {
    question: 'Why might code execution show "Sandbox Unavailable (HTTP 503)"?',
    answer:
      'Public code execution is disabled by default (JUDGE0_ENABLED=false) until live execution activation is enabled by the maintainer, or when the external execution sandbox temporarily rate-limits or times out. Failed sandbox calls never penalize your XP or record false submissions.',
  },
  {
    question: 'Can I reset my password if I forget it?',
    answer:
      'Automated email-based password reset is not yet enabled. See our Contact page for maintainer support options.',
  },
];

export default function FaqPage() {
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
          Student Guide
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl">
          Help &amp; Frequently Asked Questions
        </h1>
      </div>

      <div className="divide-y divide-[#D9D5CB] border border-[#D9D5CB] bg-white">
        {FAQ_ITEMS.map((item) => (
          <section key={item.question} className="p-6">
            <h2 className="font-serif text-lg font-semibold text-[#20283D]">
              {item.question}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#20283D]/80">
              {item.answer}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
