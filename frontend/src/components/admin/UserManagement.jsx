import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import {
  extractAdminErrorMessage,
  fetchAdminUserDetail,
  fetchAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

export default function UserManagement() {
  const { user: currentAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const [selectedUser, setSelectedUser] = useState(null);
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [confirmRoleChange, setConfirmRoleChange] = useState(null);

  const requestKey = `${page}:${search}:${statusFilter}:${reloadTick}`;
  const loading = loadedKey !== requestKey;
  const loadUsers = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    const params = { page, size: 15 };
    if (search.trim()) params.search = search.trim();
    if (statusFilter !== '') params.active = statusFilter === 'true';

    fetchAdminUsers(params)
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load users.'));
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [page, search, statusFilter, requestKey]);

  const handleViewUser = async (id) => {
    setErrorMessage('');
    try {
      const detail = await fetchAdminUserDetail(id);
      setSelectedUser(detail);
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not load user profile.'));
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!confirmToggle) return;
    setErrorMessage('');
    setFeedback('');
    try {
      const nextActive = !confirmToggle.active;
      await updateAdminUserStatus(confirmToggle.id, nextActive);
      setFeedback(
        `Account @${confirmToggle.username} has been ${nextActive ? 'activated' : 'deactivated'}.`,
      );
      setConfirmToggle(null);
      if (selectedUser?.id === confirmToggle.id) {
        setSelectedUser((prev) => (prev ? { ...prev, active: nextActive } : null));
      }
      await loadUsers();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not change account status.'));
      setConfirmToggle(null);
    }
  };

  const handleConfirmRoleChange = async () => {
    if (!confirmRoleChange) return;
    setErrorMessage('');
    setFeedback('');
    const target = confirmRoleChange;
    const nextRole = target.role === 'ADMIN' ? 'STUDENT' : 'ADMIN';
    try {
      await updateAdminUserRole(target.id, nextRole);
      setFeedback(
        nextRole === 'ADMIN'
          ? `@${target.username} has been promoted to Admin.`
          : `@${target.username} has been demoted to Student.`,
      );
      setConfirmRoleChange(null);
      if (selectedUser?.id === target.id) {
        setSelectedUser((prev) => (prev ? { ...prev, role: nextRole } : null));
      }
      await loadUsers();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not update user role.'));
      setConfirmRoleChange(null);
    }
  };

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#27272E] pb-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
          Account Oversight
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
          User Management
        </h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Inspect registered students, XP standings, submission activity, and account status.
        </p>
      </div>

      {feedback && (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Confirmation Banner */}
      {confirmToggle && (
        <div
          role="dialog"
          aria-label="Confirm account status change"
          className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {confirmToggle.active ? 'Deactivate' : 'Activate'} account @{confirmToggle.username}?
              </p>
              <p className="mt-0.5 text-amber-200/80">
                {confirmToggle.active
                  ? 'Deactivated accounts cannot sign in or appear on the public leaderboard.'
                  : 'Activating restores sign-in access and leaderboard visibility.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setConfirmToggle(null)}
              className="rounded-lg border border-[#27272E] bg-[#16161B] px-3 py-1.5 text-xs text-[#FAF7F2]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmStatusChange}
              className="rounded-lg bg-[#D95D24] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C2410C]"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Role Change Confirmation Banner */}
      {confirmRoleChange && (
        <div
          role="dialog"
          aria-label="Confirm role change"
          className="flex flex-col gap-3 rounded-xl border border-[#D95D24]/40 bg-[#D95D24]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#FDE8DC]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FDBA74]" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {confirmRoleChange.role === 'ADMIN'
                  ? `Demote @${confirmRoleChange.username} to Student?`
                  : `Promote @${confirmRoleChange.username} to Admin?`}
              </p>
              <p className="mt-0.5 text-[#FDE8DC]/80">
                {confirmRoleChange.role === 'ADMIN'
                  ? 'Administrative access to the private console and management APIs will be removed immediately.'
                  : 'This grants full administrative permissions to manage users, problems, MCQs, SQL challenges, and platform settings.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setConfirmRoleChange(null)}
              className="rounded-lg border border-[#27272E] bg-[#16161B] px-3 py-1.5 text-xs text-[#FAF7F2]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRoleChange}
              className="rounded-lg bg-[#D95D24] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C2410C]"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name, username, or email..."
            aria-label="Search users"
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] pr-3 pl-9 text-xs text-[#FAF7F2] placeholder:text-[#71717A] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Accounts</option>
          <option value="false">Inactive Accounts</option>
        </select>
      </div>

      {/* Selected User Detail Drawer */}
      {selectedUser && (
        <div className="space-y-4 rounded-xl border border-[#D95D24]/40 bg-[#16161B] p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#27272E] pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#FAF7F2]">
                {selectedUser.fullName}{' '}
                <span className="font-mono text-sm font-normal text-[#A1A1AA]">
                  @{selectedUser.username}
                </span>
              </h2>
              <p className="mt-0.5 font-mono text-xs text-[#A1A1AA]">
                {selectedUser.email} · Joined {formatAdminDate(selectedUser.createdAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              aria-label="Close user detail"
              className="rounded-lg p-1.5 text-[#A1A1AA] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-3">
              <span className="font-mono text-[10px] uppercase text-[#A1A1AA]">Total XP</span>
              <p className="mt-1 font-mono text-lg font-bold text-[#FDBA74]">{selectedUser.totalXp} XP</p>
            </div>
            <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-3">
              <span className="font-mono text-[10px] uppercase text-[#A1A1AA]">Solved</span>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-400">
                {selectedUser.solvedCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-3">
              <span className="font-mono text-[10px] uppercase text-[#A1A1AA]">Submissions</span>
              <p className="mt-1 font-mono text-lg font-bold text-[#FAF7F2]">
                {selectedUser.acceptedSubmissions} / {selectedUser.totalSubmissions} AC
              </p>
            </div>
            <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-3">
              <span className="font-mono text-[10px] uppercase text-[#A1A1AA]">Rank</span>
              <p className="mt-1 font-mono text-lg font-bold text-[#FAF7F2]">
                {selectedUser.leaderboardRank ? `#${selectedUser.leaderboardRank}` : '--'}
              </p>
            </div>
          </div>

          {selectedUser.recentSubmissions?.length > 0 && (
            <div>
              <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Recent Submissions
              </h3>
              <ul className="divide-y divide-[#27272E] rounded-lg border border-[#27272E] bg-[#0F0F12]">
                {selectedUser.recentSubmissions.slice(0, 5).map((sub) => (
                  <li key={sub.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="text-[#FAF7F2]">
                      {sub.problemTitle} <span className="font-mono text-[#71717A]">({sub.language})</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#A1A1AA]">
                      {sub.verdict} · {formatAdminDate(sub.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
        {loading ? (
          <div className="p-8 text-center font-mono text-xs text-[#A1A1AA]">Loading users...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">No users match your search.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">XP / Rank</th>
                    <th className="px-4 py-3">Solved / Subs</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272E]">
                  {items.map((u) => (
                    <tr key={u.id} className="hover:bg-[#1D1D24]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-display text-sm font-semibold text-[#FAF7F2]">
                          {u.fullName}{' '}
                          <span className="font-mono text-xs font-normal text-[#A1A1AA]">
                            @{u.username}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-[#71717A]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            u.role === 'ADMIN'
                              ? 'bg-[#D95D24]/20 text-[#FDBA74]'
                              : 'bg-[#222229] text-[#A1A1AA]'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-[#E4E4E7]">
                        {u.totalXp} XP {u.leaderboardRank ? `(Rank #${u.leaderboardRank})` : ''}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-[#A1A1AA]">
                        {u.solvedCount} solved / {u.totalSubmissions} subs
                      </td>
                      <td className="px-4 py-3.5 font-mono">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            u.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {u.active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#71717A]">
                        {formatAdminDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewUser(u.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#FAF7F2] hover:border-[#D95D24]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRoleChange(null);
                              setConfirmToggle(u);
                            }}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                              u.active
                                ? 'border-[#27272E] bg-[#0F0F12] text-rose-300 hover:border-rose-500'
                                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            }`}
                          >
                            {u.active ? (
                              <>
                                <UserX className="h-3 w-3" aria-hidden="true" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={
                              (u.role === 'ADMIN' && currentAdmin?.id === u.id) ||
                              (u.role !== 'ADMIN' && !u.active)
                            }
                            title={
                              u.role === 'ADMIN' && currentAdmin?.id === u.id
                                ? 'You cannot demote your own administrator account.'
                                : u.role !== 'ADMIN' && !u.active
                                  ? 'Activate this account before promoting to Admin.'
                                  : undefined
                            }
                            onClick={() => {
                              setConfirmToggle(null);
                              setConfirmRoleChange(u);
                            }}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                              u.role === 'ADMIN'
                                ? 'border-[#27272E] bg-[#0F0F12] text-amber-300 hover:border-amber-500'
                                : 'border-[#D95D24]/40 bg-[#D95D24]/10 text-[#FDBA74] hover:bg-[#D95D24]/20'
                            }`}
                          >
                            {u.role === 'ADMIN' ? (
                              <>
                                <UserCog className="h-3 w-3" aria-hidden="true" />
                                <span>Demote to Student</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Promote to Admin</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data?.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#27272E] bg-[#0F0F12]/40 px-4 py-3 text-xs text-[#A1A1AA]">
                <span className="font-mono text-[11px] tabular-nums">
                  Page {(data.page ?? 0) + 1} of {data.totalPages} ({data.totalElements} users)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!data.hasPrevious}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#16161B] px-3 py-1 text-xs text-[#FAF7F2] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={!data.hasNext}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#16161B] px-3 py-1 text-xs text-[#FAF7F2] disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
