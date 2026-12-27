import { NavLink } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Code2,
  Database,
  FileCheck2,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Settings,
  Users,
  X,
} from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/problems', label: 'Problems', icon: Code2 },
  { to: '/admin/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/admin/topics', label: 'Topics', icon: Layers },
  { to: '/admin/mcqs', label: 'MCQs', icon: ListChecks },
  { to: '/admin/sql-challenges', label: 'SQL Challenges', icon: Database },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/submissions', label: 'Submissions', icon: FileCheck2 },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function AdminSidebar({ open, onClose, onLogout }) {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#16161B] px-3 py-4 text-[#FAF7F2]">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <img src="/logo-icon.svg" alt="" aria-hidden="true" className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-display text-base font-bold tracking-[-0.02em] text-[#FAF7F2]">
                CodeArena
              </p>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
                Admin Console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#27272E] text-[#A1A1AA] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Admin sidebar navigation" className="space-y-1">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={Boolean(end)}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  'flex min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#D95D24] font-semibold text-white'
                    : 'text-[#A1A1AA] hover:bg-[#222229] hover:text-[#FAF7F2]',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#27272E] pt-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-[#A1A1AA] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-[#27272E] lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#27272E]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
