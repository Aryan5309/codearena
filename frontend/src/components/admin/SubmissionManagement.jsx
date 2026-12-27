import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Code2,
  Search,
  X,
} from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminSubjects,
  fetchAdminSubmissionDetail,
  fetchAdminSubmissions,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

export default function SubmissionManagement() {
  const [subjects, setSubjects] = useState([]);
  const [data, setData] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [username, setUsername] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [language, setLanguage] = useState('');
  const [verdict, setVerdict] = useState('');
  const [page, setPage] = useState(0);

  const [selectedDetail, setSelectedDetail] = useState(null);

  const requestKey = `${page}:${username}:${subjectId}:${language}:${verdict}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    fetchAdminSubjects().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const params = { page, size: 15 };
    if (username.trim()) params.username = username.trim();
    if (subjectId) params.subjectId = subjectId;
    if (language) params.language = language;
    if (verdict) params.verdict = verdict;

    fetchAdminSubmissions(params)
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load submissions.'));
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [page, username, subjectId, language, verdict, requestKey]);

  const handleInspectCode = async (id) => {
    setErrorMessage('');
    try {
      const detail = await fetchAdminSubmissionDetail(id);
      setSelectedDetail(detail);
    } catch (error) {
      setErrorMessage(extractAdminErrorMessage(error, 'Could not load submission code.'));
    }
  };

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#27272E] pb-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
          Evaluation Telemetry
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
          Submissions
        </h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Paginated student submissions across subjects, languages, and verdicts.
        </p>
      </div>

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" aria-hidden="true" />
          <input
            type="search"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setPage(0);
            }}
            placeholder="Search username..."
            aria-label="Filter by username"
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
          aria-label="Filter by language"
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Languages</option>
          <option value="java">java</option>
          <option value="python">python</option>
          <option value="cpp">cpp</option>
          <option value="c">c</option>
          <option value="javascript">javascript</option>
        </select>

        <select
          aria-label="Filter by verdict"
          value={verdict}
          onChange={(e) => {
            setVerdict(e.target.value);
            setPage(0);
          }}
          className="min-h-[40px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 font-mono text-xs text-[#FAF7F2] focus:border-[#D95D24] focus:outline-none"
        >
          <option value="">All Verdicts</option>
          <option value="ACCEPTED">ACCEPTED</option>
          <option value="WRONG_ANSWER">WRONG_ANSWER</option>
          <option value="COMPILATION_ERROR">COMPILATION_ERROR</option>
          <option value="RUNTIME_ERROR">RUNTIME_ERROR</option>
          <option value="TIME_LIMIT_EXCEEDED">TIME_LIMIT_EXCEEDED</option>
        </select>
      </div>

      {/* Submitted Source Viewer */}
      {selectedDetail && (
        <div className="space-y-3 rounded-xl border border-[#D95D24]/40 bg-[#16161B] p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#27272E] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#FAF7F2]">
                {selectedDetail.problemTitle} · @{selectedDetail.username}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-[#A1A1AA]">
                {selectedDetail.language} · {selectedDetail.verdict} ·{' '}
                {selectedDetail.executionTimeMs != null ? `${selectedDetail.executionTimeMs} ms` : '--'} ·{' '}
                {selectedDetail.memoryUsedKb != null ? `${selectedDetail.memoryUsedKb} KB` : '--'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              aria-label="Close source code viewer"
              className="rounded-lg p-1.5 text-[#A1A1AA] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <pre className="max-h-96 overflow-auto rounded-lg border border-[#27272E] bg-[#0F0F12] p-4 font-mono text-xs leading-relaxed text-[#E4E4E7]">
            {selectedDetail.sourceCode}
          </pre>
        </div>
      )}

      {/* Submissions Table */}
      <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
        {loading ? (
          <div className="p-8 text-center font-mono text-xs text-[#A1A1AA]">
            Loading submissions...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">
            No submissions found matching your filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Problem / Subject</th>
                    <th className="px-4 py-3">Lang</th>
                    <th className="px-4 py-3">Verdict</th>
                    <th className="px-4 py-3">Telemetry</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3 text-right">Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272E]">
                  {items.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#1D1D24]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#FAF7F2]">@{sub.username}</p>
                        <p className="text-[11px] text-[#71717A]">{sub.fullName}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#FAF7F2]">{sub.problemTitle}</p>
                        <p className="text-[11px] text-[#A1A1AA]">{sub.subjectName}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#E4E4E7]">{sub.language}</td>
                      <td className="px-4 py-3.5 font-mono">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            sub.verdict === 'ACCEPTED'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {sub.verdict}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                        {sub.executionTimeMs != null ? `${sub.executionTimeMs} ms` : '--'} ·{' '}
                        {sub.memoryUsedKb != null ? `${sub.memoryUsedKb} KB` : '--'}
                        {sub.xpAwarded > 0 ? ` · +${sub.xpAwarded} XP` : ''}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#71717A]">
                        {formatAdminDate(sub.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleInspectCode(sub.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#FAF7F2] hover:border-[#D95D24]"
                        >
                          <Code2 className="h-3 w-3" aria-hidden="true" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data?.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#27272E] bg-[#0F0F12]/40 px-4 py-3 text-xs text-[#A1A1AA]">
                <span className="font-mono text-[11px] tabular-nums">
                  Page {(data.page ?? 0) + 1} of {data.totalPages} ({data.totalElements} submissions)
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
