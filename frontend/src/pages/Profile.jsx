import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const PREF_ITEMS = [
  {
    key: 'emailNotifications',
    label: 'Email Notifications',
    desc: 'Receive invoice and account notification emails',
    defaultOn: true,
  },
  {
    key: 'rentalRequests',
    label: 'Rental Request Notifications',
    desc: 'Know when a landlord responds to your request',
    defaultOn: true,
  },
  {
    key: 'agreementReminders',
    label: 'Agreement Reminders',
    desc: 'Reminders for agreements, rent, and renewals',
    defaultOn: true,
  },
  {
    key: 'aiAnalysis',
    label: 'AI Analysis Notifications',
    desc: 'Get notified when an AI analysis finishes processing',
    defaultOn: false,
  },
];

const getPrefsFromUser = (userObj) => {
  const saved = userObj?.notificationPreferences || {};
  return {
    emailNotifications: saved.emailNotifications ?? true,
    rentalRequests: saved.rentalRequests ?? true,
    agreementReminders: saved.agreementReminders ?? true,
    aiAnalysis: saved.aiAnalysis ?? false,
  };
};

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const Profile = () => {
  const { user, refreshUser, logout } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
  });

  const [prefOverrides, setPrefOverrides] = useState(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefMessage, setPrefMessage] = useState('');
  const [prefError, setPrefError] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
      setLoading(false);
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async () => {
    const trimmedName = formData.name.trim();
    const trimmedPhone = formData.phone.trim();

    if (trimmedName.length < 2) {
      setError('Name must be at least 2 characters long.');
      setMessage('');
      return;
    }

    if (trimmedPhone && !/^\d{10}$/.test(trimmedPhone)) {
      setError('Phone number must be exactly 10 digits.');
      setMessage('');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      await api.put(`/users/${user._id}`, {
        name: trimmedName,
        phone: trimmedPhone,
      });

      await refreshUser();
      setMessage('Profile updated successfully.');
    } catch (err) {
      console.error('Profile update error:', err);
      setError(
        err.response?.data?.message ||
          'Failed to update profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const activePrefs = prefOverrides || getPrefsFromUser(user);

  const togglePref = async (key) => {
    if (!user?._id || savingPrefs) {
      return;
    }

    const previous = activePrefs;
    const nextPrefs = {
      ...previous,
      [key]: !previous[key],
    };

    setPrefOverrides(nextPrefs);
    setPrefError('');
    setPrefMessage('');

    try {
      setSavingPrefs(true);
      await api.put(`/users/${user._id}`, {
        notificationPreferences: nextPrefs,
      });
      await refreshUser();
      setPrefOverrides(null);
      setPrefMessage('Notification preferences saved.');
    } catch (err) {
      console.error('Notification preference update error:', err);
      setPrefOverrides(previous);
      setPrefError(
        err.response?.data?.message ||
          'Failed to save notification preferences.'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const getInitials = () => {
    const name = formData.name || user?.name || 'User';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  };

  const profileImageUrl = user?.profileImage
    ? user.profileImage.startsWith('http')
      ? user.profileImage
      : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${user.profileImage}`
    : '';

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      setMessage('');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      setMessage('');
      return;
    }

    try {
      setUploadingPhoto(true);
      setError('');
      setMessage('');

      const uploadData = new FormData();
      uploadData.append('profileImage', file);

      await api.post(`/users/${user._id}/avatar`, uploadData);
      setImgError(false);
      await refreshUser();

      setMessage('Profile photo updated successfully.');
    } catch (err) {
      console.error('Profile photo upload error:', err);
      setError(
        err.response?.data?.message ||
          'Failed to update profile photo. Please try again.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleToggleDeleteConfirm = () => {
    setShowDeleteConfirm((prev) => !prev);
    setDeletePassword('');
    setDeleteError('');
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');

    if (!deletePassword) {
      setDeleteError('Please enter your password to confirm.');
      return;
    }

    try {
      setDeletingAccount(true);
      await api.delete('/auth/delete-account', {
        data: { password: deletePassword },
      });

      logout();
    } catch (err) {
      setDeleteError(
        err.response?.data?.message ||
          'Failed to delete account. Please try again.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleTogglePasswordForm = () => {
    setShowPasswordForm((prev) => !prev);
    setPwError('');
    setPwMessage('');
    setPwForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
  };

  const handlePasswordInput = (e) => {
    const { name, value } = e.target;
    setPwForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwMessage('');

    if (!pwForm.currentPassword || !pwForm.newPassword || !pwForm.confirmPassword) {
      setPwError('Please fill in all password fields.');
      return;
    }

    if (pwForm.newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }

    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    try {
      setPwSaving(true);
      const res = await api.put('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });

      setPwMessage(res.data?.message || 'Password changed successfully.');
      setPwForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setShowPasswordForm(false);
    } catch (err) {
      setPwError(
        err.response?.data?.message ||
          'Failed to change password. Please try again.'
      );
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="fade-in max-w-5xl mx-auto">
        <div className="rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-text-muted">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in max-w-5xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Profile & Settings</h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage your account details, security, and notification preferences.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-good-500/30 bg-good-50 px-4 py-3 text-sm font-medium text-good-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-risk-red/30 bg-risk-red-bg px-4 py-3 text-sm font-medium text-risk-red">
          {error}
        </div>
      )}

      {/* Header Overview Card */}
      <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        <div className="h-24 sm:h-28 bg-gradient-to-r from-ink-dark via-ink to-lease-700" />
        <div className="px-6 pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-12">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
              <div className="relative shrink-0 self-start">
                {profileImageUrl && !imgError ? (
                  <img
                    src={profileImageUrl}
                    alt={formData.name || user?.name || 'Profile'}
                    onError={() => setImgError(true)}
                    className="h-24 w-24 rounded-full border-4 border-white bg-paper object-cover shadow-md"
                  />
                ) : (
                  <div className="grid h-24 w-24 place-items-center rounded-full border-4 border-white bg-paper-card font-display text-2xl font-bold text-ink shadow-md">
                    {getInitials()}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  title="Change profile photo"
                  className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-ink text-paper border-2 border-white flex items-center justify-center shadow hover:bg-ink-dark transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="min-w-0 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-ink truncate">
                    {user?.name || 'Tenant User'}
                  </h2>
                  <span className="text-[11px] font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-lease-50 text-lease-700 border border-lease-200">
                    {user?.role || 'tenant'}
                  </span>
                  {user?.emailVerified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-good-50 text-good-700">
                      <ShieldCheck className="w-3 h-3" />
                      Verified
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    {user?.email}
                  </span>
                  {user?.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      {user.phone}
                    </span>
                  )}
                  <span>Member since {formatDate(user?.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper-card disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : 'Change photo'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Personal Information */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-ink">
                  Personal information
                </p>
                <p className="text-xs text-text-muted mt-0.5">
                  Update your contact details visible on agreements and messages.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-text-muted">Full name</label>
                <input
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">Email</label>
                <input
                  name="email"
                  type="email"
                  value={formData.email}
                  disabled
                  className="mt-1.5 w-full rounded-lg border border-border bg-paper-card px-3 py-2.5 text-sm text-text-muted cursor-not-allowed"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">
                  Phone number (10 digits)
                </label>
                <input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter 10-digit phone number"
                  className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-lease-500 focus:ring-1 focus:ring-lease-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">Role</label>
                <input
                  value={user?.role || 'tenant'}
                  disabled
                  className="mt-1.5 w-full rounded-lg border border-border bg-paper-card px-3 py-2.5 text-sm capitalize text-text-muted cursor-not-allowed"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-lease-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-lease-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>

          {/* Account Security */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <p className="font-display text-base font-semibold text-ink">
              Account security
            </p>

            {pwMessage && (
              <div className="mt-4 rounded-lg border border-good-500/30 bg-good-50 px-4 py-3 text-sm font-medium text-good-700">
                {pwMessage}
              </div>
            )}

            {pwError && !showPasswordForm && (
              <div className="mt-4 rounded-lg border border-risk-red/30 bg-risk-red-bg px-4 py-3 text-sm font-medium text-risk-red">
                {pwError}
              </div>
            )}

            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">Password</p>
                  <p className="text-xs text-text-muted mt-0.5">
                    Update your password to keep your account secure.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleTogglePasswordForm}
                  className="rounded-lg border border-border bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper-card cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {showPasswordForm ? 'Cancel' : 'Change password'}
                </button>
              </div>

              {showPasswordForm && (
                <form
                  onSubmit={handleChangePassword}
                  className="mt-4 space-y-3 border-t border-border pt-4"
                >
                  {pwError && (
                    <div className="rounded-lg border border-risk-red/30 bg-risk-red-bg px-3 py-2 text-xs font-medium text-risk-red">
                      {pwError}
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-medium text-text-muted">
                      Current password
                    </label>
                    <input
                      type="password"
                      name="currentPassword"
                      autoComplete="current-password"
                      value={pwForm.currentPassword}
                      onChange={handlePasswordInput}
                      placeholder="Enter current password"
                      className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:border-lease-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-text-muted">
                        New password (min. 8 characters)
                      </label>
                      <input
                        type="password"
                        name="newPassword"
                        autoComplete="new-password"
                        value={pwForm.newPassword}
                        onChange={handlePasswordInput}
                        placeholder="Enter new password"
                        className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:border-lease-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-text-muted">
                        Confirm new password
                      </label>
                      <input
                        type="password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        value={pwForm.confirmPassword}
                        onChange={handlePasswordInput}
                        placeholder="Confirm new password"
                        className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:border-lease-500"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="rounded-lg bg-lease-600 px-4 py-2 text-xs font-medium text-white hover:bg-lease-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      {pwSaving ? 'Updating...' : 'Update password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Notification Preferences */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-semibold text-ink">
                Notification preferences
              </p>
              {savingPrefs && (
                <span className="text-xs text-text-muted">Saving...</span>
              )}
            </div>

            <p className="mt-1 text-xs text-text-muted">
              Saved to your account. Turning a preference off stops those alerts from being sent.
            </p>

            {prefMessage && (
              <div className="mt-3 rounded-lg border border-good-500/30 bg-good-50 px-3 py-2 text-xs font-medium text-good-700">
                {prefMessage}
              </div>
            )}

            {prefError && (
              <div className="mt-3 rounded-lg border border-risk-red/30 bg-risk-red-bg px-3 py-2 text-xs font-medium text-risk-red">
                {prefError}
              </div>
            )}

            <div className="mt-4 space-y-4">
              {PREF_ITEMS.map((item) => {
                const isOn = activePrefs[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{item.label}</p>
                      <p className="text-xs text-text-muted">{item.desc}</p>
                    </div>

                    <button
                      type="button"
                      disabled={savingPrefs}
                      onClick={() => togglePref(item.key)}
                      aria-pressed={isOn}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 cursor-pointer ${
                        isOn ? 'bg-lease-600' : 'bg-border'
                      }`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          isOn ? 'translate-x-5' : ''
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Account Sidebar Card */}
        <div className="h-fit rounded-2xl border border-border bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-text-muted" />
            <p className="font-display text-base font-semibold text-ink">Account</p>
          </div>

          <div className="rounded-xl bg-paper p-3.5 border border-border text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">Status</span>
              <span className="font-semibold text-good-700">Active</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">Last login</span>
              <span className="font-medium text-ink">{formatDate(user?.lastLogin)}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={logout}
              className="w-full inline-flex items-center gap-2 rounded-lg border border-border bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-card cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0 text-text-muted" />
              <span>Log out</span>
            </button>

            <button
              type="button"
              onClick={handleToggleDeleteConfirm}
              className="w-full inline-flex items-center gap-2 rounded-lg border border-risk-red/30 bg-risk-red-bg px-4 py-2.5 text-sm font-medium text-risk-red hover:opacity-90 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Delete account</span>
            </button>
          </div>

          {showDeleteConfirm && (
            <form
              onSubmit={handleDeleteAccount}
              className="space-y-3 border-t border-border pt-4"
            >
              <p className="text-xs text-text-muted">
                This will deactivate your account and log you out. Enter your password to confirm.
              </p>

              {deleteError && (
                <div className="rounded-lg border border-risk-red/30 bg-risk-red-bg px-3 py-2 text-xs font-medium text-risk-red">
                  {deleteError}
                </div>
              )}

              <input
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-risk-red/20"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={deletingAccount}
                  className="rounded-lg bg-risk-red px-3.5 py-2 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {deletingAccount ? 'Deleting...' : 'Confirm delete'}
                </button>

                <button
                  type="button"
                  onClick={handleToggleDeleteConfirm}
                  disabled={deletingAccount}
                  className="rounded-lg border border-border bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper-card cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
