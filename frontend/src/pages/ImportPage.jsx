import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import JSZip from 'jszip';
import { FileArchive, Shield, ChevronRight, Image as ImageIcon, FileText, Video, Music, ArrowLeft, Download, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { parseWhatsAppTxt, getChatDateRange, getSenders, guessMeSender } from '../utils/chatParser';
import { encryptText, encryptFile } from '../utils/crypto';
import GroupPasswordPicker from '../components/keys/GroupPasswordPicker';
import { generateKeyFile } from '../components/keys/KeyFileGenerator';

const STEPS = ['Select user & file', 'Preview & senders', 'Encryption', 'Done'];

export default function ImportPage() {
  const navigate     = useNavigate();
  const { admin }    = useAuth();
  const [step, setStep]           = useState(1);
  const [users, setUsers]         = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [file, setFile]           = useState(null);
  const [parsing, setParsing]     = useState(false);
  const [parsed, setParsed]       = useState(null);
  const [meSender, setMeSender]   = useState('');
  const [groupConfig, setGroupConfig] = useState(null);
  const [importing, setImporting] = useState(false);
  const [done, setDone]           = useState(false);
  const [keyDownloaded, setKeyDownloaded] = useState(false);
  const [savedGroupName, setSavedGroupName] = useState('');

  useEffect(() => { api.get('/users').then(r => setUsers(r.data.data)); }, []);

  const selectedUser = users.find(u => u._id === selectedUserId);

  const handleFileSelect = async (e) => {
    if (!selectedUserId) return toast.error('Select a user first');
    const f = e.target.files[0];
    if (!f) return;
    setFile(f); setParsing(true);
    try {
      if (f.name.endsWith('.zip')) await parseZip(f);
      else await parseTxt(f);
      setStep(2);
    } catch (err) {
      toast.error('Failed to parse file: ' + err.message);
      setFile(null);
    } finally { setParsing(false); }
  };

  const parseTxt = async (f) => {
    const text = await f.text();
    const messages = parseWhatsAppTxt(text);
    if (!messages.length) throw new Error('No messages found. Check the file format.');
    setParsed({ messages, mediaFiles: new Map(), importType: 'txt' });
    autoDetect(messages);
  };

  const parseZip = async (f) => {
    const zip = await JSZip.loadAsync(f);
    let chatText = null;
    const mediaFiles = new Map();
    for (const [filename, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      if (filename.toLowerCase().endsWith('.txt') && (filename.toLowerCase().includes('chat') || !chatText)) {
        chatText = await entry.async('string');
      } else {
        const buf = await entry.async('arraybuffer');
        mediaFiles.set(filename, { buffer: buf, name: filename, size: buf.byteLength, mimeType: guessMime(filename) });
      }
    }
    if (!chatText) throw new Error('No _chat.txt found in ZIP file');
    const messages = parseWhatsAppTxt(chatText);
    if (!messages.length) throw new Error('No messages found');
    setParsed({ messages, mediaFiles, importType: 'zip' });
    autoDetect(messages);
  };

  const guessMime = (fn) => {
    const ext = fn.split('.').pop()?.toLowerCase();
    const m = { jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',
      mp4:'video/mp4',mov:'video/quicktime',mp3:'audio/mpeg',opus:'audio/opus',aac:'audio/aac',
      pdf:'application/pdf',doc:'application/msword',
      docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      txt:'text/plain', m4a:'audio/x-m4a' };
    return m[ext] || 'application/octet-stream';
  };

  const autoDetect = (messages) => {
    const senders = getSenders(messages);
    const guess   = guessMeSender(senders, admin?.name, selectedUser?.name);
    setMeSender(guess || (senders.length === 2 ? senders[0] : ''));
  };

  const stats   = parsed ? computeStats(parsed) : null;
  const senders = parsed ? getSenders(parsed.messages) : [];

  const handleImport = async () => {
    if (!groupConfig) return toast.error('Set up an encryption password first');
    setStep(4); setImporting(true);
    try {
      let encryptionGroupId = groupConfig.encryptionGroupId;
      let finalFingerprint  = groupConfig.fingerprint;
      let finalGroupName    = groupConfig.groupName;

      if (groupConfig.isNew) {
        const res = await api.post('/keys', {
          userId: selectedUserId, groupName: groupConfig.groupName,
          keySalt: groupConfig.keySalt, keyFingerprint: groupConfig.fingerprint,
        });
        encryptionGroupId = res.data.data._id;

        // Download key file immediately after group creation
        await generateKeyFile({
          groupName: groupConfig.groupName, userId: selectedUserId,
          userName: selectedUser?.name || '', key: groupConfig.key,
          keySalt: groupConfig.keySalt, keyFingerprint: groupConfig.fingerprint, version: 1,
        });
        setKeyDownloaded(true);
        setSavedGroupName(groupConfig.groupName);
      }

      const messagesJson = JSON.stringify(parsed.messages.map(m => ({
        id: m.id, date: m.date, time: m.time, sender: m.sender, body: m.body,
        isMedia: m.isMedia, mediaName: m.mediaName, mediaType: m.mediaType,
        timestamp: m.timestamp, isMe: m.sender === meSender,
      })));
      const { encryptedData, iv, authTag } = await encryptText(messagesJson, groupConfig.key);

      const mediaFilesPayload = [];
      for (const [, mediaData] of parsed.mediaFiles.entries()) {
        if (mediaData.size > 5 * 1024 * 1024) continue;
        const enc = await encryptFile(mediaData.buffer, groupConfig.key);
        mediaFilesPayload.push({
          originalName: mediaData.name, mimeType: mediaData.mimeType, sizeBytes: mediaData.size,
          encryptedName: btoa(mediaData.name), iv: enc.iv, authTag: enc.authTag, keyFingerprint: finalFingerprint,
        });
      }

      const dr = getChatDateRange(parsed.messages);
      await api.post('/chats/import', {
        userId: selectedUserId, encryptionGroupId, importType: parsed.importType,
        encryptedMessages: encryptedData, iv, authTag, keyFingerprint: finalFingerprint,
        messageCount: parsed.messages.length, mediaCount: mediaFilesPayload.length,
        chatStartDate: dr.start, chatEndDate: dr.end, mediaFiles: mediaFilesPayload,
      });

      setDone(true);
      toast.success('Chat imported and encrypted!');
    } catch (err) {
      toast.error('Import failed: ' + (err.response?.data?.message || err.message));
      setStep(3);
    } finally { setImporting(false); }
  };

  const reset = () => {
    setStep(1); setFile(null); setParsed(null); setGroupConfig(null);
    setMeSender(''); setDone(false); setKeyDownloaded(false); setSelectedUserId('');
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
          {step > 1 && step < 4 && (
            <button onClick={() => setStep(s => s - 1)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
              <ArrowLeft size={16} />
            </button>
          )}
          <div>
            <h1 className="font-semibold text-gray-900 dark:text-gray-100">Import WhatsApp chat</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Supports .txt and .zip exports with media</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center">
            {STEPS.map((s, i) => (
              <React.Fragment key={s}>
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${step > i + 1 ? 'bg-emerald-500 text-white' : step === i + 1 ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'}`}>
                    {i + 1}
                  </div>
                  <span className={`text-xs hidden sm:inline ${step === i + 1 ? 'font-medium text-primary' : 'text-gray-500 dark:text-gray-400'}`}>{s}</span>
                </div>
                {i < STEPS.length - 1 && <div className="flex-1 h-px bg-gray-200 dark:bg-gray-800 mx-2" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="p-5">
          {/* Step 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assign to user *</label>
                <select value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                  <option value="">Select user...</option>
                  {users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                </select>
                {users.length === 0 && <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">No users yet — create one on the Users page first.</p>}
              </div>
              <label className={`block border-2 border-dashed rounded-xl p-8 text-center transition-colors ${selectedUserId ? 'border-gray-300 dark:border-gray-700 cursor-pointer hover:border-primary/50' : 'border-gray-200 dark:border-gray-800 opacity-50 cursor-not-allowed'}`}>
                <FileArchive size={32} className="text-gray-400 mx-auto mb-3" />
                <p className="font-medium text-sm text-gray-900 dark:text-gray-100">{parsing ? 'Parsing file...' : 'Drop .zip or .txt file here'}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{selectedUserId ? 'or tap to browse' : 'Select a user above first'}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">Max 500 MB — all media preserved</p>
                <input type="file" accept=".zip,.txt" onChange={handleFileSelect} className="hidden" disabled={parsing || !selectedUserId} />
              </label>
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 flex gap-2 text-xs text-blue-700 dark:text-blue-300">
                <Shield size={14} className="flex-shrink-0 mt-0.5" />
                File is read in the browser only. No plaintext ever leaves your device.
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && parsed && (
            <div className="space-y-4">
              <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                <div className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{file?.name}</span>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">{stats.messageCount} messages — {stats.mediaCount} media</span>
                </div>
                <div className="max-h-44 overflow-y-auto p-3 space-y-2">
                  {parsed.messages.slice(0, 8).map((m, i) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <span className="text-gray-400 whitespace-nowrap">{m.time}</span>
                      <span className="text-gray-500 dark:text-gray-400 whitespace-nowrap">{m.sender}:</span>
                      {m.isMedia ? (
                        <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 rounded px-2 py-0.5 flex-1 min-w-0">
                          <MediaIcon type={m.mediaType} size={12} />
                          <span className="text-gray-600 dark:text-gray-300 truncate">{m.mediaName}</span>
                        </div>
                      ) : (
                        <span className="text-gray-700 dark:text-gray-300 truncate flex-1">{m.body}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Text messages', stats.textCount], ['Media files', stats.mediaCount],
                  ['Images', stats.imageCount], ['Documents', stats.docCount],
                  ['Videos', stats.videoCount], ['Senders', stats.senders],
                ].map(([l, v]) => (
                  <div key={l} className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2.5">
                    <div className="text-xs text-gray-500 dark:text-gray-400">{l}</div>
                    <div className="font-semibold text-gray-900 dark:text-gray-100">{v}</div>
                  </div>
                ))}
              </div>
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Which sender is <strong>you</strong> ({admin?.name})? Your messages appear on the right.
                </label>
                <select value={meSender} onChange={e => setMeSender(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                  <option value="">Don't distinguish (all on left)</option>
                  {senders.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <button onClick={() => setStep(3)} className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark flex items-center justify-center gap-2">
                Continue to encryption <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <GroupPasswordPicker userId={selectedUserId} onResolve={setGroupConfig} label="Set a password to encrypt this chat" />
              <button onClick={handleImport} disabled={!groupConfig}
                className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 flex items-center justify-center gap-2">
                Encrypt and import <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* Step 4 */}
          {step === 4 && (
            <div className="space-y-4 text-center py-4">
              {importing ? (
                <>
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="font-medium text-gray-900 dark:text-gray-100">Encrypting and uploading...</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">AES-256-GCM in your browser. This may take a moment for large imports.</p>
                </>
              ) : done ? (
                <>
                  <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                    <Shield size={24} className="text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="font-semibold text-lg text-gray-900 dark:text-gray-100">Import complete!</h3>
                  {keyDownloaded && (
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-left">
                      <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-medium text-sm mb-2">
                        <AlertTriangle size={14} /> Key file downloaded
                      </div>
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        A key file for <strong>{savedGroupName}</strong> was downloaded to your device.
                        Store it safely — it is the only way to recover this chat if you forget your password.
                        Treat it like a password: save it to a password manager or encrypted storage.
                      </p>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => navigate('/chats')} className="flex-1 bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark">
                      View chats
                    </button>
                    <button onClick={reset} className="flex-1 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                      Import another
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaIcon({ type, size = 14 }) {
  const icons = { image: ImageIcon, video: Video, audio: Music, document: FileText, other: FileText };
  const Icon  = icons[type] || FileText;
  return <Icon size={size} className="text-gray-400 flex-shrink-0" />;
}

function computeStats({ messages, mediaFiles }) {
  const mediaMsgs = messages.filter(m => m.isMedia);
  return {
    messageCount: messages.length, textCount: messages.length - mediaMsgs.length,
    mediaCount: mediaFiles.size, imageCount: mediaMsgs.filter(m => m.mediaType === 'image').length,
    videoCount: mediaMsgs.filter(m => m.mediaType === 'video').length,
    docCount: mediaMsgs.filter(m => m.mediaType === 'document').length,
    senders: new Set(messages.map(m => m.sender)).size,
  };
}
