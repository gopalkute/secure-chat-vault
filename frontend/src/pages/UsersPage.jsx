import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, Search, Trash2, Edit2, MessageSquare, FolderLock, MoreVertical, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { Modal, EmptyState, Spinner, PageHeader, DropdownMenu, DropdownItem } from '../components/ui/Common';

export default function UsersPage() {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm]       = useState({ name: '', mobile: '', notes: '' });

  const load = () => {
    setLoading(true);
    api.get('/users', { params: { search } })
      .then(r => setUsers(r.data.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [search]);

  const openCreate = () => { setEditing(null); setForm({ name: '', mobile: '', notes: '' }); setModalOpen(true); };
  const openEdit   = (u) => { setEditing(u);   setForm({ name: u.name, mobile: u.mobile || '', notes: u.notes || '' }); setModalOpen(true); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Please enter a name');
    try {
      if (editing) {
        await api.put(`/users/${editing._id}`, form);
        toast.success('Contact updated');
      } else {
        await api.post('/users', form);
        toast.success('Contact added');
      }
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Something went wrong'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this contact and all their associated chats and vault files? This cannot be undone.')) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('Contact removed');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <PageHeader title="Contacts"
        subtitle={`${users.length} contact${users.length !== 1 ? 's' : ''}`}
        action={
          <button onClick={openCreate}
            className="flex items-center gap-1.5 text-xs font-medium bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary-dark">
            <UserPlus size={14} /> Add contact
          </button>
        } />

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-3 mb-4 flex gap-2">
        <Info size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 dark:text-blue-300">
          Contacts are used to organise your chats and vault files — for example, you might have a contact for each person whose WhatsApp chats you have saved. Contacts do not have accounts or access to ChatVault.
        </p>
      </div>

      <div className="relative mb-4 max-w-xs">
        <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts..."
          className="w-full border rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : users.length === 0 ? (
        <EmptyState icon={UserPlus}
          title="No contacts yet"
          description="Add a contact for each person whose chats or files you want to store. For example, add 'Priya' and then import your WhatsApp chat with her."
          action={<button onClick={openCreate} className="text-xs font-medium bg-primary text-white rounded-lg px-4 py-2 hover:bg-primary-dark">Add your first contact</button>} />
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {users.map(u => {
            const initials = u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
            return (
              <div key={u._id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800 last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {initials}
                </div>
                <Link to={`/users/${u._id}`} className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{u.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {u.mobile || 'No phone'}{u.notes ? ` · ${u.notes.slice(0, 30)}` : ''}
                  </p>
                </Link>
                <div className="hidden sm:flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1" title="Chats"><MessageSquare size={12} /> {u.chatCount}</span>
                  <span className="flex items-center gap-1" title="Vault files"><FolderLock size={12} /> {u.vaultCount}</span>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded ${u.status === 'active' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                  {u.status}
                </span>
                <DropdownMenu trigger={<MoreVertical size={14} className="text-gray-400" />} align="right">
                  <DropdownItem icon={Edit2} onClick={() => openEdit(u)}>Edit contact</DropdownItem>
                  <DropdownItem icon={Trash2} danger onClick={() => handleDelete(u._id)}>Remove contact</DropdownItem>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit contact' : 'Add contact'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name *</label>
            <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required placeholder="e.g. Priya Rathod"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone number</label>
            <input value={form.mobile} onChange={e => setForm(p => ({ ...p, mobile: e.target.value }))} placeholder="+91 98765 43210"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2}
              placeholder="Optional notes — e.g. relationship, context"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" />
          </div>
          <button type="submit" className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark">
            {editing ? 'Save changes' : 'Add contact'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
