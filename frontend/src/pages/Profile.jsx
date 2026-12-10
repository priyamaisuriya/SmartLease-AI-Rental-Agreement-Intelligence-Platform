import React, { useEffect, useRef, useState } from 'react';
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
    if (!formData.name.trim()) {
      setError('Name is required.');
      setMessage('');
      return;
    }

    if (!formData.email.trim()) {
      setError('Email is required.');
      setMessage('');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      await api.put(`/users/${user._id}`, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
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

  const handleLogout = () => {
    logout();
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
      <div className="fade-in">
        <div className="rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-text-muted">
            Loading profile...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <h1 className="font-display text-2xl font-semibold text-ink">
        Profile & settings
      </h1>

      <p className="mt-1 text-sm text-text-muted">
        Manage your account details and preferences.
      </p>

      {message && (
        <div className="mt-4 rounded-lg border border-good-500/30 bg-good-50 px-4 py-3 text-sm text-good-700">
          {message}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-risk-red/30 bg-risk-red-bg px-4 py-3 text-sm text-risk-red">
          {error}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">

          {/* Personal Information */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <p className="font-display text-base font-semibold text-ink">
              Personal information
            </p>

            <div className="mt-5 flex items-center gap-4">
              {profileImageUrl && !imgError ? (
                <img
                  src={profileImageUrl}
                  alt={formData.name || user?.name || 'Profile'}
                  onError={() => setImgError(true)}
                  className="h-16 w-16 rounded-full border border-border object-cover"
                />
              ) : (
                <span className="grid h-16 w-16 place-items-center rounded-full bg-gold/15 font-display text-lg font-semibold text-gold-deep">
                  {getInitials()}
                </span>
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
                className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingPhoto ? 'Uploading...' : 'Change photo'}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div>
                <label className="text-xs font-medium text-text-muted">
                  Full name
                </label>

                <input
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">
                  Email
                </label>

                <input
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">
                  Phone
                </label>

                <input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">
                  Role
                </label>

                <input
                  value={user?.role || 'tenant'}
                  disabled
                  className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-sm capitalize text-text-muted focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="mt-5 rounded-lg bg-lease-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-lease-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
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
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Password
                  </p>

                  <p className="text-xs text-text-faint">
                    Update your password to keep your account secure.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleTogglePasswordForm}
                  className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-paper cursor-pointer"
                >
                  {showPasswordForm ? 'Cancel' : 'Change password'}
                </button>
              </div>

              {showPasswordForm && (
                <form onSubmit={handleChangePassword} className="mt-4 space-y-3 border-t border-border pt-4">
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
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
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
                        className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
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
                        className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lease-500/20"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="rounded-lg bg-lease-600 px-4 py-2 text-xs font-medium text-white hover:bg-lease-700 disabled:cursor-not-allowed disabled:opacity-60"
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
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-base font-semibold text-ink">
                Notification preferences
              </p>
              {savingPrefs && (
                <span className="text-xs text-text-muted">Saving...</span>
              )}
            </div>

            <p className="mt-1 text-xs text-text-faint">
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
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {item.label}
                      </p>

                      <p className="text-xs text-text-faint">
                        {item.desc}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={savingPrefs}
                      onClick={() => togglePref(item.key)}
                      aria-pressed={isOn}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 cursor-pointer ${isOn
                          ? 'bg-lease-600'
                          : 'bg-border'
                        }`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isOn ? 'translate-x-4' : ''
                          }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Account */}
        <div className="h-fit rounded-2xl border border-border bg-white p-6 shadow-sm">
          <p className="font-display text-base font-semibold text-ink">
            Account
          </p>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 w-full rounded-lg border border-border px-4 py-2.5 text-left text-sm font-medium text-ink hover:bg-paper cursor-pointer"
          >
            Log out
          </button>

          <button
            type="button"
            onClick={handleToggleDeleteConfirm}
            className="mt-3 w-full rounded-lg border border-risk-red/30 bg-risk-red-bg px-4 py-2.5 text-left text-sm font-medium text-risk-red hover:opacity-90 cursor-pointer"
          >
            Delete account
          </button>

          {showDeleteConfirm && (
            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3 border-t border-border pt-4">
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
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-risk-red/20"
              />

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={deletingAccount}
                  className="rounded-lg bg-risk-red px-3 py-2 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {deletingAccount ? 'Deleting...' : 'Confirm delete'}
                </button>

                <button
                  type="button"
                  onClick={handleToggleDeleteConfirm}
                  disabled={deletingAccount}
                  className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-paper"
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