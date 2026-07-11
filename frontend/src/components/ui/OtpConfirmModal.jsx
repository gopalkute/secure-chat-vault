import React, { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { Modal } from './Common';
import { ShieldAlert } from 'lucide-react';

export default function OtpConfirmModal({ open, onClose, onConfirm, title = 'Confirm action', description, purpose = 'delete', confirmLabel = 'Confirm', danger = true }) {
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    setSending(true);
    try {
      await api.post('/auth/send-otp', { purpose });
      setSent(true);
      toast.success('OTP sent to your email');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setSending(false);
    }
  };

  const handleConfirm = async () => {
    if (!otp) return toast.error('Enter the OTP');
    setLoading(true);
    try {
      await onConfirm(otp);
      setOtp(''); setSent(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => { setOtp(''); setSent(false); onClose(); };

  return (
    <Modal open={open} onClose={handleClose} title={title}>
      <div className="space-y-4">
        <div className={`flex items-start gap-3 p-3 rounded-lg ${danger ? 'bg-red-50 dark:bg-red-900/20' : 'bg-amber-50 dark:bg-amber-900/20'}`}>
          <ShieldAlert size={18} className={danger ? 'text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5' : 'text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5'} />
          <p className={`text-xs ${danger ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'}`}>{description}</p>
        </div>

        {!sent ? (
          <button onClick={sendOtp} disabled={sending}
            className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
            {sending ? 'Sending OTP...' : 'Send verification code'}
          </button>
        ) : (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Enter 6-digit OTP</label>
              <input value={otp} onChange={e => setOtp(e.target.value)} maxLength={6}
                placeholder="123456"
                className="w-full border rounded-lg px-3 py-2 text-sm text-center font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </div>
            <div className="flex gap-2">
              <button onClick={handleClose} className="flex-1 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                Cancel
              </button>
              <button onClick={handleConfirm} disabled={loading}
                className={`flex-1 text-white py-2.5 rounded-lg text-sm font-medium disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-dark'}`}>
                {loading ? 'Processing...' : confirmLabel}
              </button>
            </div>
            <button onClick={sendOtp} disabled={sending} className="w-full text-xs text-primary hover:underline">
              Resend code
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
