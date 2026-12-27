import { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { MySQL, sql } from '@codemirror/lang-sql';
import { EditorView } from '@codemirror/view';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  addAdminSqlTestCase,
  createAdminSqlChallenge,
  deleteAdminSqlTestCase,
  updateAdminSqlChallenge,
  updateAdminSqlTestCase,
  validateAdminSqlChallenge,
} from '../../services/adminService';
import {
  ADMIN_SQL_MAX_EXECUTION_MS,
  ADMIN_SQL_MAX_ROWS,
  ADMIN_SQL_UNAVAILABLE_MESSAGE,
  extractAdminSqlError,
  validateAdminSqlChallengeForm,
  validateAdminSqlTestCaseForm,
} from '../../utils/adminSqlUtils';
import { getDifficultyBadgeClass } from '../../utils/sqlPracticeUtils';
import SqlSampleTablesPanel from '../sql/SqlSampleTablesPanel';

const EMPTY_FORM = {
  subjectId: '',
  topicId: '',
  slug: '',
  title: '',
  difficulty: 'EASY',
  challengeMode: 'QUERY',
  statement: '',
  schemaSql: '',
  schemaSummaryJson: '',
  starterQuery: '',
  explanation: '',
  orderSensitive: false,
  caseSensitiveColumns: false,
  maxExecutionMs: ADMIN_SQL_MAX_EXECUTION_MS,
  maxRows: ADMIN_SQL_MAX_ROWS,
  xpReward: 15,
  displayOrder: 0,
};

const EMPTY_CASE = {
  id: null,
  name: '',
  seedSql: '',
  verificationQuery: '',
  expectedResultJson: '{\n  "columns": ["id"],\n  "rows": [[1]]\n}',
  sample: true,
  orderIndex: 0,
};

function toFormState(detail, defaultSubjectId) {
  if (!detail) {
    return { ...EMPTY_FORM, subjectId: defaultSubjectId || '' };
  }
  return {
    subjectId: detail.subjectId ?? '',
    topicId: detail.topicId ?? '',
    slug: detail.slug ?? '',
    title: detail.title ?? '',
    difficulty: detail.difficulty ?? 'EASY',
    challengeMode: detail.challengeMode ?? 'QUERY',
    statement: detail.statement ?? '',
    schemaSql: detail.schemaSql ?? '',
    schemaSummaryJson: detail.schemaSummaryJson ?? '',
    starterQuery: detail.starterQuery ?? '',
    explanation: detail.explanation ?? '',
    orderSensitive: Boolean(detail.orderSensitive),
    caseSensitiveColumns: Boolean(detail.caseSensitiveColumns),
    maxExecutionMs: detail.maxExecutionMs ?? ADMIN_SQL_MAX_EXECUTION_MS,
    maxRows: detail.maxRows ?? ADMIN_SQL_MAX_ROWS,
    xpReward: detail.xpReward ?? 15,
    displayOrder: detail.displayOrder ?? 0,
  };
}

