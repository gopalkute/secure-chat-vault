import React, { useEffect, useState } from 'react';
import { FileText, Info } from 'lucide-react';
import api from '../utils/api';
import { EmptyState, Spinner, PageHeader, Badge } from '../components/ui/Common';
import { format } from 'date-fns';

const ACTION_OPTIONS = [
  '', 'LOGIN', 'LOGIN_FAILED', 'CHAT_IMPORT', 'CHAT_VIEW', 'CHAT_DELETE', 'CHAT_UPDATE',
  'VAULT_UPLOAD', 'VAULT_VIEW', 'VAULT_DELETE', 'KEY_CREATE', 'KEY_ROTATE', 'KEY_DELETE',
  'SHARE_CREATE', 'SHARE_ACCESS', 'SHARE_REVOKE', 'SHARE_DELETE',
  'USER_CREATE', 'USER_UPDATE', 'USER_DELETE',
  'TWO_FACTOR_ENABLE', 'TWO_FACTOR_DISABLE', 'PASSWORD_CHANGE', 'PROFILE_UPDATE',
];

const ACTION_COLOR = {
  CHAT_IMPORT: 'green', CHAT_DELETE: 'red', CHAT_UPDATE: 'blue',
  VAULT_UPLOAD: 'blue', VAULT_DELETE: 'red',
  KEY_ROTATE: 'amber', KEY_DELETE: 'red', KEY_CREATE: 'purple',
  SHARE_CREATE: 'blue', SHARE_ACCESS: 'purple', SHARE_REVOKE: 'amber', SHARE_DELETE: 'red',
  LOGIN: 'gray', LOGIN_FAILED: 'red', USER_CREATE: 'purple',
  PASSWORD_CHANGE: 'amber', TWO_FACTOR_ENABLE: 'green', TWO_FACTOR_DISABLE: 'amber',
};

const ACTION_LABELS = {
  LOGIN: 'Signed in', LOGIN_FAILED: 'Sign-in failed',
  CHAT_IMPORT: 'Chat imported', CHAT_VIEW: 'Chat opened', CHAT_DELETE: 'Chat deleted', CHAT_UPDATE: 'Chat messages updated',
  VAULT_UPLOAD: 'File saved to vault', VAULT_VIEW: 'Vault file opened', VAULT_DELETE: 'Vault file deleted',
  KEY_CREATE: 'Password group created', KEY_ROTATE: 'Password changed', KEY_DELETE: 'Password group deleted',
  SHARE_CREATE: 'Share link created', SHARE_ACCESS: 'Share link opened by recipient', SHARE_REVOKE: 'Share link stopped', SHARE_DELETE: 'Share link removed',
  USER_CREATE: 'Contact added', USER_UPDATE: 'Contact updated', USER_DELETE: 'Contact deleted',
  TWO_FACTOR_ENABLE: 'Two-step verification turned on', TWO_FACTOR_DISABLE: 'Two-step verification turned off',
  PASSWORD_CHANGE: 'Sign-in password changed', PROFILE_UPDATE: 'Profile updated',
};

function describeLog(log) {
  const meta = log.meta || {};
  switch (log.action) {
    case 'CHAT_IMPORT':   return `${meta.importType?.toUpperCase() || 'TXT'} — ${meta.messageCount || 0} messages, ${meta.mediaCount || 0} media files`;
    case 'VAULT_UPLOAD':  return `${meta.fileType || 'file'} — ${meta.sizeBytes ? (meta.sizeBytes/1024).toFixed(0) + ' KB' : ''}`;
    case 'SHARE_CREATE':  return `${meta.resourceType === 'vault' ? 'Vault file' : 'Chat'} — expires in ${meta.expiresInHours || '?'}h${meta.oneTimeAccess ? ' (one-time)' : ''}`;
    case 'KEY_ROTATE':    return `Password updated to version ${meta.version || ''}`;
    case 'VAULT_DELETE':  return meta.bulk ? `${meta.count} file(s) deleted at once` : 'Single file deleted';
    default:              return log.targetResource || '';
  }
}

export default function AuditPage() {
  const [logs, setLogs]             = useState([]);
  const [loading, setLoading]       = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage]             = useState(1);
  const [total, setTotal]           = useState(0);

  useEffect(() => {
    setLoading(true);
    const params = { page, limit: 30 };
    if (actionFilter) params.action = actionFilter;
    api.get('/audit', { params })
      .then(r => { setLogs(r.data.data); setTotal(r.data.total); })
      .finally(() => setLoading(false));
  }, [actionFilter, page]);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Activity log"
        subtitle="A record of everything that has happened in your vault"
        action={
          <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }}
            className="text-xs border rounded-lg px-2 py-1.5">
            {ACTION_OPTIONS.map(a => (
              <option key={a} value={a}>{a ? (ACTION_LABELS[a] || a) : 'All activity'}</option>
            ))}
          </select>
        } />

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-3 mb-4 flex gap-2">
        <Info size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 dark:text-blue-300">
          This log records every action taken in your vault — but never records the content of your chats or files. It cannot be edited or deleted — this is intentional for security.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : logs.length === 0 ? (
        <EmptyState icon={FileText} title="No activity yet" description="Every action you take — importing chats, uploading files, sharing links — will appear here." />
      ) : (
        <>
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden overflow-x-auto">
            <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-800 text-xs font-medium text-gray-500 dark:text-gray-400 min-w-[620px]">
              <div className="col-span-3">When</div>
              <div className="col-span-3">What happened</div>
              <div className="col-span-4">Details</div>
              <div className="col-span-1">From</div>
              <div className="col-span-1">OK?</div>
            </div>
            {logs.map(log => (
              <div key={log._id} className="grid grid-cols-12 gap-2 px-4 py-2.5 border-b border-gray-50 dark:border-gray-800 last:border-0 items-center text-sm min-w-[620px] hover:bg-gray-50 dark:hover:bg-gray-800/40">
                <div className="col-span-3 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {format(new Date(log.createdAt), 'd MMM yy, HH:mm')}
                </div>
                <div className="col-span-3">
                  <Badge color={ACTION_COLOR[log.action] || 'gray'}>
                    {ACTION_LABELS[log.action] || log.action}
                  </Badge>
                </div>
                <div className="col-span-4 text-xs text-gray-600 dark:text-gray-300 truncate">
                  {describeLog(log)}
                </div>
                <div className="col-span-1 text-xs font-mono text-gray-400 dark:text-gray-500 truncate" title={log.ipAddress}>
                  {log.ipAddress?.split('.').slice(0, 2).join('.')}...
                </div>
                <div className="col-span-1">
                  <span className={`text-sm ${log.status === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
                    {log.status === 'success' ? '✓' : '✗'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {total > 30 && (
            <div className="flex justify-center items-center gap-3 mt-4">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="text-xs px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800">
                Previous
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400">Page {page} of {Math.ceil(total / 30)}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 30 >= total}
                className="text-xs px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800">
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
