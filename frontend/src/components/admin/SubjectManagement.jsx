import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import {
  createAdminSubject,
  extractAdminErrorMessage,
  fetchAdminSubjects,
  updateAdminSubject,
  updateAdminSubjectStatus,
} from '../../services/adminService';
import { slugifyValue } from '../../utils/adminUtils';

const EMPTY_FORM = {
  id: null,
  name: '',
  slug: '',
  category: 'Core CS',
  description: '',
  displayOrder: 0,
  active: true,
  comingSoon: false,
  published: true,
};

export default function SubjectManagement() {
  const [subjects, setSubjects] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loading = loadedTick !== reloadTick;
  const loadSubjects = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    fetchAdminSubjects()
      .then((list) => {
        if (!active) return;
        setSubjects(list);
        setErrorMessage('');
        setLoadedTick(reloadTick);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load subjects.'));
        setLoadedTick(reloadTick);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, displayOrder: subjects.length + 1 });
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (subject) => {
    setForm({
      id: subject.id,
      name: subject.name || '',
      slug: subject.slug || '',
      category: subject.category || 'Core CS',
      description: subject.description || '',
      displayOrder: subject.displayOrder ?? 0,
      active: Boolean(subject.active),
      comingSoon: Boolean(subject.comingSoon),
      published: Boolean(subject.published),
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
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        category: form.category.trim(),
        description: form.description.trim(),
        displayOrder: Number(form.displayOrder) || 0,
        active: Boolean(form.active),
        comingSoon: Boolean(form.comingSoon),
        published: Boolean(form.published),
      };
      if (form.id) {
        await updateAdminSubject(form.id, payload);
        setFeedback(`Updated subject "${payload.name}".`);
      } else {
        await createAdminSubject(payload);
        setFeedback(`Created subject "${payload.name}".`);
      }
      setShowForm(false);
      await loadSubjects();
    } catch (error) {
      setFormError(extractAdminErrorMessage(error, 'Could not save subject.'));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (subject, patch, notice) => {
    setFeedback('');
    setErrorMessage('');
    try {
      await updateAdminSubjectStatus(subject.id, patch);
      setFeedback(notice);
      await loadSubjects();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not update subject status.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#27272E] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
            Curriculum Structure
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
            Subject Management
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Create, organize, mark Coming Soon, or publish subjects to notify students.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadSubjects}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#27272E] bg-[#16161B] px-3.5 py-2 text-xs font-medium text-[#FAF7F2] hover:border-[#D95D24]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Subject</span>
          </button>
        </div>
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

      {/* Create / Edit Form Modal Panel */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-[#D95D24]/50 bg-[#16161B] p-5"
        >
          <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
            <h2 className="font-display text-lg font-semibold text-[#FAF7F2]">
              {form.id ? 'Edit Subject' : 'New Subject'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close subject form"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="subject-name" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Subject Name
              </label>
              <input
                id="subject-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    name,
                    slug: prev.id ? prev.slug : slugifyValue(name),
                  }));
                }}
                placeholder="e.g. System Design"
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="subject-slug" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Slug (lowercase &amp; hyphens)
              </label>
              <input
                id="subject-slug"
                type="text"
                required
                pattern="^[a-z0-9-]+$"
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }))}
                placeholder="system-design"
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="subject-category" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Category
              </label>
              <input
                id="subject-category"
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                placeholder="Core CS, Programming, Web..."
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="subject-order" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
                Display Order
              </label>
              <input
                id="subject-order"
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
                className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="subject-description" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
              Description
            </label>
            <textarea
              id="subject-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#E4E4E7]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Active</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm((prev) => ({ ...prev, published: e.target.checked }))}
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Published</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.comingSoon}
                onChange={(e) => setForm((prev) => ({ ...prev, comingSoon: e.target.checked }))}
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Mark as Coming Soon</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#27272E] pt-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-4 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
            >
              {saving ? 'Saving...' : form.id ? 'Save Subject' : 'Create Subject'}
            </button>
          </div>
        </form>
      )}

      {/* Subjects Table */}
      <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
        {loading ? (
          <div className="p-8 text-center font-mono text-xs text-[#A1A1AA]">
            Loading subjects...
          </div>
        ) : subjects.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">
            No subjects found. Click &ldquo;Add Subject&rdquo; to create your first track.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Problems</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272E]">
                {subjects.map((subject) => (
                  <tr key={subject.id} className="hover:bg-[#1D1D24]/60">
                    <td className="px-4 py-3.5 font-mono text-[#A1A1AA]">{subject.displayOrder}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-display text-sm font-semibold text-[#FAF7F2]">
                        {subject.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#71717A]">{subject.slug}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[#E4E4E7]">{subject.category}</td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#E4E4E7]">
                      {subject.publishedProblemCount} live / {subject.totalProblemCount} total
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            subject.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {subject.active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                        {subject.comingSoon && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            COMING SOON
                          </span>
                        )}
                        {!subject.published && (
                          <span className="rounded bg-[#27272E] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#A1A1AA]">
                            DRAFT
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(subject)}
                          className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2] hover:border-[#D95D24]"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStatus(
                              subject,
                              { active: !subject.active },
                              `${subject.name} marked ${!subject.active ? 'active' : 'inactive'}.`,
                            )
                          }
                          className="rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:text-white"
                        >
                          {subject.active ? 'Deactivate' : 'Activate'}
                        </button>

                        {(subject.comingSoon || !subject.published) ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickStatus(
                                subject,
                                { active: true, published: true, comingSoon: false },
                                `Published "${subject.name}" and notified students.`,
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
                              handleQuickStatus(
                                subject,
                                { comingSoon: true },
                                `${subject.name} marked Coming Soon.`,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:border-amber-400"
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>Coming Soon</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
