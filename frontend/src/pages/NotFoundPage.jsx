import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E6E0D6] bg-white text-[#D95D24]">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="eyebrow-label mt-5 text-[#D95D24]">Error 404</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-[#18181B]">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#57534E]">
        The page you&apos;re looking for doesn&apos;t exist or may have moved. Head back to the subject catalogue to continue practicing.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/home"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C2410C]"
        >
          <span>Browse Subjects</span>
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-5 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Go Home</span>
        </Link>
      </div>
    </div>
  );
}
