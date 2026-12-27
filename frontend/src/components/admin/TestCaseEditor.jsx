import { useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import {
  addAdminTestCase,
  deleteAdminTestCase,
  extractAdminErrorMessage,
  updateAdminTestCase,
} from '../../services/adminService';
import { validateTestCaseInput } from '../../utils/adminUtils';

export default function TestCaseEditor({
  problemId,
  testCases,
  onTestCasesChanged,
  draftMode = false,
  onDraftCasesChange,
}) {
  const [inputData, setInputData] = useState('');
  const [expectedOutput, setExpectedOutput] = useState('');
  const [sample, setSample] = useState(true);
  const [orderIndex, setOrderIndex] = useState((testCases?.length || 0) + 1);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const resetForm = (nextCount) => {
    setInputData('');
    setExpectedOutput('');
    setSample(true);
    setOrderIndex((nextCount ?? testCases.length) + 1);
    setEditingId(null);
    setErrorMessage('');
  };

  const handleEditStart = (tc) => {
    setEditingId(tc.id);
    setInputData(tc.inputData ?? '');
    setExpectedOutput(tc.expectedOutput ?? '');
    setSample(Boolean(tc.sample));
    setOrderIndex(tc.orderIndex ?? 1);
    setErrorMessage('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const validationErr = validateTestCaseInput({ inputData, expectedOutput });
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    const payload = {
      inputData,
      expectedOutput,
      sample: Boolean(sample),
      orderIndex: Number(orderIndex) || 1,
    };

    if (draftMode) {
      let next;
      if (editingId != null) {
        next = testCases.map((tc) => (tc.id === editingId ? { ...tc, ...payload } : tc));
      } else {
        next = [...testCases, { id: `draft-${Date.now()}`, ...payload }];
      }
      onDraftCasesChange(next);
      resetForm(next.length);
      return;
    }

    setSaving(true);
    setErrorMessage('');
    try {
      if (editingId != null) {
        await updateAdminTestCase(problemId, editingId, payload);
      } else {
        await addAdminTestCase(problemId, payload);
      }
      await onTestCasesChanged();
      resetForm(testCases.length + (editingId ? 0 : 1));
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not save test case.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tcId) => {
    if (draftMode) {
      const next = testCases.filter((tc) => tc.id !== tcId);
      onDraftCasesChange(next);
      if (editingId === tcId) resetForm(next.length);
      return;
    }

    setErrorMessage('');
    try {
      await deleteAdminTestCase(problemId, tcId);
      await onTestCasesChanged();
      if (editingId === tcId) resetForm(testCases.length - 1);
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not delete test case.'));
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#27272E] bg-[#0F0F12] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#FAF7F2]">
            Test Cases ({testCases.length})
          </h3>
          <p className="text-[11px] text-[#A1A1AA]">
            Sample cases are visible to students; hidden cases are strictly server-only.
          </p>
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {errorMessage}
        </p>
      )}

      {/* Existing Test Cases */}
      {testCases.length > 0 && (
        <div className="space-y-2.5">
          {testCases.map((tc, index) => (
            <div
              key={tc.id ?? index}
              className="rounded-lg border border-[#27272E] bg-[#16161B] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272E] pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#FAF7F2]">
                    Case #{tc.orderIndex ?? index + 1}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      tc.sample
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {tc.sample ? (
                      <>
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        <span>SAMPLE (PUBLIC)</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        <span>HIDDEN</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleEditStart(tc)}
                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2 py-1 text-[11px] text-[#FAF7F2] hover:border-[#D95D24]"
                  >
                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tc.id)}
                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2 py-1 text-[11px] text-rose-300 hover:border-rose-500"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#71717A]">Input</span>
                  <pre className="mt-0.5 overflow-x-auto rounded border border-[#27272E] bg-[#0F0F12] p-2 font-mono text-[11px] text-[#E4E4E7]">
                    {tc.inputData}
                  </pre>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#71717A]">
                    Expected Output
                  </span>
                  <pre className="mt-0.5 overflow-x-auto rounded border border-[#27272E] bg-[#0F0F12] p-2 font-mono text-[11px] text-[#E4E4E7]">
                    {tc.expectedOutput}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Test Case Subform */}
      <div className="space-y-3 rounded-lg border border-[#27272E] bg-[#16161B] p-3.5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D95D24]">
          {editingId != null ? 'Edit Test Case' : 'Add Test Case'}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tc-input" className="mb-1 block text-[11px] font-medium text-[#E4E4E7]">
              Input Data
            </label>
            <textarea
              id="tc-input"
              rows={3}
              value={inputData}
              onChange={(e) => setInputData(e.target.value)}
              placeholder={'4 9\n2 7 11 15'}
              className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tc-output" className="mb-1 block text-[11px] font-medium text-[#E4E4E7]">
              Expected Output
            </label>
            <textarea
              id="tc-output"
              rows={3}
              value={expectedOutput}
              onChange={(e) => setExpectedOutput(e.target.value)}
              placeholder="0 1"
              className="w-full rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#E4E4E7]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={sample}
                onChange={(e) => setSample(e.target.checked)}
                className="h-4 w-4 accent-[#D95D24]"
              />
              <span>Visible Sample Case</span>
            </label>

            <label className="inline-flex items-center gap-2">
              <span>Order</span>
              <input
                type="number"
                min={0}
                value={orderIndex}
                onChange={(e) => setOrderIndex(e.target.value)}
                className="w-16 rounded border border-[#27272E] bg-[#0F0F12] px-2 py-1 font-mono text-xs text-[#FAF7F2]"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            {editingId != null && (
              <button
                type="button"
                onClick={() => resetForm(testCases.length)}
                className="rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-white"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D95D24] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? 'Saving...' : editingId != null ? 'Update Case' : 'Add Test Case'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
