/**
 * Pure validation & helper utilities for Admin SQL Challenge Management (Stage 19.3B).
 * Backend validation remains strictly authoritative. Never fakes validation or exposes secrets.
 */

export const ADMIN_SQL_UNAVAILABLE_MESSAGE =
  'SQL sandbox is currently unavailable. Reference solution validation cannot be performed yet.';

export const ADMIN_SQL_MAX_EXECUTION_MS = 2000;
export const ADMIN_SQL_MAX_ROWS = 500;
export const ADMIN_SQL_MAX_JSON_BYTES = 131072;

export function hasDuplicateJsonKeys(rawJson) {
  // Rejects duplicate keys at the same object depth using a lightweight scanner
  // (backend StrictDuplicateDetection remains authoritative).
  let i = 0;
  const n = rawJson.length;
  const stack = [];

  const skipWs = () => {
    while (i < n && /\s/.test(rawJson[i])) i += 1;
  };
  const readString = () => {
    let str = '';
    i += 1; // opening quote
    while (i < n) {
      const ch = rawJson[i];
      if (ch === '\\') {
        str += rawJson.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === '"') {
        i += 1;
        return str;
      }
      str += ch;
      i += 1;
    }
    return str;
  };

  while (i < n) {
    skipWs();
    if (i >= n) break;
    const ch = rawJson[i];
    if (ch === '{') {
      stack.push({ type: 'obj', keys: new Set(), expectKey: true });
      i += 1;
    } else if (ch === '}') {
      stack.pop();
      i += 1;
    } else if (ch === '[') {
      stack.push({ type: 'arr' });
      i += 1;
    } else if (ch === ']') {
      stack.pop();
      i += 1;
    } else if (ch === ',') {
      const top = stack[stack.length - 1];
      if (top?.type === 'obj') top.expectKey = true;
      i += 1;
    } else if (ch === ':') {
      const top = stack[stack.length - 1];
      if (top?.type === 'obj') top.expectKey = false;
      i += 1;
    } else if (ch === '"') {
      const key = readString();
      const top = stack[stack.length - 1];
      if (top?.type === 'obj' && top.expectKey) {
        if (top.keys.has(key)) return key;
        top.keys.add(key);
        top.expectKey = false;
      }
    } else {
      i += 1;
    }
  }
  return null;
}

export function validateExpectedResultJsonClient(rawJson) {
  if (!rawJson || !String(rawJson).trim()) {
    return 'Expected result JSON is required.';
  }
  const text = String(rawJson);
  const byteLength = new TextEncoder().encode(text).length;
  if (byteLength > ADMIN_SQL_MAX_JSON_BYTES) {
    return `Expected result JSON exceeds maximum size of ${ADMIN_SQL_MAX_JSON_BYTES} bytes.`;
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return 'Expected result JSON must be valid JSON.';
  }

  const dupKey = hasDuplicateJsonKeys(text);
  if (dupKey !== null) {
    return `Duplicate JSON key "${dupKey}" is not allowed.`;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return 'Expected result JSON must be an object with "columns" and "rows".';
  }
  const keys = Object.keys(parsed);
  for (const key of keys) {
    if (key !== 'columns' && key !== 'rows') {
      return `Unexpected field "${key}". Only "columns" and "rows" are allowed.`;
    }
  }
  if (!Array.isArray(parsed.columns) || parsed.columns.length === 0) {
    return '"columns" must be a non-empty array of column names.';
  }
  if (parsed.columns.length > 100) {
    return '"columns" must not exceed 100 entries.';
  }

  const seenCols = new Set();
  for (let i = 0; i < parsed.columns.length; i += 1) {
    const col = parsed.columns[i];
    if (typeof col !== 'string' || !col.trim()) {
      return `Column at index ${i} must be a non-blank string.`;
    }
    const lower = col.toLowerCase();
    if (seenCols.has(lower)) {
      return `Duplicate column name "${col}" is not allowed.`;
    }
    seenCols.add(lower);
  }

  if (!Array.isArray(parsed.rows)) {
    return '"rows" must be an array.';
  }
  if (parsed.rows.length > ADMIN_SQL_MAX_ROWS) {
    return `"rows" must not exceed ${ADMIN_SQL_MAX_ROWS} rows.`;
  }

  for (let r = 0; r < parsed.rows.length; r += 1) {
    const row = parsed.rows[r];
    if (!Array.isArray(row) || row.length !== parsed.columns.length) {
      return `Row ${r + 1} must be an array of length ${parsed.columns.length}.`;
    }
    for (let c = 0; c < row.length; c += 1) {
      const cell = row[c];
      const ok =
        cell === null ||
        typeof cell === 'string' ||
        typeof cell === 'number' ||
        typeof cell === 'boolean';
      if (!ok) {
        return `Row ${r + 1}, column ${c + 1} must be a scalar (string, number, boolean, or null).`;
      }
    }
  }
  return null;
}

