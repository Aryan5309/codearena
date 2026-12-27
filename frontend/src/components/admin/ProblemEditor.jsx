import { useEffect, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import {
  createAdminProblem,
  extractAdminErrorMessage,
  fetchAdminProblemDetail,
  fetchAdminTopics,
  updateAdminProblem,
} from '../../services/adminService';
import { slugifyValue, validateAdminProblemForm } from '../../utils/adminUtils';
import TestCaseEditor from './TestCaseEditor';

export default function ProblemEditor({
  subjects,
  initialProblem,
  onSaved,
  onCancel,
}) {
  const isEditing = Boolean(initialProblem?.id);

  const [form, setForm] = useState({
    subjectId: initialProblem?.subjectId ?? subjects[0]?.id ?? '',
    topicId: initialProblem?.topicId ?? '',
    title: initialProblem?.title ?? '',
    slug: initialProblem?.slug ?? '',
    difficulty: initialProblem?.difficulty ?? 'EASY',
    statement: initialProblem?.statement ?? '',
    constraints: initialProblem?.constraints ?? '',
    inputFormat: initialProblem?.inputFormat ?? '',
    outputFormat: initialProblem?.outputFormat ?? '',
    sampleInput: initialProblem?.sampleInput ?? '',
    sampleOutput: initialProblem?.sampleOutput ?? '',
    explanation: initialProblem?.explanation ?? '',
    xpReward: initialProblem?.xpReward ?? 10,
    displayOrder: initialProblem?.displayOrder ?? 0,
    published: Boolean(initialProblem?.published),
  });

  const [testCases, setTestCases] = useState(initialProblem?.testCases || []);
  const [topics, setTopics] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!form.subjectId) {
      return undefined;
    }
    let active = true;
    fetchAdminTopics(form.subjectId)
      .then((list) => active && setTopics(list))
      .catch(() => active && setTopics([]));
    return () => {
      active = false;
    };
  }, [form.subjectId]);

  const refreshDetailCases = async () => {
    if (!initialProblem?.id) return;
    const fresh = await fetchAdminProblemDetail(initialProblem.id);
    setTestCases(fresh.testCases || []);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    const errors = validateAdminProblemForm(form, testCases.length);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subjectId: Number(form.subjectId),
        topicId: form.topicId ? Number(form.topicId) : null,
        slug: form.slug.trim().toLowerCase(),
        title: form.title.trim(),
        difficulty: form.difficulty,
        statement: form.statement.trim(),
        constraints: form.constraints.trim(),
        inputFormat: form.inputFormat.trim(),
        outputFormat: form.outputFormat.trim(),
        sampleInput: form.sampleInput,
        sampleOutput: form.sampleOutput,
        explanation: form.explanation.trim(),
        xpReward: Number(form.xpReward),
        displayOrder: Number(form.displayOrder) || 0,
        published: Boolean(form.published),
        testCases: isEditing
          ? undefined
          : testCases.map((tc) => ({
              inputData: tc.inputData,
              expectedOutput: tc.expectedOutput,
              sample: Boolean(tc.sample),
              orderIndex: tc.orderIndex ?? 1,
            })),
      };

      const saved = isEditing
        ? await updateAdminProblem(initialProblem.id, payload)
        : await createAdminProblem(payload);

      onSaved(saved);
    } catch (error) {
      setSubmitError(extractAdminErrorMessage(error, 'Could not save problem.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-[#27272E] bg-[#16161B] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272E] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 py-1.5 text-xs font-medium text-[#FAF7F2] hover:border-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-lg font-bold text-[#FAF7F2]">
            {isEditing ? `Edit Problem: ${initialProblem.title}` : 'Create New Problem'}
          </h2>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Problem'}</span>
        </button>
      </div>

      {submitError && (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="prob-title" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Problem Title *
          </label>
          <input
            id="prob-title"
            type="text"
            value={form.title}
            onChange={(e) => {
              const title = e.target.value;
              setForm((prev) => ({
                ...prev,
                title,
                slug: isEditing ? prev.slug : slugifyValue(title),
              }));
            }}
            placeholder="e.g. Binary Search Target"
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
          {fieldErrors.title && <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.title}</p>}
        </div>

        <div>
          <label htmlFor="prob-slug" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Slug *
          </label>
          <input
            id="prob-slug"
            type="text"
            value={form.slug}
            onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }))}
            placeholder="binary-search-target"
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
          {fieldErrors.slug && <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.slug}</p>}
        </div>

        <div>
          <label htmlFor="prob-subject" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Subject *
          </label>
          <select
            id="prob-subject"
            value={form.subjectId}
            onChange={(e) => setForm((prev) => ({ ...prev, subjectId: e.target.value, topicId: '' }))}
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
          {fieldErrors.subjectId && <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.subjectId}</p>}
        </div>

        <div>
          <label htmlFor="prob-topic" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Topic (Optional)
          </label>
          <select
            id="prob-topic"
            value={form.topicId}
            onChange={(e) => setForm((prev) => ({ ...prev, topicId: e.target.value }))}
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          >
            <option value="">No Topic</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="prob-difficulty" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Difficulty *
          </label>
          <select
            id="prob-difficulty"
            value={form.difficulty}
            onChange={(e) => {
              const difficulty = e.target.value;
              const defaultXp = difficulty === 'HARD' ? 30 : difficulty === 'MEDIUM' ? 20 : 10;
              setForm((prev) => ({
                ...prev,
                difficulty,
                xpReward: isEditing ? prev.xpReward : defaultXp,
              }));
            }}
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          >
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
        </div>

        <div>
          <label htmlFor="prob-xp" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            XP Reward *
          </label>
          <input
            id="prob-xp"
            type="number"
            min={1}
            max={1000}
            value={form.xpReward}
            onChange={(e) => setForm((prev) => ({ ...prev, xpReward: e.target.value }))}
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
          {fieldErrors.xpReward && <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.xpReward}</p>}
        </div>

        <div>
          <label htmlFor="prob-order" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Problem Order
          </label>
          <input
            id="prob-order"
            type="number"
            min={0}
            value={form.displayOrder}
            onChange={(e) => setForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#FAF7F2]">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((prev) => ({ ...prev, published: e.target.checked }))}
              className="h-4 w-4 accent-[#D95D24]"
            />
            <span>Publish immediately</span>
          </label>
        </div>
      </div>

      {fieldErrors.published && (
        <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          {fieldErrors.published}
        </p>
      )}

      <div>
        <label htmlFor="prob-statement" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
          Problem Statement *
        </label>
        <textarea
          id="prob-statement"
          rows={5}
          value={form.statement}
          onChange={(e) => setForm((prev) => ({ ...prev, statement: e.target.value }))}
          placeholder="Describe the problem clearly for students..."
          className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 text-sm text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        />
        {fieldErrors.statement && <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.statement}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="prob-constraints" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Constraints (semicolon or newline separated)
          </label>
          <textarea
            id="prob-constraints"
            rows={3}
            value={form.constraints}
            onChange={(e) => setForm((prev) => ({ ...prev, constraints: e.target.value }))}
            placeholder="1 <= n <= 10^5; -10^9 <= arr[i] <= 10^9"
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prob-input-format" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Input Format
          </label>
          <textarea
            id="prob-input-format"
            rows={3}
            value={form.inputFormat}
            onChange={(e) => setForm((prev) => ({ ...prev, inputFormat: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prob-output-format" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Output Format
          </label>
          <textarea
            id="prob-output-format"
            rows={3}
            value={form.outputFormat}
            onChange={(e) => setForm((prev) => ({ ...prev, outputFormat: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="prob-sample-in" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Sample Input (Overview Preview)
          </label>
          <textarea
            id="prob-sample-in"
            rows={3}
            value={form.sampleInput}
            onChange={(e) => setForm((prev) => ({ ...prev, sampleInput: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prob-sample-out" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
            Sample Output (Overview Preview)
          </label>
          <textarea
            id="prob-sample-out"
            rows={3}
            value={form.sampleOutput}
            onChange={(e) => setForm((prev) => ({ ...prev, sampleOutput: e.target.value }))}
            className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="prob-explanation" className="mb-1.5 block text-xs font-medium text-[#E4E4E7]">
          Explanation (Optional)
        </label>
        <textarea
          id="prob-explanation"
          rows={3}
          value={form.explanation}
          onChange={(e) => setForm((prev) => ({ ...prev, explanation: e.target.value }))}
          placeholder="Walk through the sample example or clarify edge cases..."
          className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        />
      </div>

      {/* Test Cases Editor */}
      <TestCaseEditor
        problemId={initialProblem?.id}
        testCases={testCases}
        draftMode={!isEditing}
        onDraftCasesChange={setTestCases}
        onTestCasesChanged={refreshDetailCases}
      />
    </form>
  );
}
