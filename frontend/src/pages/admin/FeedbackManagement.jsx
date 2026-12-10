import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Eye, Archive, CheckCircle, RotateCcw, Star, Loader2, X } from 'lucide-react';
import DataTable from '../../components/admin/DataTable';
import StatusBadge from '../../components/admin/StatusBadge';
import api from '../../services/api';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

const fmtDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Stars = ({ rating }) => (
  <div className="flex items-center gap-0.5 shrink-0">
    {[...Array(5)].map((_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${i < rating ? 'fill-gold text-gold' : 'text-border'}`}
      />
    ))}
  </div>
);

const FeedbackManagement = () => {
  const [feedbackData, setFeedbackData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [selected, setSelected] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');

  const fetchFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/admin/feedback');
      setFeedbackData(res.data);
    } catch (err) {
      console.error('Failed to fetch feedback:', err);
      setError('Failed to load feedback data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  const setStatus = async (id, status) => {
    try {
      setBusyId(id);
      await api.patch(`/admin/feedback/${id}/status`, { status });
      setFeedbackData((prev) => prev.map((f) => (f._id === id ? { ...f, status } : f)));
      setSelected((cur) => (cur && cur._id === id ? { ...cur, status } : cur));
    } catch (err) {
      alert(err.response?.data?.msg || 'Failed to update feedback status.');
    } finally {
      setBusyId('');
    }
  };

  const filteredData = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return feedbackData.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (ratingFilter && item.rating !== Number(ratingFilter)) return false;
      if (!q) return true;
      return (
        (item.user?.name || item.userName || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (item.feedback || '').toLowerCase().includes(q)
      );
    });
  }, [feedbackData, searchTerm, statusFilter, ratingFilter]);

  const summary = useMemo(() => {
    const total = feedbackData.length;
    const avg = total ? feedbackData.reduce((sum, f) => sum + (f.rating || 0), 0) / total : 0;
    return {
      total,
      fresh: feedbackData.filter((f) => f.status === 'new').length,
      avg: total ? avg.toFixed(1) : '—',
    };
  }, [feedbackData]);

  const columns = [
    {
      header: 'User',
      accessor: 'user',
      render: (row) => (
        <div className="max-w-[170px]">
          <div className="font-medium text-ink truncate" title={row.user?.name || row.userName || 'Anonymous'}>
            {row.user?.name || row.userName || 'Anonymous'}
          </div>
          {row.user?.email && (
            <div className="text-[11px] text-text-muted truncate" title={row.user.email}>
              {row.user.email}
            </div>
          )}
        </div>
      ),
    },
    { header: 'Rating', accessor: 'rating', render: (row) => <Stars rating={row.rating} /> },
    {
      header: 'Category',
      accessor: 'category',
      render: (row) => (
        <span className="inline-flex items-center rounded-md bg-paper-card border border-border px-2 py-0.5 text-xs font-medium text-ink">
          {row.category || 'General'}
        </span>
      ),
    },
    {
      header: 'Feedback',
      accessor: 'feedback',
      render: (row) => (
        <span className="text-sm text-ink/85 truncate block max-w-[240px]" title={row.feedback}>
          {row.feedback}
        </span>
      ),
    },
    { header: 'Date', accessor: 'createdAt', render: (row) => <span className="text-xs text-text-muted">{fmtDate(row.createdAt)}</span> },
    { header: 'Status', accessor: 'status', render: (row) => <StatusBadge status={cap(row.status)} /> },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="p-1.5 rounded-lg text-text-muted hover:text-lease-600 hover:bg-paper transition-colors cursor-pointer"
            title="View details"
            onClick={() => setSelected(row)}
          >
            <Eye className="w-4 h-4" />
          </button>
          {row.status === 'new' && (
            <button
              type="button"
              className="p-1.5 rounded-lg text-text-muted hover:text-lease-600 hover:bg-paper transition-colors disabled:opacity-40 cursor-pointer"
              title="Mark as reviewed"
              disabled={busyId === row._id}
              onClick={() => setStatus(row._id, 'reviewed')}
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          {row.status === 'archived' ? (
            <button
              type="button"
              className="p-1.5 rounded-lg text-text-muted hover:text-ink hover:bg-paper transition-colors disabled:opacity-40 cursor-pointer"
              title="Restore"
              disabled={busyId === row._id}
              onClick={() => setStatus(row._id, 'new')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              className="p-1.5 rounded-lg text-text-muted hover:text-ink hover:bg-paper transition-colors disabled:opacity-40 cursor-pointer"
              title="Archive"
              disabled={busyId === row._id}
              onClick={() => setStatus(row._id, 'archived')}
            >
              <Archive className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const inputCls =
    'px-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500';

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink">User Feedback</h1>
        <p className="text-text-muted mt-1 text-sm">Review feedback and ratings from platform users.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {[
          ['Total Feedback', summary.total, 'text-ink'],
          ['New / Unreviewed', summary.fresh, 'text-risk-amber'],
          ['Average Rating', summary.avg === '—' ? '—' : `${summary.avg} / 5`, 'text-lease-600'],
        ].map(([label, value, colorCls]) => (
          <div key={label} className="bg-white border border-border rounded-xl p-4 shadow-2xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{label}</div>
            <div className={`text-2xl font-display font-bold mt-1 ${colorCls}`}>{value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col w-full min-w-0">
        <div className="p-4 border-b border-border flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by user, category or text..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`${inputCls} w-full pl-9`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${inputCls} w-full md:w-44 shrink-0`}
          >
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className={`${inputCls} w-full md:w-40 shrink-0`}
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>{r} star{r === 1 ? '' : 's'}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 text-lease-600 animate-spin" />
          </div>
        ) : error ? (
          <div className="text-center py-20 text-risk-red">{error}</div>
        ) : filteredData.length === 0 ? (
          <div className="text-center py-16 text-text-muted">No feedback matches these filters.</div>
        ) : (
          <DataTable columns={columns} data={filteredData} />
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-lease-800/20 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-border">
              <h3 className="font-display font-semibold text-ink text-lg">Feedback Details</h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg text-text-muted hover:text-ink hover:bg-paper cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto scroll-thin">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink truncate">{selected.user?.name || selected.userName || 'Anonymous'}</p>
                  {selected.user?.email && <p className="text-sm text-text-muted truncate">{selected.user.email}</p>}
                </div>
                <StatusBadge status={cap(selected.status)} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Stars rating={selected.rating} />
                <span className="text-xs sm:text-sm text-text-muted">{selected.category} · {fmtDate(selected.createdAt)}</span>
              </div>
              <p className="text-sm text-ink whitespace-pre-wrap break-words p-3.5 bg-paper border border-border rounded-xl leading-relaxed">
                {selected.feedback}
              </p>
            </div>
            <div className="p-4 border-t border-border flex flex-wrap justify-end gap-2 bg-paper/40">
              {selected.status === 'new' && (
                <button
                  type="button"
                  onClick={() => setStatus(selected._id, 'reviewed')}
                  disabled={busyId === selected._id}
                  className="px-4 py-2 border border-border bg-white rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer"
                >
                  Mark reviewed
                </button>
              )}
              {selected.status === 'archived' ? (
                <button
                  type="button"
                  onClick={() => setStatus(selected._id, 'new')}
                  disabled={busyId === selected._id}
                  className="px-4 py-2 border border-border bg-white rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer"
                >
                  Restore
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus(selected._id, 'archived')}
                  disabled={busyId === selected._id}
                  className="px-4 py-2 border border-border bg-white rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer"
                >
                  Archive
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark transition-colors cursor-pointer"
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

export default FeedbackManagement;
