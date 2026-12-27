import { useEffect, useState } from 'react';
import { AlertCircle, Bell, RefreshCw, Send } from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminNotificationStats,
  fetchAdminSubjects,
  sendAdminNotification,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

export default function AdminNotificationsPanel() {
  const [stats, setStats] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('GENERAL');
  const [scope, setScope] = useState('ACTIVE_STUDENTS');
  const [subjectSlug, setSubjectSlug] = useState('');
  const [userId, setUserId] = useState('');
  const [targetUrl, setTargetUrl] = useState('/home');
  const [sending, setSending] = useState(false);

  const loading = loadedTick !== reloadTick;
  const loadStats = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    fetchAdminSubjects().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminNotificationStats()
      .then((data) => {
        if (!active) return;
        setStats(data);
        setErrorMessage('');
        setLoadedTick(reloadTick);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load notification statistics.'));
        setLoadedTick(reloadTick);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const handleSend = async (event) => {
    event.preventDefault();
    setSending(true);
    setErrorMessage('');
    setFeedback('');
    try {
      const payload = {
        title: title.trim(),
        message: message.trim(),
        type,
        scope,
        subjectSlug: scope === 'SUBJECT_STUDENTS' ? subjectSlug : null,
        userId: scope === 'INDIVIDUAL_USER' ? Number(userId) : null,
        targetUrl: targetUrl.trim() || '/notifications',
      };
      const res = await sendAdminNotification(payload);
      setFeedback(`Dispatched notification to ${res.sentCount} recipient(s).`);
      setTitle('');
      setMessage('');
      await loadStats();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not send targeted notification.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#27272E] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
            Student Messaging
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Monitor persistent notification delivery and send targeted updates when needed.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStats}
          className="inline-flex min-h-[38px] items-center gap-2 self-start rounded-lg border border-[#27272E] bg-[#16161B] px-3.5 py-2 text-xs font-medium text-[#FAF7F2] hover:border-[#D95D24] sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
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

      {/* Metrics */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              Total Delivered Notifications
            </span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#FAF7F2]">
              {stats.totalNotifications}
            </p>
          </div>
          <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              Currently Unread
            </span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#D95D24]">
              {stats.unreadNotifications}
            </p>
          </div>
        </div>
      )}

      {/* Targeted Notification Form */}
      <form
        onSubmit={handleSend}
        className="space-y-4 rounded-xl border border-[#27272E] bg-[#16161B] p-5"
      >
        <div className="flex items-center gap-2 border-b border-[#27272E] pb-3">
          <Bell className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
            Send Targeted Notification
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="notif-title" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              Title *
            </label>
            <input
              id="notif-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Important Practice Reminder"
              className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="notif-type" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              Type *
            </label>
            <select
              id="notif-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2]"
            >
              <option value="GENERAL">GENERAL</option>
              <option value="IMPORTANT">IMPORTANT</option>
              <option value="MAINTENANCE">MAINTENANCE</option>
              <option value="NEW_PROBLEM">NEW_PROBLEM</option>
              <option value="NEW_SUBJECT">NEW_SUBJECT</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="notif-scope" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              Target Audience *
            </label>
            <select
              id="notif-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2]"
            >
              <option value="ACTIVE_STUDENTS">ACTIVE_STUDENTS</option>
              <option value="ALL_USERS">ALL_USERS</option>
              <option value="SUBJECT_STUDENTS">SUBJECT_STUDENTS</option>
              <option value="INDIVIDUAL_USER">INDIVIDUAL_USER</option>
            </select>
          </div>

          {scope === 'SUBJECT_STUDENTS' && (
            <div>
              <label htmlFor="notif-subject" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Subject *
              </label>
              <select
                id="notif-subject"
                required
                value={subjectSlug}
                onChange={(e) => setSubjectSlug(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2]"
              >
                <option value="">Choose subject...</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.slug}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'INDIVIDUAL_USER' && (
            <div>
              <label htmlFor="notif-uid" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                User ID *
              </label>
              <input
                id="notif-uid"
                type="number"
                required
                min={1}
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. 42"
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2]"
              />
            </div>
          )}

          <div>
            <label htmlFor="notif-url" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              In-App Target Route
            </label>
            <input
              id="notif-url"
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="/home"
              className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="notif-msg" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Message *
          </label>
          <textarea
            id="notif-msg"
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your notification message..."
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{sending ? 'Sending...' : 'Send Notification'}</span>
          </button>
        </div>
      </form>

      {/* Recent Delivered Notifications */}
      <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
        <h2 className="border-b border-[#27272E] pb-3 font-display text-base font-semibold text-[#FAF7F2]">
          Recent Dispatches
        </h2>
        {loading ? (
          <p className="py-6 text-center font-mono text-xs text-[#A1A1AA]">Loading...</p>
        ) : !stats?.recentNotifications?.length ? (
          <p className="py-6 text-center text-xs text-[#A1A1AA]">No notifications dispatched yet.</p>
        ) : (
          <ul className="divide-y divide-[#27272E]">
            {stats.recentNotifications.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#FAF7F2]">
                    {item.title}{' '}
                    <span className="font-mono font-normal text-[#A1A1AA]">→ @{item.username}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[#A1A1AA]">{item.message}</p>
                </div>
                <div className="shrink-0 text-right font-mono text-[10px]">
                  <span className={item.read ? 'text-emerald-400' : 'text-[#FDBA74]'}>
                    {item.read ? 'READ' : 'UNREAD'}
                  </span>
                  <p className="mt-0.5 text-[#71717A]">{formatAdminDate(item.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
