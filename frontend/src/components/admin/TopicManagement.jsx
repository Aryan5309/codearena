import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  createAdminTopic,
  extractAdminErrorMessage,
  fetchAdminSubjects,
  fetchAdminTopics,
  publishAdminTopic,
  unpublishAdminTopic,
  updateAdminTopic,
} from '../../services/adminService';
import { slugifyValue } from '../../utils/adminUtils';
import { validateAdminTopicForm } from '../../utils/learningUtils';

const EMPTY_FORM = {
  subjectId: '',
  name: '',
  slug: '',
  description: '',
  displayOrder: 0,
  published: false,
};

export default function TopicManagement() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    fetchAdminSubjects()
      .then((list) => {
        setSubjects(list);
        if (list.length > 0) {
          const initialId = String(list[0].id);
          setSelectedSubjectId(initialId);
          setForm((prev) => ({ ...prev, subjectId: initialId }));
        }
      })
      .catch((error) => {
        setFeedback({ type: 'error', message: extractAdminErrorMessage(error) });
      });
  }, []);

  const loadTopics = useCallback(async (subjectId) => {
    if (!subjectId) return;
    setLoading(true);
    try {
      const list = await fetchAdminTopics(subjectId);
      setTopics(list);
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error, 'Failed to load topics.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTopics(selectedSubjectId);
  }, [selectedSubjectId, loadTopics]);

  const resetForm = (subjectId = selectedSubjectId) => {
    setEditingId(null);
    setFieldErrors({});
    setForm({ ...EMPTY_FORM, subjectId: String(subjectId || '') });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateAdminTopicForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFeedback(null);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim() || null,
      displayOrder: Number(form.displayOrder) || 0,
      published: Boolean(form.published),
    };

    try {
      if (editingId) {
        await updateAdminTopic(editingId, payload);
        setFeedback({ type: 'success', message: 'Topic updated successfully.' });
      } else {
        await createAdminTopic(form.subjectId, payload);
        setFeedback({ type: 'success', message: 'Topic created successfully.' });
      }
      resetForm(form.subjectId);
      setSelectedSubjectId(String(form.subjectId));
      await loadTopics(form.subjectId);
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error, 'Could not save topic.') });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (topic) => {
    setEditingId(topic.id);
    setFieldErrors({});
    setFeedback(null);
    setForm({
      subjectId: String(topic.subjectId),
      name: topic.name || '',
      slug: topic.slug || '',
      description: topic.description || '',
      displayOrder: topic.displayOrder ?? 0,
      published: Boolean(topic.published),
    });
  };

  const handleTogglePublish = async (topic) => {
    setFeedback(null);
    try {
      if (topic.published) {
        await unpublishAdminTopic(topic.id);
        setFeedback({ type: 'success', message: `Unpublished "${topic.name}".` });
      } else {
        await publishAdminTopic(topic.id);
        setFeedback({ type: 'success', message: `Published "${topic.name}".` });
      }
      await loadTopics(selectedSubjectId);
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#FAF7F2]">Topic Management</h1>
          <p className="text-xs text-[#A1A1AA]">
            Organize coding problems, MCQs, and future SQL exercises under per-subject topics.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#A1A1AA]">
          <span>Subject:</span>
          <select
            value={selectedSubjectId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedSubjectId(nextId);
              if (!editingId) setForm((prev) => ({ ...prev, subjectId: nextId }));
            }}
            className="rounded-lg border border-[#27272E] bg-[#16161B] px-3 py-2 text-xs font-medium text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={String(sub.id)}>
                {sub.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-700/60 bg-emerald-950/60 text-emerald-200'
              : 'border-rose-700/60 bg-rose-950/60 text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#27272E] bg-[#16161B] p-5 lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#FAF7F2]">
              <Plus className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
              <span>{editingId ? 'Edit Topic' : 'Create Topic'}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="text-xs text-[#A1A1AA] hover:text-white"
              >
                Cancel
              </button>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#A1A1AA]">Subject</span>
            <select
              disabled={Boolean(editingId)}
              value={form.subjectId}
              onChange={(e) => setForm((prev) => ({ ...prev, subjectId: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2] disabled:opacity-60"
            >
              <option value="">Select subject</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={String(sub.id)}>
                  {sub.name}
                </option>
              ))}
            </select>
            {fieldErrors.subjectId && <p className="text-[11px] text-rose-400">{fieldErrors.subjectId}</p>}
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#A1A1AA]">Topic Name</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  name,
                  slug: editingId ? prev.slug : slugifyValue(name),
                }));
              }}
              placeholder="e.g., Arrays & Hashing"
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            />
            {fieldErrors.name && <p className="text-[11px] text-rose-400">{fieldErrors.name}</p>}
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#A1A1AA]">Slug</span>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }))}
              placeholder="arrays-hashing"
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
            />
            {fieldErrors.slug && <p className="text-[11px] text-rose-400">{fieldErrors.slug}</p>}
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#A1A1AA]">Description</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#A1A1AA]">Display Order</span>
              <input
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
                className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
              />
              {fieldErrors.displayOrder && (
                <p className="text-[11px] text-rose-400">{fieldErrors.displayOrder}</p>
              )}
            </label>

            <label className="flex items-end gap-2 pb-2 text-xs text-[#FAF7F2]">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm((prev) => ({ ...prev, published: e.target.checked }))}
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Published</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{editingId ? 'Save Changes' : 'Create Topic'}</span>
          </button>
        </form>

        <section className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5 lg:col-span-3">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#FAF7F2]">
            <Layers className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
            <span>Topics ({topics.length})</span>
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-[#A1A1AA]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
              Loading topics...
            </div>
          ) : topics.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#A1A1AA]">
              No topics created for this subject yet.
            </p>
          ) : (
            <div className="divide-y divide-[#27272E]">
              {topics.map((topic) => (
                <div key={topic.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#FAF7F2]">{topic.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          topic.published
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {topic.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#A1A1AA]">
                      {topic.slug} · order {topic.displayOrder} · {topic.codingProblemCount} coding ·{' '}
                      {topic.mcqQuestionCount} MCQs
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(topic)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#27272E] px-2.5 py-1.5 text-[11px] font-medium text-[#FAF7F2] hover:bg-[#222229]"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(topic)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#27272E] px-2.5 py-1.5 text-[11px] font-medium text-[#FAF7F2] hover:bg-[#222229]"
                    >
                      {topic.published ? (
                        <>
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Publish
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