export default function SqlChallengeEditor({
  initialDetail,
  subjects,
  topicsBySubject,
  initialTab = 'details',
  onSaved,
  onClose,
}) {
  const defaultDbms = subjects.find((s) => String(s.slug).toLowerCase() === 'dbms')?.id || subjects[0]?.id || '';
  const [challengeId, setChallengeId] = useState(initialDetail?.id ?? null);
  const [published, setPublished] = useState(Boolean(initialDetail?.published));
  const [form, setForm] = useState(() => toFormState(initialDetail, defaultDbms));
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [saving, setSaving] = useState(false);

  const [tab, setTab] = useState(initialTab); // 'details' | 'test-cases' | 'validate' | 'preview'
  const [testCases, setTestCases] = useState(initialDetail?.testCases || []);
  const [caseForm, setCaseForm] = useState(EMPTY_CASE);
  const [caseErrors, setCaseErrors] = useState({});
  const [savingCase, setSavingCase] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [referenceQuery, setReferenceQuery] = useState('');
  const [confirmValidateOpen, setConfirmValidateOpen] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState(null);

  const sqlExtensions = useMemo(() => {
    const theme = EditorView.theme(
      {
        '&': {
          backgroundColor: '#18181B',
          color: '#FAF7F2',
          fontSize: '13px',
          fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
        },
        '.cm-content': { caretColor: '#D95D24', padding: '12px 0', minHeight: '160px' },
        '.cm-gutters': { backgroundColor: '#111114', color: '#71717A', borderRight: '1px solid #27272A' },
        '.cm-activeLine': { backgroundColor: '#27272A' },
      },
      { dark: true },
    );
    return [sql({ dialect: MySQL, upperCaseKeywords: true }), theme];
  }, []);

  const availableTopics = topicsBySubject[String(form.subjectId)] || [];

  const updateField = (key, value) => {
    setDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleBack = () => {
    if (dirty && !window.confirm('You have unsaved changes. Discard and return to SQL challenge list?')) {
      return;
    }
    onClose();
  };

  const handleSaveChallenge = async (e) => {
    e.preventDefault();
    if (saving) return;
    const errors = validateAdminSqlChallengeForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setBanner({ type: 'error', text: 'Please fix the highlighted validation errors.' });
      return;
    }

    setSaving(true);
    setBanner(null);
    const payload = {
      subjectId: Number(form.subjectId),
      topicId: form.topicId ? Number(form.topicId) : null,
      slug: String(form.slug).trim().toLowerCase(),
      title: String(form.title).trim(),
      difficulty: form.difficulty,
      statement: String(form.statement).trim(),
      challengeMode: form.challengeMode,
      schemaSql: String(form.schemaSql).trim(),
      schemaSummaryJson: String(form.schemaSummaryJson || '').trim() || null,
      starterQuery: String(form.starterQuery || '').trim() || null,
      explanation: String(form.explanation || '').trim() || null,
      orderSensitive: Boolean(form.orderSensitive),
      caseSensitiveColumns: Boolean(form.caseSensitiveColumns),
      maxExecutionMs: Number(form.maxExecutionMs),
      maxRows: Number(form.maxRows),
      xpReward: Number(form.xpReward),
      displayOrder: Number(form.displayOrder),
    };

    try {
      const saved = challengeId
        ? await updateAdminSqlChallenge(challengeId, payload)
        : await createAdminSqlChallenge(payload);
      setChallengeId(saved.id);
      setPublished(Boolean(saved.published));
      setTestCases(saved.testCases || []);
      setDirty(false);
      setFieldErrors({});
      setBanner({ type: 'success', text: challengeId ? 'SQL challenge updated.' : 'SQL challenge draft created.' });
      onSaved(saved);
    } catch (error) {
      const info = extractAdminSqlError(error, 'Could not save SQL challenge.');
      setBanner({ type: 'error', text: info.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTestCase = async (e) => {
    e.preventDefault();
    if (!challengeId || savingCase) return;
    const errors = validateAdminSqlTestCaseForm(caseForm, form.challengeMode);
    if (Object.keys(errors).length > 0) {
      setCaseErrors(errors);
      return;
    }
    setSavingCase(true);
    setBanner(null);
    const payload = {
      name: String(caseForm.name || '').trim() || null,
      seedSql: String(caseForm.seedSql).trim(),
      verificationQuery: String(caseForm.verificationQuery || '').trim() || null,
      expectedResultJson: String(caseForm.expectedResultJson).trim(),
      sample: Boolean(caseForm.sample),
      orderIndex: Number(caseForm.orderIndex ?? 0),
    };

    try {
      if (caseForm.id) {
        const updated = await updateAdminSqlTestCase(challengeId, caseForm.id, payload);
        setTestCases((prev) => prev.map((tc) => (tc.id === updated.id ? updated : tc)));
        setBanner({ type: 'success', text: 'Test case updated.' });
      } else {
        const created = await addAdminSqlTestCase(challengeId, payload);
        setTestCases((prev) => [...prev, created]);
        setBanner({ type: 'success', text: 'Test case added.' });
      }
      setCaseForm({ ...EMPTY_CASE, orderIndex: testCases.length + 1 });
      setCaseErrors({});
    } catch (error) {
      const info = extractAdminSqlError(error, 'Could not save test case.');
      setBanner({ type: 'error', text: info.message });
    } finally {
      setSavingCase(false);
    }
  };

  const handleDeleteTestCase = async (testCaseId) => {
    if (!challengeId) return;
    setBanner(null);
    try {
      await deleteAdminSqlTestCase(challengeId, testCaseId);
      setTestCases((prev) => prev.filter((tc) => tc.id !== testCaseId));
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: 'Test case deleted.' });
    } catch (error) {
      const info = extractAdminSqlError(error, 'Could not delete test case.');
      setBanner({ type: 'error', text: info.message });
    }
  };

  const handleValidateReference = async () => {
    if (!challengeId || validating) return;
    setConfirmValidateOpen(false);
    if (!referenceQuery.trim()) {
      setValidationResult({ status: 'error', message: 'Enter a reference SQL query before validating.' });
      return;
    }
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await validateAdminSqlChallenge(challengeId, referenceQuery);
      setValidationResult({
        status: res?.valid ? 'valid' : 'invalid',
        verdict: res?.verdict,
        passedCount: res?.passedCount ?? 0,
        totalCount: res?.totalCount ?? 0,
        executionTimeMs: res?.executionTimeMs,
        message: res?.message || 'Validation completed.',
      });
    } catch (error) {
      const info = extractAdminSqlError(error, 'Reference solution validation failed.');
      if (info.unavailable || info.status === 503) {
        setValidationResult({ status: 'unavailable', message: ADMIN_SQL_UNAVAILABLE_MESSAGE });
      } else {
        setValidationResult({ status: 'error', message: info.message });
      }
    } finally {
      setValidating(false);
    }
  };

  const sampleOnlyCases = testCases.filter((tc) => Boolean(tc.sample));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#18181B] hover:border-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold text-[#18181B]">
              {challengeId ? `Edit: ${form.title || 'SQL Challenge'}` : 'Create SQL Challenge'}
            </h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
              {published ? 'Published' : 'Draft'} · {form.challengeMode} · Admin Console
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-xl border border-[#E6E0D6] bg-white p-1" role="tablist">
        {[
          { id: 'details', label: 'Challenge Details' },
          { id: 'test-cases', label: `Test Cases (${testCases.length})`, disabled: !challengeId },
          { id: 'validate', label: 'Reference SQL & Validate', disabled: !challengeId },
          { id: 'preview', label: 'Student Preview' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            disabled={t.disabled}
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={[
              'min-h-[36px] shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40',
              tab === t.id ? 'bg-[#D95D24] text-white' : 'text-[#57534E] hover:text-[#18181B]',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-xl border p-3.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* DETAILS TAB */}
      {tab === 'details' && (
        <form onSubmit={handleSaveChallenge} className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Subject *</span>
              <select
                value={form.subjectId}
                onChange={(e) => {
                  updateField('subjectId', e.target.value);
                  updateField('topicId', '');
                }}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <option value="">Select subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {fieldErrors.subjectId && <span className="text-[11px] text-rose-700">{fieldErrors.subjectId}</span>}
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Topic</span>
              <select
                value={form.topicId}
                onChange={(e) => updateField('topicId', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <option value="">No topic</option>
                {availableTopics.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Difficulty *</span>
              <select
                value={form.difficulty}
                onChange={(e) => updateField('difficulty', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Mode *</span>
              <select
                value={form.challengeMode}
                onChange={(e) => updateField('challengeMode', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <option value="QUERY">QUERY (read-only SELECT)</option>
                <option value="DML">DML (disabled in sandbox)</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Title *</span>
              <input
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Select Active Employees"
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
              {fieldErrors.title && <span className="text-[11px] text-rose-700">{fieldErrors.title}</span>}
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Slug *</span>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => updateField('slug', e.target.value.toLowerCase())}
                placeholder="select-active-employees"
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
              {fieldErrors.slug && <span className="text-[11px] text-rose-700">{fieldErrors.slug}</span>}
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Problem Statement *</span>
            <textarea
              rows={4}
              value={form.statement}
              onChange={(e) => updateField('statement', e.target.value)}
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            {fieldErrors.statement && <span className="text-[11px] text-rose-700">{fieldErrors.statement}</span>}
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">
              Trusted Schema SQL (CREATE TABLE DDL — Admin Only) *
            </span>
            <textarea
              rows={4}
              value={form.schemaSql}
              onChange={(e) => updateField('schemaSql', e.target.value)}
              placeholder="CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(80) NOT NULL);"
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#18181B] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
            />
            {fieldErrors.schemaSql && <span className="text-[11px] text-rose-700">{fieldErrors.schemaSql}</span>}
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">
              Schema Summary JSON (Optional Student Display Metadata)
            </span>
            <textarea
              rows={4}
              value={form.schemaSummaryJson}
              onChange={(e) => updateField('schemaSummaryJson', e.target.value)}
              placeholder='{"tables":[{"name":"employees","columns":[{"name":"id","type":"INT","primaryKey":true}],"sampleRows":[[1]]}]}'
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
            />
            {fieldErrors.schemaSummaryJson && <span className="text-[11px] text-rose-700">{fieldErrors.schemaSummaryJson}</span>}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Starter Query</span>
              <textarea
                rows={3}
                value={form.starterQuery}
                onChange={(e) => updateField('starterQuery', e.target.value)}
                placeholder="SELECT * FROM employees;"
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Admin Explanation (Hidden from Students)</span>
              <textarea
                rows={3}
                value={form.explanation}
                onChange={(e) => updateField('explanation', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">XP Reward</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={form.xpReward}
                onChange={(e) => updateField('xpReward', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
              {fieldErrors.xpReward && <span className="text-[11px] text-rose-700">{fieldErrors.xpReward}</span>}
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Timeout (100–2000 ms)</span>
              <input
                type="number"
                min={100}
                max={2000}
                value={form.maxExecutionMs}
                onChange={(e) => updateField('maxExecutionMs', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
              {fieldErrors.maxExecutionMs && <span className="text-[11px] text-rose-700">{fieldErrors.maxExecutionMs}</span>}
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Max Rows (1–500)</span>
              <input
                type="number"
                min={1}
                max={500}
                value={form.maxRows}
                onChange={(e) => updateField('maxRows', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
              {fieldErrors.maxRows && <span className="text-[11px] text-rose-700">{fieldErrors.maxRows}</span>}
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Display Order</span>
              <input
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(e) => updateField('displayOrder', e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-[#18181B]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.orderSensitive}
                onChange={(e) => updateField('orderSensitive', e.target.checked)}
              />
              <span>Order-sensitive row comparison</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.caseSensitiveColumns}
                onChange={(e) => updateField('caseSensitiveColumns', e.target.checked)}
              />
              <span>Case-sensitive column names</span>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{challengeId ? 'Save Changes' : 'Create Draft'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TEST CASES TAB */}
      {tab === 'test-cases' && challengeId && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {testCases.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E6E0D6] bg-white p-6 text-center text-xs text-[#57534E]">
                No test cases added yet. At least one sample test case is required before publishing.
              </div>
            ) : (
              testCases.map((tc) => (
                <div key={tc.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E6E0D6] bg-white p-4 text-xs">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#18181B]">{tc.name || `Test Case #${tc.orderIndex + 1}`}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          tc.sample
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-[#E6E0D6] bg-[#18181B] text-[#FAF7F2]'
                        }`}
                      >
                        {tc.sample ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
                        {tc.sample ? 'Sample (Visible)' : 'Hidden (Admin Only)'}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[11px] text-[#57534E]">{tc.seedSql}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCaseForm({
                          id: tc.id,
                          name: tc.name || '',
                          seedSql: tc.seedSql || '',
                          verificationQuery: tc.verificationQuery || '',
                          expectedResultJson: tc.expectedResultJson || '',
                          sample: Boolean(tc.sample),
                          orderIndex: tc.orderIndex ?? 0,
                        });
                        setCaseErrors({});
                      }}
                      className="rounded-lg border border-[#E6E0D6] px-3 py-1.5 font-semibold text-[#18181B] hover:border-[#D95D24]"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === tc.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTestCase(tc.id)}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#E6E0D6] px-2.5 py-1.5 text-[#57534E]"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tc.id)}
                        aria-label="Delete test case"
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSaveTestCase} className="space-y-3 rounded-2xl border border-[#E6E0D6] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#18181B]">
              {caseForm.id ? 'Edit Test Case' : 'Add Test Case'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Name</span>
                <input
                  type="text"
                  value={caseForm.name}
                  onChange={(e) => setCaseForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Sample 1 / Edge case empty table"
                  className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Order Index</span>
                <input
                  type="number"
                  min={0}
                  value={caseForm.orderIndex}
                  onChange={(e) => setCaseForm((p) => ({ ...p, orderIndex: e.target.value }))}
                  className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Trusted Seed SQL (INSERT statements) *</span>
              <textarea
                rows={3}
                value={caseForm.seedSql}
                onChange={(e) => {
                  setCaseForm((p) => ({ ...p, seedSql: e.target.value }));
                  setCaseErrors((p) => ({ ...p, seedSql: undefined }));
                }}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#18181B] px-3 py-2 font-mono text-xs text-[#FAF7F2]"
              />
              {caseErrors.seedSql && <span className="text-[11px] text-rose-700">{caseErrors.seedSql}</span>}
            </label>

            {form.challengeMode === 'DML' && (
              <label className="block space-y-1">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Verification Query (Required for DML) *</span>
                <textarea
                  rows={2}
                  value={caseForm.verificationQuery}
                  onChange={(e) => {
                    setCaseForm((p) => ({ ...p, verificationQuery: e.target.value }));
                    setCaseErrors((p) => ({ ...p, verificationQuery: undefined }));
                  }}
                  className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
                />
                {caseErrors.verificationQuery && <span className="text-[11px] text-rose-700">{caseErrors.verificationQuery}</span>}
              </label>
            )}

            <label className="block space-y-1">
              <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">
                Expected Result JSON (strict columns + rows, max 128 KB) *
              </span>
              <textarea
                rows={5}
                value={caseForm.expectedResultJson}
                onChange={(e) => {
                  setCaseForm((p) => ({ ...p, expectedResultJson: e.target.value }));
                  setCaseErrors((p) => ({ ...p, expectedResultJson: undefined }));
                }}
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 font-mono text-xs"
              />
              {caseErrors.expectedResultJson && <span className="text-[11px] text-rose-700">{caseErrors.expectedResultJson}</span>}
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[#18181B]">
              <input
                type="checkbox"
                checked={caseForm.sample}
                onChange={(e) => setCaseForm((p) => ({ ...p, sample: e.target.checked }))}
              />
              <span>Visible sample test case (unchecked = hidden grading dataset)</span>
            </label>

            <div className="flex flex-wrap justify-end gap-2">
              {caseForm.id && (
                <button
                  type="button"
                  onClick={() => {
                    setCaseForm({ ...EMPTY_CASE, orderIndex: testCases.length });
                    setCaseErrors({});
                  }}
                  className="rounded-lg border border-[#E6E0D6] px-4 py-2 text-xs font-medium text-[#57534E]"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={savingCase}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
              >
                {savingCase ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{caseForm.id ? 'Update Test Case' : 'Add Test Case'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REFERENCE SQL & VALIDATE TAB */}
      {tab === 'validate' && challengeId && (
        <div className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-5">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-[#18181B]">
              Admin-Only Reference SQL Solution
            </h2>
            <p className="text-xs text-[#57534E]">
              Used strictly for on-demand validation via <code className="font-mono">POST /api/admin/sql/challenges/{challengeId}/validate</code>.
              Note: the current backend does not persist reference SQL or prior validation status; it is never exposed to students.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#27272A]">
            <CodeMirror
              value={referenceQuery}
              height="200px"
              extensions={sqlExtensions}
              onChange={(val) => setReferenceQuery(val)}
              basicSetup={{ lineNumbers: true, highlightActiveLineGutter: true, indentOnInput: true }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#57534E]">
              Validation never awards XP, never creates student solves, and runs only in the isolated sandbox.
            </span>
            <button
              type="button"
              disabled={validating}
              onClick={() => setConfirmValidateOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
            >
              {validating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>Validate Reference Solution</span>
            </button>
          </div>

          {validationResult && (
            <div
              role={validationResult.status === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs ${
                validationResult.status === 'valid'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : validationResult.status === 'unavailable'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {validationResult.status === 'unavailable' ? (
                <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : validationResult.status === 'valid' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div className="space-y-1">
                <p className="font-semibold">
                  {validationResult.status === 'unavailable'
                    ? 'Sandbox Unavailable'
                    : validationResult.verdict || validationResult.status}
                </p>
                <p>{validationResult.message}</p>
              </div>
            </div>
          )}

          {confirmValidateOpen && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            >
              <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-6 shadow-xl">
                <h3 className="font-display text-lg font-bold text-[#18181B]">Run Reference Validation?</h3>
                <p className="text-xs leading-relaxed text-[#57534E]">
                  This sends your query to the backend validation endpoint. All attempts are recorded in the admin audit log. No XP or student records are created.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmValidateOpen(false)}
                    className="rounded-lg border border-[#E6E0D6] px-4 py-2 text-xs font-semibold text-[#18181B]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleValidateReference()}
                    className="rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C]"
                  >
                    Confirm & Validate
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STUDENT PREVIEW TAB (NO HIDDEN CASES, NO REFERENCE SQL) */}
      {tab === 'preview' && (
        <div className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
            <span className="font-semibold">Student Preview Mode</span>
            <span>Hidden test cases, seed SQL, explanations, and reference SQL are excluded.</span>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className={`rounded border px-2 py-0.5 font-mono font-semibold ${getDifficultyBadgeClass(form.difficulty)}`}>
                {form.difficulty}
              </span>
              <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 font-mono font-semibold text-[#57534E]">
                {form.challengeMode}
              </span>
              <span className="font-mono font-semibold text-[#D95D24]">+{form.xpReward} XP</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#18181B]">{form.title || 'Untitled SQL Challenge'}</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#44403C]">
              {form.statement || 'No statement entered yet.'}
            </p>
          </div>
          <SqlSampleTablesPanel
            schemaSummaryJson={form.schemaSummaryJson}
            sampleTestCases={sampleOnlyCases}
          />
        </div>
      )}
    </div>
  );
}
