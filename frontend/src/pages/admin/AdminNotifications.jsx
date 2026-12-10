import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Send,
  Users,
  Megaphone,
  Inbox,
  Check,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Search,
  ExternalLink,
  Mail,
  X,
  Eye,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import StatusBadge from '../../components/admin/StatusBadge';

const PAGE_SIZE = 20;

const AUDIENCE_OPTIONS = [
  { id: 'all', label: 'All Active Users', desc: 'Tenants, landlords & admins' },
  { id: 'tenant', label: 'Tenants Only', desc: 'All tenant accounts' },
  { id: 'landlord', label: 'Landlords Only', desc: 'All landlord accounts' },
  { id: 'admin', label: 'Admins Only', desc: 'Admin team members' },
  { id: 'selected', label: 'Specific Users', desc: 'Pick individual users' },
];

const TYPE_OPTIONS = [
  { value: 'system', label: 'System Update' },
  { value: 'reminder', label: 'Reminder' },
  { value: 'agreement_update', label: 'Agreement Update' },
  { value: 'payment_update', label: 'Payment Update' },
  { value: 'rental_update', label: 'Rental Update' },
];

const QUICK_TEMPLATES = [
  {
    label: 'Maintenance Notice',
    type: 'system',
    title: 'Scheduled Platform Maintenance',
    message:
      'SmartLease AI will undergo brief scheduled maintenance tonight from 11:30 PM to 12:00 AM IST. Please save any active agreement drafts beforehand.',
  },
  {
    label: 'Agreement Reminder',
    type: 'agreement_update',
    title: 'Action Required: Review Pending Agreements',
    message:
      'You may have pending rental agreements or AI risk reviews awaiting your confirmation. Please check your Agreements section to avoid delays.',
  },
  {
    label: 'Rent Due Notice',
    type: 'reminder',
    title: 'Upcoming Monthly Rent Reminder',
    message:
      'Please check your Rent Reminders dashboard to ensure upcoming rent payments and receipts are recorded on time.',
  },
];

const timeAgo = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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

const formatType = (type) =>
  (type || 'system').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const audienceLabel = (audience) => {
  switch (audience) {
    case 'all':
      return 'All Users';
    case 'tenant':
      return 'Tenants';
    case 'landlord':
      return 'Landlords';
    case 'admin':
      return 'Admins';
    case 'selected':
      return 'Selected Users';
    default:
      return 'Direct';
  }
};

const RoleBadge = ({ role }) => {
  const styles =
    role === 'admin'
      ? 'bg-ink text-paper'
      : role === 'landlord'
      ? 'bg-[#B8863B]/15 text-[#8A611C]'
      : 'bg-lease-50 text-lease-700 border border-lease-200';
  return (
    <span className={`text-[10.5px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${styles}`}>
      {role || 'user'}
    </span>
  );
};

