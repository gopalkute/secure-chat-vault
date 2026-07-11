import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Upload, AlertTriangle } from 'lucide-react';
import api from '../../utils/api';
import { generateSalt, verifyGroupPassword, importKeyBase64, keyFingerprint as computeFingerprint } from '../../utils/crypto';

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

export default function GroupPasswordPicker({ userId, onResolve, label = 'Encryption password', allowKeyFile = true }) {
  const [groups, setGroups]               = useState([]);
  const [mode, setMode]                   = useState('new');
  const [newGroupName, setNewGroupName]   = useState('');
  const [newPassword, setNewPassword]     = useState('');
  const [confirmPw, setConfirmPw]         = useState('');
  const [showPw, setShowPw]               = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [existingInput, setExistingInput] = useState('');
  const [inputMode, setInputMode]         = useState('password');
  const [checking, setChecking]           = useState(false);
  const [pwValid, setPwValid]             = useState(null);
  const [dragOver, setDragOver]           = useState(false);

  useEffect(() => {
    if (!userId) { setGroups([]); return; }
    api.get('/keys', { params: { userId } }).then(res => setGroups(res.data.data));
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (mode === 'new') {
        if (!newGroupName.trim() || newPassword.length < 6 || newPassword !== confirmPw) {
          onResolve(null); return;
        }
        const keySalt = generateSalt();
        const { key, fingerprint } = await verifyGroupPassword(newPassword, keySalt);
        if (cancelled) return;
        onResolve({ key, fingerprint, keySalt, groupName: newGroupName.trim(), isNew: true, password: newPassword });
      } else {
        const group = groups.find(g => g._id === selectedGroupId);
        if (!group || !existingInput.trim()) { setPwValid(null); onResolve(null); return; }
        setChecking(true);
        try {
          let key, fingerprint, valid;
          if (looksLikeRawKey(existingInput.trim())) {
            try {
              key         = await importKeyBase64(existingInput.trim());
              fingerprint = await computeFingerprint(key);
              valid       = fingerprint === group.keyFingerprint;
            } catch { valid = false; }
          } else {
            const res = await verifyGroupPassword(existingInput.trim(), group.keySalt, group.keyFingerprint);
            key = res.key; fingerprint = res.fingerprint; valid = res.valid;
          }
          if (cancelled) return;
          setPwValid(valid);
          if (!valid) { onResolve(null); return; }
          onResolve({ key, fingerprint, keySalt: group.keySalt, groupName: group.groupName, encryptionGroupId: group._id, isNew: false });
        } finally {
          if (!cancelled) setChecking(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [mode, newGroupName, newPassword, confirmPw, selectedGroupId, existingInput, groups]);

  const handleKeyFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const key  = extractKeyFromFile(text);
    if (!key) { alert('No valid key found in this file. Use the .txt file downloaded from ChatVault.'); return; }
    setExistingInput(key);
    setInputMode('keyfile');
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode('new')}
          className={`flex-1 text-sm py-2 rounded-lg border transition-colors ${mode === 'new' ? 'border-primary bg-primary/5 text-primary font-medium' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'}`}>
          New password
        </button>
        <button type="button" onClick={() => setMode('existing')} disabled={groups.length === 0}
          className={`flex-1 text-sm py-2 rounded-lg border transition-colors disabled:opacity-40 ${mode === 'existing' ? 'border-primary bg-primary/5 text-primary font-medium' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'}`}>
          Existing ({groups.length})
        </button>
      </div>

      {mode === 'new' && (
        <div className="space-y-2">
          <input value={newGroupName} onChange={e => setNewGroupName(e.target.value)} placeholder="Group label, e.g. Family Chats"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          <div className="relative">
            <input value={newPassword} onChange={e => setNewPassword(e.target.value)} type={showPw ? 'text' : 'password'}
              placeholder="Set encryption password (min 6 chars)"
              className="w-full border rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
              {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <input value={confirmPw} onChange={e => setConfirmPw(e.target.value)} type={showPw ? 'text' : 'password'} placeholder="Confirm password"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          {confirmPw && newPassword !== confirmPw && <p className="text-xs text-red-500">Passwords don't match</p>}
          {newPassword && newPassword.length < 6 && <p className="text-xs text-amber-600 dark:text-amber-400">Use at least 6 characters</p>}
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 flex gap-2">
            <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
              <p className="font-medium">A key file will be downloaded after this step.</p>
              <p>ChatVault never stores your password or key. The key file is your ONLY recovery option. Save it like a password — in a password manager, encrypted USB, or printed copy.</p>
            </div>
          </div>
        </div>
      )}

      {mode === 'existing' && (
        <div className="space-y-2">
          <select value={selectedGroupId} onChange={e => { setSelectedGroupId(e.target.value); setExistingInput(''); setPwValid(null); setInputMode('password'); }}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
            <option value="">Select group...</option>
            {groups.map(g => <option key={g._id} value={g._id}>{g.groupName} (v{g.version})</option>)}
          </select>

          {selectedGroupId && (
            <>
              {allowKeyFile && (
                <div className="flex gap-2 text-xs">
                  <button type="button" onClick={() => { setInputMode('password'); setExistingInput(''); }}
                    className={`px-3 py-1 rounded-md border ${inputMode === 'password' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400'}`}>
                    Password
                  </button>
                  <button type="button" onClick={() => { setInputMode('keyfile'); setExistingInput(''); }}
                    className={`px-3 py-1 rounded-md border ${inputMode === 'keyfile' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400'}`}>
                    Key file
                  </button>
                </div>
              )}

              {inputMode === 'password' && (
                <div className="relative">
                  <input value={existingInput} onChange={e => setExistingInput(e.target.value)} type={showPw ? 'text' : 'password'}
                    placeholder="Password or paste raw key from key file"
                    className="w-full border rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                  <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                    {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              )}

              {inputMode === 'keyfile' && (
                <div onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
                  onDrop={e => { e.preventDefault(); setDragOver(false); handleKeyFile(e.dataTransfer.files[0]); }}>
                  <label className={`block border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-gray-300 dark:border-gray-700 hover:border-primary/50'}`}>
                    <Upload size={20} className="text-gray-400 mx-auto mb-1" />
                    {existingInput ? (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Key file loaded ✓</p>
                    ) : (
                      <>
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300">Upload key file (.txt)</p>
                        <p className="text-xs text-gray-400 mt-0.5">Drag and drop or click to browse</p>
                      </>
                    )}
                    <input type="file" accept=".txt" onChange={e => handleKeyFile(e.target.files[0])} className="hidden" />
                  </label>
                </div>
              )}

              {checking && <p className="text-xs text-gray-400">Verifying...</p>}
              {pwValid === false && <p className="text-xs text-red-500">Incorrect password or key file</p>}
              {pwValid === true && <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1"><Lock size={11} /> Verified ✓</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
