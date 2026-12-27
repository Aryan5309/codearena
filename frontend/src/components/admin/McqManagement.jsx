import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  createAdminMcq,
  extractAdminErrorMessage,
  fetchAdminMcqs,
  fetchAdminSubjects,
  fetchAdminTopics,
  publishAdminMcq,
  unpublishAdminMcq,
  updateAdminMcq,
} from '../../services/adminService';
import { MCQ_OPTION_KEYS, validateAdminMcqForm } from '../../utils/learningUtils';

const EMPTY_FORM = {
  subjectId: '',
  topicId: '',
  difficulty: 'EASY',
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  explanation: '',
  xpReward: 5,
  displayOrder: 0,
  published: false,
};

export default function McqManagement() {
  const [subjects, setSubjects] = useState([]);
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterTopicId, setFilterTopicId] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [filterPublished, setFilterPublished] = useState('');
  const [filterTopics, setFilterTopics] = useState([]);
  const [formTopics, setFormTopics] = useState([]);

  const [questions, setQuestions] = useState([]);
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
          setForm((prev) => ({ ...prev, subjectId: String(list[0].id) }));
        }
      })
      .catch((error) => {
        setFeedback({ type: 'error', message: extractAdminErrorMessage(error) });
      });
  }, []);

  useEffect(() => {
    if (!filterSubjectId) {
      return undefined;
    }
    let active = true;
    fetchAdminTopics(filterSubjectId)
      .then((list) => active && setFilterTopics(list))
      .catch(() => active && setFilterTopics([]));
    return () => {
      active = false;
    };
  }, [filterSubjectId]);

  useEffect(() => {
    if (!form.subjectId) {
      return undefined;
    }
    let active = true;
    fetchAdminTopics(form.subjectId)
      .then((list) => active && setFormTopics(list))
      .catch(() => active && setFormTopics([]));
    return () => {
      active = false;
    };
  }, [form.subjectId]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: 0, size: 50 };
      if (filterSubjectId) params.subjectId = filterSubjectId;
      if (filterTopicId) params.topicId = filterTopicId;
      if (filterDifficulty) params.difficulty = filterDifficulty;
      if (filterPublished !== '') params.published = filterPublished === 'true';
      const data = await fetchAdminMcqs(params);
      setQuestions(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error, 'Failed to load MCQs.') });
    } finally {
      setLoading(false);
    }
  }, [filterSubjectId, filterTopicId, filterDifficulty, filterPublished]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const resetForm = () => {
    setEditingId(null);
    setFieldErrors({});
    setForm({
      ...EMPTY_FORM,
      subjectId: filterSubjectId || (subjects[0] ? String(subjects[0].id) : ''),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateAdminMcqForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFeedback(null);
    const payload = {
      subjectId: Number(form.subjectId),
      topicId: form.topicId ? Number(form.topicId) : null,
      difficulty: form.difficulty,
      questionText: form.questionText.trim(),
      optionA: form.optionA.trim(),
      optionB: form.optionB.trim(),
      optionC: form.optionC.trim(),
      optionD: form.optionD.trim(),
      correctOption: form.correctOption,
      explanation: form.explanation.trim() || null,
      xpReward: Number(form.xpReward),
      displayOrder: Number(form.displayOrder) || 0,
      published: Boolean(form.published),
    };

    try {
      if (editingId) {
        await updateAdminMcq(editingId, payload);
        setFeedback({ type: 'success', message: 'MCQ question updated.' });
      } else {
        await createAdminMcq(payload);
        setFeedback({ type: 'success', message: 'MCQ question created.' });
      }
      resetForm();
      await loadQuestions();
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error, 'Could not save MCQ.') });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (q) => {
    setEditingId(q.id);
    setFieldErrors({});
    setFeedback(null);
    setForm({
      subjectId: String(q.subjectId),
      topicId: q.topicId ? String(q.topicId) : '',
      difficulty: q.difficulty,
      questionText: q.questionText || '',
      optionA: q.optionA || '',
      optionB: q.optionB || '',
      optionC: q.optionC || '',
      optionD: q.optionD || '',
      correctOption: q.correctOption || 'A',
      explanation: q.explanation || '',
      xpReward: q.xpReward ?? 5,
      displayOrder: q.displayOrder ?? 0,
      published: Boolean(q.published),
    });
  };

  const handleTogglePublish = async (q) => {
    setFeedback(null);
    try {
      if (q.published) {
        await unpublishAdminMcq(q.id);
        setFeedback({ type: 'success', message: `Unpublished MCQ #${q.id}.` });
      } else {
        await publishAdminMcq(q.id);
        setFeedback({ type: 'success', message: `Published MCQ #${q.id}.` });
      }
      await loadQuestions();
    } catch (error) {
      setFeedback({ type: 'error', message: extractAdminErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#FAF7F2]">MCQ Management</h1>
        <p className="text-xs text-[#A1A1AA]">
          Create, filter, edit, and publish four-option MCQs. Explanations are required before publishing.
        </p>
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

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-4">
        <select
          value={filterSubjectId}
          onChange={(e) => {
            setFilterSubjectId(e.target.value);
            setFilterTopicId('');
          }}
          aria-label="Filter by subject"
          className="rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          disabled={!filterSubjectId}
          value={filterTopicId}
          onChange={(e) => setFilterTopicId(e.target.value)}
          aria-label="Filter by topic"
          className="rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2] disabled:opacity-50"
        >
          <option value="">All Topics</option>
          {(filterSubjectId ? filterTopics : []).map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          value={filterDifficulty}
          onChange={(e) => setFilterDifficulty(e.target.value)}
          aria-label="Filter by difficulty"
          className="rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
        >
          <option value="">All Difficulties</option>
          <option value="EASY">EASY</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HARD">HARD</option>
        </select>

        <select
          value={filterPublished}
          onChange={(e) => setFilterPublished(e.target.value)}
          aria-label="Filter by publication status"
          className="rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
        >
          <option value="">All Statuses</option>
          <option value="true">Published</option>
          <option value="false">Draft</option>
        </select>
      </div>

      {/* Editor Form */}
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#FAF7F2]">
            <Plus className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
            <span>{editingId ? `Edit MCQ #${editingId}` : 'Create MCQ Question'}</span>
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-[#A1A1AA] hover:text-white">
              Cancel
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">Subject</span>
            <select
              value={form.subjectId}
              onChange={(e) => setForm((prev) => ({ ...prev, subjectId: e.target.value, topicId: '' }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            >
              <option value="">Select</option>
              {subjects.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
            {fieldErrors.subjectId && <p className="text-[11px] text-rose-400">{fieldErrors.subjectId}</p>}
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">Topic (Optional)</span>
            <select
              value={form.topicId}
              onChange={(e) => setForm((prev) => ({ ...prev, topicId: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            >
              <option value="">No Topic</option>
              {formTopics.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">Difficulty</span>
            <select
              value={form.difficulty}
              onChange={(e) => setForm((prev) => ({ ...prev, difficulty: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            >
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">XP Reward (1–500)</span>
            <input
              type="number"
              min={1}
              max={500}
              value={form.xpReward}
              onChange={(e) => setForm((prev) => ({ ...prev, xpReward: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
            />
            {fieldErrors.xpReward && <p className="text-[11px] text-rose-400">{fieldErrors.xpReward}</p>}
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#A1A1AA]">Question Text</span>
          <textarea
            rows={2}
            value={form.questionText}
            onChange={(e) => setForm((prev) => ({ ...prev, questionText: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
          />
          {fieldErrors.questionText && <p className="text-[11px] text-rose-400">{fieldErrors.questionText}</p>}
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          {MCQ_OPTION_KEYS.map((key) => {
            const field = `option${key}`;
            return (
              <label key={key} className="block space-y-1">
                <span className="text-[11px] text-[#A1A1AA]">Option {key}</span>
                <input
                  type="text"
                  value={form[field]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
                />
                {fieldErrors[field] && <p className="text-[11px] text-rose-400">{fieldErrors[field]}</p>}
              </label>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">Correct Option</span>
            <select
              value={form.correctOption}
              onChange={(e) => setForm((prev) => ({ ...prev, correctOption: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
            >
              {MCQ_OPTION_KEYS.map((k) => (
                <option key={k} value={k}>
                  Option {k}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">Display Order</span>
            <input
              type="number"
              min={0}
              value={form.displayOrder}
              onChange={(e) => setForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
              className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
            />
          </label>

          <label className="flex items-end gap-2 pb-2 text-xs text-[#FAF7F2]">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((prev) => ({ ...prev, published: e.target.checked }))}
              className="h-4 w-4 accent-[#D95D24]"
            />
            <span>Publish immediately</span>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#A1A1AA]">Explanation (required before publishing)</span>
          <textarea
            rows={2}
            value={form.explanation}
            onChange={(e) => setForm((prev) => ({ ...prev, explanation: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0E0E12] px-3 py-2 text-xs text-[#FAF7F2]"
          />
          {fieldErrors.explanation && <p className="text-[11px] text-rose-400">{fieldErrors.explanation}</p>}
        </label>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span>{editingId ? 'Save MCQ Changes' : 'Create MCQ Question'}</span>
        </button>
      </form>

      {/* Questions List */}
      <section className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#FAF7F2]">
          <ListChecks className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <span>MCQ Questions ({questions.length})</span>
        </h2>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-[#A1A1AA]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            Loading questions...
          </div>
        ) : questions.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#A1A1AA]">No MCQ questions match these filters.</p>
        ) : (
          <div className="divide-y divide-[#27272E]">
            {questions.map((q) => (
              <div key={q.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] text-[#A1A1AA]">#{q.id}</span>
                    <span className="rounded bg-[#222229] px-2 py-0.5 text-[10px] font-medium text-[#FAF7F2]">
                      {q.subjectName}
                    </span>
                    {q.topicName && (
                      <span className="rounded border border-[#27272E] px-2 py-0.5 text-[10px] text-[#A1A1AA]">
                        {q.topicName}
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-semibold text-[#D95D24]">
                      {q.difficulty} · {q.xpReward} XP · Ans: {q.correctOption}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        q.published
                          ? 'bg-emerald-950 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {q.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#FAF7F2]">{q.questionText}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#27272E] px-2.5 py-1.5 text-[11px] text-[#FAF7F2] hover:bg-[#222229]"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#27272E] px-2.5 py-1.5 text-[11px] text-[#FAF7F2] hover:bg-[#222229]"
                  >
                    {q.published ? (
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
  );
}
