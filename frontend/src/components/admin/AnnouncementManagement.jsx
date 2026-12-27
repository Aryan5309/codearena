import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Edit3,
  Megaphone,
  Plus,
  Send,
  X,
} from 'lucide-react';
import {
  archiveAdminAnnouncement,
  createAdminAnnouncement,
  extractAdminErrorMessage,
  fetchAdminAnnouncements,
  fetchAdminSubjects,
  publishAdminAnnouncement,
  unpublishAdminAnnouncement,
  updateAdminAnnouncement,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

const EMPTY_FORM = {
  id: null,
  title: '',
  message: '',
  type: 'GENERAL',
  audience: 'ALL_USERS',
  targetSubjectSlug: '',
  publishImmediately: true,
};

export default function AnnouncementManagement() {
  const [subjects, setSubjects] = useState([]);
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loading = loadedTick !== reloadTick;
  const loadAnnouncements = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    fetchAdminSubjects().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminAnnouncements({ page: 0, size: 25 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedTick(reloadTick);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load announcements.'));
        setLoadedTick(reloadTick);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (item) => {
    setForm({
      id: item.id,
      title: item.title || '',
      message: item.message || '',
      type: item.type || 'GENERAL',
      audience: item.audience || 'ALL_USERS',
      targetSubjectSlug: item.targetSubjectSlug || '',
      publishImmediately: false,
    });
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
        audience: form.audience,
        targetSubjectSlug:
          form.audience === 'SUBJECT_STUDENTS' ? form.targetSubjectSlug : null,
        publishImmediately: form.id ? false : Boolean(form.publishImmediately),
      };
      if (form.id) {
        await updateAdminAnnouncement(form.id, payload);
        setFeedback(`Updated announcement "${payload.title}".`);
      } else {
        await createAdminAnnouncement(payload);
        setFeedback(
          payload.publishImmediately
            ? `Published announcement "${payload.title}" and notified recipients.`
            : `Saved draft announcement "${payload.title}".`,
        );
      }
      setShowForm(false);
      await loadAnnouncements();
    } catch (error) {
      setFormError(extractAdminErrorMessage(error, 'Could not save announcement.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (fn, label) => {
    setErrorMessage('');
    setFeedback('');
    try {
      await fn();
      setFeedback(label);
      await loadAnnouncements();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Action failed.'));
    }
  };

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#27272E] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
            Broadcast Communications
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
            Announcements
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Author announcements and publish them directly to student notification centres.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Announcement</span>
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

      {showForm && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-[#D95D24]/50 bg-[#16161B] p-5"
        >
          <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
            <h2 className="font-display text-lg font-semibold text-[#FAF7F2]">
              {form.id ? 'Edit Announcement' : 'Create Announcement'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close announcement form"
              className="rounded-lg p-1.5 text-[#A1A1AA] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {formError && (
            <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="ann-title" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Title *
              </label>
              <input
                id="ann-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Weekend DSA Practice Sprint"
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ann-type" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Type *
              </label>
              <select
                id="ann-type"
                value={form.type}
                onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              >
                <option value="GENERAL">GENERAL</option>
                <option value="NEW_PROBLEM">NEW_PROBLEM</option>
                <option value="NEW_SUBJECT">NEW_SUBJECT</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="IMPORTANT">IMPORTANT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ann-audience" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Audience *
              </label>
              <select
                id="ann-audience"
                value={form.audience}
                onChange={(e) => setForm((prev) => ({ ...prev, audience: e.target.value }))}
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              >
                <option value="ALL_USERS">ALL_USERS</option>
                <option value="ACTIVE_STUDENTS">ACTIVE_STUDENTS</option>
                <option value="SUBJECT_STUDENTS">SUBJECT_STUDENTS</option>
              </select>
            </div>

            {form.audience === 'SUBJECT_STUDENTS' && (
              <div>
                <label htmlFor="ann-subject" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                  Target Subject *
                </label>
                <select
                  id="ann-subject"
                  required
                  value={form.targetSubjectSlug}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, targetSubjectSlug: e.target.value }))
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
                >
                  <option value="">Select subject...</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.slug}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="ann-message" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              Message *
            </label>
            <textarea
              id="ann-message"
              rows={4}
              required
              value={form.message}
              onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
              placeholder="Write a clear announcement message for students..."
              className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
            />
          </div>

          {!form.id && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#E4E4E7]">
              <input
                type="checkbox"
                checked={form.publishImmediately}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, publishImmediately: e.target.checked }))
                }
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Publish immediately and send student notifications</span>
            </label>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[#27272E] pt-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-[#27272E] bg-[#0F0F12] px-4 py-2 text-xs text-[#A1A1AA] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
            >
              {saving ? 'Saving...' : form.id ? 'Update Announcement' : 'Save Announcement'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-8 text-center font-mono text-xs text-[#A1A1AA]">
            Loading announcements...
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-[#27272E] bg-[#16161B] p-10 text-center">
            <Megaphone className="h-6 w-6 text-[#71717A]" aria-hidden="true" />
            <p className="font-display text-base font-semibold text-[#FAF7F2]">
              No announcements yet
            </p>
            <p className="text-xs text-[#A1A1AA]">
              Create an announcement to notify students about updates or new content.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold">
                  <span
                    className={`rounded px-2 py-0.5 ${
                      item.status === 'PUBLISHED'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : item.status === 'ARCHIVED'
                          ? 'bg-[#27272E] text-[#71717A]'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="rounded bg-[#222229] px-2 py-0.5 text-[#FDBA74]">
                    {item.type}
                  </span>
                  <span className="text-[#A1A1AA]">
                    Audience: {item.audience}
                    {item.targetSubjectSlug ? ` (${item.targetSubjectSlug})` : ''}
                  </span>
                  <span className="text-[#71717A]">{formatAdminDate(item.createdAt)}</span>
                </div>

                <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
                  {item.title}
                </h2>
                <p className="max-w-prose text-xs leading-relaxed text-[#A1A1AA]">
                  {item.message}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#FAF7F2] hover:border-[#D95D24]"
                >
                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                  <span>Edit</span>
                </button>

                {item.status !== 'PUBLISHED' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () => publishAdminAnnouncement(item.id),
                        `Published "${item.title}" and dispatched notifications.`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#D95D24]/40 bg-[#D95D24]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FDBA74] hover:bg-[#D95D24] hover:text-white"
                  >
                    <Send className="h-3 w-3" aria-hidden="true" />
                    <span>Publish</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () => unpublishAdminAnnouncement(item.id),
                        `Unpublished "${item.title}". Existing student notification history remains preserved.`,
                      )
                    }
                    className="rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#A1A1AA] hover:text-white"
                  >
                    Unpublish
                  </button>
                )}

                {item.status !== 'ARCHIVED' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () => archiveAdminAnnouncement(item.id),
                        `Archived "${item.title}".`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#A1A1AA] hover:text-white"
                  >
                    <Archive className="h-3 w-3" aria-hidden="true" />
                    <span>Archive</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
