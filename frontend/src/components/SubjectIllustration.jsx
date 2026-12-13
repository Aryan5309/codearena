export default function SubjectIllustration({
  subjectId,
  primary = '#20283D',
  secondary = '#D8785B',
}) {
  const stone = '#D9D5CB';

  switch (subjectId) {
    case 'dsa':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <line x1="32" y1="10" x2="16" y2="26" stroke={stone} strokeWidth="1.5" />
          <line x1="32" y1="10" x2="48" y2="26" stroke={primary} strokeWidth="1.5" />
          <line x1="16" y1="26" x2="8" y2="40" stroke={stone} strokeWidth="1.4" />
          <line x1="16" y1="26" x2="24" y2="40" stroke={stone} strokeWidth="1.4" />
          <line x1="48" y1="26" x2="56" y2="40" stroke={secondary} strokeWidth="1.5" />
          <circle cx="32" cy="10" r="4.5" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" />
          <circle cx="16" cy="26" r="3.5" fill="#F2EFE7" stroke="#20283D" strokeWidth="1.4" />
          <circle cx="48" cy="26" r="3.5" fill="#FFFFFF" stroke={primary} strokeWidth="1.6" />
          <circle cx="8" cy="40" r="2.8" fill={stone} />
          <circle cx="24" cy="40" r="2.8" fill={stone} />
          <circle cx="56" cy="40" r="3.5" fill={secondary} />
        </svg>
      );
    case 'java':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <rect x="10" y="7" width="44" height="10" fill={primary} />
          <rect x="16" y="20" width="32" height="9" fill="#FFFFFF" stroke={primary} strokeWidth="1.4" />
          <rect x="22" y="32" width="20" height="8" fill={secondary} />
        </svg>
      );
    case 'c':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <rect x="6" y="14" width="16" height="20" fill="#F2EFE7" stroke={primary} strokeWidth="1.5" />
          <rect x="42" y="14" width="16" height="20" fill={secondary} fillOpacity="0.2" stroke={secondary} strokeWidth="1.5" />
          <circle cx="14" cy="24" r="2.5" fill={primary} />
          <path d="M16 24 H40" stroke={secondary} strokeWidth="1.6" strokeDasharray="3 2" />
          <polyline points="35,19 41,24 35,29" fill="none" stroke={secondary} strokeWidth="1.6" />
        </svg>
      );
    case 'cpp':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <polyline points="22,11 10,24 22,37" fill="none" stroke={secondary} strokeWidth="2" />
          <polyline points="42,11 54,24 42,37" fill="none" stroke={primary} strokeWidth="2" />
          <line x1="35" y1="9" x2="29" y2="39" stroke={primary} strokeWidth="1.8" />
        </svg>
      );
    case 'python':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <rect x="12" y="9" width="24" height="14" rx="4" fill={primary} fillOpacity="0.16" stroke={primary} strokeWidth="1.75" />
          <rect x="28" y="25" width="24" height="14" rx="4" fill="#F2EFE7" stroke={secondary} strokeWidth="1.75" />
          <circle cx="19" cy="16" r="2" fill={primary} />
          <circle cx="45" cy="32" r="2" fill={secondary} />
        </svg>
      );
    case 'html':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <rect x="8" y="8" width="48" height="32" fill="#FFFFFF" stroke={stone} strokeWidth="1.5" />
          <rect x="13" y="13" width="38" height="8" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.2" />
          <rect x="13" y="25" width="17" height="9" fill="#F2EFE7" stroke={secondary} strokeWidth="1.2" />
          <rect x="34" y="25" width="17" height="9" fill="#F2EFE7" stroke={secondary} strokeWidth="1.2" />
        </svg>
      );
    case 'css':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <polygon points="32,6 54,16 32,26 10,16" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.5" />
          <polygon points="32,16 54,26 32,36 10,26" fill="#FFFFFF" fillOpacity="0.85" stroke="#20283D" strokeWidth="1.2" />
          <polygon points="32,26 54,36 32,46 10,36" fill={stone} fillOpacity="0.7" stroke={stone} strokeWidth="1.2" />
        </svg>
      );
    case 'javascript':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <circle cx="32" cy="24" r="15" fill="none" stroke={stone} strokeWidth="1.6" />
          <path d="M32 9 A15 15 0 1 1 17 24" fill="none" stroke={primary} strokeWidth="2.1" />
          <polygon points="30,19 39,24 30,29" fill={secondary} />
        </svg>
      );
    case 'dbms':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <ellipse cx="32" cy="12" rx="18" ry="5" fill={primary} fillOpacity="0.18" stroke={primary} strokeWidth="1.5" />
          <path d="M14 12 V36 C14 39 22 41 32 41 C42 41 50 39 50 36 V12" fill="none" stroke="#20283D" strokeWidth="1.4" />
          <path d="M14 24 C14 27 22 29 32 29 C42 29 50 27 50 24" fill="none" stroke={secondary} strokeWidth="1.5" />
        </svg>
      );
    case 'os':
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <circle cx="32" cy="24" r="17" fill="none" stroke={stone} strokeWidth="1.4" strokeDasharray="4 3" />
          <circle cx="32" cy="24" r="11" fill="none" stroke={secondary} strokeWidth="1.5" />
          <circle cx="32" cy="24" r="5" fill={primary} />
        </svg>
      );
    case 'cn':
    default:
      return (
        <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
          <line x1="12" y1="14" x2="52" y2="14" stroke={stone} strokeWidth="1.3" />
          <line x1="12" y1="14" x2="32" y2="36" stroke={secondary} strokeWidth="1.6" />
          <line x1="52" y1="14" x2="32" y2="36" stroke={stone} strokeWidth="1.3" />
          <line x1="12" y1="34" x2="52" y2="14" stroke={stone} strokeWidth="1.2" />
          <circle cx="12" cy="14" r="3.5" fill={primary} />
          <circle cx="52" cy="14" r="3.5" fill={secondary} />
          <circle cx="32" cy="36" r="3.5" fill={primary} />
          <circle cx="12" cy="34" r="2.8" fill={stone} />
        </svg>
      );
  }
}
