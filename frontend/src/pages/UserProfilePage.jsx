import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MessageSquare, FolderLock, Key, Phone, FileText, ShieldCheck } from 'lucide-react';
import api from '../utils/api';
import { Spinner, Badge } from '../components/ui/Common';
import { format } from 'date-fns';

export default function UserProfilePage() {
  const { id } = useParams();
  const [user, setUser]         = useState(null);
  const [chats, setChats]       = useState([]);
  const [vaultFiles, setVaultFiles] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/users/${id}`),
      api.get('/chats',  { params: { userId: id, limit: 5 } }),
      api.get('/vault',  { params: { userId: id, limit: 8 } }),
    ]).then(([u, c, v]) => {
      setUser(u.data.data);
      setChats(c.data.data);
      setVaultFiles(v.data.data);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size={28} /></div>;
  if (!user)   return <div className="p-6 text-sm text-gray-500">Contact not found</div>;

  const initials = user.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <Link to="/users" className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-4">
        <ArrowLeft size={14} /> Back to contacts
      </Link>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 mb-5">
        <div className="flex items-start gap-4 flex-wrap">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-bold flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{user.name}</h1>
            {user.mobile && (
              <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-1">
                <Phone size={12} /> {user.mobile}
              </p>
            )}
            {user.notes && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 flex items-start gap-1">
                <FileText size={12} className="mt-0.5 flex-shrink-0" /> {user.notes}
              </p>
            )}
          </div>
          <Badge color={user.status === 'active' ? 'green' : 'gray'}>{user.status}</Badge>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
          {[
            { label: 'Saved chats', value: user.chatCount },
            { label: 'Vault files', value: user.vaultCount },
            { label: 'Password groups', value: user.encryptionGroups?.length || 0 },
          ].map(s => (
            <div key={s.label} className="text-center">
              <p className="text-xl font-semibold text-gray-900 dark:text-gray-100">{s.value}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-sm flex items-center gap-2 text-gray-900 dark:text-gray-100">
              <MessageSquare size={14} /> Saved chats
            </h3>
            <Link to="/chats" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {chats.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-6 text-center">No chats saved yet for this contact</p>
          ) : (
            <div className="space-y-2">
              {chats.map(c => (
                <div key={c._id} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{c.messageCount.toLocaleString()} messages</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {c.encryptionGroupId?.groupName} · {format(new Date(c.createdAt), 'd MMM yyyy')}
                    </p>
                  </div>
                  <Badge color={c.importType === 'zip' ? 'green' : 'gray'}>
                    {c.importType === 'zip' ? 'With media' : 'Text only'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-sm flex items-center gap-2 text-gray-900 dark:text-gray-100">
              <FolderLock size={14} /> Vault files
            </h3>
            <Link to="/vault" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {vaultFiles.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-6 text-center">No files saved yet for this contact</p>
          ) : (
            <div className="space-y-2">
              {vaultFiles.map(f => (
                <div key={f._id} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{f.displayNameHint || 'Locked file'}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{(f.sizeBytes / 1024).toFixed(0)} KB</p>
                  </div>
                  <Badge>{f.fileType}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
        <h3 className="font-medium text-sm flex items-center gap-2 mb-3 text-gray-900 dark:text-gray-100">
          <ShieldCheck size={14} /> Password groups
        </h3>
        {(!user.encryptionGroups || user.encryptionGroups.length === 0) ? (
          <p className="text-xs text-gray-400 dark:text-gray-500 py-4 text-center">
            No password groups yet — these are created when you import a chat or upload a vault file for this contact
          </p>
        ) : (
          <div className="space-y-2">
            {user.encryptionGroups.map(g => (
              <div key={g._id} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{g.groupName}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">Lock identifier: {g.keyFingerprint.slice(0, 16)}…</p>
                </div>
                <Badge color="gray">Password v{g.version}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
