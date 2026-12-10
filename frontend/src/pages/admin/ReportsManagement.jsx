import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Users,
  Building2,
  ClipboardList,
  FileText,
  BrainCircuit,
  BellRing,
  CalendarRange,
  Download,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Cell,
} from 'recharts';
import api from '../../services/api';
import ChartCard from '../../components/admin/ChartCard';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'rentals', label: 'Rentals & Payments', icon: ClipboardList },
  { id: 'agreements', label: 'Agreements', icon: FileText },
  { id: 'ai', label: 'AI Usage', icon: BrainCircuit },
  { id: 'reminders', label: 'Rent Reminders', icon: BellRing },
  { id: 'monthly', label: 'Monthly Trend', icon: CalendarRange },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
  backgroundColor: '#fff',
  fontSize: '12px',
};

const prettify = (key) =>
  String(key || '')
    .replace(/^_+/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const money = (v) => `₹${Math.round(Number(v || 0)).toLocaleString('en-IN')}`;
const num = (v) => Number(v || 0).toLocaleString('en-IN');

const formatMonthLabel = (idObj) => {
  if (!idObj || !idObj.year || !idObj.month) return 'Unknown';
  return `${MONTHS[idObj.month - 1] || idObj.month} ${idObj.year}`;
};

const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

const flatten = (obj, prefix = '', out = {}) => {
  Object.entries(obj || {}).forEach(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      flatten(v, key, out);
    } else if (!Array.isArray(v)) {
      out[key] = v;
    }
  });
  return out;
};

