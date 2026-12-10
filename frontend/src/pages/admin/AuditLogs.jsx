import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  ShieldCheck,
  Download,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Eye,
  X,
} from 'lucide-react';
import api from '../../services/api';
import StatusBadge from '../../components/admin/StatusBadge';

const PAGE_SIZE = 25;

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const toLocalStartIso = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
};

const toLocalEndIso = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
};

const formatModule = (mod) => {
  if (!mod) return 'System';
  return String(mod).replace(/_/g, ' ').toUpperCase();
};

const csvCell = (v) => {
  const s = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [modules, setModules] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  // Debounce search input without resetting page on initial mount.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const t = setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  useEffect(() => {
    const loadFilterOptions = async () => {
      try {
        const res = await api.get('/admin/logs/stats');
        const modList = (res.data.modules || res.data.moduleStats || [])
          .map((m) => (m.module || m._id || '').trim())
          .filter(Boolean);
        const uniqueMods = Array.from(new Set(modList.map((m) => m.toLowerCase())));
        setModules(uniqueMods);

        const actList = (res.data.actions || [])
          .map((a) => (a.action || a._id || '').trim())
          .filter(Boolean);
        setActions(Array.from(new Set(actList)));
      } catch {
        // Filter list is optional; the page still works without it.
      }
    };
    loadFilterOptions();
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      if (from && to && from > to) {
        setLogs([]);
        setPagination({ page: 1, totalPages: 1, total: 0 });
        setError('"From" date cannot be after "To" date.');
        setLoading(false);
        return;
      }

      const params = { page, limit: PAGE_SIZE };
      if (search) params.search = search;
      if (moduleFilter) params.module = moduleFilter;
      if (actionFilter) params.action = actionFilter;
      if (statusFilter) params.status = statusFilter;
      if (from) params.from = toLocalStartIso(from);
      if (to) params.to = toLocalEndIso(to);

      const res = await api.get('/admin/logs', { params });
      setLogs(res.data.logs || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, search, moduleFilter, actionFilter, statusFilter, from, to]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const resetPage = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    searchInput || search || moduleFilter || actionFilter || statusFilter || from || to
  );

  const handleClearFilters = () => {
    setSearchInput('');
    setSearch('');
    setModuleFilter('');
    setActionFilter('');
    setStatusFilter('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  const exportCsv = () => {
    const header = ['Date', 'User', 'Role', 'Action', 'Module', 'Description', 'Status'];
    const rows = logs.map((l) => [
      formatDateTime(l.createdAt),
      l.user?.name || 'System',
      l.user?.role || '',
      l.action,
      l.module,
      l.description,
      l.status,
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inputCls =
    'px-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500 w-full';

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-display font-bold text-ink flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-lease-600 shrink-0" />
            <span>Audit Logs</span>
          </h1>
          <p className="text-text-muted mt-1 text-sm">
            Track system-wide administrative actions and security events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters + Table Card */}
      <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col w-full min-w-0">
        <div className="p-4 border-b border-border space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="sm:col-span-2 lg:col-span-2 min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="User, action, module, or description..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className={`${inputCls} pl-9`}
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Module
              </label>
              <select value={moduleFilter} onChange={resetPage(setModuleFilter)} className={inputCls}>
                <option value="">All modules</option>
                {modules.map((m) => (
                  <option key={m} value={m}>
                    {formatModule(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Action
              </label>
              <select value={actionFilter} onChange={resetPage(setActionFilter)} className={inputCls}>
                <option value="">All actions</option>
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Status
              </label>
              <select value={statusFilter} onChange={resetPage(setStatusFilter)} className={inputCls}>
                <option value="">All statuses</option>
                <option value="success">Success</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div className="min-w-0 flex items-end gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-border bg-paper rounded-lg text-sm font-medium text-ink hover:bg-paper-card cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              ) : (
                <div className="w-full" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                From Date
              </label>
              <input
                type="date"
                value={from}
                onChange={resetPage(setFrom)}
                className={inputCls}
                aria-label="From date"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                To Date
              </label>
              <input
                type="date"
                value={to}
                onChange={resetPage(setTo)}
                className={inputCls}
                aria-label="To date"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 text-sm text-risk-red bg-risk-red-bg border-b border-risk-red/20">
            {error}
          </div>
        )}

        <div className="w-full overflow-x-auto scroll-thin">
          <table className="w-full min-w-[920px] text-left text-sm border-collapse">
            <thead className="bg-paper-card/80 text-text-muted text-[11px] font-semibold uppercase tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">User</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Action</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Module</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Description</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Date &amp; Time</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                    No logs match these filters.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l._id} className="hover:bg-paper/70 transition-colors">
                    <td className="px-4 py-3.5 max-w-[160px]">
                      <div className="font-medium text-ink truncate" title={l.user?.name || 'System'}>
                        {l.user?.name || 'System'}
                      </div>
                      {l.user?.role && (
                        <span className="block text-xs text-text-muted capitalize">
                          {l.user.role}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-ink">
                      {l.action}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-paper-card border border-border px-2 py-0.5 text-[11px] font-semibold text-ink">
                        {formatModule(l.module)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 max-w-[260px]">
                      <div className="truncate text-ink/85" title={l.description || ''}>
                        {l.description || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-text-muted">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={l.status === 'success' ? 'Success' : 'Failed'} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(l)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-lease-600" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted bg-paper/30">
          <span>
            {pagination.total} log{pagination.total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="p-1.5 border border-border bg-white rounded-lg hover:bg-paper disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm">
              Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages || 1, p + 1))}
              disabled={page >= (pagination.totalPages || 1) || loading}
              className="p-1.5 border border-border bg-white rounded-lg hover:bg-paper disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Log Details Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 bg-lease-800/20 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-border">
              <h3 className="font-display font-semibold text-ink text-lg">Audit Log Details</h3>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1 rounded-lg text-text-muted hover:text-ink hover:bg-paper cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto scroll-thin text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-ink">{selectedLog.action}</p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {formatDateTime(selectedLog.createdAt)}
                  </p>
                </div>
                <StatusBadge status={selectedLog.status === 'success' ? 'Success' : 'Failed'} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">User</p>
                  <p className="font-medium text-ink mt-0.5">{selectedLog.user?.name || 'System'}</p>
                  {selectedLog.user?.email && (
                    <p className="text-xs text-text-muted truncate">{selectedLog.user.email}</p>
                  )}
                </div>
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Module</p>
                  <p className="font-semibold text-ink mt-0.5">{formatModule(selectedLog.module)}</p>
                </div>
              </div>

              <div className="rounded-xl bg-paper border border-border/60 p-3">
                <p className="text-xs text-text-muted mb-1">Description</p>
                <p className="text-ink break-words">{selectedLog.description || '—'}</p>
              </div>

              {(selectedLog.ipAddress || selectedLog.targetType) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedLog.targetType && (
                    <div className="rounded-xl bg-paper border border-border/60 p-3">
                      <p className="text-xs text-text-muted">Target</p>
                      <p className="text-xs font-medium text-ink mt-0.5">
                        {selectedLog.targetType}
                        {selectedLog.targetId ? ` (${selectedLog.targetId})` : ''}
                      </p>
                    </div>
                  )}
                  {selectedLog.ipAddress && (
                    <div className="rounded-xl bg-paper border border-border/60 p-3">
                      <p className="text-xs text-text-muted">IP Address</p>
                      <p className="font-mono text-xs text-ink mt-0.5">{selectedLog.ipAddress}</p>
                    </div>
                  )}
                </div>
              )}

              {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted mb-1">Metadata</p>
                  <pre className="text-xs font-mono text-ink overflow-x-auto whitespace-pre-wrap break-words">
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex justify-end bg-paper/40">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogs;
