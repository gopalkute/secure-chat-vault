import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Lock, Upload, Trash2, Share2, ArrowLeft, CheckSquare, Square, X, Eye, EyeOff, Image as ImageIcon, FileText, Video, Music } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { Spinner, EmptyState, Badge } from '../components/ui/Common';
import OtpConfirmModal from '../components/ui/OtpConfirmModal';
import ShareModal from '../components/share/ShareModal';
import { decryptText, encryptText, verifyGroupPassword } from '../utils/crypto';

export default function ChatsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [decryptedMessages, setDecryptedMessages] = useState(null);
  const [activeKey, setActiveKey] = useState(null);
  const [decrypting, setDecrypting] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [msgSearch, setMsgSearch] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState(new Set());
  const [showMobileChat, setShowMobileChat] = useState(false);

  const load = () => {
    api.get('/chats').then(res => {
      setChats(res.data.data);
      const preselect = searchParams.get('id');
      if (preselect) {
        const c = res.data.data.find(c => c._id === preselect);
        if (c) { setSelectedChat(c); setShowMobileChat(true); }
      } else if (res.data.data.length > 0 && window.innerWidth >= 640) {
        setSelectedChat(res.data.data[0]);
      }
    }).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const openChat = (c) => {
    setSelectedChat(c);
    setShowMobileChat(true);
  };

  useEffect(() => {
    setDecryptedMessages(null);
    setActiveKey(null);
    setPasswordInput('');
    setPasswordError(false);
    setSelectMode(false);
    setSelectedMsgIds(new Set());
  }, [selectedChat?._id]);

  const handleDecrypt = async () => {
    if (!passwordInput) return toast.error('Enter the encryption password');
    setDecrypting(true);
    setPasswordError(false);
    try {
      const group = selectedChat.encryptionGroupId;
      const { key, valid } = await verifyGroupPassword(passwordInput, group.keySalt, group.keyFingerprint);
      if (!valid) { setPasswordError(true); setDecrypting(false); return; }
      const fullChat = (await api.get(`/chats/${selectedChat._id}`)).data.data;
      const decrypted = await decryptText(fullChat.encryptedMessages, fullChat.iv, fullChat.authTag, key);
      const messages = JSON.parse(decrypted);
      setDecryptedMessages(messages);
      setActiveKey(key);
      setSelectedChat(prev => ({ ...prev, mediaFiles: fullChat.mediaFiles }));
      toast.success('Chat decrypted');
    } catch (err) {
      setPasswordError(true);
    } finally {
      setDecrypting(false);
    }
  };

  const handleDeleteChat = async (otp) => {
    await api.delete(`/chats/${selectedChat._id}`, { data: { otp } });
    toast.success('Chat deleted');
    setDeleteModalOpen(false);
    setChats(prev => prev.filter(c => c._id !== selectedChat._id));
    setSelectedChat(null);
    setDecryptedMessages(null);
    setShowMobileChat(false);
  };

  const toggleSelectMsg = (id) => {
    setSelectedMsgIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedMsgIds.size === 0) return;
    if (!confirm(`Delete ${selectedMsgIds.size} selected message(s)? This will re-encrypt and update the chat.`)) return;
    try {
      const remaining = decryptedMessages.filter(m => !selectedMsgIds.has(m.id));
      const messagesJson = JSON.stringify(remaining);
      const { encryptedData, iv, authTag } = await encryptText(messagesJson, activeKey);
      await api.put(`/chats/${selectedChat._id}`, {
        encryptedMessages: encryptedData, iv, authTag,
        keyFingerprint: selectedChat.encryptionGroupId.keyFingerprint,
        messageCount: remaining.length,
      });
      setDecryptedMessages(remaining);
      setSelectedChat(prev => ({ ...prev, messageCount: remaining.length }));
      setChats(prev => prev.map(c => c._id === selectedChat._id ? { ...c, messageCount: remaining.length } : c));
      setSelectedMsgIds(new Set());
      setSelectMode(false);
      toast.success(`${selectedMsgIds.size} message(s) deleted`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete messages');
    }
  };

  const filteredMessages = decryptedMessages?.filter(m =>
    !msgSearch || m.body?.toLowerCase().includes(msgSearch.toLowerCase()) || m.sender?.toLowerCase().includes(msgSearch.toLowerCase())
  ) || [];

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size={28} /></div>;

  if (chats.length === 0) {
    return (
      <div className="p-4 md:p-6">
        <EmptyState icon={Upload} title="No chats imported yet"
          description="Import a WhatsApp .txt or .zip export to get started. Everything is encrypted in your browser before upload."
          action={<Link to="/chats/import" className="text-xs font-medium bg-primary text-white rounded-lg px-4 py-2 hover:bg-primary-dark">Import your first chat</Link>} />
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* User list sidebar */}
      <div className={`w-full sm:w-64 border-r border-gray-200 dark:border-gray-800 flex flex-col bg-white dark:bg-gray-900 flex-shrink-0 ${showMobileChat ? 'hidden sm:flex' : 'flex'}`}>
        <div className="p-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
          <div className="flex-1">
            <h2 className="font-medium text-sm mb-2 text-gray-900 dark:text-gray-100">Chats</h2>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..."
                className="w-full border rounded-lg pl-8 pr-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </div>
          </div>
          <Link to="/chats/import" title="Import chat" className="flex-shrink-0 w-8 h-8 mt-5 flex items-center justify-center bg-primary text-white rounded-lg hover:bg-primary-dark">
            <Upload size={14} />
          </Link>
        </div>
        <div className="overflow-y-auto flex-1">
          {chats.filter(c => !search || c.userId?.name?.toLowerCase().includes(search.toLowerCase())).map(c => {
            const initials = c.userId?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '??';
            const active = selectedChat?._id === c._id;
            return (
              <button key={c._id} onClick={() => openChat(c)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 ${active ? 'bg-primary/5 border-l-2 border-l-primary' : ''}`}>
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{c.userId?.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{c.messageCount} msgs - {c.mediaCount || 0} media</p>
                </div>
                <Badge color={c.importType === 'zip' ? 'green' : 'gray'}>{c.importType.toUpperCase()}</Badge>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat view */}
      <div className={`flex-1 flex flex-col min-w-0 bg-gray-50 dark:bg-gray-950 ${showMobileChat ? 'flex' : 'hidden sm:flex'}`}>
        {selectedChat ? (
          <>
            <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <button onClick={() => setShowMobileChat(false)} className="sm:hidden p-1 -ml-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
                  <ArrowLeft size={18} />
                </button>
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold flex-shrink-0">
                  {selectedChat.userId?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-gray-900 dark:text-gray-100 truncate">{selectedChat.userId?.name}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Lock size={11} /> {selectedChat.encryptionGroupId?.groupName}
                  </p>
                </div>
              </div>
              {decryptedMessages && (
                <div className="flex gap-2 flex-wrap">
                  {selectMode ? (
                    <>
                      <span className="text-xs text-gray-500 dark:text-gray-400 self-center">{selectedMsgIds.size} selected</span>
                      <button onClick={handleDeleteSelected} disabled={selectedMsgIds.size === 0} className="flex items-center gap-1 text-xs px-2 py-1 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 disabled:opacity-40">
                        <Trash2 size={12} /> Delete
                      </button>
                      <button onClick={() => { setSelectMode(false); setSelectedMsgIds(new Set()); }} className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                        <X size={12} />
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="relative">
                        <Search size={12} className="absolute left-2 top-2 text-gray-400" />
                        <input value={msgSearch} onChange={e => setMsgSearch(e.target.value)} placeholder="Search messages..."
                          className="border rounded-lg pl-7 pr-2 py-1 text-xs w-32 sm:w-40 focus:outline-none focus:ring-2 focus:ring-primary/40" />
                      </div>
                      <button onClick={() => setSelectMode(true)} className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                        <CheckSquare size={12} /> Select
                      </button>
                      <button onClick={() => setShareModalOpen(true)} className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                        <Share2 size={12} /> Share
                      </button>
                    </>
                  )}
                  {!selectMode && (
                    <button onClick={() => setDeleteModalOpen(true)} className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {!decryptedMessages ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 max-w-sm w-full text-center">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <Lock size={22} className="text-primary" />
                  </div>
                  <h3 className="font-medium mb-1 text-gray-900 dark:text-gray-100">Enter password</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Enter the password for "{selectedChat.encryptionGroupId?.groupName}" to decrypt this chat in your browser.</p>
                  <div className="relative mb-2">
                    <input value={passwordInput} onChange={e => setPasswordInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleDecrypt()}
                      type={showPw ? 'text' : 'password'} placeholder="Encryption password"
                      className={`w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${passwordError ? 'border-red-400' : ''}`} />
                    <button onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                      {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  {passwordError && <p className="text-xs text-red-500 mb-2">Incorrect password</p>}
                  <button onClick={handleDecrypt} disabled={decrypting}
                    className="w-full bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                    {decrypting ? 'Decrypting...' : 'Decrypt chat'}
                  </button>
                </div>
              </div>
            ) : (
              <ChatMessages messages={filteredMessages} chat={selectedChat} selectMode={selectMode} selectedIds={selectedMsgIds} onToggle={toggleSelectMsg} />
            )}

            <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Read-only archive - import only</span>
              {decryptedMessages && (
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><Lock size={11} /> Decrypted in browser</span>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Select a chat to view</div>
        )}
      </div>

      <OtpConfirmModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} onConfirm={handleDeleteChat}
        title="Delete chat" purpose="delete" confirmLabel="Delete permanently"
        description="This will permanently delete the encrypted chat and all media. This action cannot be undone. Enter the OTP sent to your email to confirm." />

      {shareModalOpen && selectedChat && (
        <ShareModal resourceType="chat" resourceId={selectedChat._id} userId={selectedChat.userId?._id} onClose={() => setShareModalOpen(false)} />
      )}
    </div>
  );
}

function ChatMessages({ messages, chat, selectMode, selectedIds, onToggle }) {
  let lastDate = null;
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-2">
      {messages.length === 0 && <p className="text-center text-xs text-gray-400 py-8">No messages match your search</p>}
      {messages.map((m, i) => {
        const dateStr = m.date;
        const showDate = dateStr !== lastDate;
        lastDate = dateStr;
        const isMe = !!m.isMe;
        const selected = selectedIds.has(m.id);
        return (
          <React.Fragment key={m.id || i}>
            {showDate && (
              <div className="text-center my-3">
                <span className="text-xs text-gray-400 bg-white dark:bg-gray-900 px-2.5 py-1 rounded-full border border-gray-100 dark:border-gray-800">{dateStr}</span>
              </div>
            )}
            <div className={`flex items-start gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
              {selectMode && (
                <button onClick={() => onToggle(m.id)} className={`flex-shrink-0 mt-2 ${isMe ? 'order-2' : ''}`}>
                  {selected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-gray-300 dark:text-gray-600" />}
                </button>
              )}
              <div onClick={() => selectMode && onToggle(m.id)}
                className={`max-w-[75%] rounded-lg px-3 py-2 cursor-default ${selectMode ? 'cursor-pointer' : ''} ${selected ? 'ring-2 ring-primary' : ''} ${isMe ? 'bg-primary/10 dark:bg-primary/20 rounded-tr-none' : 'bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-tl-none'}`}>
                {!isMe && <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">{m.sender}</p>}
                {m.isMedia ? (
                  <MediaMessage msg={m} />
                ) : (
                  <p className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words">{m.body}</p>
                )}
                <p className="text-xs text-gray-400 mt-1 text-right">{m.time}</p>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function MediaMessage({ msg }) {
  const icons = { image: ImageIcon, video: Video, audio: Music, document: FileText, other: FileText };
  const Icon = icons[msg.mediaType] || FileText;
  return (
    <div>
      <div className="bg-gray-100 dark:bg-gray-800 rounded-lg w-44 h-24 flex items-center justify-center relative mb-1">
        <Icon size={22} className="text-gray-400" />
        <div className="absolute bottom-1.5 right-1.5 bg-black/40 text-white text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
          <Lock size={10} /> Encrypted
        </div>
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400 truncate max-w-44">{msg.mediaName}</p>
    </div>
  );
}
