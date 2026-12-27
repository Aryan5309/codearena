import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
} from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminProblemDetail,
  fetchAdminProblems,
  fetchAdminSubjects,
  publishAdminProblem,
} from '../../services/adminService';
import ProblemEditor from './ProblemEditor';

export default function ProblemManagement() {
  const [subjects, setSubjects] = useState([]);
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [published, setPublished] = useState('');
  const [page, setPage] = useState(0);

  const [editorMode, setEditorMode] = useState(null); // null | { problem: null | detail }
  const [loadingDetail, setLoadingDetail] = useState(false);

  const requestKey = `${page}:${search}:${subjectId}:${difficulty}:${published}:${reloadTick}`;
  const loading = loadedKey !== requestKey;
  const loadProblems = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    fetchAdminSubjects()
      .then(setSubjects)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const params = { page, size: 15 };
    if (search.trim()) params.search = search.trim();
    if (subjectId) params.subjectId = subjectId;
    if (difficulty) params.difficulty = difficulty;
    if (published !== '') params.published = published === 'true';

    fetchAdminProblems(params)
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load problems.'));
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [page, search, subjectId, difficulty, published, requestKey]);

  const handleOpenEdit = async (id) => {
    setLoadingDetail(true);
    setErrorMessage('');
    try {
      const detail = await fetchAdminProblemDetail(id);
      setEditorMode({ problem: detail });
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not load problem details.'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleTogglePublish = async (prob) => {
    setFeedback('');
    setErrorMessage('');
    try {
      await publishAdminProblem(prob.id, !prob.published);
      setFeedback(
        !prob.published
          ? `Published "${prob.title}" and sent notifications to students.`
          : `Unpublished "${prob.title}" (moved to draft).`,
      );
      await loadProblems();
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not update publish status.'));
    }
  };

  if (editorMode) {
    return (
      <ProblemEditor
        subjects={subjects}
        initialProblem={editorMode.problem}
        onCancel={() => {
          setEditorMode(null);
          loadProblems();
        }}
        onSaved={(saved) => {
          setEditorMode(null);
          setFeedback(`Saved problem "${saved.title}".`);
          loadProblems();
        }}
      />
    );
  }

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#27272E] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
            Curriculum Authoring
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
            Problem Management
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Author coding challenges, configure public and hidden test cases, and publish to students.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditorMode({ problem: null })}
          className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C] sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Problem</span>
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

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search title or slug..."
            aria-label="Search problems"
            className="min-h-[40px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] pr-3 pl-9 text-xs text-[#FAF7F2] placeholder:text-[#71717A] focus:border-[#D95D24] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by subject"
          value={subjectId}
          onChange={(e) => {
            setSubjectId(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Difficulties</option>
          <option value="EASY">EASY</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HARD">HARD</option>
        </select>

        <select
          aria-label="Filter by publish status"
          value={published}
          onChange={(e) => {
            setPublished(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="true">Published</option>
          <option value="false">Drafts</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
        {loading || loadingDetail ? (
          <div className="p-8 text-center font-mono text-xs text-[#A1A1AA]">
            Loading problems...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">
            No problems match your filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Problem</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Difficulty</th>
                    <th className="px-4 py-3">XP</th>
                    <th className="px-4 py-3">Cases</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272E]">
                  {items.map((prob) => (
                    <tr key={prob.id} className="hover:bg-[#1D1D24]/60">
                      <td className="px-4 py-3.5 font-mono text-[#A1A1AA]">{prob.displayOrder}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-display text-sm font-semibold text-[#FAF7F2]">
                          {prob.title}
                        </p>
                        <p className="font-mono text-[11px] text-[#71717A]">{prob.slug}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#E4E4E7]">{prob.subjectName}</td>
                      <td className="px-4 py-3.5 font-mono">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            prob.difficulty === 'EASY'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : prob.difficulty === 'MEDIUM'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {prob.difficulty}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-[#FDBA74]">
                        +{prob.xpReward}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-[#A1A1AA]">
                        {prob.testCaseCount} ({prob.sampleTestCaseCount} sample)
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            prob.published
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-[#27272E] text-[#A1A1AA]'
                          }`}
                        >
                          {prob.published ? (
                            <>
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>PUBLISHED</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                              <span>DRAFT</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(prob.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2] hover:border-[#D95D24]"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(prob)}
                            className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                              prob.published
                                ? 'border-[#27272E] bg-[#0F0F12] text-[#A1A1AA] hover:text-white'
                                : 'border-[#D95D24]/40 bg-[#D95D24]/15 text-[#FDBA74] hover:bg-[#D95D24] hover:text-white'
                            }`}
                          >
                            {prob.published ? 'Unpublish' : 'Publish'}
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
                  Page {(data.page ?? 0) + 1} of {data.totalPages} ({data.totalElements} problems)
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
