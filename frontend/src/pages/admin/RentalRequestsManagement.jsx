import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Building2,
  User,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import StatusBadge from '../../components/admin/StatusBadge';
import api from '../../services/api';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  'pending',
  'accepted',
  'rejected',
  'agreement_pending',
  'agreement_accepted',
  'payment_pending',
  'payment_success',
  'confirmed',
  'active',
  'completed',
  'cancelled',
  'expired',
  'conflict',
];

const statusLabel = (status) =>
  status ? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Unknown';

const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
};

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const RentalRequestsManagement = () => {
  const [rentals, setRentals] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestToView, setRequestToView] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const t = setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const fetchRentals = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { page, limit: PAGE_SIZE };
      if (search) params.search = search;
      if (status) params.status = status;

      const res = await api.get('/admin/rentals', { params });
      setRentals(res.data.rentals || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load rental requests.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  const loadStats = useCallback(async () => {
    try {
      const res = await api.get('/admin/rentals/stats');
      setStats(res.data);
    } catch {
      // Stats are optional context; the list still works without them.
    }
  }, []);

  useEffect(() => {
    fetchRentals();
  }, [fetchRentals]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleResetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setPage(1);
  };

  const handleQuickFilter = (filterKey) => {
    setStatus((prev) => (prev === filterKey ? '' : filterKey));
    setPage(1);
  };

  const hasFilters = Boolean(searchInput || status);

  const statCards = stats
    ? [
        { key: '', label: 'Total Requests', value: stats.total, colorCls: 'text-ink' },
        { key: 'pending', label: 'Pending', value: stats.pending, colorCls: 'text-risk-amber' },
        { key: 'confirmed', label: 'Confirmed', value: stats.confirmed, colorCls: 'text-lease-600' },
        { key: 'active', label: 'Active', value: stats.active, colorCls: 'text-good-700' },
        { key: 'conflict', label: 'Conflicts', value: stats.conflict, colorCls: 'text-risk-red' },
      ]
    : [];

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-display font-bold text-ink">Rental Requests</h1>
          <p className="text-text-muted mt-1 text-sm">
            Track every rental request across booking, agreement, and payment stages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            fetchRentals();
            loadStats();
          }}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-4 h-4 text-text-muted ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Clickable Summary Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {statCards.map((card) => {
            const isSelected = card.key ? status === card.key : status === '';
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => (card.key ? handleQuickFilter(card.key) : handleResetFilters())}
                className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer min-w-0 ${
                  isSelected && card.key
                    ? 'border-lease-600 ring-1 ring-lease-500 shadow-sm'
                    : 'border-border hover:border-lease-500/40'
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted truncate">
                  {card.label}
                </div>
                <div className={`text-2xl font-display font-bold mt-1 ${card.colorCls}`}>
                  {card.value ?? 0}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col w-full min-w-0">
        {/* Search & Filter Toolbar */}
        <div className="p-4 border-b border-border flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by tenant, landlord, property, or city..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-56 pl-3 pr-9 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4 text-sm text-risk-red bg-risk-red-bg border-b border-risk-red/20">
            {error}
          </div>
        )}

        {/* Responsive Card Grid (< xl: phones, tablets, & smaller laptops with sidebar) */}
        <div className="xl:hidden p-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-text-muted">Loading rental requests...</div>
          ) : rentals.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">No rental requests found.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rentals.map((r) => (
                <div
                  key={r._id}
                  className="border border-border rounded-xl p-4 bg-white space-y-3 flex flex-col justify-between min-w-0 hover:border-lease-500/40 transition-colors"
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        {r.property?._id ? (
                          <Link
                            to={`/admin/properties/${r.property._id}`}
                            className="font-semibold text-ink text-sm hover:text-lease-600 hover:underline block truncate"
                            title={r.property.title}
                          >
                            {r.property.title || 'Unknown Property'}
                          </Link>
                        ) : (
                          <div className="font-semibold text-ink text-sm truncate">
                            {r.property?.title || 'Unknown Property'}
                          </div>
                        )}
                        <div className="text-xs text-text-muted truncate mt-0.5">
                          {[r.property?.city, r.property?.state].filter(Boolean).join(', ') || 'Location N/A'}
                        </div>
                      </div>
                      <div className="shrink-0">
                        <StatusBadge status={statusLabel(r.status)} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs bg-paper rounded-lg p-3 border border-border/60">
                      <div className="min-w-0">
                        <span className="text-text-muted block">Tenant</span>
                        <span className="font-medium text-ink truncate block" title={r.tenant?.name}>
                          {r.tenant?.name || 'Unknown'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-text-muted block">Landlord</span>
                        <span className="font-medium text-ink truncate block" title={r.landlord?.name}>
                          {r.landlord?.name || 'Unknown'}
                        </span>
                      </div>
                      <div>
                        <span className="text-text-muted block">Monthly Rent</span>
                        <span className="font-semibold text-ink">{money(r.monthlyRent)}</span>
                      </div>
                      <div>
                        <span className="text-text-muted block">Requested</span>
                        <span className="font-medium text-ink">{fmtDate(r.createdAt)}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-text-muted block">Rental Period</span>
                        <span className="font-medium text-ink">
                          {fmtDate(r.startDate)} – {fmtDate(r.endDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRequestToView(r)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-lease-600" />
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Wide Desktop Table View (xl+: fixed column proportions, zero horizontal overflow) */}
        <div className="hidden xl:block w-full">
          <table className="w-full table-fixed text-left text-sm border-collapse">
            <thead className="bg-paper-card/80 text-text-muted text-[11px] font-semibold uppercase tracking-wider border-b border-border">
              <tr>
                <th className="w-[26%] px-4 py-3.5">Property & Landlord</th>
                <th className="w-[18%] px-4 py-3.5">Tenant</th>
                <th className="w-[19%] px-4 py-3.5">Rental Period</th>
                <th className="w-[13%] px-4 py-3.5">Rent & Deposit</th>
                <th className="w-[15%] px-4 py-3.5">Status</th>
                <th className="w-[9%] px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-text-muted">
                    Loading rental requests...
                  </td>
                </tr>
              ) : rentals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-text-muted">
                    No rental requests found.
                  </td>
                </tr>
              ) : (
                rentals.map((r) => (
                  <tr key={r._id} className="hover:bg-paper/70 transition-colors">
                    <td className="px-4 py-3.5 align-top overflow-hidden">
                      {r.property?._id ? (
                        <Link
                          to={`/admin/properties/${r.property._id}`}
                          className="font-semibold text-ink hover:text-lease-600 hover:underline block truncate"
                          title={r.property.title}
                        >
                          {r.property.title || 'Unknown Property'}
                        </Link>
                      ) : (
                        <div className="font-semibold text-ink truncate">
                          {r.property?.title || 'Unknown Property'}
                        </div>
                      )}
                      <div
                        className="text-xs text-text-muted truncate mt-0.5"
                        title={`Landlord: ${r.landlord?.name || 'Unknown'}${r.property?.city ? ` · ${r.property.city}` : ''}`}
                      >
                        Landlord: {r.landlord?.name || 'Unknown'}
                        {r.property?.city ? ` · ${r.property.city}` : ''}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top overflow-hidden">
                      {r.tenant?._id ? (
                        <Link
                          to={`/admin/users/${r.tenant._id}`}
                          className="font-medium text-ink hover:text-lease-600 hover:underline block truncate"
                          title={r.tenant.name}
                        >
                          {r.tenant.name || 'Unknown'}
                        </Link>
                      ) : (
                        <div className="font-medium text-ink truncate">
                          {r.tenant?.name || 'Unknown'}
                        </div>
                      )}
                      {r.tenant?.email && (
                        <div className="text-xs text-text-muted truncate mt-0.5" title={r.tenant.email}>
                          {r.tenant.email}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top overflow-hidden">
                      <div className="text-xs font-medium text-ink truncate">
                        {fmtDate(r.startDate)} – {fmtDate(r.endDate)}
                      </div>
                      <div className="text-xs text-text-muted truncate mt-0.5">
                        Req: {fmtDate(r.createdAt)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top overflow-hidden">
                      <div className="font-semibold text-ink truncate">{money(r.monthlyRent)}/mo</div>
                      <div className="text-xs text-text-muted truncate mt-0.5">
                        Dep: {money(r.securityDeposit)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge status={statusLabel(r.status)} />
                    </td>

                    <td className="px-4 py-3.5 align-top text-right">
                      <button
                        type="button"
                        onClick={() => setRequestToView(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card hover:border-lease-500/40 transition-colors cursor-pointer whitespace-nowrap"
                        title="View Request Details"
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

      {/* Details Modal */}
      {requestToView && (
        <div
          className="fixed inset-0 z-50 bg-lease-800/20 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRequestToView(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border bg-paper/50 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display font-semibold text-ink text-lg">
                  Rental Request Details
                </h3>
                <p className="text-xs text-text-muted font-mono mt-0.5 truncate">
                  ID: {requestToView._id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestToView(null)}
                className="p-1.5 rounded-lg text-text-muted hover:text-ink hover:bg-paper cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto scroll-thin">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-lease-600 shrink-0" />
                    <h4 className="font-display font-semibold text-ink text-lg break-words">
                      {requestToView.property?.title || 'Unknown Property'}
                    </h4>
                  </div>
                  <p className="text-sm text-text-muted mt-0.5 break-words">
                    {[
                      requestToView.property?.address,
                      requestToView.property?.city,
                      requestToView.property?.state,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Location not specified'}
                  </p>
                  {requestToView.property?._id && (
                    <Link
                      to={`/admin/properties/${requestToView.property._id}`}
                      onClick={() => setRequestToView(null)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-lease-600 hover:underline mt-1.5"
                    >
                      View Property Details
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
                <div className="shrink-0">
                  <StatusBadge status={statusLabel(requestToView.status)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                  <p className="text-xs text-text-muted">Monthly Rent</p>
                  <p className="font-semibold text-ink mt-0.5">
                    {money(requestToView.monthlyRent)}
                  </p>
                </div>
                <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                  <p className="text-xs text-text-muted">Security Deposit</p>
                  <p className="font-semibold text-ink mt-0.5">
                    {money(requestToView.securityDeposit)}
                  </p>
                </div>
                <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                  <p className="text-xs text-text-muted flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Rental Period
                  </p>
                  <p className="font-medium text-ink mt-0.5 text-sm">
                    {fmtDate(requestToView.startDate)} – {fmtDate(requestToView.endDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                  <p className="text-xs text-text-muted">Requested On</p>
                  <p className="font-medium text-ink mt-0.5 text-sm">
                    {fmtDate(requestToView.createdAt)}
                  </p>
                </div>

                {requestToView.agreementAcceptedAt && (
                  <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                    <p className="text-xs text-text-muted">
                      Agreement Accepted (v{requestToView.acceptedAgreementVersion})
                    </p>
                    <p className="font-medium text-ink mt-0.5 text-sm">
                      {fmtDate(requestToView.agreementAcceptedAt)}
                    </p>
                  </div>
                )}
                {requestToView.paymentVerifiedAt && (
                  <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                    <p className="text-xs text-text-muted">Payment Verified</p>
                    <p className="font-medium text-ink mt-0.5 text-sm">
                      {fmtDate(requestToView.paymentVerifiedAt)}
                    </p>
                  </div>
                )}
                {requestToView.confirmedAt && (
                  <div className="rounded-xl bg-paper border border-border/70 p-3.5">
                    <p className="text-xs text-text-muted">Booking Confirmed</p>
                    <p className="font-medium text-ink mt-0.5 text-sm">
                      {fmtDate(requestToView.confirmedAt)}
                    </p>
                  </div>
                )}
              </div>

              {requestToView.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-risk-red-bg/50 border border-risk-red/20 text-sm">
                  <p className="text-xs font-semibold text-risk-red mb-1">Reason / Note</p>
                  <p className="text-ink break-words">{requestToView.rejectionReason}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
                <div className="rounded-xl bg-paper/70 border border-border/70 p-4 min-w-0">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-text-muted mb-2 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Tenant
                  </h5>
                  {requestToView.tenant?._id ? (
                    <Link
                      to={`/admin/users/${requestToView.tenant._id}`}
                      onClick={() => setRequestToView(null)}
                      className="font-semibold text-ink hover:text-lease-600 hover:underline block truncate"
                    >
                      {requestToView.tenant.name || 'Unknown'}
                    </Link>
                  ) : (
                    <p className="font-semibold text-ink truncate">
                      {requestToView.tenant?.name || 'Unknown'}
                    </p>
                  )}
                  <p className="text-xs text-text-muted truncate mt-0.5">
                    {requestToView.tenant?.email || 'N/A'}
                  </p>
                  {requestToView.tenant?.phone && (
                    <p className="text-xs text-text-muted mt-0.5">{requestToView.tenant.phone}</p>
                  )}
                </div>

                <div className="rounded-xl bg-paper/70 border border-border/70 p-4 min-w-0">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-text-muted mb-2 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Landlord
                  </h5>
                  {requestToView.landlord?._id ? (
                    <Link
                      to={`/admin/users/${requestToView.landlord._id}`}
                      onClick={() => setRequestToView(null)}
                      className="font-semibold text-ink hover:text-lease-600 hover:underline block truncate"
                    >
                      {requestToView.landlord.name || 'Unknown'}
                    </Link>
                  ) : (
                    <p className="font-semibold text-ink truncate">
                      {requestToView.landlord?.name || 'Unknown'}
                    </p>
                  )}
                  <p className="text-xs text-text-muted truncate mt-0.5">
                    {requestToView.landlord?.email || 'N/A'}
                  </p>
                  {requestToView.landlord?.phone && (
                    <p className="text-xs text-text-muted mt-0.5">
                      {requestToView.landlord.phone}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border flex justify-end bg-paper/40 shrink-0">
              <button
                type="button"
                onClick={() => setRequestToView(null)}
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

export default RentalRequestsManagement;
