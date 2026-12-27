import { Link } from 'react-router-dom';
import { Bell, ExternalLink, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { formatUnreadBadgeCount } from '../../utils/notificationUtils';

export default function AdminHeader({
  user,
  unreadCount,
  onOpenSidebar,
  onLogout,
}) {
  const badgeText = formatUnreadBadgeCount(unreadCount);

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#27272E] bg-[#16161B]/95 px-4 py-3 backdrop-blur-sm sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open admin navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#27272E] bg-[#0F0F12] text-[#FAF7F2] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D95D24]/40 bg-[#D95D24]/15 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FDBA74]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
            <span>CodeArena Admin</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          to="/home"
          className="hidden items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#D95D24] hover:text-[#FAF7F2] sm:inline-flex"
        >
          <span>Student View</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>

        <Link
          to="/admin/notifications"
          aria-label="Admin notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#27272E] bg-[#0F0F12] text-[#FAF7F2] transition-colors hover:border-[#D95D24]"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {badgeText && (
            <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[17px] items-center justify-center rounded-full bg-[#D95D24] px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
              {badgeText}
            </span>
          )}
        </Link>

        {user && (
          <div className="hidden items-center gap-2 rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 py-1.5 sm:flex">
            <span className="font-mono text-xs font-semibold text-[#FAF7F2]">
              @{user.username}
            </span>
            <span className="rounded bg-[#D95D24]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FDBA74]">
              ADMIN
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 py-1.5 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-rose-500/50 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
