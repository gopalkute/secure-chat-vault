import React, { useState } from 'react';
import { Copy, Check, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { Modal } from '../ui/Common';

export default function ShareModal({ resourceType, resourceId, userId, onClose }) {
  const [expiresInHours, setExpiresInHours] = useState(24);
  const [oneTime, setOneTime] = useState(false);
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/share', { userId, resourceType, resourceId, expiresInHours, oneTimeAccess: oneTime, label });
      setShareUrl(res.data.data.shareUrl);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create share link');
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success('Link copied');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal open onClose={onClose} title="Generate share link">
      {!shareUrl ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Label (optional)</label>
            <input value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. For lawyer review"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Expires in</label>
            <select value={expiresInHours} onChange={e => setExpiresInHours(Number(e.target.value))}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
              <option value={1}>1 hour</option>
              <option value={6}>6 hours</option>
              <option value={24}>24 hours</option>
              <option value={72}>3 days</option>
              <option value={168}>7 days</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={oneTime} onChange={e => setOneTime(e.target.checked)} className="rounded" />
            One-time access (link expires after first view)
          </label>
          <button onClick={handleCreate} disabled={loading}
            className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 flex items-center justify-center gap-2">
            <Share2 size={14} /> {loading ? 'Generating...' : 'Generate link'}
          </button>
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-300">
            Recipients will need the encryption password to decrypt content. Share the password separately and securely.
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 text-sm text-emerald-700 dark:text-emerald-300">Share link created successfully</div>
          <div className="flex gap-2">
            <input readOnly value={shareUrl} className="flex-1 border rounded-lg px-3 py-2 text-xs font-mono bg-gray-50 dark:bg-gray-800" />
            <button onClick={copyLink} className="px-3 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark flex items-center gap-1.5">
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Remember to share the encryption password with the recipient through a separate secure channel (not this link).
          </p>
          <button onClick={onClose} className="w-full border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 py-2 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800">
            Done
          </button>
        </div>
      )}
    </Modal>
  );
}