const csvCell = (v) => {
  const s = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const buildMonthlyRows = (data) => {
  const rows = {};
  const series = Object.keys(data || {}).filter((k) => Array.isArray(data[k]));

  series.forEach((name) => {
    data[name].forEach((item) => {
      const y = item?._id?.year;
      const m = item?._id?.month;
      if (!y || !m) return;
      const id = `${y}-${String(m).padStart(2, '0')}`;
      rows[id] = rows[id] || { Month: `${MONTHS[m - 1]} ${y}`, _sort: id };
      rows[id][prettify(name)] = item.count ?? 0;
    });
  });

  const columns = ['Month', ...series.map(prettify)];
  const list = Object.values(rows)
    .sort((a, b) => a._sort.localeCompare(b._sort))
    .map((r) => {
      const full = { ...r };
      columns.forEach((c) => {
        if (full[c] === undefined) full[c] = 0;
      });
      return full;
    });

  return { columns, rows: list };
};

const toCsv = (tab, data) => {
  if (tab === 'monthly') {
    const { columns, rows } = buildMonthlyRows(data);
    return [columns, ...rows.map((r) => columns.map((c) => r[c]))]
      .map((r) => r.map(csvCell).join(','))
      .join('\n');
  }
  const lines = [['Section', 'Item', 'Value']];
  Object.entries(data || {}).forEach(([section, value]) => {
    if (Array.isArray(value)) {
      value.forEach((row) => {
        const flat = isPlainObject(row) ? flatten(row) : { value: row };
        lines.push([section, '', JSON.stringify(flat)]);
      });
    } else if (isPlainObject(value)) {
      Object.entries(flatten(value)).forEach(([k, v]) => lines.push([section, k, v]));
    } else {
      lines.push(['summary', section, value]);
    }
  });
  return lines.map((r) => r.map(csvCell).join(',')).join('\n');
};

const MetricCard = ({ label, value, sub, tone = 'default' }) => {
  const valueTone =
    tone === 'green'
      ? 'text-good-700'
      : tone === 'amber'
      ? 'text-risk-amber'
      : tone === 'red'
      ? 'text-risk-red'
      : tone === 'lease'
      ? 'text-lease-600'
      : 'text-ink';

  return (
    <div className="bg-white border border-border rounded-xl p-4 shadow-sm min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted truncate">
        {label}
      </div>
      <div className={`mt-1.5 text-2xl font-display font-bold ${valueTone} truncate`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-text-muted truncate">{sub}</div>}
    </div>
  );
};

const ProgressRow = ({ label, count, total, barClass = 'bg-lease-600' }) => {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-text-muted">
          <strong className="text-ink">{num(count)}</strong> ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-paper border border-border overflow-hidden">
        <div className={`h-full ${barClass} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const CleanTable = ({ columns, rows, emptyText = 'No records available.' }) => {
  if (!rows || rows.length === 0) {
    return <p className="text-sm text-text-muted py-6 text-center">{emptyText}</p>;
  }
  return (
    <div className="w-full overflow-x-auto scroll-thin border border-border rounded-xl">
      <table className="w-full text-left text-sm border-collapse">
        <thead className="bg-paper border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-4 py-3 font-semibold whitespace-nowrap">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-white">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-paper/60 transition-colors">
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3 text-ink whitespace-nowrap">
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const OverviewReport = ({ data }) => {
  const u = data.users || {};
  const p = data.properties || {};
  const r = data.rentals || {};
  const a = data.agreements || {};
  const ai = data.aiUsage || {};
  const rem = data.reminders || {};

  const comparisonData = [
    { name: 'Users', total: u.total || 0, active: u.active || 0 },
    { name: 'Properties', total: p.total || 0, active: p.available || 0 },
    { name: 'Rentals', total: r.total || 0, active: r.active || 0 },
    { name: 'Agreements', total: a.total || 0, active: a.active || 0 },
    { name: 'AI Calls', total: ai.total || 0, active: ai.successful || 0 },
    { name: 'Reminders', total: rem.total || 0, active: rem.paid || 0 },
  ];

  const aiSuccessPct = ai.total ? Math.round(((ai.successful || 0) / ai.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <MetricCard label="Users" value={num(u.total)} sub={`${num(u.active)} active`} />
        <MetricCard
          label="Properties"
          value={num(p.total)}
          sub={`${num(p.available)} available · ${num(p.rented)} rented`}
          tone="lease"
        />
        <MetricCard label="Rentals" value={num(r.total)} sub={`${num(r.active)} active`} tone="green" />
        <MetricCard label="Agreements" value={num(a.total)} sub={`${num(a.active)} active`} />
        <MetricCard
          label="AI Usage"
          value={num(ai.total)}
          sub={ai.total ? `${aiSuccessPct}% success rate` : 'No requests yet'}
          tone="amber"
        />
        <MetricCard
          label="Audit Logs"
          value={num(data.activityLogs?.total)}
          sub={`${num(rem.total)} rent reminders`}
        />
      </div>

      <ChartCard title="Platform Volume vs Active / Successful">
        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={comparisonData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
              <RechartsTooltip contentStyle={tooltipStyle} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
              <Bar dataKey="total" name="Total" fill="#1B2A4A" radius={[4, 4, 0, 0]} barSize={24} />
              <Bar dataKey="active" name="Active / Successful" fill="#3F6B50" radius={[4, 4, 0, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white border border-border rounded-xl p-5 space-y-3.5">
          <h3 className="font-semibold text-ink text-sm border-b border-border pb-2">Users Breakdown</h3>
          <ProgressRow label="Tenants" count={u.tenants} total={u.total} barClass="bg-lease-600" />
          <ProgressRow label="Landlords" count={u.landlords} total={u.total} barClass="bg-[#C9A24B]" />
          <ProgressRow label="Admins" count={u.admins} total={u.total} barClass="bg-ink" />
        </div>

        <div className="bg-white border border-border rounded-xl p-5 space-y-3.5">
          <h3 className="font-semibold text-ink text-sm border-b border-border pb-2">Properties Breakdown</h3>
          <ProgressRow label="Available" count={p.available} total={p.total} barClass="bg-good-500" />
          <ProgressRow label="Rented" count={p.rented} total={p.total} barClass="bg-ink" />
          <ProgressRow label="Inactive" count={p.inactive} total={p.total} barClass="bg-risk-red" />
        </div>

        <div className="bg-white border border-border rounded-xl p-5 space-y-3.5">
          <h3 className="font-semibold text-ink text-sm border-b border-border pb-2">Rent Reminders Breakdown</h3>
          <ProgressRow label="Paid" count={rem.paid} total={rem.total} barClass="bg-good-500" />
          <ProgressRow label="Upcoming & Due" count={(rem.upcoming || 0) + (rem.due || 0)} total={rem.total} barClass="bg-[#C9A24B]" />
          <ProgressRow label="Overdue" count={rem.overdue} total={rem.total} barClass="bg-risk-red" />
        </div>
      </div>
    </div>
  );
};

const UsersReport = ({ data }) => {
  const s = data.summary || {};
  const trendData = (data.registrationTrend || []).map((t) => ({
    month: formatMonthLabel(t._id),
    registrations: t.count || 0,
  }));
  const roleData = [
    { role: 'Tenants', count: s.tenants || 0, fill: '#3F6B50' },
    { role: 'Landlords', count: s.landlords || 0, fill: '#C9A24B' },
    { role: 'Admins', count: s.admins || 0, fill: '#1B2A4A' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricCard label="Total Users" value={num(s.total)} />
        <MetricCard label="Active" value={num(s.active)} tone="green" />
        <MetricCard label="Inactive" value={num(s.inactive)} tone="red" />
        <MetricCard label="Tenants" value={num(s.tenants)} tone="lease" />
        <MetricCard label="Landlords" value={num(s.landlords)} tone="amber" />
        <MetricCard label="Admins" value={num(s.admins)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0">
          <ChartCard title="User Registration Trend">
            {trendData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-sm text-text-muted">
                No registration history recorded yet.
              </div>
            ) : (
              <div className="w-full h-[280px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                    <RechartsTooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="registrations" name="New Users" stroke="#3F6B50" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>

        <ChartCard title="Users by Role">
          <div className="w-full h-[280px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={roleData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                <XAxis dataKey="role" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Users" radius={[4, 4, 0, 0]} barSize={36}>
                  {roleData.map((entry) => (
                    <Cell key={entry.role} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="bg-white border border-border rounded-xl p-5">
        <h3 className="font-semibold text-ink text-sm mb-3">Monthly Registrations</h3>
        <CleanTable
          columns={[
            { key: 'month', label: 'Month' },
            { key: 'registrations', label: 'New Users', render: (r) => num(r.registrations) },
          ]}
          rows={trendData}
        />
      </div>
    </div>
  );
};

const PropertiesReport = ({ data }) => {
  const s = data.summary || {};
  const rent = data.rent || {};
  const types = (data.propertyTypes || []).map((t) => ({
    name: prettify(t.propertyType || 'Other'),
    count: t.count || 0,
  }));
  const cities = (data.cities || []).map((c) => ({
    city: c.city || 'Unspecified',
    count: c.count || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3.5">
        <MetricCard label="Total Listings" value={num(s.total)} />
        <MetricCard label="Available" value={num(s.available)} tone="green" />
        <MetricCard label="Rented" value={num(s.rented)} tone="lease" />
        <MetricCard label="Inactive" value={num(s.inactive)} tone="red" />
        <MetricCard label="Average Rent" value={money(rent.averageRent)} />
        <MetricCard label="Minimum Rent" value={money(rent.minimumRent)} />
        <MetricCard label="Maximum Rent" value={money(rent.maximumRent)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Properties by Type">
          {types.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-text-muted">No property data yet.</div>
          ) : (
            <div className="w-full h-[260px] min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={types} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="#E6E2D6" />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                  <YAxis type="category" dataKey="name" width={110} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#1B2A4A' }} />
                  <RechartsTooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Properties" fill="#3F6B50" radius={[0, 4, 4, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Top Cities">
          {cities.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-text-muted">No city data yet.</div>
          ) : (
            <div className="w-full h-[260px] min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={cities.slice(0, 8)} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="#E6E2D6" />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                  <YAxis type="category" dataKey="city" width={110} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#1B2A4A' }} />
                  <RechartsTooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Properties" fill="#C9A24B" radius={[0, 4, 4, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-border rounded-xl p-5">
          <h3 className="font-semibold text-ink text-sm mb-3">Property Types Table</h3>
          <CleanTable
            columns={[
              { key: 'name', label: 'Property Type' },
              { key: 'count', label: 'Listings', render: (r) => num(r.count) },
            ]}
            rows={types}
          />
        </div>
        <div className="bg-white border border-border rounded-xl p-5">
          <h3 className="font-semibold text-ink text-sm mb-3">Cities Table</h3>
          <CleanTable
            columns={[
              { key: 'city', label: 'City' },
              { key: 'count', label: 'Listings', render: (r) => num(r.count) },
            ]}
            rows={cities}
          />
        </div>
      </div>
    </div>
  );
};

const RentalsReport = ({ data }) => {
  const s = data.summary || {};
  const fin = data.financials || {};
  const pay = data.payments || {};
  const statusRows = Object.entries(s.byStatus || {}).map(([k, count]) => ({
    status: prettify(k),
    count: count || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3.5">
        <MetricCard label="Total Requests" value={num(s.total)} />
        <MetricCard label="Pending" value={num(s.pending)} tone="amber" />
        <MetricCard label="Confirmed" value={num(s.confirmed)} tone="lease" />
        <MetricCard label="Active" value={num(s.active)} tone="green" />
        <MetricCard label="Completed" value={num(s.completed)} />
        <MetricCard label="Cancelled" value={num(s.cancelled)} tone="red" />
        <MetricCard label="Conflicts" value={num(s.conflict)} tone="red" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard label="Booked Monthly Rent" value={money(fin.totalMonthlyRent)} sub="Confirmed, active & completed" tone="lease" />
        <MetricCard label="Avg. Monthly Rent" value={money(fin.averageMonthlyRent)} sub="Across booked rentals" />
        <MetricCard label="Security Deposits Held" value={money(fin.totalSecurityDeposit)} sub="Across booked rentals" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          label="Paid Invoices"
          value={money(pay.paid?.amount)}
          sub={`${num(pay.paid?.count)} successful payment(s)`}
          tone="green"
        />
        <MetricCard
          label="Open / Pending Payments"
          value={money(pay.open?.amount)}
          sub={`${num(pay.open?.count)} open payment(s)`}
          tone="amber"
        />
        <MetricCard
          label="Failed Payments"
          value={money(pay.failed?.amount)}
          sub={`${num(pay.failed?.count)} failed attempt(s)`}
          tone="red"
        />
      </div>

      <ChartCard title="Rental Requests by Workflow Stage">
        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={statusRows} margin={{ top: 10, right: 16, left: -12, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
              <XAxis
                dataKey="status"
                angle={-25}
                textAnchor="end"
                interval={0}
                height={60}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#8A8577' }}
              />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
              <RechartsTooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Requests" fill="#1B2A4A" radius={[4, 4, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};

const AgreementsReport = ({ data }) => {
  const s = data.summary || {};
  const fileTypes = (data.fileTypes || []).map((f) => ({
    fileType: (f.fileType || 'Unknown').toUpperCase(),
    count: f.count || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <MetricCard label="Total Agreements" value={num(s.total)} />
        <MetricCard label="Active" value={num(s.active)} tone="green" />
        <MetricCard label="Expired" value={num(s.expired)} tone="amber" />
        <MetricCard label="Terminated" value={num(s.terminated)} tone="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-ink text-sm border-b border-border pb-2">Agreement Status Mix</h3>
          <ProgressRow label="Active" count={s.active} total={s.total} barClass="bg-good-500" />
          <ProgressRow label="Expired" count={s.expired} total={s.total} barClass="bg-[#C9A24B]" />
          <ProgressRow label="Terminated" count={s.terminated} total={s.total} barClass="bg-risk-red" />
        </div>

        <div className="bg-white border border-border rounded-xl p-5 space-y-3">
          <h3 className="font-semibold text-ink text-sm border-b border-border pb-2">Uploaded File Types</h3>
          <CleanTable
            columns={[
              { key: 'fileType', label: 'Format' },
              { key: 'count', label: 'Agreements', render: (r) => num(r.count) },
            ]}
            rows={fileTypes}
          />
        </div>
      </div>
    </div>
  );
};

const AIReport = ({ data }) => {
  const s = data.summary || {};
  const successRate = s.total ? Math.round(((s.successful || 0) / s.total) * 1000) / 10 : 0;
  const ops = (data.operations || []).map((o) => ({
    name: OPERATION_LABELS[o.operation] || prettify(o.operation),
    successful: o.successful || 0,
    failed: o.failed || 0,
    total: o.total || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <MetricCard label="Total AI Requests" value={num(s.total)} />
        <MetricCard label="Successful" value={num(s.successful)} tone="green" />
        <MetricCard label="Failed" value={num(s.failed)} tone="red" />
        <MetricCard label="Success Rate" value={s.total ? `${successRate}%` : '—'} tone="lease" />
      </div>

      <ChartCard title="AI Operations: Successful vs Failed">
        {ops.length === 0 ? (
          <div className="h-[280px] flex items-center justify-center text-sm text-text-muted">No AI operations recorded yet.</div>
        ) : (
          <div className="w-full h-[280px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={ops} margin={{ top: 10, right: 16, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8A8577' }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="successful" name="Successful" fill="#3F6B50" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="failed" name="Failed" fill="#C1443C" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-border rounded-xl p-5">
          <h3 className="font-semibold text-ink text-sm mb-3">Operations Breakdown</h3>
          <CleanTable
            columns={[
              { key: 'name', label: 'Operation' },
              { key: 'total', label: 'Total', render: (r) => num(r.total) },
              { key: 'successful', label: 'Success', render: (r) => num(r.successful) },
              { key: 'failed', label: 'Failed', render: (r) => num(r.failed) },
            ]}
            rows={ops}
          />
        </div>
        <div className="bg-white border border-border rounded-xl p-5">
          <h3 className="font-semibold text-ink text-sm mb-3">Models Breakdown</h3>
          <CleanTable
            columns={[
              { key: 'model', label: 'Model', render: (r) => <span className="font-mono text-xs">{r.model}</span> },
              { key: 'count', label: 'Requests', render: (r) => num(r.count) },
            ]}
            rows={data.models || []}
          />
        </div>
      </div>
    </div>
  );
};

const RemindersReport = ({ data }) => {
  const s = data.summary || {};
  const a = data.amounts || {};
  const collectionPct = a.totalAmount ? Math.round(((a.paidAmount || 0) / a.totalAmount) * 100) : 0;

  const statusData = [
    { name: 'Upcoming', count: s.upcoming || 0, fill: '#1B2A4A' },
    { name: 'Due', count: s.due || 0, fill: '#C9A24B' },
    { name: 'Overdue', count: s.overdue || 0, fill: '#C1443C' },
    { name: 'Paid', count: s.paid || 0, fill: '#3F6B50' },
    { name: 'Cancelled', count: s.cancelled || 0, fill: '#8A8577' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricCard label="Total Reminders" value={num(s.total)} />
        <MetricCard label="Upcoming" value={num(s.upcoming)} />
        <MetricCard label="Due" value={num(s.due)} tone="amber" />
        <MetricCard label="Overdue" value={num(s.overdue)} tone="red" />
        <MetricCard label="Paid" value={num(s.paid)} tone="green" />
        <MetricCard label="Cancelled" value={num(s.cancelled)} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard label="Total Scheduled Rent" value={money(a.totalAmount)} sub={`${collectionPct}% collected`} />
        <MetricCard label="Paid Rent Amount" value={money(a.paidAmount)} tone="green" />
        <MetricCard label="Overdue Rent Amount" value={money(a.overdueAmount)} tone="red" />
      </div>

      <ChartCard title="Rent Reminders by Status">
        <div className="w-full h-[280px] min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={statusData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
              <RechartsTooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Reminders" radius={[4, 4, 0, 0]} barSize={36}>
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};

const MonthlyReport = ({ data }) => {
  const { columns, rows } = useMemo(() => buildMonthlyRows(data), [data]);
  const cleanRows = useMemo(() => rows.map(({ _sort, ...rest }) => rest), [rows]);

  const seriesMeta = [
    { key: 'Users', color: '#3F6B50' },
    { key: 'Properties', color: '#C9A24B' },
    { key: 'Rentals', color: '#1B2A4A' },
    { key: 'Agreements', color: '#6B7280' },
    { key: 'Ai Usage', color: '#B8863B' },
    { key: 'Activities', color: '#C1443C' },
  ];

  return (
    <div className="space-y-6">
      <ChartCard title="Monthly Platform Activity">
        {cleanRows.length === 0 ? (
          <div className="h-[300px] flex items-center justify-center text-sm text-text-muted">No monthly activity recorded yet.</div>
        ) : (
          <div className="w-full h-[300px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={cleanRows} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E2D6" />
                <XAxis dataKey="Month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A8577' }} />
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
                {seriesMeta
                  .filter((s) => columns.includes(s.key))
                  .map((s) => (
                    <Line
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      stroke={s.color}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <div className="bg-white border border-border rounded-xl p-5">
        <h3 className="font-semibold text-ink text-sm mb-3">Monthly Breakdown Table</h3>
        <CleanTable
          columns={columns.map((c) => ({
            key: c,
            label: c,
            render: c === 'Month' ? undefined : (r) => num(r[c]),
          }))}
          rows={cleanRows}
        />
      </div>
    </div>
  );
};

const ReportsManagement = () => {
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/admin/reports/${tab}`);
      setData(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      setData(null);
      setError(err.response?.data?.message || 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    const blob = new Blob([toCsv(tab, data)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderContent = () => {
    if (!data) return null;
    switch (tab) {
      case 'overview':
        return <OverviewReport data={data} />;
      case 'users':
        return <UsersReport data={data} />;
      case 'properties':
        return <PropertiesReport data={data} />;
      case 'rentals':
        return <RentalsReport data={data} />;
      case 'agreements':
        return <AgreementsReport data={data} />;
      case 'ai':
        return <AIReport data={data} />;
      case 'reminders':
        return <RemindersReport data={data} />;
      case 'monthly':
        return <MonthlyReport data={data} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-display font-bold text-ink">Platform Reports</h1>
          <p className="text-text-muted mt-1 text-sm">
            Live analytics computed from platform records
            {lastUpdated ? ` · Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 text-text-muted ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data || loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-ink text-paper rounded-lg text-sm font-medium hover:bg-ink-dark disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-gold" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-ink text-paper border-ink shadow-sm'
                  : 'bg-white text-ink border-border hover:bg-paper'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-gold' : 'text-text-muted'}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      {loading ? (
        <div className="bg-white border border-border rounded-xl p-12 text-center text-sm text-text-muted">
          Generating {TABS.find((t) => t.id === tab)?.label || ''} report...
        </div>
      ) : error ? (
        <div className="bg-risk-red-bg border border-risk-red/30 text-risk-red rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={load} className="font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      ) : (
        renderContent()
      )}
    </div>
  );
};

export default ReportsManagement;
