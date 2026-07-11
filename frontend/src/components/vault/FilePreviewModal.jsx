import React, { useState, useEffect, useRef } from 'react';
import {
  X, Download, ZoomIn, ZoomOut, RotateCw, Maximize2, Minimize2,
  FileText, FileArchive, File, Lock, Eye, EyeOff, ChevronLeft, ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import { decryptFile, verifyGroupPassword } from '../../utils/crypto';
import { getFileCategory, createBlobUrl, arrayBufferToText } from '../../utils/fileViewer';

export default function FilePreviewModal({ file, onClose, onDelete, onShare }) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPw, setShowPw]               = useState(false);
  const [decrypting, setDecrypting]       = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [blobUrl, setBlobUrl]             = useState(null);
  const [textContent, setTextContent]     = useState(null);
  const [category, setCategory]           = useState(null);
  const [fullscreen, setFullscreen]       = useState(false);
  const [zoom, setZoom]                   = useState(1);
  const [rotation, setRotation]           = useState(0);
  const [deleteOpen, setDeleteOpen]       = useState(false);

  const mimeType  = file.mimeType;
  const filename  = file.displayNameHint || `file.${file.mimeType?.split('/')[1] || 'bin'}`;

  useEffect(() => {
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [blobUrl]);

  const handleDecrypt = async () => {
    if (!passwordInput) return toast.error('Enter the encryption password');
    setDecrypting(true);
    setPasswordError(false);
    try {
      const group = file.encryptionGroupId;
      const { key, valid } = await verifyGroupPassword(passwordInput, group.keySalt, group.keyFingerprint);
      if (!valid) { setPasswordError(true); setDecrypting(false); return; }

      const full   = (await api.get(`/vault/${file._id}`)).data.data;
      const buffer = await decryptFile(full.encryptedData, full.iv, full.authTag, key);
      const cat    = getFileCategory(mimeType);

      if (cat === 'text') {
        setTextContent(arrayBufferToText(buffer));
        setCategory('text');
      } else {
        const url = createBlobUrl(buffer, mimeType);
        setBlobUrl(url);
        setCategory(cat);
      }
      toast.success('Decrypted successfully');
    } catch (err) {
      setPasswordError(true);
    } finally {
      setDecrypting(false);
    }
  };

  const handleDownload = () => {
    if (textContent !== null) {
      const blob = new Blob([textContent], { type: mimeType });
      const url  = URL.createObjectURL(blob);
      triggerDownload(url, filename);
      URL.revokeObjectURL(url);
    } else if (blobUrl) {
      triggerDownload(blobUrl, filename);
    }
  };

  const triggerDownload = (url, name) => {
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
  };

  const containerCls = fullscreen
    ? 'fixed inset-0 z-[200] bg-black flex flex-col'
    : 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4';

  const modalCls = fullscreen
    ? 'w-full h-full flex flex-col'
    : 'bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden';

  return (
    <div className={containerCls} onClick={!fullscreen ? onClose : undefined}>
      <div className={modalCls} onClick={e => e.stopPropagation()}>
        {/* Toolbar */}
        <div className={`flex items-center justify-between px-4 py-3 flex-shrink-0 ${fullscreen ? 'bg-gray-900' : 'border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-xs">{filename}</p>
            <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">{file.mimeType}</span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Image controls */}
            {category === 'image' && (
              <>
                <button onClick={() => setZoom(z => Math.max(0.25, z - 0.25))} title="Zoom out" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  <ZoomOut size={15} />
                </button>
                <span className="text-xs text-gray-500 dark:text-gray-400 w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom(z => Math.min(4, z + 0.25))} title="Zoom in" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  <ZoomIn size={15} />
                </button>
                <button onClick={() => setRotation(r => (r + 90) % 360)} title="Rotate" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  <RotateCw size={15} />
                </button>
              </>
            )}
            {(blobUrl || textContent !== null) && (
              <>
                <button onClick={handleDownload} title="Download" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  <Download size={15} />
                </button>
                <button onClick={() => setFullscreen(f => !f)} title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
              </>
            )}
            <button onClick={onClose} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Content area */}
        <div className={`flex-1 overflow-hidden flex flex-col ${fullscreen ? 'bg-black' : 'bg-gray-100 dark:bg-gray-950'}`}>
          {/* Decrypt prompt */}
          {!blobUrl && textContent === null && (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full text-center shadow-lg">
                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <Lock size={22} className="text-primary" />
                </div>
                <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Enter password</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  Enter the password for "{file.encryptionGroupId?.groupName}" to decrypt this file.
                </p>
                <div className="relative mb-2">
                  <input value={passwordInput} onChange={e => setPasswordInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleDecrypt()}
                    type={showPw ? 'text' : 'password'} placeholder="Encryption password"
                    className={`w-full border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${passwordError ? 'border-red-400' : ''}`} />
                  <button onClick={() => setShowPw(p => !p)} className="absolute right-3 top-2.5 text-gray-400">
                    {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {passwordError && <p className="text-xs text-red-500 mb-2">Incorrect password</p>}
                <button onClick={handleDecrypt} disabled={decrypting}
                  className="w-full bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                  {decrypting ? 'Decrypting...' : 'Decrypt and preview'}
                </button>
              </div>
            </div>
          )}

          {/* Image preview */}
          {category === 'image' && blobUrl && (
            <div className="flex-1 overflow-auto flex items-center justify-center p-4">
              <img
                src={blobUrl}
                alt={filename}
                style={{ transform: `scale(${zoom}) rotate(${rotation}deg)`, transformOrigin: 'center', transition: 'transform 0.2s ease' }}
                className="max-w-none object-contain rounded cursor-zoom-in select-none"
                onClick={() => setZoom(z => z === 1 ? 2 : 1)}
                draggable={false}
              />
            </div>
          )}

          {/* Video preview */}
          {category === 'video' && blobUrl && (
            <div className="flex-1 flex items-center justify-center bg-black p-4">
              <video src={blobUrl} controls autoPlay className="max-w-full max-h-full rounded-lg outline-none" style={{ maxHeight: fullscreen ? '100vh' : '70vh' }}>
                Your browser does not support this video format.
              </video>
            </div>
          )}

          {/* Audio preview */}
          {category === 'audio' && blobUrl && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 gap-4">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-12 h-12 text-primary fill-current">
                  <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{filename}</p>
              <audio src={blobUrl} controls autoPlay className="w-full max-w-md">
                Your browser does not support this audio format.
              </audio>
            </div>
          )}

          {/* PDF preview */}
          {category === 'pdf' && blobUrl && (
            <div className="flex-1 flex flex-col">
              <iframe src={blobUrl} title={filename} className="flex-1 w-full border-0" style={{ minHeight: fullscreen ? '100vh' : '60vh' }} />
            </div>
          )}

          {/* Text / code preview */}
          {category === 'text' && textContent !== null && (
            <div className="flex-1 overflow-auto p-4">
              <pre className="text-xs text-gray-800 dark:text-gray-200 font-mono whitespace-pre-wrap break-words leading-relaxed bg-white dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-800 min-h-full">
                {textContent}
              </pre>
            </div>
          )}

          {/* Office / archive — download only */}
          {(category === 'office' || category === 'archive' || category === 'other') && blobUrl && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 gap-4">
              <div className="w-20 h-20 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                {category === 'archive' ? <FileArchive size={36} className="text-amber-500" /> : <FileText size={36} className="text-blue-500" />}
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-900 dark:text-gray-100 mb-1">{filename}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">{file.mimeType}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">This file type cannot be previewed in the browser.</p>
              </div>
              <button onClick={handleDownload}
                className="flex items-center gap-2 bg-primary text-white py-2.5 px-6 rounded-lg text-sm font-medium hover:bg-primary-dark">
                <Download size={16} /> Download file
              </button>
            </div>
          )}
        </div>

        {/* Bottom bar - only shown outside fullscreen */}
        {!fullscreen && (blobUrl || textContent !== null) && (
          <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-3 flex-shrink-0">
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Lock size={11} /> Decrypted in browser
            </span>
            <div className="flex gap-2">
              {onShare && (
                <button onClick={onShare} className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  Share
                </button>
              )}
              {onDelete && (
                <button onClick={onDelete} className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400">
                  Delete
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