export function validateAdminSqlChallengeForm(form) {
  const errors = {};
  if (!form?.subjectId) {
    errors.subjectId = 'Please select a subject.';
  }
  const slug = String(form?.slug || '').trim().toLowerCase();
  if (slug.length < 2 || slug.length > 120 || !/^[a-z0-9-]+$/.test(slug)) {
    errors.slug = 'Slug must be 2–120 lowercase letters, numbers, or hyphens.';
  }
  const title = String(form?.title || '').trim();
  if (title.length < 3 || title.length > 180) {
    errors.title = 'Title must be between 3 and 180 characters.';
  }
  if (!['EASY', 'MEDIUM', 'HARD'].includes(String(form?.difficulty || '').toUpperCase())) {
    errors.difficulty = 'Select EASY, MEDIUM, or HARD.';
  }
  if (!['QUERY', 'DML'].includes(String(form?.challengeMode || '').toUpperCase())) {
    errors.challengeMode = 'Select QUERY or DML.';
  }
  if (!String(form?.statement || '').trim()) {
    errors.statement = 'Problem statement is required.';
  }
  if (!String(form?.schemaSql || '').trim()) {
    errors.schemaSql = 'Trusted Schema SQL (CREATE TABLE DDL) is required.';
  }
  if (form?.schemaSummaryJson && String(form.schemaSummaryJson).trim()) {
    try {
      const parsed = JSON.parse(String(form.schemaSummaryJson));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.schemaSummaryJson = 'Schema summary must be a valid JSON object.';
      }
    } catch {
      errors.schemaSummaryJson = 'Schema summary must be valid JSON.';
    }
  }
  const execMs = Number(form?.maxExecutionMs ?? 2000);
  if (!Number.isInteger(execMs) || execMs < 100 || execMs > ADMIN_SQL_MAX_EXECUTION_MS) {
    errors.maxExecutionMs = `Execution timeout must be between 100 and ${ADMIN_SQL_MAX_EXECUTION_MS} ms.`;
  }
  const maxRows = Number(form?.maxRows ?? 500);
  if (!Number.isInteger(maxRows) || maxRows < 1 || maxRows > ADMIN_SQL_MAX_ROWS) {
    errors.maxRows = `Max rows must be between 1 and ${ADMIN_SQL_MAX_ROWS}.`;
  }
  const xp = Number(form?.xpReward);
  if (!Number.isInteger(xp) || xp < 0 || xp > 1000) {
    errors.xpReward = 'XP reward must be an integer between 0 and 1000.';
  }
  const order = Number(form?.displayOrder ?? 0);
  if (!Number.isInteger(order) || order < 0) {
    errors.displayOrder = 'Display order must be zero or positive.';
  }
  return errors;
}

export function validateAdminSqlTestCaseForm(form, challengeMode = 'QUERY') {
  const errors = {};
  if (!String(form?.seedSql || '').trim()) {
    errors.seedSql = 'Trusted seed SQL is required.';
  }
  if (String(challengeMode).toUpperCase() === 'DML' && !String(form?.verificationQuery || '').trim()) {
    errors.verificationQuery = 'Verification query is required for DML challenge test cases.';
  }
  const jsonErr = validateExpectedResultJsonClient(form?.expectedResultJson);
  if (jsonErr) {
    errors.expectedResultJson = jsonErr;
  }
  const orderIndex = Number(form?.orderIndex ?? 0);
  if (!Number.isInteger(orderIndex) || orderIndex < 0) {
    errors.orderIndex = 'Order index must be zero or positive.';
  }
  return errors;
}

export function extractAdminSqlError(error, fallback = 'SQL admin action failed.') {
  const status = error?.response?.status ?? null;
  if (status === 503) {
    return { status: 503, unavailable: true, message: ADMIN_SQL_UNAVAILABLE_MESSAGE };
  }
  if (status === 403) {
    return { status: 403, unavailable: false, message: 'Administrator privileges are required for this action.' };
  }
  if (status === 401) {
    return { status: 401, unavailable: false, message: 'Your session has expired. Please sign in again.' };
  }
  const serverMessage = error?.response?.data?.message;
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return { status, unavailable: false, message: serverMessage.trim() };
  }
  return { status, unavailable: false, message: fallback };
}

export function filterAdminSqlChallengesByTitle(items, search = '') {
  const list = Array.isArray(items) ? items : [];
  const q = String(search || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (item) =>
      String(item?.title || '').toLowerCase().includes(q) ||
      String(item?.slug || '').toLowerCase().includes(q),
  );
}
