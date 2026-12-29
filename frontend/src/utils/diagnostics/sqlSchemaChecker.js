/**
 * Schema-aware MySQL AST validator using CodeArena's existing `schemaSummaryJson`.
 * Zero DB connection, zero SQL execution. Emits non-blocking warnings when a query
 * references a table or column absent from the challenge schema.
 */

import { makeDiagnostic } from './diagnosticTypes.js';

/**
 * Parses `schemaSummaryJson` into lowercase Map<tableName, Set<columnName>>.
 */
export function parseSchemaTablesMap(schemaSummaryJson) {
  if (!schemaSummaryJson) return null;
  let parsed = schemaSummaryJson;
  if (typeof schemaSummaryJson === 'string') {
    try {
      parsed = JSON.parse(schemaSummaryJson);
    } catch {
      return null;
    }
  }
  const tablesArr = Array.isArray(parsed?.tables) ? parsed.tables : null;
  if (!tablesArr || tablesArr.length === 0) return null;

  const map = new Map();
  for (const t of tablesArr) {
    const tName = typeof t?.name === 'string' ? t.name.trim().toLowerCase() : '';
    if (!tName) continue;
    const cols = new Set();
    if (Array.isArray(t.columns)) {
      for (const c of t.columns) {
        const cName = typeof c?.name === 'string' ? c.name.trim().toLowerCase() : '';
        if (cName) cols.add(cName);
      }
    }
    map.set(tName, cols);
  }
  return map.size > 0 ? map : null;
}

function findTokenOffsetInStatement(stmtText, token) {
  if (!token) return 0;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`\\b${escaped}\\b`, 'i').exec(stmtText);
  return m ? m.index : 0;
}

function walkAstExpressions(node, onColumnRef) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkAstExpressions(item, onColumnRef);
    return;
  }
  if (node.type === 'column_ref' && typeof node.column === 'string' && node.column !== '*') {
    onColumnRef({
      tableOrAlias: typeof node.table === 'string' ? node.table : null,
      column: node.column,
    });
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'parent' || key === 'with' || key === 'from') continue;
    if (value && typeof value === 'object') {
      walkAstExpressions(value, onColumnRef);
    }
  }
}

/**
 * Validates one parsed `node-sql-parser` AST against `schemaTablesMap`.
 * Only runs conservatively on SELECT statements with known tables to avoid false positives.
 */
