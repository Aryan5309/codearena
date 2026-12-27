import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  fetchAdminSqlChallengeDetail,
  fetchAdminSqlChallenges,
  fetchAdminSubjects,
  fetchAdminTopics,
  publishAdminSqlChallenge,
} from '../../services/adminService';
import {
  extractAdminSqlError,
  filterAdminSqlChallengesByTitle,
} from '../../utils/adminSqlUtils';
import { getDifficultyBadgeClass } from '../../utils/sqlPracticeUtils';
import SqlChallengeEditor from './SqlChallengeEditor';

export default function SqlChallengeManagement() {
  const [subjects, setSubjects] = useState([]);
  const [topicsBySubject, setTopicsBySubject] = useState({});
  const [filters, setFilters] = useState({ subjectId: '', topicId: '', difficulty: '', mode: '', published: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [retryToken, setRetryToken] = useState(0);

  const [pageData, setPageData] = useState({ items: [], totalElements: 0, totalPages: 0 });
  const [fetchedKey, setFetchedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [editorState, setEditorState] = useState(null); // { detail, initialTab } | null
  const [openingId, setOpeningId] = useState(null);
  const [publishConfirm, setPublishConfirm] = useState(null); // { challenge, nextPublished }
  const [publishing, setPublishing] = useState(false);

  const requestKey = `${filters.subjectId}:${filters.topicId}:${filters.difficulty}:${filters.mode}:${filters.published}:${page}:${retryToken}`;

  useEffect(() => {
    let active = true;
    fetchAdminSubjects()
      .then(async (list) => {
        if (!active) return;
        setSubjects(list);
        const map = {};
        await Promise.all(
          list.map(async (sub) => {
            try {
              map[String(sub.id)] = await fetchAdminTopics(sub.id);
            } catch {
              map[String(sub.id)] = [];
            }
          }),
        );
        if (active) setTopicsBySubject(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = { page, size: 20 };
    if (filters.subjectId) params.subjectId = Number(filters.subjectId);
    if (filters.topicId) params.topicId = Number(filters.topicId);
    if (filters.difficulty) params.difficulty = filters.difficulty;
    if (filters.mode) params.mode = filters.mode;
    if (filters.published !== '') params.published = filters.published === 'true';

    fetchAdminSqlChallenges(params)
      .then((data) => {
        if (!active) return;
        setPageData({
          items: Array.isArray(data?.items) ? data.items : [],
          totalElements: Number(data?.totalElements ?? 0),
          totalPages: Number(data?.totalPages ?? 0),
        });
        setErrorMessage('');
        setFetchedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setPageData({ items: [], totalElements: 0, totalPages: 0 });
        setErrorMessage(extractAdminSqlError(error, 'Failed to load SQL challenges.').message);
        setFetchedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [filters, page, requestKey]);

  const loading = fetchedKey !== requestKey;
  const visibleItems = useMemo(
    () => filterAdminSqlChallengesByTitle(pageData.items, search),
    [pageData.items, search],
  );
  const selectedTopics = filters.subjectId ? topicsBySubject[String(filters.subjectId)] || [] : [];

  const handleOpenEditor = async (id, initialTab = 'details') => {
    if (!id) {
      setEditorState({ detail: null, initialTab: 'details' });
      return;
    }
    setOpeningId(id);
    setErrorMessage('');
    try {
      const detail = await fetchAdminSqlChallengeDetail(id);
      setEditorState({ detail, initialTab });
    } catch (error) {
      setErrorMessage(extractAdminSqlError(error, 'Could not open SQL challenge.').message);
    } finally {
      setOpeningId(null);
    }
  };

  const handleConfirmPublish = async () => {
    if (!publishConfirm || publishing) return;
    setPublishing(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await publishAdminSqlChallenge(publishConfirm.challenge.id, publishConfirm.nextPublished);
      setStatusMessage(
        publishConfirm.nextPublished
          ? `Published "${publishConfirm.challenge.title}".`
          : `Unpublished "${publishConfirm.challenge.title}". Existing student history is preserved.`,
      );
      setPublishConfirm(null);
      setRetryToken((t) => t + 1);
    } catch (error) {
      setErrorMessage(extractAdminSqlError(error, 'Could not update publication status.').message);
      setPublishConfirm(null);
    } finally {
      setPublishing(false);
    }
  };

  if (editorState) {
    return (
      <SqlChallengeEditor
        initialDetail={editorState.detail}
        subjects={subjects}
        topicsBySubject={topicsBySubject}
        initialTab={editorState.initialTab}
        onSaved={() => setRetryToken((t) => t + 1)}
        onClose={() => {
          setEditorState(null);
          setRetryToken((t) => t + 1);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#18181B]">
            SQL Challenges
          </h1>
          <p className="mt-1 text-xs text-[#57534E]">
            Manage DBMS SQL challenges, trusted datasets, test cases, and publication status. Sandbox execution remains disabled.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleOpenEditor(null)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New SQL Challenge</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#E6E0D6] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="space-y-1 lg:col-span-2">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Search (This Page)</span>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#57534E]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Title or slug..."
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] py-2 pr-3 pl-8 text-xs"
            />
          </div>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Subject</span>
          <select
            value={filters.subjectId}
            onChange={(e) => {
              setFilters((p) => ({ ...p, subjectId: e.target.value, topicId: '' }));
              setPage(0);
            }}
            className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-2 text-xs"
          >
            <option value="">All</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Topic</span>
          <select
            value={filters.topicId}
            onChange={(e) => {
              setFilters((p) => ({ ...p, topicId: e.target.value }));
              setPage(0);
            }}
            className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-2 text-xs"
          >
            <option value="">All</option>
            {selectedTopics.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Difficulty</span>
          <select
            value={filters.difficulty}
            onChange={(e) => {
              setFilters((p) => ({ ...p, difficulty: e.target.value }));
              setPage(0);
            }}
            className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-2 text-xs"
          >
            <option value="">All</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#57534E]">Status</span>
          <select
            value={filters.published}
            onChange={(e) => {
              setFilters((p) => ({ ...p, published: e.target.value }));
              setPage(0);
            }}
            className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-2 text-xs"
          >
            <option value="">All</option>
            <option value="true">Published</option>
            <option value="false">Draft</option>
          </select>
        </label>
      </div>

      {statusMessage && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1 font-semibold text-rose-800"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* List */}
      <section className="overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-xs text-[#57534E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            Loading SQL challenges...
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#57534E]">
            <Database className="mx-auto mb-2 h-6 w-6 text-[#A1A1AA]" aria-hidden="true" />
            <p className="font-semibold text-[#18181B]">No SQL challenges found</p>
            <p className="mt-1">Create a new draft SQL challenge to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead className="border-b border-[#E6E0D6] bg-[#FAF7F2] font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                <tr>
                  <th className="px-4 py-3">Challenge</th>
                  <th className="px-3 py-3">Topic</th>
                  <th className="px-3 py-3">Diff / Mode</th>
                  <th className="px-3 py-3">Cases</th>
                  <th className="px-3 py-3">XP</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D6]">
                {visibleItems.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#18181B]">{c.title}</p>
                      <p className="font-mono text-[10px] text-[#57534E]">{c.slug}</p>
                    </td>
                    <td className="px-3 py-3 text-[#57534E]">{c.topicName || '—'}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getDifficultyBadgeClass(c.difficulty)}`}>
                          {c.difficulty}
                        </span>
                        <span className="rounded border border-[#E6E0D6] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
                          {c.challengeMode}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[#57534E]">
                      {c.sampleTestCases}/{c.totalTestCases} sample
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-[#D95D24]">{c.xpReward}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.published
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {c.published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={openingId === c.id}
                          onClick={() => void handleOpenEditor(c.id, 'details')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1.5 font-semibold text-[#18181B] hover:border-[#D95D24]"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={openingId === c.id}
                          onClick={() => void handleOpenEditor(c.id, 'preview')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1.5 font-semibold text-[#57534E] hover:border-[#18181B]"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setPublishConfirm({ challenge: c, nextPublished: !c.published })}
                          className="rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1.5 font-semibold text-[#18181B] hover:border-[#D95D24]"
                        >
                          {c.published ? 'Unpublish' : 'Publish'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pageData.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-medium disabled:opacity-50"
          >
            Previous
          </button>
          <span className="font-mono text-[#57534E]">
            Page {page + 1} of {pageData.totalPages} ({pageData.totalElements} total)
          </span>
          <button
            type="button"
            disabled={page + 1 >= pageData.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-medium disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {/* Publish / Unpublish Confirmation Modal */}
      {publishConfirm && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#18181B]">
              {publishConfirm.nextPublished ? 'Publish SQL Challenge?' : 'Unpublish SQL Challenge?'}
            </h2>
            <p className="text-xs leading-relaxed text-[#57534E]">
              {publishConfirm.nextPublished
                ? `Publishing "${publishConfirm.challenge.title}" makes it discoverable to students. Backend validation requires at least one valid sample test case.`
                : `Unpublishing "${publishConfirm.challenge.title}" removes it from student discovery and blocks new submissions. Existing student submission history is preserved.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPublishConfirm(null)}
                className="rounded-lg border border-[#E6E0D6] px-4 py-2 text-xs font-semibold text-[#18181B]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleConfirmPublish()}
                className="rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
              >
                {publishing ? 'Updating...' : publishConfirm.nextPublished ? 'Confirm Publish' : 'Confirm Unpublish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
