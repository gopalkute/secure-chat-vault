import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [form, setForm]       = useState({ email: '', password: '' });
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [otpEmail, setOtpEmail]   = useState('');
  const [otp, setOtp]             = useState(['','','','','','']);

  const onChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleLogin = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', form);
      if (res.data.twoFactorRequired) {
        setOtpEmail(res.data.email);
        setTwoFactor(true);
        toast.success('A 6-digit code has been sent to your email');
      } else {
        login(res.data.data);
        toast.success('Welcome back!');
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Incorrect email or password. Please try again.');
    } finally { setLoading(false); }
  };

  const handleOtpInput = (val, idx) => {
    const next = [...otp]; next[idx] = val.slice(-1); setOtp(next);
    if (val && idx < 5) document.getElementById(`otp-${idx+1}`)?.focus();
  };

  const handleVerifyOTP = async e => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) return toast.error('Please enter all 6 digits');
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { email: otpEmail, otp: code, purpose: '2fa' });
      login(res.data.data);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Incorrect code. Please try again.');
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
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Your private vault for chats and files</p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
          {!twoFactor ? (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Sign in</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">Enter your email and password to access your vault</p>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email or username</label>
                  <input name="email" value={form.email} onChange={onChange} required placeholder="you@example.com"
                    autoComplete="username"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Password</label>
                  <div className="relative">
                    <input name="password" type={showPw ? 'text' : 'password'} value={form.password} onChange={onChange}
                      required placeholder="Your password" autoComplete="current-password"
                      className="w-full border rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                    <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600">
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot your password?</Link>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50">
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
              </form>
              <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-4">
                New to ChatVault? <Link to="/register" className="text-primary hover:underline">Create account</Link>
              </p>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Check your email</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                We sent a 6-digit code to <strong>{otpEmail}</strong>. Enter it below to sign in.
              </p>
              <form onSubmit={handleVerifyOTP} className="space-y-4">
                <div className="flex gap-2 justify-center">
                  {otp.map((v, i) => (
                    <input key={i} id={`otp-${i}`} value={v} maxLength={1}
                      onChange={e => handleOtpInput(e.target.value, i)}
                      onKeyDown={e => { if (e.key === 'Backspace' && !v && i > 0) document.getElementById(`otp-${i-1}`)?.focus(); }}
                      className="w-10 h-12 border rounded-lg text-center text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                      placeholder="·" />
                  ))}
                </div>
                <p className="text-center text-xs text-gray-400 dark:text-gray-500">Code expires in 5 minutes. Check your spam folder if you don't see it.</p>
                <button type="submit" disabled={loading}
                  className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                  {loading ? 'Verifying...' : 'Verify code'}
                </button>
                <button type="button" onClick={() => { setTwoFactor(false); setOtp(['','','','','','']); }}
                  className="w-full text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
                  ← Back to sign in
                </button>
              </form>
            </>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 mt-4 text-xs text-gray-400 dark:text-gray-500">
          <ShieldCheck size={13} className="text-emerald-500" />
          Your chats and files are always locked — even we can't read them
        </div>
      </div>
    </div>
  );
}
