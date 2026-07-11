import React, { useState } from 'react';
import { User, Shield, Lock, AlertTriangle, Eye, EyeOff, Save, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { PageHeader } from '../components/ui/Common';
import OtpConfirmModal from '../components/ui/OtpConfirmModal';

export default function SettingsPage() {
  const { admin, updateAdmin } = useAuth();
  const [name, setName]         = useState(admin?.name || '');
  const [username, setUsername] = useState(admin?.username || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved]   = useState(false);
  const [currentPw, setCurrentPw]   = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [showPw, setShowPw]         = useState(false);
  const [savingPw, setSavingPw]     = useState(false);
  const [twoFAModal, setTwoFAModal] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name cannot be empty');
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/me', { name: name.trim(), username: username.trim() });
      updateAdmin(res.data.data);
      setProfileSaved(true);
      toast.success('Profile updated successfully');
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update profile — please try again');
    } finally { setSavingProfile(false); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPw) return toast.error('Enter your current password');
    if (!newPw)     return toast.error('Enter a new password');
    if (newPw.length < 8) return toast.error('New password must be at least 8 characters');
    if (newPw !== confirmPw) return toast.error('New passwords do not match');
    setSavingPw(true);
    try {
      await api.post('/auth/change-password', { currentPassword: currentPw, newPassword: newPw });
      toast.success('Password changed successfully. You can now sign in with the new password.');
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not change password — make sure your current password is correct');
    } finally { setSavingPw(false); }
  };

  const handleToggle2FA = async (otp) => {
    const res = await api.post('/auth/toggle-2fa', { otp });
    updateAdmin({ twoFactorEnabled: res.data.twoFactorEnabled });
    toast.success(res.data.twoFactorEnabled
      ? 'Two-step verification enabled — your account is now more secure'
      : 'Two-step verification disabled');
    setTwoFAModal(false);
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-4">
      <PageHeader title="Settings" subtitle="Manage your account and security" />

      {/* Profile */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <h3 className="font-medium text-sm flex items-center gap-2 mb-1 text-gray-900 dark:text-gray-100">
          <User size={14} /> Your profile
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Your name and username appear in audit logs and notifications.</p>
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display name</label>
            <input value={name} onChange={e => setName(e.target.value)} required placeholder="Your full name"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username</label>
            <input value={username} onChange={e => setUsername(e.target.value.toLowerCase())} required placeholder="yourusername"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Used to sign in. Lowercase letters, numbers, underscores only.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email address</label>
            <input value={admin?.email} disabled
              className="w-full border rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 cursor-not-allowed" />
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Email is used for verification codes and cannot be changed.</p>
          </div>
          <button type="submit" disabled={savingProfile}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
            {profileSaved ? <CheckCircle size={14} /> : <Save size={14} />}
            {savingProfile ? 'Saving...' : profileSaved ? 'Saved!' : 'Save changes'}
          </button>
        </form>
      </div>

      {/* Change password */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <h3 className="font-medium text-sm flex items-center gap-2 mb-1 text-gray-900 dark:text-gray-100">
          <Lock size={14} /> Change sign-in password
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          This is your ChatVault account password — used to sign in. It is different from the passwords you set to protect individual chats and files.
        </p>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Current password</label>
            <input value={currentPw} onChange={e => setCurrentPw(e.target.value)} type={showPw ? 'text' : 'password'}
              placeholder="Enter your current sign-in password"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New password</label>
            <div className="relative">
              <input value={newPw} onChange={e => setNewPw(e.target.value)} type={showPw ? 'text' : 'password'}
                placeholder="At least 8 characters"
                className="w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
              <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm new password</label>
            <input value={confirmPw} onChange={e => setConfirmPw(e.target.value)} type={showPw ? 'text' : 'password'}
              placeholder="Type new password again"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            {confirmPw && newPw !== confirmPw && <p className="text-xs text-red-500 mt-1">Passwords don't match</p>}
          </div>
          <button type="submit" disabled={savingPw}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
            <Save size={14} /> {savingPw ? 'Changing...' : 'Change password'}
          </button>
        </form>
      </div>

      {/* 2FA */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <h3 className="font-medium text-sm flex items-center gap-2 mb-1 text-gray-900 dark:text-gray-100">
          <Shield size={14} /> Two-step verification
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          When enabled, signing in requires both your password and a one-time code sent to your email. This makes your account significantly harder to break into, even if someone learns your password.
        </p>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-900 dark:text-gray-100 font-medium">
              {admin?.twoFactorEnabled ? '✓ Enabled — your account has extra protection' : 'Currently disabled'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {admin?.twoFactorEnabled
                ? 'A 6-digit code is sent to your email every time you sign in.'
                : 'We recommend enabling this for your security.'}
            </p>
          </div>
          <button onClick={() => setTwoFAModal(true)}
            className={`whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-lg flex-shrink-0 ${admin?.twoFactorEnabled
              ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
              : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'}`}>
            {admin?.twoFactorEnabled ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      </div>

      {/* Privacy reminder */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-200 dark:border-amber-800 p-5">
        <h3 className="font-medium text-sm flex items-center gap-2 mb-2 text-amber-700 dark:text-amber-400">
          <AlertTriangle size={14} /> How ChatVault protects your privacy
        </h3>
        <div className="text-xs text-gray-600 dark:text-gray-400 space-y-2">
          <p>ChatVault uses a design called "zero-knowledge" — which means <strong>ChatVault's servers never see the actual content</strong> of your chats or files. Everything is locked on your device before it leaves.</p>
          <p>Your sign-in password (this page) is separate from the passwords you use to lock individual chats and files. The chat/file passwords never leave your device — not even ChatVault can read your content.</p>
          <p className="font-medium text-gray-700 dark:text-gray-300">This means: if you lose a chat/file password and don't have the key file, that content is gone forever — even ChatVault can't help. Keep your key files safe.</p>
        </div>
      </div>

      <OtpConfirmModal
        open={twoFAModal} onClose={() => setTwoFAModal(false)} onConfirm={handleToggle2FA}
        title={admin?.twoFactorEnabled ? 'Turn off two-step verification' : 'Turn on two-step verification'}
        purpose="key_action"
        confirmLabel={admin?.twoFactorEnabled ? 'Yes, turn off' : 'Yes, turn on'}
        danger={admin?.twoFactorEnabled}
        description={admin?.twoFactorEnabled
          ? 'Turning off two-step verification means your account will only be protected by your password. This is less secure. A verification code will be sent to your email to confirm.'
          : 'Turning on two-step verification adds an extra layer of protection. Every time you sign in, a code will be sent to your email. A verification code will be sent now to confirm.'} />
    </div>
  );
}
