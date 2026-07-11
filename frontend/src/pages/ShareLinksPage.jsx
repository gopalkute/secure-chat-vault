import React, { useEffect, useState } from 'react';
import { Share2, Copy, Ban, Trash2, Check, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { EmptyState, Spinner, PageHeader, Badge } from '../components/ui/Common';
import { formatDistanceToNowStrict, isPast, format } from 'date-fns';

export default function ShareLinksPage() {
  const [links, setLinks]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  const load = () => {
    setLoading(true);
    api.get('/share').then(r => setLinks(r.data.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleRevoke = async (id) => {
    if (!confirm('Stop access to this link? Anyone who has it will no longer be able to open the shared content.')) return;
    try {
      await api.delete(`/share/${id}/revoke`);
      toast.success('Link access stopped — the shared content is no longer accessible via this link');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this link from your list? If it is still active, access will also be revoked.')) return;
    try {
      await api.delete(`/share/${id}`);
      toast.success('Share link removed');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const copyLink = (link) => {
    navigator.clipboard.writeText(link.shareUrl);
    setCopiedId(link._id);
    toast.success('Link copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatus = (link) => {
    if (link.revoked)                                  return { label: 'Stopped',   color: 'red' };
    if (isPast(new Date(link.expiresAt)))               return { label: 'Expired',   color: 'red' };
    if (link.oneTimeAccess && link.accessed)            return { label: 'Used',      color: 'gray' };
    return { label: 'Active', color: 'green' };
  };

  const active = links.filter(l => !l.revoked && !isPast(new Date(l.expiresAt))).length;

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size={28} /></div>;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Share links" subtitle={`${active} active link${active !== 1 ? 's' : ''} — open a chat or vault file to create a share link`} />

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 mb-5 flex gap-3">
        <Info size={15} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
          <p className="font-medium">How sharing works</p>
          <p>When you share a chat or file, the recipient receives the locked (encrypted) content and must enter the same password you used to lock it. Share the password separately — for example by SMS, phone call, or in person. Never send the link and the password together in the same message.</p>
        </div>
      </div>

      {links.length === 0 ? (
        <EmptyState icon={Share2}
          title="No share links yet"
          description="Open any chat or vault file, then tap Share to generate a time-limited link. The recipient will need the password to open the content." />
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden overflow-x-auto">
          <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-800 text-xs font-medium text-gray-500 dark:text-gray-400 min-w-[640px]">
            <div className="col-span-3">Contact</div>
            <div className="col-span-3">What was shared</div>
            <div className="col-span-2">Expires</div>
            <div className="col-span-1">One-time</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-2">Actions</div>
          </div>
          {links.map(link => {
            const status  = getStatus(link);
            const expired = isPast(new Date(link.expiresAt));
            return (
              <div key={link._id} className="grid grid-cols-12 gap-2 px-4 py-3 border-b border-gray-50 dark:border-gray-800 last:border-0 items-center text-sm min-w-[640px] hover:bg-gray-50 dark:hover:bg-gray-800/40">
                <div className="col-span-3 font-medium text-gray-900 dark:text-gray-100 truncate">{link.userId?.name}</div>
                <div className="col-span-3 text-gray-500 dark:text-gray-400 text-xs truncate">
                  {link.resourceType === 'chat' ? '💬 Chat' : '📁 Vault file'}
                  {link.label ? ` — ${link.label}` : ''}
                </div>
                <div className="col-span-2 text-xs">
                  {expired
                    ? <span className="text-red-500">Expired</span>
                    : <span className="text-gray-600 dark:text-gray-300">{formatDistanceToNowStrict(new Date(link.expiresAt))}</span>}
                </div>
                <div className="col-span-1">
                  <Badge color={link.oneTimeAccess ? 'blue' : 'gray'}>{link.oneTimeAccess ? 'Yes' : 'No'}</Badge>
                </div>
                <div className="col-span-1"><Badge color={status.color}>{status.label}</Badge></div>
                <div className="col-span-2 flex gap-1.5">
                  {status.label === 'Active' && (
                    <>
                      <button onClick={() => copyLink(link)} title="Copy link"
                        className="flex items-center gap-1 text-xs px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                        {copiedId === link._id ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      </button>
                      <button onClick={() => handleRevoke(link._id)} title="Stop access"
                        className="flex items-center gap-1 text-xs px-2 py-1 border border-amber-200 dark:border-amber-900 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 text-amber-600 dark:text-amber-400">
                        <Ban size={11} />
                      </button>
                    </>
                  )}
                  <button onClick={() => handleDelete(link._id)} title="Remove from list"
                    className="flex items-center gap-1 text-xs px-2 py-1 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400">
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
