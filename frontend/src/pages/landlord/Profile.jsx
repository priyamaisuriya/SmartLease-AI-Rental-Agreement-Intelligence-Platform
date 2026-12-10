import React, { useEffect, useRef, useState } from 'react';
import { Mail, Phone, Loader2, Camera, ShieldCheck, Calendar, Clock } from 'lucide-react';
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
        phone: user?.phone || ''
      });
      setError('');
      setMessage('');
    }
    setIsEditing(!isEditing);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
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
      <h1 className="text-2xl font-display font-bold text-ink mb-6">Profile Settings</h1>
      
      {message && (
        <div className="rounded-lg border border-good-500/20 bg-good-50 px-4 py-3 text-sm text-good-600">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-bad-500/20 bg-bad-50 px-4 py-3 text-sm text-bad-600">
          {error}
        </div>
      )}
      
      <div className="bg-white rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="h-32 bg-lease-600"></div>
        <div className="px-6 sm:px-10 pb-8 relative">
          <div className="flex flex-col sm:flex-row gap-6 -mt-12 sm:-mt-16 mb-8">
            <div className="flex flex-col items-center sm:items-start gap-2.5 flex-shrink-0">
              <div className="relative">
                {profileImageUrl && !imgError ? (
                  <img
                    src={profileImageUrl}
                    alt={user?.name || 'Landlord Profile'}
                    onError={() => setImgError(true)}
                    className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-surface bg-paper object-cover"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-surface bg-paper flex items-center justify-center text-4xl font-bold text-lease-600">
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
                  className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-ink text-paper border-2 border-white flex items-center justify-center shadow hover:bg-ink-dark transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="text-xs font-medium text-lease-600 hover:text-lease-700 disabled:opacity-60 cursor-pointer"
              >
                {uploadingPhoto ? 'Uploading photo...' : 'Change photo'}
              </button>
            </div>
            <div className="pt-2 sm:pt-16 flex-1">
              {isEditing ? (
                <div className="space-y-4 max-w-md">
                  <div>
                    <label className="text-xs font-medium text-text-muted">Full Name</label>
                    <input
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Enter your full name"
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-muted">Email Address</label>
                    <input
                      name="email"
                      type="email"
                      value={formData.email}
                      disabled
                      className="mt-1 w-full rounded-lg border border-border bg-paper px-3 py-2 text-sm text-text-muted cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-muted">Phone Number (10 digits)</label>
                    <input
                      name="phone"
                      type="text"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Enter 10-digit phone number"
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="text-2xl font-bold text-ink">{user?.name || 'Landlord User'}</h2>
                  <p className="text-text-muted font-medium capitalize">{user?.role || 'Landlord'}</p>
                </>
              )}
            </div>
            <div className="pt-2 sm:pt-16 flex items-start gap-3">
              {isEditing && (
                <button 
                  onClick={handleSave} 
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-ink border border-ink rounded-lg text-sm font-medium text-paper hover:bg-ink-dark transition-colors disabled:opacity-70"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              )}
              <button 
                onClick={handleEditToggle} 
                className="px-4 py-2 bg-paper border border-border rounded-lg text-sm font-medium text-ink hover:bg-border/50 transition-colors"
              >
                {isEditing ? 'Cancel' : 'Edit Profile'}
              </button>
            </div>
          </div>

          {!isEditing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <h3 className="font-semibold text-ink border-b border-border pb-2">Contact Information</h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3 text-sm">
                    <Mail className="w-5 h-5 text-text-muted flex-shrink-0" />
                    <div>
                      <p className="text-text-faint">Email Address</p>
                      <p className="font-medium text-ink mt-0.5">{user?.email || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 text-sm">
                    <Phone className="w-5 h-5 text-text-muted flex-shrink-0" />
                    <div>
                      <p className="text-text-faint">Phone Number</p>
                      <p className="font-medium text-ink mt-0.5">{user?.phone || 'Not provided'}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="font-semibold text-ink border-b border-border pb-2">Account Details</h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3 text-sm">
                    <ShieldCheck className="w-5 h-5 text-text-muted flex-shrink-0" />
                    <div>
                      <p className="text-text-faint">Account Verification</p>
                      <p className="font-medium text-ink mt-0.5">
                        {user?.emailVerified ? 'Verified Account' : 'Verification Pending'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 text-sm">
                    <Calendar className="w-5 h-5 text-text-muted flex-shrink-0" />
                    <div>
                      <p className="text-text-faint">Member Since</p>
                      <p className="font-medium text-ink mt-0.5">{formatDate(user?.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 text-sm">
                    <Clock className="w-5 h-5 text-text-muted flex-shrink-0" />
                    <div>
                      <p className="text-text-faint">Last Login</p>
                      <p className="font-medium text-ink mt-0.5">{formatDate(user?.lastLogin)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Account Security */}
          <div className="mt-8 pt-6 border-t border-border">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-ink">Account Security</h3>
                <p className="text-xs text-text-faint mt-0.5">
                  Update your password to keep your landlord account secure.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTogglePasswordForm}
                className="px-4 py-2 bg-paper border border-border rounded-lg text-xs font-medium text-ink hover:bg-border/50 transition-colors cursor-pointer"
              >
                {showPasswordForm ? 'Cancel' : 'Change password'}
              </button>
            </div>

            {pwMessage && (
              <div className="mt-4 rounded-lg border border-good-500/20 bg-good-50 px-4 py-3 text-sm text-good-600">
                {pwMessage}
              </div>
            )}

            {showPasswordForm && (
              <form onSubmit={handleChangePassword} className="mt-4 space-y-3 max-w-md">
                {pwError && (
                  <div className="rounded-lg border border-bad-500/20 bg-bad-50 px-3 py-2 text-xs text-bad-600">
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
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-muted">New password (min. 8 characters)</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                    placeholder="Enter new password"
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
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
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:border-lease-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-4 py-2 bg-lease-600 text-white rounded-lg text-xs font-medium hover:bg-lease-700 disabled:opacity-60 cursor-pointer"
                >
                  {pwSaving ? 'Updating...' : 'Update password'}
                </button>
              </form>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default Profile;
