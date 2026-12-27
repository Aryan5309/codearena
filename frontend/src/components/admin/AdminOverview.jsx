import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  FileCheck2,
  Megaphone,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminDashboard,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [errorMessage, setErrorMessage] = useState('');

  const loading = loadedTick !== reloadTick;
  const loadOverview = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    fetchAdminDashboard()
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedTick(reloadTick);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Could not load dashboard metrics.'));
        setLoadedTick(reloadTick);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-[#1D1D24]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((slot) => (
            <div key={slot} className="h-28 animate-pulse rounded-xl border border-[#27272E] bg-[#16161B]" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div role="alert" className="rounded-xl border border-rose-500/30 bg-[#16161B] p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div className="space-y-3">
            <p className="font-display text-base font-semibold text-rose-300">
              Failed to load overview metrics
            </p>
            <p className="text-xs text-[#A1A1AA]">{errorMessage}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#27272E] bg-[#0F0F12] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:border-[#D95D24]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Users', value: data.totalUsers, icon: Users, accent: 'text-[#FAF7F2]' },
    { label: 'Active Users', value: data.activeUsers, icon: CheckCircle2, accent: 'text-emerald-400' },
    { label: 'Total Subjects', value: data.totalSubjects, icon: BookOpen, accent: 'text-[#FAF7F2]' },
    { label: 'Published Problems', value: data.publishedProblems, icon: Code2, accent: 'text-[#D95D24]' },
    { label: 'Coming Soon Subjects', value: data.comingSoonSubjects, icon: Clock, accent: 'text-amber-400' },
    { label: 'Total Submissions', value: data.totalSubmissions, icon: FileCheck2, accent: 'text-[#FAF7F2]' },
    { label: 'Accepted Submissions', value: data.acceptedSubmissions, icon: CheckCircle2, accent: 'text-emerald-400' },
    { label: 'Total XP Awarded', value: `${data.totalXpAwarded} XP`, icon: Zap, accent: 'text-[#FDBA74]' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-[#27272E] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
            Platform Overview
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Live metrics across accounts, curriculum subjects, problems, and submissions.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex min-h-[38px] items-center gap-2 self-start rounded-lg border border-[#27272E] bg-[#16161B] px-3.5 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-[#D95D24] sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* 8 Real-Time Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, accent }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.03 }}
            className="rounded-xl border border-[#27272E] bg-[#16161B] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
                {label}
              </span>
              <Icon className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
            </div>
            <p className={`mt-3 font-mono text-2xl font-bold tabular-nums ${accent}`}>
              {value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Recent Registrations + Recent Submissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
            <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
              Recent Registrations
            </h2>
            <Link to="/admin/users" className="text-xs font-medium text-[#D95D24] hover:underline">
              Manage Users
            </Link>
          </div>
          {data.recentRegistrations?.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#A1A1AA]">No registered users yet.</p>
          ) : (
            <ul className="divide-y divide-[#27272E]">
              {data.recentRegistrations.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#FAF7F2]">
                      {u.fullName}{' '}
                      <span className="font-mono font-normal text-[#A1A1AA]">@{u.username}</span>
                    </p>
                    <p className="truncate font-mono text-[11px] text-[#71717A]">{u.email}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        u.role === 'ADMIN'
                          ? 'bg-[#D95D24]/20 text-[#FDBA74]'
                          : 'bg-[#222229] text-[#A1A1AA]'
                      }`}
                    >
                      {u.role}
                    </span>
                    <p className="mt-1 font-mono text-[10px] text-[#71717A]">
                      {formatAdminDate(u.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
            <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
              Recent Submissions
            </h2>
            <Link to="/admin/submissions" className="text-xs font-medium text-[#D95D24] hover:underline">
              View All
            </Link>
          </div>
          {data.recentSubmissions?.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#A1A1AA]">No submissions recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#27272E]">
              {data.recentSubmissions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#FAF7F2]">{s.problemTitle}</p>
                    <p className="truncate font-mono text-[11px] text-[#A1A1AA]">
                      @{s.username} · {s.subjectName} · {s.language}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        s.verdict === 'ACCEPTED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {s.verdict}
                    </span>
                    <p className="mt-1 font-mono text-[10px] text-[#71717A]">
                      {formatAdminDate(s.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Most Attempted Problems + Most Popular Subjects + Recent Announcements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <h2 className="border-b border-[#27272E] pb-3 font-display text-base font-semibold text-[#FAF7F2]">
            Most Attempted Problems
          </h2>
          {data.mostAttemptedProblems?.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#A1A1AA]">No attempts yet.</p>
          ) : (
            <ul className="divide-y divide-[#27272E]">
              {data.mostAttemptedProblems.map((p) => (
                <li key={p.problemId} className="flex items-center justify-between gap-2 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#FAF7F2]">{p.title}</p>
                    <p className="font-mono text-[11px] text-[#A1A1AA]">
                      {p.subjectName} · {p.difficulty}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[#FDBA74]">
                    {p.attemptCount} tries ({p.acceptedCount} AC)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <h2 className="border-b border-[#27272E] pb-3 font-display text-base font-semibold text-[#FAF7F2]">
            Most Popular Subjects
          </h2>
          {data.mostPopularSubjects?.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#A1A1AA]">No subject activity yet.</p>
          ) : (
            <ul className="divide-y divide-[#27272E]">
              {data.mostPopularSubjects.map((s) => (
                <li key={s.subjectId} className="flex items-center justify-between gap-2 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#FAF7F2]">{s.name}</p>
                    <p className="font-mono text-[11px] text-[#A1A1AA]">
                      {s.publishedProblemCount} published problems
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[#D95D24]">
                    {s.attemptCount} attempts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
            <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
              Recent Announcements
            </h2>
            <Link to="/admin/announcements" className="text-xs font-medium text-[#D95D24] hover:underline">
              Manage
            </Link>
          </div>
          {data.recentAnnouncements?.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <Megaphone className="h-5 w-5 text-[#71717A]" aria-hidden="true" />
              <p className="text-xs text-[#A1A1AA]">No announcements created yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#27272E]">
              {data.recentAnnouncements.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#FAF7F2]">{a.title}</p>
                    <p className="font-mono text-[10px] text-[#A1A1AA]">{a.type}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      a.status === 'PUBLISHED'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-[#222229] text-[#A1A1AA]'
                    }`}
                  >
                    {a.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
