import React, { useEffect, useState } from 'react';
import { Upload, Image as ImageIcon, Video, FileText, Music, File as FileIcon, Lock, Trash2, Share2, CheckSquare, Square, X, FolderLock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { Modal, EmptyState, Spinner, PageHeader } from '../components/ui/Common';
import OtpConfirmModal from '../components/ui/OtpConfirmModal';
import ShareModal from '../components/share/ShareModal';
import GroupPasswordPicker from '../components/keys/GroupPasswordPicker';
import FilePreviewModal from '../components/vault/FilePreviewModal';
import { generateKeyFile } from '../components/keys/KeyFileGenerator';
import { encryptFile } from '../utils/crypto';
import { formatBytes, mimeFromFilename } from '../utils/chatParser';
import { fileTypeEnum } from '../utils/fileViewer';

const TYPE_ICONS  = { image: ImageIcon, video: Video, document: FileText, audio: Music, other: FileIcon };
const TYPE_COLORS = {
  image:    'bg-blue-50   dark:bg-blue-900/30   text-blue-500',
  video:    'bg-amber-50  dark:bg-amber-900/30  text-amber-500',
  document: 'bg-red-50    dark:bg-red-900/30    text-red-500',
  audio:    'bg-purple-50 dark:bg-purple-900/30 text-purple-500',
  other:    'bg-gray-100  dark:bg-gray-800      text-gray-400',
};

export default function VaultPage() {
  const [files, setFiles]       = useState([]);
  const [users, setUsers]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filterUser, setFilterUser]   = useState('');
  const [filterType, setFilterType]   = useState('');
  const [uploadModal, setUploadModal] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState(null);
  const [selectMode, setSelectMode]   = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterUser) params.userId   = filterUser;
    if (filterType) params.fileType = filterType;
    api.get('/vault', { params }).then(r => setFiles(r.data.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterUser, filterType]);
  useEffect(() => { api.get('/users').then(r => setUsers(r.data.data)); }, []);

  const totalSize = files.reduce((s, f) => s + (f.sizeBytes || 0), 0);

  const toggle = (id) => setSelectedIds(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const handleBulkDelete = async (otp) => {
    await api.post('/vault/bulk-delete', { otp, ids: Array.from(selectedIds) });
    toast.success(`${selectedIds.size} file(s) removed from vault`);
    setBulkDeleteOpen(false); setSelectMode(false); setSelectedIds(new Set()); load();
  };

  const handleSingleDelete = async (otp) => {
    await api.delete(`/vault/${deleteTarget._id}`, { data: { otp } });
    toast.success('File removed from vault');
    setDeleteTarget(null); setPreviewFile(null); load();
  };

  const grouped = files.reduce((acc, f) => {
    const name = f.userId?.name || 'Unassigned';
    (acc[name] = acc[name] || []).push(f);
    return acc;
  }, {});

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Secure Vault"
        subtitle={`${files.length} encrypted file${files.length !== 1 ? 's' : ''} — ${formatBytes(totalSize)} stored securely`}
        action={
          <div className="flex gap-2 items-center flex-wrap">
            <select value={filterUser} onChange={e => setFilterUser(e.target.value)} className="text-xs border rounded-lg px-2 py-1.5">
              <option value="">All contacts</option>
              {users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className="text-xs border rounded-lg px-2 py-1.5">
              <option value="">All types</option>
              <option value="image">Photos & images</option>
              <option value="video">Videos</option>
              <option value="document">Documents</option>
              <option value="audio">Audio</option>
            </select>
            {files.length > 0 && (selectMode ? (
              <>
                <span className="text-xs text-gray-500 dark:text-gray-400 self-center">{selectedIds.size} selected</span>
                <button onClick={() => setBulkDeleteOpen(true)} disabled={!selectedIds.size}
                  className="flex items-center gap-1 text-xs px-2 py-1.5 border border-red-200 dark:border-red-900 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-40">
                  <Trash2 size={12} /> Delete selected
                </button>
                <button onClick={() => { setSelectMode(false); setSelectedIds(new Set()); }}
                  className="flex items-center gap-1 text-xs px-2 py-1.5 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                  <X size={12} /> Cancel
                </button>
              </>
            ) : (
              <button onClick={() => setSelectMode(true)}
                className="flex items-center gap-1.5 text-xs font-medium border rounded-lg px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800">
                <CheckSquare size={14} /> Select
              </button>
            ))}
            <button onClick={() => setUploadModal(true)}
              className="flex items-center gap-1.5 text-xs font-medium bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary-dark whitespace-nowrap">
              <Upload size={14} /> Upload file
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : files.length === 0 ? (
        <EmptyState icon={FolderLock}
          title="Your secure vault is empty"
          description="Upload any file — photos, videos, documents, audio — and it will be locked with your password before it leaves your device. Only you can open it."
          action={<button onClick={() => setUploadModal(true)} className="text-xs font-medium bg-primary text-white rounded-lg px-4 py-2 hover:bg-primary-dark">Upload your first file</button>} />
      ) : (
        Object.entries(grouped).map(([userName, userFiles]) => (
          <div key={userName} className="mb-6">
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">{userName}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {userFiles.map(f => {
                const Icon     = TYPE_ICONS[f.fileType] || FileIcon;
                const selected = selectedIds.has(f._id);
                return (
                  <button key={f._id}
                    onClick={() => selectMode ? toggle(f._id) : setPreviewFile(f)}
                    className={`border rounded-xl overflow-hidden hover:shadow-md transition-all bg-white dark:bg-gray-900 text-left relative group ${selected ? 'ring-2 ring-primary border-primary' : 'border-gray-200 dark:border-gray-800'}`}>
                    {selectMode && (
                      <div className="absolute top-1.5 left-1.5 z-10 bg-white/80 dark:bg-gray-900/80 rounded">
                        {selected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-gray-400" />}
                      </div>
                    )}
                    <div className={`h-20 flex items-center justify-center relative ${TYPE_COLORS[f.fileType] || TYPE_COLORS.other}`}>
                      <Icon size={28} />
                      <span className="absolute top-1.5 right-1.5 bg-white/80 dark:bg-gray-900/80 text-xs font-medium px-1.5 py-0.5 rounded">
                        {f.displayNameHint?.split('.').pop()?.toUpperCase() || f.fileType.slice(0,3).toUpperCase()}
                      </span>
                    </div>
                    <div className="p-2">
                      <p className="text-xs font-medium truncate text-gray-900 dark:text-gray-100">{f.displayNameHint || 'Encrypted file'}</p>
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><Lock size={9} /> {formatBytes(f.sizeBytes)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}

      {uploadModal && (
        <UploadModal
          onClose={() => setUploadModal(false)}
          onDone={() => { setUploadModal(false); load(); }}
          users={users}
        />
      )}

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDelete={() => { setDeleteTarget(previewFile); setPreviewFile(null); }}
          onShare={() => { setShareTarget(previewFile); setPreviewFile(null); }}
        />
      )}

      <OtpConfirmModal open={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} onConfirm={handleBulkDelete}
        title={`Delete ${selectedIds.size} file(s)`} purpose="delete" confirmLabel="Delete permanently"
        description={`This will permanently delete ${selectedIds.size} file(s) from your secure vault. This cannot be undone. A verification code will be sent to your email.`} />

      <OtpConfirmModal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleSingleDelete}
        title="Delete file" purpose="delete" confirmLabel="Delete permanently"
        description="This will permanently delete this encrypted file from your vault. This cannot be undone. A verification code will be sent to your email." />

      {shareTarget && (
        <ShareModal resourceType="vault" resourceId={shareTarget._id} userId={shareTarget.userId?._id} onClose={() => setShareTarget(null)} />
      )}
    </div>
  );
}

function UploadModal({ onClose, onDone, users }) {
  const [userId, setUserId]         = useState('');
  const [file, setFile]             = useState(null);
  const [uploading, setUploading]   = useState(false);
  const [groupConfig, setGroupConfig] = useState(null);
  const [success, setSuccess]       = useState(false);

  const handleUpload = async () => {
    if (!userId)      return toast.error('Please choose a contact to assign this file to');
    if (!file)        return toast.error('Please select a file to upload');
    if (!groupConfig) return toast.error('Please set a password to protect this file');
    if (file.size > 5 * 1024 * 1024) return toast.error('File too large for this demo (max 5 MB). Large file support requires R2 storage setup.');

    setUploading(true);
    try {
      let encryptionGroupId = groupConfig.encryptionGroupId;
      const selectedUser    = users.find(u => u._id === userId);

      if (groupConfig.isNew) {
        const res = await api.post('/keys', {
          userId, groupName: groupConfig.groupName,
          keySalt: groupConfig.keySalt, keyFingerprint: groupConfig.fingerprint,
        });
        encryptionGroupId = res.data.data._id;
        await generateKeyFile({
          groupName: groupConfig.groupName, userId,
          userName: selectedUser?.name || '', key: groupConfig.key,
          keySalt: groupConfig.keySalt, keyFingerprint: groupConfig.fingerprint, version: 1,
        });
      }

      const buf      = await file.arrayBuffer();
      const { encryptedBase64, iv, authTag } = await encryptFile(buf, groupConfig.key);
      const mimeType = file.type || mimeFromFilename(file.name);
      const ft       = fileTypeEnum(mimeType);

      await api.post('/vault', {
        userId, encryptionGroupId,
        encryptedName: btoa(file.name), displayNameHint: file.name,
        mimeType, sizeBytes: file.size,
        encryptedData: encryptedBase64, iv, authTag,
        keyFingerprint: groupConfig.fingerprint, fileType: ft,
      });

      toast.success('File locked and saved to your vault!');
      setSuccess(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed — please try again');
    } finally {
      setUploading(false);
    }
  };

  if (success) {
    return (
      <Modal open onClose={onDone} title="File uploaded">
        <div className="text-center py-4 space-y-3">
          <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
            <Lock size={24} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-medium text-gray-900 dark:text-gray-100">File locked and saved!</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Your file was encrypted on your device before it was uploaded. Only someone with the correct password can open it.</p>
          <button onClick={onDone} className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark">Done</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={onClose} title="Upload file to vault" maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-300 flex gap-2">
          <Lock size={14} className="flex-shrink-0 mt-0.5" />
          Your file will be locked with your password on this device before uploading. ChatVault's servers only receive the locked version — they can never read your file.
        </div>

        <label className="block border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-6 text-center cursor-pointer hover:border-primary/50 transition-colors">
          <Upload size={24} className="text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {file ? file.name : 'Choose any file — photo, video, document, audio, zip...'}
          </p>
          <p className="text-xs text-gray-400 mt-1">{file ? formatBytes(file.size) : 'Max 5 MB — tap to browse or drag and drop'}</p>
          <input type="file" onChange={e => setFile(e.target.files[0])} className="hidden"
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,.7z" />
        </label>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assign to contact</label>
          <select value={userId} onChange={e => setUserId(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
            <option value="">Select contact...</option>
            {users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
          </select>
        </div>

        <GroupPasswordPicker userId={userId} onResolve={setGroupConfig}
          label="Lock with password" />

        <button onClick={handleUpload} disabled={uploading || !groupConfig || !file || !userId}
          className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
          {uploading ? 'Locking and uploading...' : 'Lock and upload'}
        </button>
      </div>
    </Modal>
  );
}
