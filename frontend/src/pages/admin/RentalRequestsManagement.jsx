import React, { useCallback, useEffect, useState } from 'react';
import { Search, Eye, X, ChevronLeft, ChevronRight } from 'lucide-react';
import StatusBadge from '../../components/admin/StatusBadge';
import api from '../../services/api';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  'pending', 'accepted', 'rejected', 'agreement_pending', 'agreement_accepted',
  'payment_pending', 'payment_success', 'confirmed', 'active', 'completed',
  'cancelled', 'expired', 'conflict',
];

const statusLabel = (status) =>
  status ? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Unknown';

const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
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
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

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

  useEffect(() => {
    fetchRentals();
  }, [fetchRentals]);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const res = await api.get('/admin/rentals/stats');
        setStats(res.data);
      } catch (err) {
        // Stats are optional context; the table still works without them.
      }
    };
    loadStats();
  }, []);

  const inputCls =
    'px-3 py-2 bg-paper border border-border rounded-lg text-sm focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500';

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink">Rental Requests</h1>
        <p className="text-text-muted mt-1 text-sm">Track every rental request through the booking workflow.</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {[
            ['Total', stats.total, 'text-ink'],
            ['Pending', stats.pending, 'text-risk-amber'],
            ['Confirmed', stats.confirmed, 'text-lease-600'],
            ['Active', stats.active, 'text-good-700'],
            ['Conflicts', stats.conflict, 'text-risk-red'],
          ].map(([label, value, colorCls]) => (
            <div key={label} className="bg-white border border-border rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{label}</div>
              <div className={`text-2xl font-display font-bold mt-1 ${colorCls}`}>{value ?? 0}</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col w-full min-w-0">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by tenant, landlord, or property..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className={`${inputCls} w-full pl-9`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className={`${inputCls} w-full sm:w-52 shrink-0`}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </select>
        </div>

        {error && <div className="p-4 text-sm text-risk-red bg-risk-red-bg border-b border-risk-red/20">{error}</div>}

        <div className="w-full overflow-x-auto scroll-thin">
          <table className="w-full min-w-[920px] text-left text-sm border-collapse">
            <thead className="bg-paper-card/80 text-text-muted text-[11px] font-semibold uppercase tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">Tenant</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Property</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Landlord</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Rental Period</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Monthly Rent</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Requested</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-text-muted">Loading rental requests...</td></tr>
              ) : rentals.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-text-muted">No rental requests found.</td></tr>
              ) : rentals.map((r) => (
                <tr key={r._id} className="hover:bg-paper/70 transition-colors">
                  <td className="px-4 py-3.5 font-medium text-ink max-w-[160px]">
                    <div className="truncate" title={r.tenant?.name || 'Unknown'}>
                      {r.tenant?.name || 'Unknown'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-ink max-w-[200px]">
                    <div className="truncate" title={r.property?.title || 'Unknown Property'}>
                      {r.property?.title || 'Unknown Property'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-text-muted max-w-[160px]">
                    <div className="truncate" title={r.landlord?.name || 'Unknown'}>
                      {r.landlord?.name || 'Unknown'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-ink text-xs sm:text-sm">
                    {fmtDate(r.startDate)} – {fmtDate(r.endDate)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap font-medium text-ink">
                    {money(r.monthlyRent)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-text-muted text-xs sm:text-sm">
                    {fmtDate(r.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusBadge status={statusLabel(r.status)} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => setRequestToView(r)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-paper-card hover:border-lease-500/40 transition-colors cursor-pointer"
                      title="View Request Details"
                    >
                      <Eye className="w-3.5 h-3.5 text-lease-600" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted bg-paper/30">
          <span>{pagination.total} request{pagination.total === 1 ? '' : 's'}</span>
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
            <span className="text-xs sm:text-sm">Page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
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

      {requestToView && (
        <div
          className="fixed inset-0 z-50 bg-ink-dark/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRequestToView(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-border">
              <h3 className="font-display font-semibold text-ink text-lg">Rental Request Details</h3>
              <button
                type="button"
                onClick={() => setRequestToView(null)}
                className="p-1 rounded-lg text-text-muted hover:text-ink hover:bg-paper cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto scroll-thin">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="font-display font-semibold text-ink text-lg break-words">
                    {requestToView.property?.title || 'Unknown Property'}
                  </h4>
                  <p className="text-sm text-text-muted mt-0.5 break-words">
                    {[requestToView.property?.address, requestToView.property?.city, requestToView.property?.state]
                      .filter(Boolean).join(', ') || 'Location not specified'}
                  </p>
                </div>
                <StatusBadge status={statusLabel(requestToView.status)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Monthly Rent</p>
                  <p className="font-semibold text-ink mt-0.5">{money(requestToView.monthlyRent)}</p>
                </div>
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Security Deposit</p>
                  <p className="font-semibold text-ink mt-0.5">{money(requestToView.securityDeposit)}</p>
                </div>
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Rental Period</p>
                  <p className="font-medium text-ink mt-0.5 text-sm">{fmtDate(requestToView.startDate)} – {fmtDate(requestToView.endDate)}</p>
                </div>
                <div className="rounded-xl bg-paper border border-border/60 p-3">
                  <p className="text-xs text-text-muted">Requested On</p>
                  <p className="font-medium text-ink mt-0.5 text-sm">{fmtDate(requestToView.createdAt)}</p>
                </div>
                {requestToView.agreementAcceptedAt && (
                  <div className="rounded-xl bg-paper border border-border/60 p-3">
                    <p className="text-xs text-text-muted">Agreement Accepted (v{requestToView.acceptedAgreementVersion})</p>
                    <p className="font-medium text-ink mt-0.5 text-sm">{fmtDate(requestToView.agreementAcceptedAt)}</p>
                  </div>
                )}
                {requestToView.paymentVerifiedAt && (
                  <div className="rounded-xl bg-paper border border-border/60 p-3">
                    <p className="text-xs text-text-muted">Payment Verified</p>
                    <p className="font-medium text-ink mt-0.5 text-sm">{fmtDate(requestToView.paymentVerifiedAt)}</p>
                  </div>
                )}
                {requestToView.confirmedAt && (
                  <div className="rounded-xl bg-paper border border-border/60 p-3">
                    <p className="text-xs text-text-muted">Booking Confirmed</p>
                    <p className="font-medium text-ink mt-0.5 text-sm">{fmtDate(requestToView.confirmedAt)}</p>
                  </div>
                )}
              </div>

              {requestToView.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-paper border border-border text-sm">
                  <p className="text-xs font-medium text-text-muted mb-1">Reason / note</p>
                  <p className="text-ink break-words">{requestToView.rejectionReason}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
                <div className="rounded-xl bg-paper/60 border border-border/60 p-3.5 min-w-0">
                  <h5 className="font-semibold text-ink text-xs uppercase tracking-wider text-text-muted mb-2">Tenant</h5>
                  <p className="font-medium text-ink truncate">{requestToView.tenant?.name || 'Unknown'}</p>
                  <p className="text-xs text-text-muted truncate mt-0.5">{requestToView.tenant?.email || 'N/A'}</p>
                  {requestToView.tenant?.phone && (
                    <p className="text-xs text-text-muted mt-0.5">{requestToView.tenant.phone}</p>
                  )}
                </div>

                <div className="rounded-xl bg-paper/60 border border-border/60 p-3.5 min-w-0">
                  <h5 className="font-semibold text-ink text-xs uppercase tracking-wider text-text-muted mb-2">Landlord</h5>
                  <p className="font-medium text-ink truncate">{requestToView.landlord?.name || 'Unknown'}</p>
                  <p className="text-xs text-text-muted truncate mt-0.5">{requestToView.landlord?.email || 'N/A'}</p>
                  {requestToView.landlord?.phone && (
                    <p className="text-xs text-text-muted mt-0.5">{requestToView.landlord.phone}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-border flex justify-end bg-paper/40">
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
