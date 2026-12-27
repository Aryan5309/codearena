/**
 * Pure utilities for DBMS SQL Challenge Library & Workspace UI (Stage 19.3A).
 * Never fabricates query results, XP, or submission records.
 */

export const SQL_UNAVAILABLE_MESSAGE =
  'SQL execution is temporarily unavailable. Practice mode is coming soon.';

export const SQL_DIFFICULTY_OPTIONS = ['ALL', 'EASY', 'MEDIUM', 'HARD'];
export const SQL_STATUS_OPTIONS = ['ALL', 'SOLVED', 'UNSOLVED'];

export function parseSchemaSummary(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') {
    return [];
  }
  try {
    const parsed = JSON.parse(rawJson);
    const rawTables = Array.isArray(parsed?.tables) ? parsed.tables : [];
    return rawTables
      .filter((t) => t && typeof t.name === 'string' && t.name.trim())
      .map((table) => {
        const columns = Array.isArray(table.columns)
          ? table.columns.map((col) => {
              if (typeof col === 'string') {
                return { name: col, type: '', primaryKey: false, foreignKey: false, nullable: true };
              }
              return {
                name: String(col?.name || ''),
                type: String(col?.type || col?.sqlType || ''),
                primaryKey: Boolean(col?.primaryKey || col?.pk),
                foreignKey: Boolean(col?.foreignKey || col?.fk),
                nullable: col?.nullable !== false,
              };
            }).filter((c) => c.name)
          : [];
        const sampleRows = Array.isArray(table.sampleRows)
          ? table.sampleRows.filter((row) => Array.isArray(row))
          : [];
        return {
          name: table.name.trim(),
          description: typeof table.description === 'string' ? table.description : '',
          columns,
          sampleRows,
        };
      });
  } catch {
    return [];
  }
}

export function parseExpectedResultTable(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') {
    return null;
  }
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.columns) || !Array.isArray(parsed.rows)) {
      return null;
    }
    const columns = parsed.columns.map((c) => String(c));
    const rows = parsed.rows.filter((r) => Array.isArray(r));
    return { columns, rows };
  } catch {
    return null;
  }
}

export function formatSqlCell(value) {
  if (value === null || value === undefined) {
    return { text: 'NULL', isNull: true, isEmptyString: false };
  }
  if (typeof value === 'boolean') {
    return { text: value ? 'TRUE' : 'FALSE', isNull: false, isEmptyString: false };
  }
  if (value === '') {
    return { text: '(empty)', isNull: false, isEmptyString: true };
  }
  return { text: String(value), isNull: false, isEmptyString: false };
}

export function filterSqlChallengesClientSide(items, { search = '', status = 'ALL' } = {}) {
  const list = Array.isArray(items) ? items : [];
  const query = String(search || '').trim().toLowerCase();
  const normalizedStatus = String(status || 'ALL').toUpperCase();

  return list.filter((item) => {
    if (normalizedStatus === 'SOLVED' && !item?.solved) return false;
    if (normalizedStatus === 'UNSOLVED' && item?.solved) return false;
    if (query) {
      const title = String(item?.title || '').toLowerCase();
      const slug = String(item?.slug || '').toLowerCase();
      const topic = String(item?.topicName || '').toLowerCase();
      if (!title.includes(query) && !slug.includes(query) && !topic.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

export function classifySqlApiError(error, fallback = 'Unable to load SQL practice data.') {
  const status = error?.response?.status ?? null;
  const serverMessage = error?.response?.data?.message;

  if (status === 503) {
    return { status: 503, unavailable: true, message: SQL_UNAVAILABLE_MESSAGE };
  }
  if (status === 429) {
    const retryAfter = error?.response?.headers?.['retry-after'];
    const suffix = retryAfter ? ` Please wait ${retryAfter}s before trying again.` : ' Please wait a moment before trying again.';
    return {
      status: 429,
      unavailable: false,
      message: `${typeof serverMessage === 'string' && serverMessage.trim() ? serverMessage.trim() : 'Too many SQL requests.'}${suffix}`,
    };
  }
  if (status === 401) {
    return { status: 401, unavailable: false, message: 'Please sign in to access SQL Practice.' };
  }
  if (status === 403) {
    return { status: 403, unavailable: false, message: 'You do not have permission to access this resource.' };
  }
  if (status === 404) {
    return { status: 404, unavailable: false, message: 'This SQL challenge could not be found or is unavailable.' };
  }
  if (!error?.response) {
    return { status: null, unavailable: false, message: 'Could not connect to CodeArena right now. Please check your connection and retry.' };
  }
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return { status, unavailable: false, message: serverMessage.trim() };
  }
  return { status, unavailable: false, message: fallback };
}

export function getSqlVerdictMeta(verdict) {
  switch (String(verdict || '').toUpperCase()) {
    case 'ACCEPTED':
      return { label: 'Accepted', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800' };
    case 'WRONG_ANSWER':
      return { label: 'Wrong Answer', badgeClass: 'border-rose-200 bg-rose-50 text-rose-800' };
    case 'SQL_ERROR':
      return { label: 'SQL Error', badgeClass: 'border-rose-200 bg-rose-50 text-rose-800' };
    case 'TIME_LIMIT_EXCEEDED':
      return { label: 'Time Limit', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800' };
    case 'OUTPUT_LIMIT_EXCEEDED':
      return { label: 'Output Limit', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800' };
    default:
      return { label: 'Error', badgeClass: 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E]' };
  }
}

export function getDifficultyBadgeClass(difficulty) {
  switch (String(difficulty || '').toUpperCase()) {
    case 'EASY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'MEDIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'HARD':
      return 'border-rose-200 bg-rose-50 text-rose-800';
    default:
      return 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E]';
  }
}

/**
 * Separates authoritative Coding, MCQ, and SQL XP without double-counting or inventing values.
 */
export function buildXpCategoryBreakdown(stats) {
  const safeNum = (val) => (typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0);
  const codingXp = safeNum(stats?.codingXp);
  const mcqXp = safeNum(stats?.mcqXp);
  const sqlXp = safeNum(stats?.sqlXp);
  const categorySum = codingXp + mcqXp + sqlXp;
  const totalXp = typeof stats?.totalXp === 'number' && Number.isFinite(stats.totalXp) && stats.totalXp >= 0
    ? stats.totalXp
    : categorySum;

  return { codingXp, mcqXp, sqlXp, totalXp, categorySum };
}
