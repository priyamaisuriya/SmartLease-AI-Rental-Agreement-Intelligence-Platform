import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Phone,
  Loader2,
  Camera,
  ShieldCheck,
  Calendar,
  Clock,
  CheckCircle2,
  Edit3,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const Profile = () => {
  const { user, refreshUser } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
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

  useEffect(() => {
    if (user && !isEditing) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
    }
  }, [user, isEditing]);

  const profileImageUrl = user?.profileImage
    ? user.profileImage.startsWith('http')
      ? user.profileImage
      : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${user.profileImage}`
    : '';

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

  const getInitial = () => {
    if (user?.name) {
      return user.name.substring(0, 2).toUpperCase();
    }
    if (user?.email) {
      return user.email.substring(0, 2).toUpperCase();
    }
    return 'LL';
  };

  const handleEditToggle = () => {
    if (isEditing) {
      setFormData({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
      });
      setError('');
      setMessage('');
    }
    setIsEditing((prev) => !prev);
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e) => {
    e?.preventDefault();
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
      setIsEditing(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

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
      setError(err.response?.data?.message || 'Failed to update profile photo.');
    } finally {
      setUploadingPhoto(false);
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
      setPwMessage(res.data?.message || 'Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordForm(false);
    } catch (err) {
      setPwError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6 fade-in pb-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink">Profile Settings</h1>
        <p className="text-sm text-text-muted mt-1">
          Manage your landlord profile, contact details, and password.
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

      <div className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-lease-700 via-lease-600 to-ink" />

        <div className="px-6 sm:px-8 pb-8">
          {/* Avatar + Identity + Non-overlapping Action Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-12 pb-6 border-b border-border">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
              <div className="relative shrink-0 self-start">
                {profileImageUrl && !imgError ? (
                  <img
                    src={profileImageUrl}
                    alt={user?.name || 'Landlord Profile'}
                    onError={() => setImgError(true)}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-paper object-cover shadow-md"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-paper-card flex items-center justify-center text-3xl font-display font-bold text-lease-700 shadow-md">
                    {getInitial()}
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
                  className="absolute bottom-0.5 right-0.5 w-8 h-8 rounded-full bg-ink text-paper border-2 border-white flex items-center justify-center shadow hover:bg-ink-dark transition-colors disabled:opacity-60 cursor-pointer"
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
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-ink truncate">
                    {user?.name || 'Landlord User'}
                  </h2>
                  <span className="text-[11px] font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-lease-50 text-lease-700 border border-lease-200">
                    {user?.role || 'landlord'}
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-1 truncate">
                  {user?.email || 'No email on file'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-paper border border-border rounded-lg text-xs font-medium text-ink hover:bg-paper-card transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : 'Change photo'}
              </button>

              {!isEditing ? (
                <button
                  type="button"
                  onClick={handleEditToggle}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-ink border border-ink rounded-lg text-xs font-medium text-paper hover:bg-ink-dark transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Profile
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEditToggle}
                  className="px-4 py-2 bg-paper border border-border rounded-lg text-xs font-medium text-ink hover:bg-paper-card transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Profile Details or Edit Form */}
          <div className="pt-6">
            {isEditing ? (
              <form onSubmit={handleSave} className="space-y-4 max-w-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-text-muted">Full Name</label>
                    <input
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Enter your full name"
                      className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:border-lease-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-muted">Email Address</label>
                    <input
                      name="email"
                      type="email"
                      value={formData.email}
                      disabled
                      className="mt-1.5 w-full rounded-lg border border-border bg-paper-card px-3 py-2 text-sm text-text-muted cursor-not-allowed"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-text-muted">
                      Phone Number (10 digits)
                    </label>
                    <input
                      name="phone"
                      type="text"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Enter 10-digit phone number"
                      className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:border-lease-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-lease-600 rounded-lg text-sm font-medium text-white hover:bg-lease-700 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={handleEditToggle}
                    disabled={saving}
                    className="px-4 py-2 bg-paper border border-border rounded-lg text-sm font-medium text-ink hover:bg-paper-card transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="font-semibold text-ink border-b border-border pb-2">
                    Contact Information
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 text-sm">
                      <Mail className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-text-muted text-xs">Email Address</p>
                        <p className="font-medium text-ink mt-0.5 break-all">
                          {user?.email || 'Not provided'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 text-sm">
                      <Phone className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                      <div>
                        <p className="text-text-muted text-xs">Phone Number</p>
                        <p className="font-medium text-ink mt-0.5">
                          {user?.phone || 'Not provided'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-ink border-b border-border pb-2">
                    Account Details
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 text-sm">
                      <ShieldCheck className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                      <div>
                        <p className="text-text-muted text-xs">Account Verification</p>
                        <p className="font-medium text-ink mt-0.5">
                          {user?.emailVerified ? 'Verified Account' : 'Verification Pending'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 text-sm">
                      <Calendar className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                      <div>
                        <p className="text-text-muted text-xs">Member Since</p>
                        <p className="font-medium text-ink mt-0.5">
                          {formatDate(user?.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 text-sm">
                      <Clock className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                      <div>
                        <p className="text-text-muted text-xs">Last Login</p>
                        <p className="font-medium text-ink mt-0.5">
                          {formatDate(user?.lastLogin)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Account Security Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-border p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-semibold text-ink flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-lease-600 shrink-0" />
              Account Security
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Update your password to keep your landlord account secure.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTogglePasswordForm}
            className="px-4 py-2 bg-paper border border-border rounded-lg text-xs font-medium text-ink hover:bg-paper-card transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {showPasswordForm ? 'Cancel' : 'Change password'}
          </button>
        </div>

        {pwMessage && (
          <div className="mt-4 rounded-lg border border-good-500/30 bg-good-50 px-4 py-3 text-sm font-medium text-good-700">
            {pwMessage}
          </div>
        )}

        {showPasswordForm && (
          <form onSubmit={handleChangePassword} className="mt-5 pt-5 border-t border-border space-y-3 max-w-lg">
            {pwError && (
              <div className="rounded-lg border border-risk-red/30 bg-risk-red-bg px-3 py-2 text-xs font-medium text-risk-red">
                {pwError}
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-text-muted">Current password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                placeholder="Enter current password"
                className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-text-muted">
                  New password (min. 8 characters)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                  placeholder="Enter new password"
                  className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted">Confirm new password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  placeholder="Confirm new password"
                  className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={pwSaving}
                className="px-4 py-2 bg-lease-600 text-white rounded-lg text-xs font-medium hover:bg-lease-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {pwSaving ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Profile;
