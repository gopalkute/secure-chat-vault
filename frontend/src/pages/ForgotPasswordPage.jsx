import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep]             = useState(1);
  const [email, setEmail]           = useState('');
  const [otp, setOtp]               = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm]       = useState('');
  const [loading, setLoading]       = useState(false);

  const sendOtp = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      toast.success('If that email has an account, a code has been sent. Check your inbox and spam folder.');
      setStep(2);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong — please try again');
    } finally { setLoading(false); }
  };

  const resetPassword = async e => {
    e.preventDefault();
    if (newPassword !== confirm) return toast.error('Passwords do not match');
    if (newPassword.length < 8)  return toast.error('Password must be at least 8 characters');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, otp, newPassword });
      toast.success('Password reset! You can now sign in with your new password.');
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Incorrect code or it may have expired — please try again');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-vault/5 dark:from-gray-950 dark:to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Lock size={26} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">ChatVault</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Reset your sign-in password</p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
          {step === 1 ? (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Forgot password?</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">Enter your email and we'll send a one-time code to reset your password.</p>
              <form onSubmit={sendOtp} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email address</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                    placeholder="you@example.com"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <button type="submit" disabled={loading}
                  className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                  {loading ? 'Sending...' : 'Send reset code'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Check your email</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                Enter the 6-digit code sent to <strong>{email}</strong> and choose a new password. The code is valid for 10 minutes.
              </p>
              <form onSubmit={resetPassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">6-digit code from email</label>
                  <input value={otp} onChange={e => setOtp(e.target.value)} required maxLength={6}
                    placeholder="e.g. 483921"
                    className="w-full border rounded-lg px-3 py-2 text-sm tracking-widest text-center font-bold focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New password</label>
                  <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required
                    placeholder="At least 8 characters"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm new password</label>
                  <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required
                    placeholder="Type new password again"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                  {confirm && newPassword !== confirm && <p className="text-xs text-red-500 mt-1">Passwords don't match</p>}
                </div>
                <button type="submit" disabled={loading}
                  className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                  {loading ? 'Resetting...' : 'Reset password'}
                </button>
                <button type="button" onClick={() => setStep(1)} className="w-full text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700">
                  ← Use a different email
                </button>
              </form>
            </>
          )}
          <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-4">
            Remembered it? <Link to="/login" className="text-primary hover:underline">Back to sign in</Link>
          </p>
        </div>

        <p className="text-center text-xs text-gray-400 dark:text-gray-500 mt-4">
          Note: This resets your ChatVault sign-in password only. The passwords you use to lock individual chats and files are separate and cannot be reset — keep your key files safe.
        </p>
      </div>
    </div>
  );
}
