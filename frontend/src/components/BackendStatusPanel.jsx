import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { API_BASE_URL, BACKEND_WAKING_EVENT, fetchBackendHealth } from '../services/api';
import { formatColdStartNotice } from '../utils/coldStartUtils';

export default function BackendStatusPanel() {
  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'waking' | 'success' | 'error'
    data: null,
    errorMessage: '',
    wakeAttempt: 0,
    maxAttempts: 3,
    lastChecked: null,
  });

  const applySuccess = (data) => {
    setState({
      status: 'success',
      data,
      errorMessage: '',
      wakeAttempt: 0,
      maxAttempts: 3,
      lastChecked: new Date().toLocaleTimeString(),
    });
  };

  const applyError = (error) => {
    const detail =
      error.response?.data?.message ||
      (error.response ? `HTTP ${error.response.status}` : error.message) ||
      'Unable to reach backend server';

    setState({
      status: 'error',
      data: null,
      errorMessage: detail,
      wakeAttempt: 0,
      maxAttempts: 3,
      lastChecked: new Date().toLocaleTimeString(),
    });
  };

  useEffect(() => {
    let active = true;

    const handleWaking = (event) => {
      if (!active || !event?.detail?.waking) return;
      setState((prev) => ({
        ...prev,
        status: 'waking',
        wakeAttempt: event.detail.attempt || 1,
        maxAttempts: event.detail.maxAttempts || 3,
      }));
    };

    window.addEventListener(BACKEND_WAKING_EVENT, handleWaking);

    fetchBackendHealth()
      .then((data) => {
        if (active) applySuccess(data);
      })
      .catch((error) => {
        if (active) applyError(error);
      });

    return () => {
      active = false;
      window.removeEventListener(BACKEND_WAKING_EVENT, handleWaking);
    };
  }, []);

  const handleRecheck = async () => {
    setState((prev) => ({
      ...prev,
      status: 'loading',
      errorMessage: '',
      wakeAttempt: 0,
    }));

    try {
      const data = await fetchBackendHealth();
      applySuccess(data);
    } catch (error) {
      applyError(error);
    }
  };

  const endpointUrl = `${API_BASE_URL}/api/health`;

  const indicator = {
    loading: { dot: 'bg-amber-500', label: 'Checking API...' },
    waking: { dot: 'bg-amber-500 animate-pulse', label: 'Server Waking Up' },
    success: { dot: 'bg-emerald-600', label: 'Backend Connected' },
    error: { dot: 'bg-rose-600', label: 'Backend Offline' },
  }[state.status];

  const isBusy = state.status === 'loading' || state.status === 'waking';

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#E6E0D6] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-2 font-medium text-[#18181B]">
          <span className={`h-2 w-2 rounded-full ${indicator.dot}`} aria-hidden="true" />
          <span>{indicator.label}</span>
        </span>
        <code className="font-mono text-[11px] text-[#52525B]">GET {endpointUrl}</code>
        {state.status === 'waking' && (
          <span className="text-amber-800">
            · {formatColdStartNotice(state.wakeAttempt, state.maxAttempts)}
          </span>
        )}
        {state.status === 'success' && state.data?.message && (
          <span className="text-[#52525B]">· {state.data.message}</span>
        )}
        {state.status === 'error' && (
          <span className="text-rose-700">· {state.errorMessage}</span>
        )}
      </div>

      <button
        type="button"
        onClick={handleRecheck}
        disabled={isBusy}
        className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 self-start rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24] disabled:opacity-50 sm:self-auto"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <span>Recheck</span>
      </button>
    </div>
  );
}