export function validateSqlAstAgainstSchema({
  ast,
  stmtText,
  stmtStartOffset,
  fullCode,
  lineStarts,
  schemaMap,
  engineId,
}) {
  const diagnostics = [];
  if (!ast || !schemaMap) return diagnostics;

  const astList = Array.isArray(ast) ? ast : [ast];
  for (const root of astList) {
    if (!root || typeof root !== 'object') continue;
    if (String(root.type || '').toLowerCase() !== 'select') continue;

    // Collect CTE names declared in WITH clause so we never warn about them
    const cteNames = new Set();
    if (Array.isArray(root.with)) {
      for (const cte of root.with) {
        const cteName = cte?.name?.value || cte?.name;
        if (typeof cteName === 'string' && cteName.trim()) {
          cteNames.add(cteName.trim().toLowerCase());
        }
      }
    }

    const fromItems = Array.isArray(root.from) ? root.from : [];
    const aliasToTable = new Map(); // lowercase alias/table -> real lowercase table name
    const knownTablesInScope = [];
    let hasDerivedOrCte = false;

    for (const f of fromItems) {
      if (!f || typeof f !== 'object') continue;
      if (f.expr) {
        hasDerivedOrCte = true;
        continue;
      }
      const rawTable = typeof f.table === 'string' ? f.table.trim() : '';
      if (!rawTable) continue;
      const lowerTable = rawTable.toLowerCase();
      if (cteNames.has(lowerTable)) {
        hasDerivedOrCte = true;
        continue;
      }
      if (!schemaMap.has(lowerTable)) {
        const relOffset = findTokenOffsetInStatement(stmtText, rawTable);
        diagnostics.push(
          makeDiagnostic(fullCode, lineStarts, {
            source: 'sql-schema',
            language: 'sql',
            engine: engineId,
            severity: 'warning',
            errorType: 'warning',
            from: stmtStartOffset + relOffset,
            to: stmtStartOffset + relOffset + rawTable.length,
            code: 'unknown-table',
            message: `Table "${rawTable}" was not found in this challenge's schema (${[...schemaMap.keys()].join(', ')}).`,
          }),
        );
        hasDerivedOrCte = true; // avoid cascading column warnings from unknown table
      } else {
        knownTablesInScope.push(lowerTable);
        aliasToTable.set(lowerTable, lowerTable);
        if (typeof f.as === 'string' && f.as.trim()) {
          aliasToTable.set(f.as.trim().toLowerCase(), lowerTable);
        }
      }
    }

    // Collect SELECT aliases so ORDER BY / HAVING referencing an alias won't false-warn
    const selectAliases = new Set();
    if (Array.isArray(root.columns)) {
      for (const col of root.columns) {
        if (typeof col?.as === 'string' && col.as.trim()) {
          selectAliases.add(col.as.trim().toLowerCase());
        }
      }
    }

    if (knownTablesInScope.length === 0) continue;

    const allKnownColumns = new Set();
    for (const t of knownTablesInScope) {
      for (const c of schemaMap.get(t) || []) allKnownColumns.add(c);
    }

    const reportedCols = new Set();
    const checkRef = ({ tableOrAlias, column }) => {
      const lowerCol = column.toLowerCase();
      if (selectAliases.has(lowerCol)) return;

      if (tableOrAlias) {
        const lowerOwner = tableOrAlias.toLowerCase();
        const realTable = aliasToTable.get(lowerOwner);
        if (!realTable) return; // alias belongs to CTE/outer query/derived table
        const cols = schemaMap.get(realTable);
        if (cols && cols.size > 0 && !cols.has(lowerCol)) {
          const key = `${lowerOwner}.${lowerCol}`;
          if (reportedCols.has(key)) return;
          reportedCols.add(key);
          const relOffset = findTokenOffsetInStatement(stmtText, `${tableOrAlias}.${column}`);
          const fallbackOffset = relOffset || findTokenOffsetInStatement(stmtText, column);
          diagnostics.push(
            makeDiagnostic(fullCode, lineStarts, {
              source: 'sql-schema',
              language: 'sql',
              engine: engineId,
              severity: 'warning',
              errorType: 'warning',
              from: stmtStartOffset + fallbackOffset,
              to: stmtStartOffset + fallbackOffset + (relOffset ? tableOrAlias.length + 1 + column.length : column.length),
              code: 'unknown-column',
              message: `Column "${column}" was not found on table "${realTable}".`,
            }),
          );
        }
        return;
      }

      if (!hasDerivedOrCte && allKnownColumns.size > 0 && !allKnownColumns.has(lowerCol)) {
        if (reportedCols.has(lowerCol)) return;
        reportedCols.add(lowerCol);
        const relOffset = findTokenOffsetInStatement(stmtText, column);
        diagnostics.push(
          makeDiagnostic(fullCode, lineStarts, {
            source: 'sql-schema',
            language: 'sql',
            engine: engineId,
            severity: 'warning',
            errorType: 'warning',
            from: stmtStartOffset + relOffset,
            to: stmtStartOffset + relOffset + column.length,
            code: 'unknown-column',
            message: `Column "${column}" was not found in [${knownTablesInScope.join(', ')}].`,
          }),
        );
      }
    };

    if (Array.isArray(root.columns)) walkAstExpressions(root.columns, checkRef);
    if (root.where) walkAstExpressions(root.where, checkRef);
    if (root.groupby) walkAstExpressions(root.groupby, checkRef);
    if (root.having) walkAstExpressions(root.having, checkRef);
    if (root.orderby) walkAstExpressions(root.orderby, checkRef);
  }

  return diagnostics;
}
