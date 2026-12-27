import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Shield } from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminAuditLogs,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';

export default function AdminAuditLogs() {
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [page, setPage] = useState(0);

  const requestKey = `${page}:${reloadTick}`;
  const loading = loadedKey !== requestKey;
  const loadLogs = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    fetchAdminAuditLogs({ page, size: 15 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractAdminErrorMessage(error, 'Failed to load audit logs.'));
        setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [page, requestKey]);

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="space-y-4 rounded-xl border border-[#27272E] bg-[#16161B] p-5">
      <div className="flex items-center justify-between border-b border-[#27272E] pb-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
            Admin Audit Logs
          </h2>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-xs text-[#FAF7F2] hover:border-[#D95D24]"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className="text-xs text-rose-300">
          {errorMessage}
        </p>
      )}

      {loading ? (
        <p className="py-6 text-center font-mono text-xs text-[#A1A1AA]">Loading audit logs...</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#A1A1AA]">No administrative events recorded yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#27272E] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="py-2 pr-3">Action</th>
                  <th className="px-3 py-2">Target</th>
                  <th className="px-3 py-2">Admin</th>
                  <th className="px-3 py-2">Metadata</th>
                  <th className="py-2 pl-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272E]">
                {items.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[#FDBA74]">
                      {log.actionType}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#FAF7F2]">
                      {log.targetEntity}
                      {log.targetEntityId != null ? ` #${log.targetEntityId}` : ''}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#A1A1AA]">
                      @{log.adminUsername}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#71717A]">
                      {log.metadataJson || '--'}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-[#71717A]">
                      {formatAdminDate(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data?.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#27272E] pt-3 text-xs text-[#A1A1AA]">
              <span className="font-mono text-[11px]">
                Page {(data.page ?? 0) + 1} of {data.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!data.hasPrevious}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={!data.hasNext}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
