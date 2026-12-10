import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const DEFAULT_SETTINGS = {
  rentalRequests: true,
  agreementAlerts: true,
};

const Settings = () => {
  const { user, refreshUser } = useAuth();

  const [settings, setSettings] = useState({
    rentalRequests: user?.notificationPreferences?.rentalRequests ?? DEFAULT_SETTINGS.rentalRequests,
    agreementAlerts: user?.notificationPreferences?.agreementReminders ?? DEFAULT_SETTINGS.agreementAlerts,
  });

  const [saved, setSaved] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  const [security, setSecurity] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (user?.notificationPreferences) {
      setSettings({
        rentalRequests: user.notificationPreferences.rentalRequests ?? true,
        agreementAlerts: user.notificationPreferences.agreementReminders ?? true,
      });
    }
  }, [user]);

  const handleNotificationChange = (field) => {
    setSaved(false);
    setSettingsError('');
    setSettings((current) => ({
      ...current,
      [field]: !current[field],
    }));
  };

  const handleSave = async () => {
    if (!user?._id) return;

    try {
      setSavingSettings(true);
      setSettingsError('');
      await api.put(`/users/${user._id}`, {
        notificationPreferences: {
          rentalRequests: settings.rentalRequests,
          agreementReminders: settings.agreementAlerts,
        },
      });
      await refreshUser();
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
      }, 3000);
    } catch (err) {
      setSettingsError(err.response?.data?.message || 'Failed to save notification preferences.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!security.currentPassword || !security.newPassword) {
      setPasswordError('Please fill in both password fields.');
      return;
    }
    
    try {
      setPasswordLoading(true);
      setPasswordError('');
      setPasswordSuccess('');
      
      const res = await api.put('/auth/change-password', security);
      
      setPasswordSuccess(res.data.message || 'Password updated successfully.');
      setSecurity({ currentPassword: '', newPassword: '' });
      
      setTimeout(() => setPasswordSuccess(''), 4000);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm("Are you sure you want to reset all settings to their default values?")) {
      setSettings(DEFAULT_SETTINGS);
      setSecurity({ currentPassword: '', newPassword: '' });
      if (user?._id) {
        try {
          setSavingSettings(true);
          await api.put(`/users/${user._id}`, {
            notificationPreferences: {
              rentalRequests: DEFAULT_SETTINGS.rentalRequests,
              agreementReminders: DEFAULT_SETTINGS.agreementAlerts,
            },
          });
          await refreshUser();
          setSaved(true);
          setTimeout(() => setSaved(false), 3000);
        } catch (err) {
          setSettingsError(err.response?.data?.message || 'Failed to reset notification preferences.');
        } finally {
          setSavingSettings(false);
        }
      }
    }
  };

  return (
    <div className="space-y-6 fade-in pb-8 max-w-4xl mx-auto">

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-display font-bold text-ink">
          Account Settings
        </h1>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-paper border border-border text-ink rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <span>Reset to Defaults</span>
          </button>
          
          <button
            type="button"
            onClick={handleSave}
            disabled={savingSettings}
            className="flex items-center gap-2 px-4 py-2 bg-lease-600 text-white rounded-lg text-sm font-medium hover:bg-lease-700 transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingSettings ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* SUCCESS / ERROR MESSAGE */}
      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          Notification preferences saved successfully.
        </div>
      )}

      {settingsError && (
        <div className="bg-risk-red-bg border border-risk-red/30 text-risk-red rounded-lg px-4 py-3 text-sm">
          {settingsError}
        </div>
      )}

      <div className="space-y-6">

        {/* NOTIFICATION PREFERENCES */}
        <div className="bg-white border border-border rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-ink mb-4">
            Notification Preferences
          </h3>

          <div className="space-y-4">

            {/* RENTAL REQUESTS */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-ink">
                  Rental Request Notifications
                </div>

                <div className="text-xs text-text-faint">
                  Get notified when a new tenant applies
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.rentalRequests}
                  onChange={() =>
                    handleNotificationChange(
                      'rentalRequests'
                    )
                  }
                  className="sr-only peer"
                />

                <div className="w-11 h-6 bg-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-lease-600"></div>
              </label>
            </div>

            {/* AGREEMENT ALERTS */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-ink">
                  Agreement Alerts
                </div>

                <div className="text-xs text-text-faint">
                  Get notified on agreement expiry or AI analysis completion
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.agreementAlerts}
                  onChange={() =>
                    handleNotificationChange(
                      'agreementAlerts'
                    )
                  }
                  className="sr-only peer"
                />

                <div className="w-11 h-6 bg-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-lease-600"></div>
              </label>
            </div>

          </div>
        </div>

        {/* SECURITY */}
        <div className="bg-white border border-border rounded-xl shadow-sm p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-semibold text-ink">
                Security
              </h3>

              <p className="text-xs text-text-faint mt-1">
                Update your account password securely.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            {passwordError && (
              <div className="bg-bad-50 border border-bad-200 text-bad-700 text-sm rounded-lg p-3">
                {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="bg-good-50 border border-good-200 text-good-700 text-sm rounded-lg p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> {passwordSuccess}
              </div>
            )}

            {/* CURRENT PASSWORD */}
            <div>
              <label className="block text-sm font-medium text-text-muted mb-1">
                Current Password
              </label>

              <input
                type="password"
                required
                value={security.currentPassword}
                onChange={(e) =>
                  setSecurity((current) => ({
                    ...current,
                    currentPassword: e.target.value,
                  }))
                }
                placeholder="••••••••"
                className="w-full max-w-md px-3 py-2 bg-paper border border-border rounded-lg text-sm focus:outline-none focus:border-lease-500"
              />
            </div>

            {/* NEW PASSWORD */}
            <div>
              <label className="block text-sm font-medium text-text-muted mb-1">
                New Password
              </label>

              <input
                type="password"
                required
                value={security.newPassword}
                onChange={(e) =>
                  setSecurity((current) => ({
                    ...current,
                    newPassword: e.target.value,
                  }))
                }
                placeholder="•••••••• (min 8 characters)"
                className="w-full max-w-md px-3 py-2 bg-paper border border-border rounded-lg text-sm focus:outline-none focus:border-lease-500"
              />
            </div>
            
            <button
              type="submit"
              disabled={passwordLoading}
              className="flex items-center gap-2 px-4 py-2 bg-ink text-white rounded-lg text-sm font-medium hover:bg-ink-dark transition-colors disabled:opacity-70"
            >
              {passwordLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Update Password</span>
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};

export default Settings;