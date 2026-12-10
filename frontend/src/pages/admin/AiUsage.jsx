import React, { useCallback, useEffect, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  XCircle,
  Percent,
  Search,
  RefreshCw,
  Download,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

import api from '../../services/api';
import StatCard from '../../components/admin/StatCard';
import ChartCard from '../../components/admin/ChartCard';
import StatusBadge from '../../components/admin/StatusBadge';

const PAGE_SIZE = 15;

const RANGES = [
  { label: '7 Days', days: 7 },
  { label: '30 Days', days: 30 },
  { label: '6 Months', days: 180 },
  { label: '1 Year', days: 365 },
  { label: 'All time', days: 0 },
];

const OPERATION_LABELS = {
  summary: 'Agreement Summary',
  risk_detection: 'Risk Detection',
  clause_explanation: 'Clause Explanation',
  question: 'Agreement Q&A',
  conditions_analysis: 'Conditions Analysis',
  document_chat: 'Document Chat',
};

const tooltipStyle = {
  borderRadius: '8px',
  border: '1px solid #E6E2D6',
  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  backgroundColor: '#fff',
};

const csvCell = (val) => {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const AiUsage = () => {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [operationFilter, setOperationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [page, setPage] = useState(1);

  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState('');
  const [detailRow, setDetailRow] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadStats = useCallback(async () => {
    try {
      setLoadingStats(true);
      setError('');
      const statsRes = await api.get('/ai-usage/stats', {
        params: days ? { days } : {},
      });
      setStats(statsRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load AI usage statistics.');
    } finally {
      setLoadingStats(false);
    }
  }, [days]);

  const loadUsageList = useCallback(async () => {
    try {
      setLoadingList(true);
      setError('');
      const params = {
        page,
        limit: PAGE_SIZE,
      };
      if (days) params.days = days;
      if (operationFilter) params.operation = operationFilter;
      if (statusFilter) params.status = statusFilter;
      if (selectedUser?.userId) params.userId = selectedUser.userId;
      if (search) params.search = search;

      const listRes = await api.get('/ai-usage', { params });
      setRecent(listRes.data.usage || []);
      setPagination({
        page: listRes.data.page || 1,
        totalPages: listRes.data.totalPages || 1,
        total: listRes.data.total ?? 0,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load AI usage logs.');
    } finally {
      setLoadingList(false);
    }
  }, [days, page, operationFilter, statusFilter, selectedUser, search]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadUsageList();
  }, [loadUsageList]);

  const handleRefresh = () => {
    loadStats();
    loadUsageList();
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'User', 'Email', 'Feature', 'Model', 'Agreement', 'Status', 'Error'];
    const rows = recent.map((r) => [
      new Date(r.createdAt).toISOString(),
      r.user?.name || 'Unknown',
      r.user?.email || '',
      OPERATION_LABELS[r.operation] || r.operation,
      r.model || '',
      r.agreement?.title || r.agreement?.originalFileName || '',
      r.status,
      r.errorMessage || '',
    ]);

    const csv = [headers.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-usage-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const operationData = stats
    ? Object.entries(stats.operations).map(([key, calls]) => ({
        name: OPERATION_LABELS[key] || key,
        calls,
      }))
    : [];

  const failureRate =
    stats && stats.total ? Math.round((stats.failed / stats.total) * 1000) / 10 : null;

  const inputCls =
    'px-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500';

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-display font-bold text-ink">AI Usage Dashboard</h1>
          <p className="text-text-muted mt-1 text-sm">
            Monitor AI feature utilization, reliability, and request logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setPage(1);
            }}
            className="px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink focus:outline-none focus:border-lease-500"
          >
            {RANGES.map((r) => (
              <option key={r.label} value={r.days}>
                {r.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingStats || loadingList}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingStats || loadingList ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={recent.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl border border-risk-red/30 text-risk-red bg-risk-red-bg">
          {error}
        </div>
      )}

      {loadingStats && !stats ? (
        <div className="bg-white border border-border rounded-xl p-10 text-center text-sm text-text-muted">
          Loading AI usage analytics...
        </div>
      ) : (
        stats && (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total AI Requests"
                value={stats.total.toLocaleString('en-IN')}
                desc={days ? `Last ${days} days` : 'All time'}
                icon={BrainCircuit}
              />
              <StatCard
                title="Successful"
                value={stats.successful.toLocaleString('en-IN')}
                desc="Completed responses"
                icon={CheckCircle2}
              />
              <StatCard
                title="Failed"
                value={stats.failed.toLocaleString('en-IN')}
                desc={failureRate !== null ? `${failureRate}% failure rate` : 'No requests yet'}
                icon={XCircle}
              />
              <StatCard
                title="Success Rate"
                value={stats.successRate !== null ? `${stats.successRate}%` : '—'}
                desc="Reliability score"
                icon={Percent}
              />
            </div>

            {/* Charts & Top Users */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 min-w-0">
                <ChartCard title="Requests Over Time">
                  {stats.daily.length === 0 ? (
                    <div className="h-[300px] flex items-center justify-center text-sm text-text-muted">
                      No AI requests recorded in this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={stats.daily} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} dy={8} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                        <RechartsTooltip contentStyle={tooltipStyle} />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }} />
                        <Line type="monotone" dataKey="total" name="Total Requests" stroke="#3F6B50" strokeWidth={3} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="failed" name="Failed" stroke="#C1443C" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </ChartCard>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-border min-w-0 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-semibold text-ink text-base">Top Users</h3>
                  <span className="text-xs text-text-muted">Click to filter</span>
                </div>
                {stats.topUsers.length === 0 ? (
                  <p className="text-sm text-text-muted my-auto text-center py-8">No usage yet.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {stats.topUsers.map((u, i) => {
                      const isSelected = selectedUser?.userId && selectedUser.userId === u.userId;
                      return (
                        <li key={`${u.email || u.name}-${i}`}>
                          <button
                            type="button"
                            onClick={() => {
                              if (!u.userId) return;
                              setSelectedUser((prev) =>
                                prev?.userId === u.userId ? null : { userId: u.userId, name: u.name }
                              );
                              setPage(1);
                            }}
                            className={`w-full py-3 px-2 rounded-lg flex items-center justify-between gap-3 text-left text-sm transition-colors cursor-pointer ${
                              isSelected ? 'bg-lease-50' : 'hover:bg-paper'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-medium text-ink block truncate">{u.name}</span>
                              <span className="block text-xs text-text-muted truncate">{u.email || '—'}</span>
                            </div>
                            <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-paper-card border border-border text-xs font-semibold text-ink">
                              {u.count}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Feature Utilization Bar Chart */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-border min-w-0">
              <h3 className="font-semibold text-ink text-base mb-4">AI Feature Utilization</h3>
              <div className="w-full min-w-0">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={operationData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="#E6E2D6" />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={145}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#1B2A4A', fontWeight: 500 }}
                    />
                    <RechartsTooltip cursor={{ fill: '#F5F2EA' }} contentStyle={tooltipStyle} />
                    <Bar dataKey="calls" name="Requests" fill="#C9A24B" radius={[0, 4, 4, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )
      )}

      {/* Filterable Requests Log Table */}
      <div className="bg-white rounded-xl shadow-sm border border-border overflow-hidden flex flex-col w-full min-w-0">
        <div className="p-4 sm:p-5 border-b border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-ink text-base flex items-center gap-2">
              <Filter className="w-4 h-4 text-lease-600" />
              <span>AI Request Logs</span>
            </h3>

            {selectedUser && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lease-50 border border-lease-200 px-3 py-1 text-xs font-medium text-lease-700">
                <span>User: {selectedUser.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setPage(1);
                  }}
                  className="hover:text-ink cursor-pointer"
                  aria-label="Clear user filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search user, agreement, model, or error..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className={`${inputCls} w-full pl-9`}
              />
            </div>

            <select
              value={operationFilter}
              onChange={(e) => {
                setOperationFilter(e.target.value);
                setPage(1);
              }}
              className={`${inputCls} w-full sm:w-48 shrink-0`}
            >
              <option value="">All features</option>
              {Object.entries(OPERATION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={`${inputCls} w-full sm:w-40 shrink-0`}
            >
              <option value="">All statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        <div className="w-full overflow-x-auto scroll-thin">
          <table className="w-full min-w-[880px] text-left text-sm border-collapse">
            <thead className="bg-paper-card/80 text-text-muted text-[11px] font-semibold uppercase tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">When</th>
                <th className="px-4 py-3 whitespace-nowrap">User</th>
                <th className="px-4 py-3 whitespace-nowrap">Feature</th>
                <th className="px-4 py-3 whitespace-nowrap">Model</th>
                <th className="px-4 py-3 whitespace-nowrap">Agreement</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Error</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loadingList ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-text-muted">
                    Loading AI request logs...
                  </td>
                </tr>
              ) : recent.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-text-muted">
                    No AI requests match these filters.
                  </td>
                </tr>
              ) : (
                recent.map((r) => (
                  <tr key={r._id} className="hover:bg-paper/70 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-text-muted">
                      {new Date(r.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 max-w-[160px]">
                      <div className="font-medium text-ink truncate" title={r.user?.name || 'Unknown'}>
                        {r.user?.name || '—'}
                      </div>
                      {r.user?.email && (
                        <div className="text-[11px] text-text-muted truncate">{r.user.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink">
                      {OPERATION_LABELS[r.operation] || r.operation}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-text-muted">
                      {r.model || 'default'}
                    </td>
                    <td className="px-4 py-3 max-w-[180px]">
                      <div
                        className="truncate text-ink"
                        title={r.agreement?.title || r.agreement?.originalFileName || ''}
                      >
                        {r.agreement?.title || r.agreement?.originalFileName || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={r.status === 'success' ? 'Success' : 'Failed'} />
                    </td>
                    <td
                      className="px-4 py-3 text-xs text-risk-red max-w-[180px] truncate"
                      title={r.errorMessage || ''}
                    >
                      {r.errorMessage || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => setDetailRow(r)}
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

        {/* Pagination */}
        <div className="p-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted bg-paper/30">
          <span>
            {pagination.total} request{pagination.total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loadingList}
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
              disabled={page >= (pagination.totalPages || 1) || loadingList}
              className="p-1.5 border border-border bg-white rounded-lg hover:bg-paper disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Request Detail Modal */}
      {detailRow && (
        <div
          className="fixed inset-0 z-50 bg-ink-dark/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailRow(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-border">
              <h3 className="font-display font-semibold text-ink text-lg">AI Request Details</h3>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="p-1 rounded-lg text-text-muted hover:text-ink hover:bg-paper cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto scroll-thin text-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">
                    {OPERATION_LABELS[detailRow.operation] || detailRow.operation}
                  </p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {new Date(detailRow.createdAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge status={detailRow.status === 'success' ? 'Success' : 'Failed'} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">User</p>
                  <p className="font-medium text-ink mt-0.5">{detailRow.user?.name || 'Unknown'}</p>
                  <p className="text-xs text-text-muted truncate">{detailRow.user?.email || '—'}</p>
                </div>
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Model</p>
                  <p className="font-mono text-xs font-medium text-ink mt-1">
                    {detailRow.model || 'Default configured model'}
                  </p>
                </div>
              </div>

              {detailRow.agreement && (
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Agreement</p>
                  <p className="font-medium text-ink mt-0.5 break-words">
                    {detailRow.agreement.title || detailRow.agreement.originalFileName || 'Agreement'}
                  </p>
                </div>
              )}

              {detailRow.errorMessage && (
                <div className="rounded-xl bg-risk-red-bg border border-risk-red/30 p-3.5">
                  <p className="text-xs font-semibold text-risk-red mb-1">Error Message</p>
                  <p className="text-xs text-risk-red whitespace-pre-wrap break-words">
                    {detailRow.errorMessage}
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex justify-end bg-paper/40">
              <button
                type="button"
                onClick={() => setDetailRow(null)}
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

export default AiUsage;
