import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Lock, Shield, Download, Eye, EyeOff, Image as ImageIcon, Video, Music, FileText as FileIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { Spinner } from '../components/ui/Common';
import { decryptText, decryptFile, verifyGroupPassword } from '../utils/crypto';
import { formatBytes, getSenders } from '../utils/chatParser';

export default function ShareViewPage() {
  const { token } = useParams();
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [data, setData]               = useState(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPw, setShowPw]           = useState(false);
  const [decrypting, setDecrypting]   = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [decryptedMessages, setDecryptedMessages] = useState(null);
  const [decryptedFileUrl, setDecryptedFileUrl]   = useState(null);
  const [senderInfo, setSenderInfo]   = useState({ me: null, other: null, senders: [] });

  useEffect(() => {
    api.get(`/share/access/${token}`)
      .then(res => setData(res.data.data))
      .catch(err => setError(err.response?.data?.message || 'This link is invalid or has expired'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleDecrypt = async () => {
    if (!passwordInput) return toast.error('Enter the encryption password');
    setDecrypting(true);
    setPasswordError(false);
    try {
      const resource = data.resource;
      const group    = resource.encryptionGroupId;
      const { key, valid } = await verifyGroupPassword(passwordInput, group.keySalt, group.keyFingerprint);
      if (!valid) { setPasswordError(true); setDecrypting(false); return; }

      if (data.resourceType === 'chat') {
        const decrypted  = await decryptText(resource.encryptedMessages, resource.iv, resource.authTag, key);
        const messages   = JSON.parse(decrypted);

        // Build sender info from the stored `isMe` flag and actual sender names
        const allSenders = getSenders(messages);
        const meSender   = messages.find(m => m.isMe)?.sender  || null;
        const otherSender = allSenders.find(s => s !== meSender) || null;

        setSenderInfo({ me: meSender, other: otherSender, senders: allSenders });
        setDecryptedMessages(messages);
      } else {
        const buffer = await decryptFile(resource.encryptedData, resource.iv, resource.authTag, key);
        const blob   = new Blob([buffer], { type: resource.mimeType });
        setDecryptedFileUrl(URL.createObjectURL(blob));
      }
      toast.success('Decrypted successfully');
    } catch {
      setPasswordError(true);
    } finally {
      setDecrypting(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
      <Spinner size={28} />
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-950">
      <div className="text-center max-w-sm">
        <div className="w-14 h-14 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Lock size={24} className="text-red-500" />
        </div>
        <h1 className="font-semibold text-lg mb-2 text-gray-900 dark:text-gray-100">Link unavailable</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{error}</p>
      </div>
    </div>
  );

  const { resource, resourceType, label } = data;
  const chatUser  = resource.userId?.name  || 'Contact';
  const adminName = resource.adminId?.name || 'Admin';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 py-3 flex items-center gap-3">
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
          <Lock size={15} className="text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">
            ChatVault {label ? `— ${label}` : ''}
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {resourceType === 'chat'
              ? `Chat shared · ${chatUser}`
              : `File shared · ${resource.displayNameHint || 'Encrypted file'}`}
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center p-4">
        <div className="w-full max-w-lg">
          {/* Decrypt prompt */}
          {!decryptedMessages && !decryptedFileUrl && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 mt-4">
              <div className="text-center mb-5">
                <Shield size={32} className="text-primary mx-auto mb-3" />
                <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Enter encryption password</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  The person who shared this link should have provided the password separately.
                  Decryption happens entirely in your browser — this server never sees the content.
                </p>
              </div>
              <div className="relative mb-2">
                <input
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleDecrypt()}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Enter encryption password"
                  className={`w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${passwordError ? 'border-red-400' : ''}`}
                />
                <button onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {passwordError && <p className="text-xs text-red-500 mb-2">Incorrect password</p>}
              <button
                onClick={handleDecrypt}
                disabled={decrypting}
                className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
              >
                {decrypting ? 'Decrypting...' : 'Decrypt content'}
              </button>
            </div>
          )}

          {/* Chat view */}
          {decryptedMessages && (
            <div className="mt-4">
              {/* Participant legend */}
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 px-4 py-3 mb-2 flex items-center gap-4 flex-wrap text-xs text-gray-600 dark:text-gray-300">
                <span className="font-medium text-gray-700 dark:text-gray-200">Participants:</span>
                {senderInfo.senders.map((s, i) => (
                  <span key={s} className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${s === senderInfo.me ? 'bg-primary' : 'bg-gray-400 dark:bg-gray-500'}`} />
                    <span className="font-medium">{s}</span>
                    {s === senderInfo.me && <span className="text-gray-400 dark:text-gray-500">(shared by)</span>}
                  </span>
                ))}
              </div>

              {/* Message bubbles */}
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto">
                  {decryptedMessages.map((m, i) => {
                    const prev = decryptedMessages[i - 1];
                    const showDate = !prev || prev.date !== m.date;
                    const isRight  = !!m.isMe;
                    // Always show the sender name on every bubble so the recipient knows who said what
                    const showName = !prev || prev.sender !== m.sender || showDate;

                    return (
                      <React.Fragment key={m.id || i}>
                        {showDate && (
                          <div className="text-center my-3">
                            <span className="text-xs text-gray-400 bg-gray-50 dark:bg-gray-800 px-2.5 py-1 rounded-full border border-gray-100 dark:border-gray-700">
                              {m.date}
                            </span>
                          </div>
                        )}

                        <div className={`flex ${isRight ? 'justify-end' : 'justify-start'}`}>
                          {/* Left avatar */}
                          {!isRight && (
                            <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs font-bold flex items-center justify-center flex-shrink-0 mr-2 mt-1 self-end">
                              {m.sender?.[0]?.toUpperCase()}
                            </div>
                          )}

                          <div className={`max-w-[70%] ${isRight ? 'items-end' : 'items-start'} flex flex-col`}>
                            {/* Sender name — always shown so third-party viewers know who is who */}
                            {showName && (
                              <span className={`text-xs font-medium mb-0.5 px-1 ${isRight ? 'text-right text-primary dark:text-primary-light' : 'text-left text-gray-500 dark:text-gray-400'}`}>
                                {m.sender}
                              </span>
                            )}

                            <div className={`rounded-lg px-3 py-2 ${
                              isRight
                                ? 'bg-primary/10 dark:bg-primary/20 rounded-tr-none'
                                : 'bg-gray-100 dark:bg-gray-800 rounded-tl-none'
                            }`}>
                              {m.isMedia ? (
                                <MediaBubble msg={m} />
                              ) : (
                                <p className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words leading-relaxed">
                                  {m.body}
                                </p>
                              )}
                              <p className="text-xs text-gray-400 mt-1 text-right">{m.time}</p>
                            </div>
                          </div>

                          {/* Right avatar */}
                          {isRight && (
                            <div className="w-7 h-7 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 ml-2 mt-1 self-end">
                              {m.sender?.[0]?.toUpperCase()}
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              <p className="text-center text-xs text-gray-400 dark:text-gray-500 mt-3">
                <Lock size={11} className="inline mr-1" />
                Decrypted in your browser · ChatVault never saw this content
              </p>
            </div>
          )}

          {/* File preview */}
          {decryptedFileUrl && (
            <div className="mt-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
              <div className="text-center">
                {resource.fileType === 'image' && (
                  <img src={decryptedFileUrl} alt="" className="max-h-80 mx-auto rounded-lg mb-4 object-contain" />
                )}
                {resource.fileType === 'video' && (
                  <video src={decryptedFileUrl} controls className="max-h-80 mx-auto rounded-lg mb-4 w-full" />
                )}
                {resource.fileType === 'audio' && (
                  <audio src={decryptedFileUrl} controls className="w-full mb-4" />
                )}
                {resource.fileType === 'document' && resource.mimeType === 'application/pdf' && (
                  <iframe src={decryptedFileUrl} className="w-full h-80 rounded-lg mb-4 border border-gray-200 dark:border-gray-800" title="PDF preview" />
                )}
                {(resource.fileType === 'other' || (resource.fileType === 'document' && resource.mimeType !== 'application/pdf')) && (
                  <div className="py-8">
                    <FileIcon size={40} className="text-gray-400 mx-auto mb-3" />
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{resource.displayNameHint || 'File'}</p>
                    <p className="text-xs text-gray-400 mb-4">{formatBytes(resource.sizeBytes || 0)}</p>
                  </div>
                )}
                <a
                  href={decryptedFileUrl}
                  download={resource.displayNameHint || 'file'}
                  className="inline-flex items-center gap-2 bg-primary text-white py-2.5 px-5 rounded-lg text-sm font-medium hover:bg-primary-dark"
                >
                  <Download size={14} /> Download decrypted file
                </a>
              </div>
              <p className="text-center text-xs text-gray-400 dark:text-gray-500 mt-4">
                <Lock size={11} className="inline mr-1" />
                Decrypted in your browser · ChatVault never saw this content
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaBubble({ msg }) {
  const icons = { image: ImageIcon, video: Video, audio: Music, document: FileIcon, other: FileIcon };
  const Icon  = icons[msg.mediaType] || FileIcon;
  return (
    <div>
      <div className="bg-white/50 dark:bg-black/20 rounded-lg w-40 h-20 flex items-center justify-center relative mb-1">
        <Icon size={20} className="text-gray-400" />
        <div className="absolute bottom-1 right-1 bg-black/30 text-white text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
          <Lock size={9} /> Media
        </div>
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400 truncate max-w-40">{msg.mediaName}</p>
    </div>
  );
}
