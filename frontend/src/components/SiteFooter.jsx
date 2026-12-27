import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/siteConfig';

const FOOTER_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/contact', label: 'Contact' },
  { to: '/faq', label: 'FAQ / Help' },
];

export default function SiteFooter({ variant = 'default' }) {
  const isLanding = variant === 'landing';

  return (
    <footer
      className={[
        'border-t border-[#E6E0D6]',
        isLanding ? 'bg-[#F8F6F1] text-[#4A4A48]' : 'bg-[#FAF7F2] text-[#57534E]',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="font-display font-bold tracking-[-0.02em] text-[#18181B]">
            CodeArena
          </span>
          <span aria-hidden="true" className="text-[#D6CFC2]">
            ·
          </span>
          <span>
            Educational coding practice platform
            {SITE_CONFIG.maintainerName ? ` · ${SITE_CONFIG.maintainerName}` : ''}
          </span>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {FOOTER_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="inline-flex min-h-[36px] items-center text-xs font-medium text-[#57534E] transition-colors duration-200 hover:text-[#D95D24]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