const AdminNotifications = () => {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('inbox'); // 'inbox' | 'broadcasts' | 'feed'
  const [summary, setSummary] = useState(null);
  const [banner, setBanner] = useState(null); // { kind: 'success' | 'error', text: string }

  // Admin personal inbox
  const [inbox, setInbox] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxSearch, setInboxSearch] = useState('');
  const [inboxStatus, setInboxStatus] = useState('all'); // 'all' | 'unread' | 'read'
  const [inboxType, setInboxType] = useState('');

  // Broadcasts history
  const [broadcasts, setBroadcasts] = useState([]);
  const [broadcastsLoading, setBroadcastsLoading] = useState(false);
  const [broadcastPagination, setBroadcastPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [broadcastSearch, setBroadcastSearch] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('');
  const [broadcastPage, setBroadcastPage] = useState(1);

  // Recipients modal for a broadcast
  const [selectedBroadcast, setSelectedBroadcast] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);

  // Platform user notifications feed
  const [feed, setFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedPagination, setFeedPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [feedSearchInput, setFeedSearchInput] = useState('');
  const [feedSearch, setFeedSearch] = useState('');
  const [feedRole, setFeedRole] = useState('');
  const [feedType, setFeedType] = useState('');
  const [feedStatus, setFeedStatus] = useState('');
  const [feedPage, setFeedPage] = useState(1);

  // Compose modal & user list
  const [composeOpen, setComposeOpen] = useState(false);
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userPickerSearch, setUserPickerSearch] = useState('');
  const [userPickerRole, setUserPickerRole] = useState('');
  const [sending, setSending] = useState(false);
  const [composeForm, setComposeForm] = useState({
    audience: 'all',
    userIds: [],
    includeInactive: false,
    type: 'system',
    title: '',
    message: '',
    link: '',
    sendEmail: false,
  });

  const showBanner = (kind, text) => {
    setBanner({ kind, text });
  };

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get('/admin/notifications/summary');
      setSummary(res.data);
    } catch {
      // Summary is supplementary; tabs handle their own errors.
    }
  }, []);

  const loadInbox = useCallback(async () => {
    try {
      setInboxLoading(true);
      const res = await api.get('/notifications');
      setInbox(res.data.notifications || []);
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to load admin notifications.');
    } finally {
      setInboxLoading(false);
    }
  }, []);

  const loadBroadcasts = useCallback(async () => {
    try {
      setBroadcastsLoading(true);
      const params = { page: broadcastPage, limit: PAGE_SIZE };
      if (broadcastSearch.trim()) params.search = broadcastSearch.trim();
      if (broadcastAudience) params.audience = broadcastAudience;

      const res = await api.get('/admin/notifications/broadcasts', { params });
      setBroadcasts(res.data.broadcasts || []);
      setBroadcastPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to load sent announcements.');
    } finally {
      setBroadcastsLoading(false);
    }
  }, [broadcastPage, broadcastSearch, broadcastAudience]);

  const loadFeed = useCallback(async () => {
    try {
      setFeedLoading(true);
      const params = { page: feedPage, limit: PAGE_SIZE };
      if (feedSearch) params.search = feedSearch;
      if (feedRole) params.role = feedRole;
      if (feedType) params.type = feedType;
      if (feedStatus) params.status = feedStatus;

      const res = await api.get('/admin/notifications/feed', { params });
      setFeed(res.data.notifications || []);
      setFeedPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to load platform notifications feed.');
    } finally {
      setFeedLoading(false);
    }
  }, [feedPage, feedSearch, feedRole, feedType, feedStatus]);

  const ensureUsersLoaded = useCallback(async () => {
    if (usersList.length > 0) return;
    try {
      setUsersLoading(true);
      const res = await api.get('/users');
      setUsersList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to load users for targeting.');
    } finally {
      setUsersLoading(false);
    }
  }, [usersList.length]);

  useEffect(() => {
    loadSummary();
    loadInbox();
  }, [loadSummary, loadInbox]);

  useEffect(() => {
    if (activeTab === 'broadcasts') {
      loadBroadcasts();
    } else if (activeTab === 'feed') {
      loadFeed();
    }
  }, [activeTab, loadBroadcasts, loadFeed]);

  // Debounce feed search
  useEffect(() => {
    const trimmed = feedSearchInput.trim();
    if (trimmed === feedSearch) return;
    const t = setTimeout(() => {
      setFeedSearch(trimmed);
      setFeedPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [feedSearchInput, feedSearch]);

  const refreshAll = () => {
    loadSummary();
    loadInbox();
    if (activeTab === 'broadcasts') loadBroadcasts();
    if (activeTab === 'feed') loadFeed();
  };

  const openComposeModal = (prefillUser = null) => {
    ensureUsersLoaded();
    if (prefillUser) {
      setComposeForm({
        audience: 'selected',
        userIds: [prefillUser._id],
        includeInactive: !prefillUser.isActive,
        type: 'system',
        title: '',
        message: '',
        link: '',
        sendEmail: false,
      });
    } else {
      setComposeForm({
        audience: 'all',
        userIds: [],
        includeInactive: false,
        type: 'system',
        title: '',
        message: '',
        link: '',
        sendEmail: false,
      });
    }
    setUserPickerSearch('');
    setUserPickerRole('');
    setComposeOpen(true);
  };

  // Filtered inbox items
  const filteredInbox = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();
    return inbox.filter((n) => {
      if (inboxStatus === 'unread' && n.isRead) return false;
      if (inboxStatus === 'read' && !n.isRead) return false;
      if (inboxType && n.type !== inboxType) return false;
      if (!q) return true;
      return (
        (n.title || '').toLowerCase().includes(q) ||
        (n.message || '').toLowerCase().includes(q)
      );
    });
  }, [inbox, inboxSearch, inboxStatus, inboxType]);

  // Filtered users inside compose picker
  const filteredPickerUsers = useMemo(() => {
    const q = userPickerSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (!composeForm.includeInactive && !u.isActive) return false;
      if (userPickerRole && u.role !== userPickerRole) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [usersList, composeForm.includeInactive, userPickerRole, userPickerSearch]);

  // Preview recipient count in compose modal
  const estimatedRecipients = useMemo(() => {
    if (composeForm.audience === 'selected') {
      return composeForm.userIds.length;
    }
    if (usersList.length > 0) {
      return usersList.filter((u) => {
        if (!composeForm.includeInactive && !u.isActive) return false;
        if (composeForm.audience === 'all') return true;
        return u.role === composeForm.audience;
      }).length;
    }
    if (!composeForm.includeInactive && summary?.userStats) {
      if (composeForm.audience === 'all') return summary.userStats.totalActive;
      if (composeForm.audience === 'tenant') return summary.userStats.tenants;
      if (composeForm.audience === 'landlord') return summary.userStats.landlords;
      if (composeForm.audience === 'admin') return summary.userStats.admins;
    }
    return 0;
  }, [composeForm.audience, composeForm.includeInactive, composeForm.userIds.length, summary, usersList]);

  const toggleUserSelection = (userId) => {
    setComposeForm((prev) => {
      const exists = prev.userIds.includes(userId);
      return {
        ...prev,
        userIds: exists ? prev.userIds.filter((id) => id !== userId) : [...prev.userIds, userId],
      };
    });
  };

  const selectAllVisibleUsers = () => {
    setComposeForm((prev) => {
      const merged = new Set([...prev.userIds, ...filteredPickerUsers.map((u) => u._id)]);
      return { ...prev, userIds: Array.from(merged) };
    });
  };

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    if (!composeForm.title.trim() || !composeForm.message.trim()) {
      showBanner('error', 'Title and message are required.');
      return;
    }
    if (composeForm.audience === 'selected' && composeForm.userIds.length === 0) {
      showBanner('error', 'Select at least one user to notify.');
      return;
    }

    try {
      setSending(true);
      setBanner(null);
      const res = await api.post('/admin/notifications/send', composeForm);
      const emailPart =
        res.data.emailQueuedCount > 0
          ? ` (${res.data.emailQueuedCount} email${res.data.emailQueuedCount === 1 ? '' : 's'} queued)`
          : '';
      showBanner('success', `${res.data.message}${emailPart}.`);
      setComposeOpen(false);
      loadSummary();
      loadInbox();
      if (activeTab === 'broadcasts') {
        loadBroadcasts();
      } else {
        setActiveTab('broadcasts');
        setBroadcastPage(1);
      }
      if (activeTab === 'feed') loadFeed();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to send notification.');
    } finally {
      setSending(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setInbox((list) => list.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      loadSummary();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to update notification.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setInbox((list) => list.map((n) => ({ ...n, isRead: true })));
      loadSummary();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to update notifications.');
    }
  };

  const removeInboxItem = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      setInbox((list) => list.filter((n) => n._id !== id));
      loadSummary();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to delete notification.');
    }
  };

  const clearInbox = async () => {
    if (!window.confirm('Clear all notifications from your admin inbox?')) return;
    try {
      await api.delete('/notifications');
      setInbox([]);
      loadSummary();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to clear notifications.');
    }
  };

  const openNotificationLink = async (n) => {
    if (!n.isRead) {
      await markRead(n._id);
    }
    if (n.link) {
      navigate(n.link);
    }
  };

  const openBroadcastRecipients = async (broadcast) => {
    setSelectedBroadcast(broadcast);
    setRecipients([]);
    try {
      setRecipientsLoading(true);
      const res = await api.get(`/admin/notifications/broadcasts/${broadcast.broadcastId}/recipients`);
      setRecipients(res.data.recipients || []);
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to load recipients.');
    } finally {
      setRecipientsLoading(false);
    }
  };

  const revokeBroadcast = async (broadcast) => {
    if (
      !window.confirm(
        `Revoke "${broadcast.title}"? This will remove the notification from all ${broadcast.recipientCount} recipient(s).`
      )
    ) {
      return;
    }
    try {
      const res = await api.delete(`/admin/notifications/broadcasts/${broadcast.broadcastId}`);
      showBanner('success', res.data.message || 'Broadcast revoked.');
      if (selectedBroadcast?.broadcastId === broadcast.broadcastId) {
        setSelectedBroadcast(null);
      }
      loadBroadcasts();
      loadSummary();
      loadInbox();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to revoke broadcast.');
    }
  };

  const deletePlatformNotification = async (id) => {
    try {
      await api.delete(`/admin/notifications/feed/${id}`);
      setFeed((list) => list.filter((item) => item._id !== id));
      loadSummary();
    } catch (err) {
      showBanner('error', err.response?.data?.message || 'Failed to delete notification.');
    }
  };

  const inboxUnread = inbox.filter((n) => !n.isRead).length;
  const inputCls =
    'w-full px-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500';

  return (
    <div className="space-y-6 fade-in pb-8 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink">System Notifications</h1>
          <p className="text-text-muted mt-1 text-sm">
            Platform-wide alerts, targeted user announcements, and delivery tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-text-muted" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => openComposeModal()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-ink text-paper rounded-lg text-sm font-semibold hover:bg-ink-dark transition-colors shadow-sm"
          >
            <Send className="w-4 h-4 text-gold" />
            Send Alert / Announcement
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            banner.kind === 'error'
              ? 'bg-risk-red-bg border-risk-red/20 text-risk-red'
              : 'bg-[#4C7A5E]/10 border-[#4C7A5E]/25 text-[#355A44]'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="p-1 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-text-muted font-semibold">
            <span>My Unread Alerts</span>
            <Inbox className="w-4 h-4 text-lease-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-ink">
            {summary?.myUnreadCount ?? inboxUnread}
          </div>
          <div className="text-xs text-text-muted mt-1">{inbox.length} in admin inbox</div>
        </div>

        <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-text-muted font-semibold">
            <span>Broadcasts Sent</span>
            <Megaphone className="w-4 h-4 text-[#B8863B]" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-ink">
            {summary?.broadcastCount ?? '—'}
          </div>
          <div className="text-xs text-text-muted mt-1">Admin-dispatched campaigns</div>
        </div>

        <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-text-muted font-semibold">
            <span>Platform Notifications</span>
            <Bell className="w-4 h-4 text-lease-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-ink">
            {summary?.totalNotifications ?? '—'}
          </div>
          <div className="text-xs text-text-muted mt-1">
            {summary ? `${summary.unreadNotifications} unread across users` : 'All system & user alerts'}
          </div>
        </div>

        <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-text-muted font-semibold">
            <span>Reachable Active Users</span>
            <Users className="w-4 h-4 text-[#4C7A5E]" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-ink">
            {summary?.userStats?.totalActive ?? '—'}
          </div>
          <div className="text-xs text-text-muted mt-1">
            {summary?.userStats
              ? `${summary.userStats.tenants} tenants · ${summary.userStats.landlords} landlords`
              : 'Linked user accounts'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('inbox')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'inbox'
              ? 'bg-ink text-paper'
              : 'bg-white border border-border text-ink hover:bg-paper'
          }`}
        >
          <Inbox className="w-4 h-4" />
          Admin Inbox
          {inboxUnread > 0 && (
            <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-[#C1443C] text-white font-semibold">
              {inboxUnread}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('broadcasts')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'broadcasts'
              ? 'bg-ink text-paper'
              : 'bg-white border border-border text-ink hover:bg-paper'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Sent Announcements
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('feed')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'feed'
              ? 'bg-ink text-paper'
              : 'bg-white border border-border text-ink hover:bg-paper'
          }`}
        >
          <Users className="w-4 h-4" />
          User Notifications Feed
        </button>
      </div>

      {/* TAB 1: ADMIN INBOX */}
      {activeTab === 'inbox' && (
        <div className="space-y-4">
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Search inbox alerts..."
                  className={`${inputCls} pl-9`}
                />
              </div>

              <select
                value={inboxStatus}
                onChange={(e) => setInboxStatus(e.target.value)}
                className={inputCls}
              >
                <option value="all">All Statuses</option>
                <option value="unread">Unread Only</option>
                <option value="read">Read Only</option>
              </select>

              <select
                value={inboxType}
                onChange={(e) => setInboxType(e.target.value)}
                className={inputCls}
              >
                <option value="">All Types</option>
                {TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={markAllRead}
                disabled={inboxUnread === 0}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-lease-600 hover:text-lease-700 disabled:opacity-40"
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark all read
              </button>
              <button
                type="button"
                onClick={clearInbox}
                disabled={inbox.length === 0}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-risk-red hover:opacity-80 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
                Clear all
              </button>
            </div>
          </div>

          <div className="bg-white border border-border rounded-xl shadow-sm divide-y divide-border">
            {inboxLoading ? (
              <div className="p-10 text-center text-text-muted">Loading admin alerts...</div>
            ) : filteredInbox.length === 0 ? (
              <div className="p-12 text-center">
                <Bell className="w-10 h-10 text-border mx-auto mb-3" />
                <p className="font-medium text-ink">No matching alerts in your inbox</p>
                <p className="text-sm text-text-muted mt-1">
                  Platform alerts (new property listings, feedback, rental conflicts) and admin broadcasts appear here.
                </p>
              </div>
            ) : (
              filteredInbox.map((n) => (
                <div
                  key={n._id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors ${
                    !n.isRead ? 'bg-lease-50/40' : 'hover:bg-paper/50'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      !n.isRead
                        ? 'bg-lease-100 text-lease-700'
                        : 'bg-paper text-text-muted border border-border'
                    }`}
                  >
                    <Bell className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-lease-600 shrink-0" />}
                      <p className={`text-sm ${!n.isRead ? 'font-semibold text-ink' : 'font-medium text-ink'}`}>
                        {n.title}
                      </p>
                      <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded-full bg-paper border border-border text-text-muted">
                        {formatType(n.type)}
                      </span>
                      {n.audience && n.audience !== 'direct' && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#B8863B]/10 text-[#8A611C] font-medium">
                          {audienceLabel(n.audience)}
                        </span>
                      )}
                    </div>

                    {n.message && <p className="text-sm text-text-muted mt-1 break-words">{n.message}</p>}

                    <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-text-muted">
                      <span title={formatDateTime(n.createdAt)}>{timeAgo(n.createdAt)}</span>
                      {n.link && (
                        <button
                          type="button"
                          onClick={() => openNotificationLink(n)}
                          className="inline-flex items-center gap-1 font-medium text-lease-600 hover:underline"
                        >
                          Open related page
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-start shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n._id)}
                        className="p-2 text-text-muted hover:text-lease-600 hover:bg-lease-50 rounded-lg transition-colors"
                        title="Mark as read"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeInboxItem(n._id)}
                      className="p-2 text-text-muted hover:text-risk-red hover:bg-risk-red-bg rounded-lg transition-colors"
                      title="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SENT ANNOUNCEMENTS (BROADCASTS) */}
      {activeTab === 'broadcasts' && (
        <div className="space-y-4">
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={broadcastSearch}
                onChange={(e) => {
                  setBroadcastSearch(e.target.value);
                  setBroadcastPage(1);
                }}
                placeholder="Search sent announcements..."
                className={`${inputCls} pl-9`}
              />
            </div>

            <select
              value={broadcastAudience}
              onChange={(e) => {
                setBroadcastAudience(e.target.value);
                setBroadcastPage(1);
              }}
              className={inputCls}
            >
              <option value="">All Target Audiences</option>
              {AUDIENCE_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-end text-xs text-text-muted">
              {broadcastPagination.total} announcement{broadcastPagination.total === 1 ? '' : 's'} sent
            </div>
          </div>

          <div className="space-y-3">
            {broadcastsLoading ? (
              <div className="bg-white border border-border rounded-xl p-10 text-center text-text-muted">
                Loading sent announcements...
              </div>
            ) : broadcasts.length === 0 ? (
              <div className="bg-white border border-border rounded-xl p-12 text-center">
                <Megaphone className="w-10 h-10 text-border mx-auto mb-3" />
                <p className="font-medium text-ink">No announcements sent yet</p>
                <p className="text-sm text-text-muted mt-1">
                  Use “Send Alert / Announcement” to notify all users, roles, or specific accounts.
                </p>
                <button
                  type="button"
                  onClick={() => openComposeModal()}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-ink text-paper rounded-lg text-sm font-medium hover:bg-ink-dark"
                >
                  <Send className="w-4 h-4 text-gold" />
                  Compose First Announcement
                </button>
              </div>
            ) : (
              broadcasts.map((b) => {
                const pct =
                  b.recipientCount > 0 ? Math.round((b.readCount / b.recipientCount) * 100) : 0;
                return (
                  <div
                    key={b.broadcastId}
                    className="bg-white border border-border rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-ink text-base">{b.title}</h3>
                        <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded-full bg-paper border border-border text-text-muted">
                          {formatType(b.type)}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-lease-50 text-lease-700 border border-lease-200">
                          {audienceLabel(b.audience)}
                        </span>
                      </div>

                      <p className="text-sm text-text-muted break-words">{b.message}</p>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-text-muted">
                        <span>Sent {formatDateTime(b.createdAt)}</span>
                        {b.sentBy?.name && <span>By {b.sentBy.name}</span>}
                        {b.link && <span className="font-mono text-lease-700">Link: {b.link}</span>}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0 lg:min-w-[230px]">
                      <div className="w-full sm:w-48 lg:w-full">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-text-muted font-medium">Read Rate</span>
                          <span className="font-semibold text-ink">
                            {b.readCount} / {b.recipientCount} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-paper rounded-full overflow-hidden border border-border">
                          <div
                            className="h-full bg-[#4C7A5E] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openBroadcastRecipients(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-paper text-xs font-medium text-ink hover:bg-white transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Recipients ({b.recipientCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => revokeBroadcast(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-risk-red/20 bg-risk-red-bg text-xs font-medium text-risk-red hover:opacity-85 transition-opacity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {broadcastPagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-text-muted">
                Page {broadcastPagination.page} of {broadcastPagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={broadcastPage <= 1}
                  onClick={() => setBroadcastPage((p) => Math.max(1, p - 1))}
                  className="p-2 border border-border rounded-lg bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={broadcastPage >= broadcastPagination.totalPages}
                  onClick={() => setBroadcastPage((p) => p + 1)}
                  className="p-2 border border-border rounded-lg bg-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ALL USER NOTIFICATIONS FEED */}
      {activeTab === 'feed' && (
        <div className="space-y-4">
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={feedSearchInput}
                onChange={(e) => setFeedSearchInput(e.target.value)}
                placeholder="Search user name, email, or text..."
                className={`${inputCls} pl-9`}
              />
            </div>

            <select
              value={feedRole}
              onChange={(e) => {
                setFeedRole(e.target.value);
                setFeedPage(1);
              }}
              className={inputCls}
            >
              <option value="">All User Roles</option>
              <option value="tenant">Tenants</option>
              <option value="landlord">Landlords</option>
              <option value="admin">Admins</option>
            </select>

            <select
              value={feedType}
              onChange={(e) => {
                setFeedType(e.target.value);
                setFeedPage(1);
              }}
              className={inputCls}
            >
              <option value="">All Types</option>
              <option value="system">System</option>
              <option value="rental_request">Rental Request</option>
              <option value="rental_update">Rental Update</option>
              <option value="agreement_update">Agreement Update</option>
              <option value="payment_update">Payment Update</option>
              <option value="reminder">Reminder</option>
              <option value="ai_analysis">AI Analysis</option>
              <option value="chat_message">Chat Message</option>
            </select>

            <select
              value={feedStatus}
              onChange={(e) => {
                setFeedStatus(e.target.value);
                setFeedPage(1);
              }}
              className={inputCls}
            >
              <option value="">Read & Unread</option>
              <option value="unread">Unread Only</option>
              <option value="read">Read Only</option>
            </select>
          </div>

          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full min-w-[920px] text-left border-collapse">
                <thead>
                  <tr className="bg-paper border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
                    <th className="py-3 px-4 font-semibold">Recipient User</th>
                    <th className="py-3 px-4 font-semibold">Notification</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Source</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Sent At</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {feedLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-text-muted">
                        Loading platform notification feed...
                      </td>
                    </tr>
                  ) : feed.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-text-muted">
                        No user notifications match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    feed.map((n) => (
                      <tr key={n._id} className="hover:bg-paper/40 transition-colors">
                        <td className="py-3 px-4 align-top">
                          {n.user ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <Link
                                  to={`/admin/users/${n.user._id}`}
                                  className="font-semibold text-ink hover:text-lease-600 hover:underline"
                                >
                                  {n.user.name}
                                </Link>
                                <RoleBadge role={n.user.role} />
                              </div>
                              <div className="text-xs text-text-muted">{n.user.email}</div>
                            </div>
                          ) : (
                            <span className="text-xs text-text-muted">Removed User</span>
                          )}
                        </td>

                        <td className="py-3 px-4 align-top max-w-[320px]">
                          <div className="font-medium text-ink truncate" title={n.title}>
                            {n.title}
                          </div>
                          <div className="text-xs text-text-muted line-clamp-2 mt-0.5" title={n.message}>
                            {n.message}
                          </div>
                        </td>

                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-paper border border-border text-ink">
                            {formatType(n.type)}
                          </span>
                        </td>

                        <td className="py-3 px-4 align-top text-xs text-text-muted whitespace-nowrap">
                          {n.sentBy?.name ? (
                            <span>Admin: {n.sentBy.name}</span>
                          ) : (
                            <span>Automated Event</span>
                          )}
                        </td>

                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <StatusBadge status={n.isRead ? 'Read' : 'Unread'} />
                        </td>

                        <td className="py-3 px-4 align-top text-xs text-text-muted whitespace-nowrap">
                          {formatDateTime(n.createdAt)}
                        </td>

                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {n.user && (
                              <button
                                type="button"
                                onClick={() => openComposeModal(n.user)}
                                className="p-1.5 rounded-lg text-text-muted hover:text-lease-600 hover:bg-lease-50 transition-colors"
                                title={`Send alert to ${n.user.name}`}
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deletePlatformNotification(n._id)}
                              className="p-1.5 rounded-lg text-text-muted hover:text-risk-red hover:bg-risk-red-bg transition-colors"
                              title="Delete notification"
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

            {feedPagination.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-border bg-paper/40 flex items-center justify-between">
                <span className="text-xs text-text-muted">
                  Showing page {feedPagination.page} of {feedPagination.totalPages} ({feedPagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={feedPage <= 1}
                    onClick={() => setFeedPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 border border-border rounded-lg bg-white disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={feedPage >= feedPagination.totalPages}
                    onClick={() => setFeedPage((p) => p + 1)}
                    className="p-1.5 border border-border rounded-lg bg-white disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* COMPOSE / SEND NOTIFICATION MODAL */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 bg-ink-dark/60 flex items-center justify-center p-4">
          <div className="bg-white border border-border rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-paper/50">
              <div>
                <h2 className="text-lg font-display font-bold text-ink">
                  Send Platform Notification
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Send real-time alerts linked to users, roles, or the entire platform.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1.5 text-text-muted hover:text-ink rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendSubmit} className="p-6 space-y-5 overflow-y-auto scroll-thin">
              {/* Quick Templates */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Quick Templates
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() =>
                        setComposeForm((prev) => ({
                          ...prev,
                          type: tpl.type,
                          title: tpl.title,
                          message: tpl.message,
                        }))
                      }
                      className="text-xs px-2.5 py-1 rounded-full bg-paper border border-border text-ink hover:border-lease-500 transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Audience */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Target Audience
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {AUDIENCE_OPTIONS.map((opt) => {
                    const active = composeForm.audience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setComposeForm((prev) => ({ ...prev, audience: opt.id }))
                        }
                        className={`text-left p-3 rounded-xl border transition-all ${
                          active
                            ? 'border-lease-600 bg-lease-50/60 ring-1 ring-lease-500'
                            : 'border-border bg-paper/40 hover:bg-paper'
                        }`}
                      >
                        <div className="text-sm font-semibold text-ink">{opt.label}</div>
                        <div className="text-[11px] text-text-muted mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specific Users Picker */}
              {composeForm.audience === 'selected' && (
                <div className="border border-border rounded-xl p-4 bg-paper/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                      Link Users ({composeForm.userIds.length} selected)
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={selectAllVisibleUsers}
                        className="text-lease-600 font-medium hover:underline"
                      >
                        Select visible ({filteredPickerUsers.length})
                      </button>
                      {composeForm.userIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setComposeForm((prev) => ({ ...prev, userIds: [] }))}
                          className="text-risk-red font-medium hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userPickerSearch}
                        onChange={(e) => setUserPickerSearch(e.target.value)}
                        placeholder="Filter users by name or email..."
                        className={`${inputCls} pl-8 py-1.5 text-xs`}
                      />
                    </div>
                    <select
                      value={userPickerRole}
                      onChange={(e) => setUserPickerRole(e.target.value)}
                      className={`${inputCls} py-1.5 text-xs`}
                    >
                      <option value="">All Roles</option>
                      <option value="tenant">Tenants</option>
                      <option value="landlord">Landlords</option>
                      <option value="admin">Admins</option>
                    </select>
                  </div>

                  <div className="max-h-48 overflow-y-auto scroll-thin border border-border rounded-lg bg-white divide-y divide-border">
                    {usersLoading ? (
                      <div className="p-4 text-center text-xs text-text-muted">Loading users...</div>
                    ) : filteredPickerUsers.length === 0 ? (
                      <div className="p-4 text-center text-xs text-text-muted">No matching users.</div>
                    ) : (
                      filteredPickerUsers.map((u) => {
                        const checked = composeForm.userIds.includes(u._id);
                        return (
                          <label
                            key={u._id}
                            className={`flex items-center gap-3 px-3 py-2 cursor-pointer text-xs transition-colors ${
                              checked ? 'bg-lease-50/60' : 'hover:bg-paper/40'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleUserSelection(u._id)}
                              className="rounded border-border text-lease-600 focus:ring-lease-500"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-ink truncate">{u.name}</div>
                              <div className="text-[11px] text-text-muted truncate">{u.email}</div>
                            </div>
                            <RoleBadge role={u.role} />
                            {!u.isActive && (
                              <span className="text-[10px] text-risk-red font-medium">Inactive</span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Type & Optional Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                    Notification Type
                  </label>
                  <select
                    value={composeForm.type}
                    onChange={(e) => setComposeForm((prev) => ({ ...prev, type: e.target.value }))}
                    className={inputCls}
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                    Optional Navigation Path
                  </label>
                  <input
                    type="text"
                    value={composeForm.link}
                    onChange={(e) => setComposeForm((prev) => ({ ...prev, link: e.target.value }))}
                    placeholder="e.g. /agreements or /reminders"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                  Title <span className="text-risk-red">*</span>
                </label>
                <input
                  type="text"
                  maxLength={140}
                  required
                  value={composeForm.title}
                  onChange={(e) => setComposeForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter a clear, concise alert headline"
                  className={inputCls}
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                  Message <span className="text-risk-red">*</span>
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  required
                  value={composeForm.message}
                  onChange={(e) => setComposeForm((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Write the full notification details for recipients..."
                  className={inputCls}
                />
              </div>

              {/* Options */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={composeForm.sendEmail}
                    onChange={(e) =>
                      setComposeForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                    }
                    className="rounded border-border text-lease-600 focus:ring-lease-500"
                  />
                  <Mail className="w-4 h-4 text-text-muted" />
                  <span>Also send email (respects user email preference)</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={composeForm.includeInactive}
                    onChange={(e) =>
                      setComposeForm((prev) => ({ ...prev, includeInactive: e.target.checked }))
                    }
                    className="rounded border-border text-lease-600 focus:ring-lease-500"
                  />
                  <span>Include inactive users</span>
                </label>
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs text-text-muted">
                  <UserCheck className="w-4 h-4 text-lease-600" />
                  <span>
                    Will deliver to <strong className="text-ink">{estimatedRecipients}</strong> user
                    {estimatedRecipients === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-ink hover:bg-paper"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending || estimatedRecipients === 0}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-ink text-paper text-sm font-semibold hover:bg-ink-dark disabled:opacity-50"
                  >
                    <Send className="w-4 h-4 text-gold" />
                    {sending
                      ? 'Sending...'
                      : `Send to ${estimatedRecipients} User${estimatedRecipients === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BROADCAST RECIPIENTS MODAL */}
      {selectedBroadcast && (
        <div className="fixed inset-0 z-50 bg-ink-dark/60 flex items-center justify-center p-4">
          <div className="bg-white border border-border rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-paper/50">
              <div className="min-w-0 pr-4">
                <h2 className="text-lg font-display font-bold text-ink truncate">
                  {selectedBroadcast.title}
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  {audienceLabel(selectedBroadcast.audience)} · {selectedBroadcast.readCount} of{' '}
                  {selectedBroadcast.recipientCount} read
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBroadcast(null)}
                className="p-1.5 text-text-muted hover:text-ink rounded-lg shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto scroll-thin flex-1">
              {recipientsLoading ? (
                <div className="py-10 text-center text-sm text-text-muted">Loading linked recipients...</div>
              ) : recipients.length === 0 ? (
                <div className="py-10 text-center text-sm text-text-muted">No recipient records found.</div>
              ) : (
                <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                  {recipients.map((r) => (
                    <div
                      key={r._id}
                      className="px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-paper/40"
                    >
                      <div className="min-w-0">
                        {r.user ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link
                              to={`/admin/users/${r.user._id}`}
                              onClick={() => setSelectedBroadcast(null)}
                              className="text-sm font-semibold text-ink hover:text-lease-600 hover:underline"
                            >
                              {r.user.name}
                            </Link>
                            <RoleBadge role={r.user.role} />
                          </div>
                        ) : (
                          <span className="text-sm text-text-muted">Deleted User</span>
                        )}
                        {r.user?.email && (
                          <div className="text-xs text-text-muted truncate">{r.user.email}</div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <StatusBadge status={r.isRead ? 'Read' : 'Unread'} />
                        <div className="text-[11px] text-text-muted mt-1">
                          {r.isRead ? `Read ${timeAgo(r.updatedAt)}` : 'Unread'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-border bg-paper/40 flex items-center justify-between">
              <button
                type="button"
                onClick={() => revokeBroadcast(selectedBroadcast)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-risk-red hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Revoke Broadcast
              </button>
              <button
                type="button"
                onClick={() => setSelectedBroadcast(null)}
                className="px-4 py-1.5 rounded-lg border border-border bg-white text-sm font-medium text-ink hover:bg-paper"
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

export default AdminNotifications;
