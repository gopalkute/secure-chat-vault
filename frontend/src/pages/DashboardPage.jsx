import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, MessageSquare, FolderLock, Share2, Upload, UserPlus, Key, Trash2, Lock, ShieldCheck, AlertTriangle } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { StatCard, Spinner } from '../components/ui/Common';
import { formatDistanceToNow } from 'date-fns';

const ACTION_MAP = {
  CHAT_IMPORT:          { icon: Upload,     color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30', label: 'Chat imported' },
  VAULT_UPLOAD:         { icon: FolderLock, color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30',           label: 'File saved to vault' },
  SHARE_CREATE:         { icon: Share2,     color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30',        label: 'Share link created' },
  KEY_ROTATE:           { icon: Key,        color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30',        label: 'Password changed' },
  KEY_CREATE:           { icon: ShieldCheck,color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30',   label: 'Password group created' },
  CHAT_DELETE:          { icon: Trash2,     color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30',               label: 'Chat deleted' },
  VAULT_DELETE:         { icon: Trash2,     color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30',               label: 'File deleted from vault' },
  USER_CREATE:          { icon: UserPlus,   color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30',   label: 'New contact added' },
  LOGIN:                { icon: Lock,       color: 'text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800',             label: 'Signed in' },
  PASSWORD_CHANGE:      { icon: Lock,       color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30',       label: 'Sign-in password changed' },
  TWO_FACTOR_ENABLE:    { icon: ShieldCheck,color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30', label: 'Two-step verification enabled' },
  TWO_FACTOR_DISABLE:   { icon: AlertTriangle, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30',   label: 'Two-step verification disabled' },
};

export default function DashboardPage() {
  const { admin }     = useAuth();
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard').then(r => setData(r.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size={28} /></div>;

  const { stats = {}, recentUsers = [], recentActivity = [] } = data || {};

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Welcome back, {admin?.name?.split(' ')[0]} 👋</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Your private vault is secure — all content is locked on your device</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link to="/chats/import"
            className="flex items-center gap-1.5 text-xs font-medium bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary-dark">
            <Upload size={14} /> Import chat
          </Link>
          <Link to="/users"
            className="flex items-center gap-1.5 text-xs font-medium bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">
            <UserPlus size={14} /> Add contact
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="Contacts"        value={stats.totalUsers ?? 0}      icon={Users}        sub="People you manage chats for" subColor="text-gray-500 dark:text-gray-400" />
        <StatCard label="Saved chats"     value={stats.totalChats ?? 0}      icon={MessageSquare} sub={`${(stats.totalMessages ?? 0).toLocaleString()} messages secured`} subColor="text-emerald-600 dark:text-emerald-400" />
        <StatCard label="Vault files"     value={stats.totalVaultFiles ?? 0} icon={FolderLock}   sub="Photos, videos, documents" subColor="text-blue-600 dark:text-blue-400" iconBg="bg-vault/10" iconColor="text-vault" />
        <StatCard label="Active share links" value={stats.activeShareLinks ?? 0} icon={Share2} sub="Links shared with others" subColor="text-amber-600 dark:text-amber-400" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-sm text-gray-900 dark:text-gray-100">Recent contacts</h3>
            <Link to="/users" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {recentUsers.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">No contacts yet.</p>
              <Link to="/users" className="text-xs font-medium bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary-dark inline-flex items-center gap-1">
                <UserPlus size={12} /> Add your first contact
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentUsers.map(u => {
                const initials = u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
                return (
                  <Link to={`/users/${u._id}`} key={u._id}
                    className="flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-800 -mx-2 px-2 py-1 rounded-lg transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold flex-shrink-0">{initials}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{u.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{u.chatCount} chats · {u.vaultCount} vault files</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded ${u.status === 'active' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                      {u.status}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-sm text-gray-900 dark:text-gray-100">Recent activity</h3>
            <Link to="/audit" className="text-xs text-primary hover:underline">Full log</Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-6 text-center">No activity yet. Import a chat to get started.</p>
          ) : (
            <div className="space-y-3">
              {recentActivity.map(log => {
                const cfg  = ACTION_MAP[log.action] || ACTION_MAP.LOGIN;
                const Icon = cfg.icon;
                return (
                  <div key={log._id} className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
                      <Icon size={12} />
                    </div>
                    <div>
                      <p className="text-sm text-gray-900 dark:text-gray-100">{cfg.label}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex items-start gap-3">
        <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-700 dark:text-emerald-300">
          <span className="font-medium">Your vault is private by design. </span>
          All chats and files are locked on your device before being saved. ChatVault's servers only store the locked versions — not even ChatVault staff can read your content.
        </div>
      </div>
    </div>
  );
}
