import { Database, KeyRound, Link2, Table2 } from 'lucide-react';
import {
  formatSqlCell,
  parseExpectedResultTable,
  parseSchemaSummary,
} from '../../utils/sqlPracticeUtils';

function DataTableGrid({ columns, rows, caption }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#E6E0D6]">
      <table className="w-full min-w-[280px] border-collapse text-left text-xs">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-[#FAF7F2]">
          <tr className="border-b border-[#E6E0D6] font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
            {columns.map((col, idx) => (
              <th key={`${col}-${idx}`} className="whitespace-nowrap px-3 py-2">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E6E0D6] bg-white font-mono text-[11px]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={Math.max(1, columns.length)} className="px-3 py-3 text-center font-sans text-xs text-[#57534E]">
                No sample rows returned for this table.
              </td>
            </tr>
          ) : (
            rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {columns.map((_, cIdx) => {
                  const formatted = formatSqlCell(row[cIdx]);
                  return (
                    <td key={cIdx} className="whitespace-nowrap px-3 py-2 text-[#18181B]">
                      {formatted.isNull ? (
                        <span className="rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
                          NULL
                        </span>
                      ) : formatted.isEmptyString ? (
                        <span className="italic text-[#A1A1AA]">(empty)</span>
                      ) : (
                        formatted.text
                      )}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Renders only backend-provided schema metadata and sample expected output tables.
 * Never fabricates database tables or sample rows.
 */
export default function SqlSampleTablesPanel({ schemaSummaryJson, sampleTestCases = [] }) {
  const tables = parseSchemaSummary(schemaSummaryJson);
  const parsedSamples = sampleTestCases
    .map((tc, idx) => ({
      id: tc.id ?? idx,
      name: tc.name || `Sample ${idx + 1}`,
      table: parseExpectedResultTable(tc.expectedResultJson),
    }))
    .filter((entry) => entry.table !== null);

  if (tables.length === 0 && parsedSamples.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E6E0D6] bg-[#FAF7F2] p-6 text-center text-xs text-[#57534E]">
        <Database className="mx-auto mb-2 h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
        <p>No schema metadata or sample output tables were provided for this challenge.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {tables.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
            Database Schema
          </h3>
          {tables.map((table) => (
            <div key={table.name} className="space-y-2.5 rounded-xl border border-[#E6E0D6] bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Table2 className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-[#18181B]">{table.name}</span>
                </div>
                <span className="font-mono text-[10px] text-[#57534E]">
                  {table.columns.length} column{table.columns.length === 1 ? '' : 's'}
                </span>
              </div>

              {table.description && (
                <p className="text-xs text-[#57534E]">{table.description}</p>
              )}

              <div className="overflow-x-auto rounded-lg border border-[#E6E0D6]">
                <table className="w-full min-w-[260px] border-collapse text-left text-xs">
                  <thead className="bg-[#FAF7F2]">
                    <tr className="border-b border-[#E6E0D6] font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                      <th className="px-3 py-1.5">Column</th>
                      <th className="px-3 py-1.5">Type</th>
                      <th className="px-3 py-1.5">Keys / Null</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6] font-mono text-[11px]">
                    {table.columns.map((col) => (
                      <tr key={col.name}>
                        <td className="whitespace-nowrap px-3 py-1.5 font-semibold text-[#18181B]">
                          {col.name}
                        </td>
                        <td className="whitespace-nowrap px-3 py-1.5 text-[#57534E]">
                          {col.type || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {col.primaryKey && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 border border-amber-200">
                                <KeyRound className="h-2.5 w-2.5" aria-hidden="true" /> PK
                              </span>
                            )}
                            {col.foreignKey && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-semibold text-sky-800 border border-sky-200">
                                <Link2 className="h-2.5 w-2.5" aria-hidden="true" /> FK
                              </span>
                            )}
                            {!col.nullable && (
                              <span className="rounded bg-[#FAF7F2] px-1.5 py-0.5 text-[9px] font-semibold text-[#57534E] border border-[#E6E0D6]">
                                NOT NULL
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {table.sampleRows.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    Sample Rows
                  </p>
                  <DataTableGrid
                    columns={table.columns.map((c) => c.name)}
                    rows={table.sampleRows}
                    caption={`${table.name} sample rows`}
                  />
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {parsedSamples.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
            Expected Sample Output
          </h3>
          {parsedSamples.map((entry) => (
            <div key={entry.id} className="space-y-2">
              <p className="text-xs font-semibold text-[#18181B]">{entry.name}</p>
              <DataTableGrid
                columns={entry.table.columns}
                rows={entry.table.rows}
                caption={`${entry.name} expected output`}
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
