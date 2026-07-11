import React, { useEffect, useState } from 'react';
import { Key, RefreshCw, Trash2, AlertTriangle, Eye, EyeOff, Upload, ShieldCheck, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { EmptyState, Spinner, PageHeader, Badge, Modal } from '../components/ui/Common';
import OtpConfirmModal from '../components/ui/OtpConfirmModal';
import { verifyGroupPassword, generateSalt, importKeyBase64, keyFingerprint as computeFingerprint, encryptText, decryptText, encryptFile, decryptFile } from '../utils/crypto';
import { generateKeyFile } from '../components/keys/KeyFileGenerator';

function looksLikeRawKey(str) {
  return /^[A-Za-z0-9+/]{43}=$/.test((str || '').trim());
}

function extractKeyFromFile(text) {
  const lines = text.split('\n').map(l => l.trim());
  for (const line of lines) {
    if (looksLikeRawKey(line)) return line;
  }
  return null;
}

export default function KeysPage() {
  const [groups, setGroups]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [changeTarget, setChangeTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = () => {
    setLoading(true);
    api.get('/keys').then(r => setGroups(r.data.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleDelete = async (otp) => {
    const res = await api.delete(`/keys/${deleteTarget._id}`, { data: { otp } });
    toast.success(res.data.message || 'Password group deleted');
    setDeleteTarget(null); load();
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size={28} /></div>;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Password groups" subtitle="Each group protects a set of chats or files with one password" />

      {/* Explainer card */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 mb-5 flex gap-3">
        <Info size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
          <p className="font-medium">How password groups work</p>
          <p>When you import a chat or upload a file, you choose a password to protect it — like locking a zip file. That password is never sent to ChatVault's servers. Only the "lock identifier" (a unique code generated from your password) is stored to verify you later.</p>
          <p>To change your password: enter your current password (or upload your key file) and set a new one. All your content is automatically re-locked with the new password on your device.</p>
          <p className="font-medium text-blue-800 dark:text-blue-200">Lost your password and don't have the key file? The content is permanently inaccessible — this is what makes ChatVault truly private.</p>
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={Key}
          title="No password groups yet"
          description="Password groups are created automatically when you import a chat or upload a vault file. Each group can protect multiple chats and files." />
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden overflow-x-auto">
          <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-800 text-xs font-medium text-gray-500 dark:text-gray-400 min-w-[540px]">
            <div className="col-span-4">Group name</div>
            <div className="col-span-3">Contact</div>
            <div className="col-span-2">Version</div>
            <div className="col-span-3">Actions</div>
          </div>
          {groups.map(g => (
            <div key={g._id} className="grid grid-cols-12 gap-2 px-4 py-3 border-b border-gray-50 dark:border-gray-800 last:border-0 items-center text-sm min-w-[540px] hover:bg-gray-50 dark:hover:bg-gray-800/50">
              <div className="col-span-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-emerald-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 dark:text-gray-100 truncate">{g.groupName}</p>
                    <p className="text-xs text-gray-400 font-mono truncate">{g.keyFingerprint.slice(0, 14)}...</p>
                  </div>
                </div>
              </div>
              <div className="col-span-3 text-gray-600 dark:text-gray-300 text-xs">{g.userId?.name}</div>
              <div className="col-span-2"><Badge color="gray">Password v{g.version}</Badge></div>
              <div className="col-span-3 flex gap-1.5">
                <button onClick={() => setChangeTarget(g)}
                  className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">
                  <RefreshCw size={11} /> Change
                </button>
                <button onClick={() => setDeleteTarget(g)}
                  className="p-1 px-2 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400">
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Warning for all groups */}
      {groups.length > 0 && (
        <div className="mt-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 dark:text-amber-300">
            If you forget a password and don't have the key file that was downloaded when you created it, all content in that group is permanently inaccessible. Store your key files safely — treat them like passwords.
          </p>
        </div>
      )}

      <OtpConfirmModal
        open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete}
        title="Delete password group" purpose="key_action" confirmLabel="Yes, delete group"
        description={`Deleting the group "${deleteTarget?.groupName}" means all chats and files protected by this password will no longer be accessible through ChatVault. The encrypted data will remain but cannot be opened. A verification code will be sent to your email.`} />

      {changeTarget && (
        <ChangePasswordModal
          group={changeTarget}
          onClose={() => setChangeTarget(null)}
          onDone={() => { setChangeTarget(null); load(); }}
        />
      )}
    </div>
  );
}

function ChangePasswordModal({ group, onClose, onDone }) {
  const [currentInput, setCurrentInput]     = useState('');
  const [inputMode, setInputMode]           = useState('password');
  const [newPassword, setNewPassword]       = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw]                 = useState(false);
  const [otp, setOtp]                       = useState('');
  const [otpSent, setOtpSent]               = useState(false);
  const [sending, setSending]               = useState(false);
  const [processing, setProcessing]         = useState(false);
  const [progress, setProgress]             = useState('');
  const [dragOver, setDragOver]             = useState(false);

  const sendOtp = async () => {
    setSending(true);
    try {
      await api.post('/auth/send-otp', { purpose: 'key_action' });
      setOtpSent(true);
      toast.success('Verification code sent to your email');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send code');
    } finally { setSending(false); }
  };

  const handleKeyFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const key  = extractKeyFromFile(text);
    if (!key) {
      toast.error('Could not find a valid key in this file. Make sure you are using the key file downloaded from ChatVault.');
      return;
    }
    setCurrentInput(key);
    setInputMode('keyfile');
  };

  const handleSubmit = async () => {
    if (!currentInput)      return toast.error('Enter your current password or upload your key file');
    if (!newPassword)       return toast.error('Enter a new password');
    if (newPassword !== confirmPassword) return toast.error('New passwords do not match');
    if (newPassword.length < 6)          return toast.error('Password must be at least 6 characters');
    if (!otp)               return toast.error('Enter the verification code');

    setProcessing(true);
    try {
      // 1. Resolve old key
      setProgress('Checking current password...');
      let oldKey;
      if (looksLikeRawKey(currentInput.trim())) {
        try {
          oldKey = await importKeyBase64(currentInput.trim());
          const fp = await computeFingerprint(oldKey);
          if (fp !== group.keyFingerprint) throw new Error('Key file does not match this group');
        } catch {
          toast.error('The key file you provided does not match this password group.');
          setProcessing(false); setProgress(''); return;
        }
      } else {
        const { key, valid } = await verifyGroupPassword(currentInput.trim(), group.keySalt, group.keyFingerprint);
        if (!valid) {
          toast.error('Incorrect current password.');
          setProcessing(false); setProgress(''); return;
        }
        oldKey = key;
      }

      // 2. Derive new key
      setProgress('Preparing new password...');
      const newKeySalt = generateSalt();
      const { key: newKey, fingerprint: newFingerprint } = await verifyGroupPassword(newPassword, newKeySalt);

      // 3. Re-encrypt chats
      setProgress('Re-locking your chats...');
      const chatsRes = await api.get('/chats', { params: { groupId: group._id, limit: 100 } });
      for (const chatMeta of chatsRes.data.data) {
        const full      = (await api.get(`/chats/${chatMeta._id}`)).data.data;
        const decrypted = await decryptText(full.encryptedMessages, full.iv, full.authTag, oldKey);
        const { encryptedData, iv, authTag } = await encryptText(decrypted, newKey);
        await api.put(`/chats/${chatMeta._id}`, { encryptedMessages: encryptedData, iv, authTag, keyFingerprint: newFingerprint });
      }

      // 4. Re-encrypt vault files
      setProgress('Re-locking your vault files...');
      const vaultRes = await api.get('/vault', { params: { groupId: group._id, limit: 200 } });
      for (const fileMeta of vaultRes.data.data) {
        const full   = (await api.get(`/vault/${fileMeta._id}`)).data.data;
        const buffer = await decryptFile(full.encryptedData, full.iv, full.authTag, oldKey);
        const { encryptedBase64, iv, authTag } = await encryptFile(buffer, newKey);
        await api.put(`/vault/${fileMeta._id}`, { encryptedData: encryptedBase64, iv, authTag, keyFingerprint: newFingerprint });
      }

      // 5. Update group on server
      setProgress('Saving new password...');
      await api.post(`/keys/${group._id}/rotate`, { otp, newKeySalt, newKeyFingerprint: newFingerprint });

      // 6. Download new key file
      setProgress('Preparing your new key file...');
      const selectedUser = group.userId;
      await generateKeyFile({
        groupName: group.groupName,
        userId:    typeof selectedUser === 'object' ? selectedUser._id : selectedUser,
        userName:  typeof selectedUser === 'object' ? selectedUser.name : '',
        key:       newKey, keySalt: newKeySalt, keyFingerprint: newFingerprint,
        version:   group.version + 1,
      });

      toast.success('Password changed! A new key file was downloaded — save it safely.');
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally { setProcessing(false); setProgress(''); }
  };

  return (
    <Modal open onClose={onClose} title={`Change password — ${group.groupName}`} maxWidth="max-w-md">
      {processing ? (
        <div className="text-center py-8 space-y-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{progress || 'Processing...'}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            All your protected content is being re-locked on your device with the new password. Please don't close this window.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-300">
            All chats and files in <strong>{group.groupName}</strong> will be automatically re-locked on your device with the new password. A new key file will also be downloaded — save it as the old one will no longer work.
          </div>

          {/* Current password or key file */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Verify your identity</label>
              <div className="flex gap-1 text-xs">
                <button type="button" onClick={() => { setInputMode('password'); setCurrentInput(''); }}
                  className={`px-2 py-0.5 rounded border ${inputMode === 'password' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 dark:border-gray-700 text-gray-500'}`}>
                  Password
                </button>
                <button type="button" onClick={() => { setInputMode('keyfile'); setCurrentInput(''); }}
                  className={`px-2 py-0.5 rounded border ${inputMode === 'keyfile' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 dark:border-gray-700 text-gray-500'}`}>
                  Key file
                </button>
              </div>
            </div>

            {inputMode === 'password' ? (
              <div className="relative">
                <input value={currentInput} onChange={e => setCurrentInput(e.target.value)}
                  type={showPw ? 'text' : 'password'} placeholder="Current password for this group"
                  className="w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            ) : (
              <div onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleKeyFile(e.dataTransfer.files[0]); }}>
                <label className={`block border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-gray-300 dark:border-gray-700 hover:border-primary/50'}`}>
                  <Upload size={18} className="text-gray-400 mx-auto mb-1" />
                  {currentInput
                    ? <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Key file loaded ✓</p>
                    : <>
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300">Upload your key file (.txt)</p>
                        <p className="text-xs text-gray-400">This is the file downloaded when you first created this group</p>
                      </>
                  }
                  <input type="file" accept=".txt" onChange={e => handleKeyFile(e.target.files[0])} className="hidden" />
                </label>
              </div>
            )}
          </div>

          {/* New password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New password</label>
            <div className="relative">
              <input value={newPassword} onChange={e => setNewPassword(e.target.value)}
                type={showPw ? 'text' : 'password'} placeholder="Choose a new password (at least 6 characters)"
                className="w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
              <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm new password</label>
            <input value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
              type={showPw ? 'text' : 'password'} placeholder="Type new password again"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="text-xs text-red-500 mt-1">Passwords don't match</p>
            )}
          </div>

          {/* OTP */}
          {!otpSent ? (
            <button onClick={sendOtp} disabled={sending}
              className="w-full border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-lg py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
              {sending ? 'Sending...' : 'Send verification code to my email'}
            </button>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email verification code</label>
              <input value={otp} onChange={e => setOtp(e.target.value)} maxLength={6} placeholder="6-digit code from your email"
                className="w-full border rounded-lg px-3 py-2 text-sm text-center font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </div>
          )}

          <button onClick={handleSubmit} disabled={!otpSent}
            className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
            Change password and re-lock all content
          </button>
        </div>
      )}
    </Modal>
  );
}
