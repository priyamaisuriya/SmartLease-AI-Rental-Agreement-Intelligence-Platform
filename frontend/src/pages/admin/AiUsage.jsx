import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  RotateCcw,
  Trash2,
  Cpu,
  AlertTriangle,
  ExternalLink,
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
  Cell,
} from 'recharts';

import api from '../../services/api';
import StatCard from '../../components/admin/StatCard';
import ChartCard from '../../components/admin/ChartCard';
import StatusBadge from '../../components/admin/StatusBadge';

const PAGE_SIZE = 15;

const RANGES = [
  { label: 'All time', days: 0 },
  { label: '7 Days', days: 7 },
  { label: '30 Days', days: 30 },
  { label: '6 Months', days: 180 },
  { label: '1 Year', days: 365 },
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

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

const AiUsage = () => {
  const [days, setDays] = useState(0);
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [operationFilter, setOperationFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [page, setPage] = useState(1);

  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [clearingFailed, setClearingFailed] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [listError, setListError] = useState('');
  const [bannerMsg, setBannerMsg] = useState('');
  const [detailRow, setDetailRow] = useState(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const t = setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const loadStats = useCallback(async () => {
    try {
      setLoadingStats(true);
      setStatsError('');
      const statsRes = await api.get('/ai-usage/stats', {
        params: days ? { days } : {},
      });
      setStats(statsRes.data);
    } catch (err) {
      setStatsError(err.response?.data?.message || 'Failed to load AI usage statistics.');
    } finally {
      setLoadingStats(false);
    }
  }, [days]);

  const buildFilterParams = useCallback(
    (overrides = {}) => {
      const params = {
        page,
        limit: PAGE_SIZE,
        ...overrides,
      };
      if (days) params.days = days;
      if (operationFilter) params.operation = operationFilter;
      if (modelFilter) params.model = modelFilter;
      if (statusFilter) params.status = statusFilter;
      if (selectedUser?.userId) params.userId = selectedUser.userId;
      if (search) params.search = search;
      return params;
    },
    [days, page, operationFilter, modelFilter, statusFilter, selectedUser, search]
  );

  const loadUsageList = useCallback(async () => {
    try {
      setLoadingList(true);
      setListError('');
      const listRes = await api.get('/ai-usage', { params: buildFilterParams() });
      setRecent(listRes.data.usage || []);
      setPagination({
        page: listRes.data.page || 1,
        totalPages: Math.max(listRes.data.totalPages || 1, 1),
        total: listRes.data.total ?? 0,
      });
    } catch (err) {
      setListError(err.response?.data?.message || 'Failed to load AI usage logs.');
    } finally {
      setLoadingList(false);
    }
  }, [buildFilterParams]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadUsageList();
  }, [loadUsageList]);

  const handleRefresh = () => {
    setBannerMsg('');
    loadStats();
    loadUsageList();
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setSearch('');
    setOperationFilter('');
    setModelFilter('');
    setStatusFilter('');
    setSelectedUser(null);
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    searchInput || operationFilter || modelFilter || statusFilter || selectedUser
  );

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const res = await api.get('/ai-usage', {
        params: buildFilterParams({ page: 1, limit: 1000 }),
      });
      const rowsToExport = res.data.usage || [];
      const headers = [
        'Timestamp',
        'User',
        'Email',
        'Feature',
        'Model',
        'Agreement',
        'Status',
        'Error',
      ];
      const rows = rowsToExport.map((r) => [
        new Date(r.createdAt).toISOString(),
        r.user?.name || 'Unknown',
        r.user?.email || '',
        OPERATION_LABELS[r.operation] || r.operation,
        r.model || 'Default',
        r.agreement?.title || r.agreement?.originalFileName || '',
        r.status,
        r.errorMessage || '',
      ]);

      const csv = [
        headers.map(csvCell).join(','),
        ...rows.map((row) => row.map(csvCell).join(',')),
      ].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-usage-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setListError(err.response?.data?.message || 'Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteLog = async (id) => {
    try {
      await api.delete(`/ai-usage/${id}`);
      if (detailRow?._id === id) setDetailRow(null);
      loadStats();
      loadUsageList();
    } catch (err) {
      setListError(err.response?.data?.message || 'Failed to delete log.');
    }
  };

  const handleClearFailed = async () => {
    if (!window.confirm('Delete all failed AI usage log entries? This cannot be undone.')) {
      return;
    }
    try {
      setClearingFailed(true);
      const res = await api.delete('/ai-usage/failed');
      setBannerMsg(res.data?.message || 'Cleared failed AI usage logs.');
      loadStats();
      loadUsageList();
    } catch (err) {
      setListError(err.response?.data?.message || 'Failed to clear failed logs.');
    } finally {
      setClearingFailed(false);
    }
  };

  const operationData = useMemo(() => {
    if (!stats?.operations) return [];
    return Object.entries(stats.operations).map(([key, calls]) => ({
      key,
      name: OPERATION_LABELS[key] || key,
      calls,
    }));
  }, [stats]);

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
            Monitor Gemini AI feature utilization, model health, top users, and request logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setPage(1);
            }}
            className="px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink focus:outline-none focus:border-lease-500 cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loadingStats || loadingList ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || pagination.total === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Engine Status Strip */}
      {stats?.config && (
        <div className="bg-white border border-border rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Cpu className="w-4 h-4 text-lease-600" />
              AI Engine:
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold ${
                stats.config.configured
                  ? 'bg-good-50 text-good-700'
                  : 'bg-risk-red-bg text-risk-red'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  stats.config.configured ? 'bg-good-700' : 'bg-risk-red'
                }`}
              />
              {stats.config.configured ? 'Gemini API Configured' : 'GEMINI_API_KEY Missing'}
            </span>
            <span className="text-text-muted">
              Primary: <strong className="font-mono text-ink">{stats.config.primaryModel}</strong>
            </span>
            <span className="text-text-muted">
              Fallback: <strong className="font-mono text-ink">{stats.config.fallbackModel}</strong>
            </span>
          </div>

          {days > 0 && stats.total === 0 && stats.allTimeTotal > 0 && (
            <button
              type="button"
              onClick={() => {
                setDays(0);
                setPage(1);
              }}
              className="font-semibold text-lease-600 hover:underline cursor-pointer"
            >
              0 requests in last {days} days — View all {stats.allTimeTotal} historical requests
            </button>
          )}
        </div>
      )}

      {bannerMsg && (
        <div className="flex items-center justify-between gap-3 p-3.5 text-sm rounded-xl border border-good-500/30 bg-good-50 text-good-700">
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg('')} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {statsError && (
        <div className="flex items-center justify-between gap-3 p-3.5 text-sm rounded-xl border border-risk-red/30 text-risk-red bg-risk-red-bg">
          <span>{statsError}</span>
          <button type="button" onClick={loadStats} className="font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {loadingStats && !stats ? (
        <div className="bg-white border border-border rounded-xl p-10 text-center text-sm text-text-muted">
          Loading AI usage analytics...
        </div>
      ) : (
        stats && (
          <>
            {/* Clickable KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div
                onClick={() => {
                  setStatusFilter('');
                  setPage(1);
                }}
                className="cursor-pointer"
              >
                <StatCard
                  title="Total AI Requests"
                  value={stats.total.toLocaleString('en-IN')}
                  desc={days ? `Last ${days} days` : 'All time'}
                  icon={BrainCircuit}
                />
              </div>
              <div
                onClick={() => {
                  setStatusFilter((prev) => (prev === 'success' ? '' : 'success'));
                  setPage(1);
                }}
                className="cursor-pointer"
              >
                <StatCard
                  title="Successful"
                  value={stats.successful.toLocaleString('en-IN')}
                  desc={statusFilter === 'success' ? 'Filtered (click to clear)' : 'Click to filter'}
                  icon={CheckCircle2}
                />
              </div>
              <div
                onClick={() => {
                  setStatusFilter((prev) => (prev === 'failed' ? '' : 'failed'));
                  setPage(1);
                }}
                className="cursor-pointer"
              >
                <StatCard
                  title="Failed"
                  value={stats.failed.toLocaleString('en-IN')}
                  desc={
                    failureRate !== null
                      ? `${failureRate}% failure rate`
                      : 'No requests yet'
                  }
                  icon={XCircle}
                />
              </div>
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
                    <div className="h-[300px] flex flex-col items-center justify-center text-center text-sm text-text-muted px-4">
                      <BrainCircuit className="w-9 h-9 text-border mb-2" />
                      <p className="font-medium text-ink">No AI requests recorded in this period.</p>
                      <p className="text-xs text-text-muted mt-1">
                        AI summaries, risk analyses, clause explanations, and chat queries will chart here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="w-full h-[300px] min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <LineChart data={stats.daily} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                          <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 12, fill: '#8A8577' }}
                            dy={8}
                          />
                          <YAxis
                            allowDecimals={false}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 12, fill: '#8A8577' }}
                          />
                          <RechartsTooltip contentStyle={tooltipStyle} />
                          <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }} />
                          <Line
                            type="monotone"
                            dataKey="total"
                            name="Total Requests"
                            stroke="#1B2A4A"
                            strokeWidth={2.5}
                            dot={{ r: 3.5 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="successful"
                            name="Successful"
                            stroke="#3F6B50"
                            strokeWidth={2.5}
                            dot={{ r: 3.5 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="failed"
                            name="Failed"
                            stroke="#C1443C"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </ChartCard>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-border min-w-0 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-semibold text-ink text-base">Top Users</h3>
                  <span className="text-xs text-text-muted">Click to filter logs</span>
                </div>
                {stats.topUsers.length === 0 ? (
                  <p className="text-sm text-text-muted my-auto text-center py-8">No usage yet.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {stats.topUsers.map((u, i) => {
                      const isSelected = selectedUser?.userId && selectedUser.userId === u.userId;
                      return (
                        <li key={`${u.email || u.name}-${i}`} className="py-2.5 first:pt-0 last:pb-0">
                          <div
                            className={`p-2 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                              isSelected ? 'bg-lease-50 ring-1 ring-lease-500/30' : 'hover:bg-paper'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (!u.userId) return;
                                setSelectedUser((prev) =>
                                  prev?.userId === u.userId ? null : { userId: u.userId, name: u.name }
                                );
                                setPage(1);
                              }}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-ink text-sm truncate">{u.name}</span>
                                {u.role && (
                                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-paper-card text-text-muted font-semibold shrink-0">
                                    {u.role}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-text-muted truncate">{u.email || '—'}</div>
                              <div className="text-[11px] text-text-faint mt-0.5">
                                {u.successful} ok · {u.failed} failed
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {u.userId && (
                                <Link
                                  to={`/admin/users/${u.userId}`}
                                  title="View user profile"
                                  className="p-1.5 rounded-md text-text-muted hover:text-lease-600 hover:bg-white"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full bg-paper-card border border-border text-xs font-semibold text-ink">
                                {u.count}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Feature Utilization + Models & Recent Errors */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-border min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h3 className="font-semibold text-ink text-base">AI Feature Utilization</h3>
                  <span className="text-xs text-text-muted">Click a bar or pill to filter logs</span>
                </div>

                <div className="w-full h-[260px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={operationData}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="#E6E2D6" />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#8A8577' }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={145}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#1B2A4A', fontWeight: 500 }}
                      />
                      <RechartsTooltip cursor={{ fill: '#F5F2EA' }} contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="calls"
                        name="Requests"
                        radius={[0, 4, 4, 0]}
                        barSize={22}
                        className="cursor-pointer"
                        onClick={(entry) => {
                          if (!entry?.key) return;
                          setOperationFilter((prev) => (prev === entry.key ? '' : entry.key));
                          setPage(1);
                        }}
                      >
                        {operationData.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={
                              !operationFilter || operationFilter === entry.key
                                ? '#C9A24B'
                                : '#E6E2D6'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 pt-3 border-t border-border">
                  {operationData.map((op) => {
                    const active = operationFilter === op.key;
                    return (
                      <button
                        key={op.key}
                        type="button"
                        onClick={() => {
                          setOperationFilter((prev) => (prev === op.key ? '' : op.key));
                          setPage(1);
                        }}
                        className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                          active
                            ? 'bg-ink text-paper border-ink'
                            : 'bg-paper border-border text-ink hover:border-lease-500'
                        }`}
                      >
                        {op.name}: <strong>{op.calls}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Models & Recent Errors */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-border min-w-0 flex flex-col gap-5">
                <div>
                  <h3 className="font-semibold text-ink text-base mb-3">Models Used</h3>
                  {!stats.models || stats.models.length === 0 ? (
                    <p className="text-xs text-text-muted">No model telemetry recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {stats.models.map((m) => {
                        const label = m.model === '__default__' ? 'Default configured' : m.model;
                        const active = modelFilter === m.model;
                        return (
                          <button
                            key={m.model}
                            type="button"
                            onClick={() => {
                              setModelFilter((prev) => (prev === m.model ? '' : m.model));
                              setPage(1);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                              active
                                ? 'bg-lease-50 border-lease-500 text-ink'
                                : 'bg-paper border-border text-ink hover:bg-paper-card'
                            }`}
                          >
                            <span className="font-mono truncate">{label}</span>
                            <span className="shrink-0 font-semibold">
                              {m.count}
                              {m.failed > 0 ? (
                                <span className="text-risk-red ml-1">({m.failed} err)</span>
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="border-t border-border pt-4">
                  <h3 className="font-semibold text-ink text-sm mb-2.5 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-risk-amber shrink-0" />
                    Top Error Reasons
                  </h3>
                  {!stats.recentErrors || stats.recentErrors.length === 0 ? (
                    <p className="text-xs text-text-muted">No recorded AI errors in this range.</p>
                  ) : (
                    <ul className="space-y-2">
                      {stats.recentErrors.map((errItem, idx) => (
                        <li
                          key={idx}
                          className="p-2.5 rounded-lg bg-risk-red-bg/50 border border-risk-red/20 text-xs"
                        >
                          <div className="text-risk-red font-medium line-clamp-2" title={errItem.message}>
                            {errItem.message}
                          </div>
                          <div className="text-[11px] text-text-muted mt-1">
                            {errItem.count} occurrence{errItem.count === 1 ? '' : 's'}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </>
        )
      )}

      {/* Filterable Requests Log Table */}
      <div className="bg-white rounded-xl shadow-sm border border-border overflow-hidden flex flex-col w-full min-w-0">
        <div className="p-4 sm:p-5 border-b border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold text-ink text-base flex items-center gap-2">
              <Filter className="w-4 h-4 text-lease-600" />
              <span>AI Request Logs</span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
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

              {stats?.failed > 0 && (
                <button
                  type="button"
                  onClick={handleClearFailed}
                  disabled={clearingFailed}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-risk-red/25 bg-risk-red-bg text-xs font-medium text-risk-red hover:opacity-85 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {clearingFailed ? 'Clearing...' : 'Clear Failed Logs'}
                </button>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative min-w-0">
              <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search user, agreement, model, error..."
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
              className={inputCls}
            >
              <option value="">All features</option>
              {Object.entries(OPERATION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={modelFilter}
              onChange={(e) => {
                setModelFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="">All models</option>
              {(stats?.models || []).map((m) => (
                <option key={m.model} value={m.model}>
                  {m.model === '__default__' ? 'Default configured' : m.model}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="">All statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        {listError && (
          <div className="p-3.5 text-sm text-risk-red bg-risk-red-bg border-b border-risk-red/20 flex items-center justify-between gap-2">
            <span>{listError}</span>
            <button type="button" onClick={loadUsageList} className="font-semibold underline cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {/* Mobile Cards (< md) */}
        <div className="md:hidden divide-y divide-border">
          {loadingList ? (
            <div className="p-8 text-center text-sm text-text-muted">Loading AI request logs...</div>
          ) : recent.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-muted">No AI requests match these filters.</div>
          ) : (
            recent.map((r) => (
              <div key={r._id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-ink">
                      {OPERATION_LABELS[r.operation] || r.operation}
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">
                      {r.user?.name || 'Unknown'} · {formatDateTime(r.createdAt)}
                    </div>
                  </div>
                  <StatusBadge status={r.status === 'success' ? 'Success' : 'Failed'} />
                </div>

                <div className="text-xs text-text-muted space-y-1 bg-paper rounded-lg p-2.5 border border-border/60">
                  <div>
                    Model: <span className="font-mono text-ink">{r.model || 'Default'}</span>
                  </div>
                  {(r.agreement?.title || r.agreement?.originalFileName) && (
                    <div className="truncate">
                      Agreement:{' '}
                      <span className="text-ink">
                        {r.agreement.title || r.agreement.originalFileName}
                      </span>
                    </div>
                  )}
                  {r.errorMessage && (
                    <div className="text-risk-red line-clamp-2">{r.errorMessage}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailRow(r)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink"
                  >
                    <Eye className="w-3.5 h-3.5 text-lease-600" />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLog(r._id)}
                    className="p-1.5 rounded-lg border border-border bg-paper text-text-muted hover:text-risk-red"
                    title="Delete log"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (md+) — 6 clean columns */}
        <div className="hidden md:block w-full overflow-x-auto scroll-thin">
          <table className="w-full min-w-[740px] text-left text-sm border-collapse">
            <thead className="bg-paper-card/80 text-text-muted text-[11px] font-semibold uppercase tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">When</th>
                <th className="px-4 py-3 whitespace-nowrap">User</th>
                <th className="px-4 py-3 whitespace-nowrap">Feature & Model</th>
                <th className="px-4 py-3 whitespace-nowrap">Agreement</th>
                <th className="px-4 py-3 whitespace-nowrap">Status & Note</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loadingList ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-text-muted">
                    Loading AI request logs...
                  </td>
                </tr>
              ) : recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-text-muted">
                    No AI requests match these filters.
                  </td>
                </tr>
              ) : (
                recent.map((r) => (
                  <tr key={r._id} className="hover:bg-paper/70 transition-colors">
                    <td className="px-4 py-3 align-top whitespace-nowrap text-xs text-text-muted">
                      {formatDateTime(r.createdAt)}
                    </td>

                    <td className="px-4 py-3 align-top max-w-[180px]">
                      {r.user?._id ? (
                        <Link
                          to={`/admin/users/${r.user._id}`}
                          className="font-medium text-ink hover:text-lease-600 hover:underline block truncate"
                          title={r.user.name}
                        >
                          {r.user.name || '—'}
                        </Link>
                      ) : (
                        <div className="font-medium text-ink truncate">{r.user?.name || '—'}</div>
                      )}
                      {r.user?.email && (
                        <div className="text-[11px] text-text-muted truncate" title={r.user.email}>
                          {r.user.email}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-medium text-ink">
                        {OPERATION_LABELS[r.operation] || r.operation}
                      </div>
                      <div className="font-mono text-[11px] text-text-muted mt-0.5">
                        {r.model || 'Default configured'}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top max-w-[190px]">
                      <div
                        className="truncate text-ink"
                        title={r.agreement?.title || r.agreement?.originalFileName || ''}
                      >
                        {r.agreement?.title || r.agreement?.originalFileName || '—'}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top max-w-[200px]">
                      <StatusBadge status={r.status === 'success' ? 'Success' : 'Failed'} />
                      {r.errorMessage && (
                        <div
                          className="text-[11px] text-risk-red truncate mt-1"
                          title={r.errorMessage}
                        >
                          {r.errorMessage}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 align-top whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailRow(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-lease-600" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(r._id)}
                          className="p-1.5 rounded-lg text-text-muted hover:text-risk-red hover:bg-risk-red-bg cursor-pointer"
                          title="Delete log"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
          className="fixed inset-0 z-50 bg-lease-800/20 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailRow(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-border bg-paper/50">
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
                    {formatDateTime(detailRow.createdAt)}
                  </p>
                </div>
                <StatusBadge status={detailRow.status === 'success' ? 'Success' : 'Failed'} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-paper border border-border/60 p-3 min-w-0">
                  <p className="text-xs text-text-muted">User</p>
                  {detailRow.user?._id ? (
                    <Link
                      to={`/admin/users/${detailRow.user._id}`}
                      onClick={() => setDetailRow(null)}
                      className="font-medium text-ink hover:text-lease-600 hover:underline mt-0.5 block truncate"
                    >
                      {detailRow.user.name || 'Unknown'}
                    </Link>
                  ) : (
                    <p className="font-medium text-ink mt-0.5">{detailRow.user?.name || 'Unknown'}</p>
                  )}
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

            <div className="p-4 border-t border-border flex items-center justify-between gap-2 bg-paper/40">
              <button
                type="button"
                onClick={() => handleDeleteLog(detailRow._id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-risk-red hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Log
              </button>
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
