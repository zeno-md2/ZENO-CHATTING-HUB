 'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Ban, CheckCircle2, RefreshCw, Shield, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Session } from '@supabase/supabase-js';

type AdminProfile = {
  id: string;
  username: string;
  display_name: string;
  role: 'user' | 'moderator' | 'admin' | 'owner';
  is_banned: boolean;
  created_at: string;
};

export default function AdminPage() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [myRole, setMyRole] = useState('checking');
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!supabase || !session) return;
    setLoading(true);
    setError('');
    const { data: me, error: roleError } = await supabase.from('profiles').select('role').eq('id', session.user.id).single();
    if (roleError) {
      setError(roleError.message);
      setLoading(false);
      return;
    }
    const role = me?.role || 'user';
    setMyRole(role);
    if (!['owner', 'admin', 'moderator'].includes(role)) {
      setProfiles([]);
      setLoading(false);
      return;
    }
    const { data, error: listError } = await supabase
      .from('profiles')
      .select('id,username,display_name,role,is_banned,created_at')
      .order('created_at', { ascending: false });
    if (listError) setError(listError.message);
    else setProfiles((data || []) as AdminProfile[]);
    setLoading(false);
  }, [session]);

  useEffect(() => {
    if (!supabase) {
      setMyRole('unconfigured');
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) router.replace('/login');
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) router.replace('/login');
    });
    return () => subscription.unsubscribe();
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function runAdminAction(profileId: string, action: 'ban' | 'unban' | 'user' | 'moderator' | 'admin') {
    if (!supabase) return;
    setBusyId(profileId);
    setError('');
    setNotice('');
    const rpcName = action === 'ban' || action === 'unban' ? 'admin_set_user_banned' : 'admin_set_user_role';
    const args = action === 'ban' || action === 'unban'
      ? { target_user_id: profileId, should_ban: action === 'ban' }
      : { target_user_id: profileId, new_role: action };
    const { error: actionError } = await supabase.rpc(rpcName, args);
    if (actionError) setError(actionError.message);
    else {
      setNotice('Account updated successfully.');
      await load();
    }
    setBusyId('');
  }

  const visibleProfiles = profiles.filter(profile =>
    `${profile.display_name} ${profile.username} ${profile.role}`.toLowerCase().includes(query.toLowerCase())
  );

  if (myRole === 'checking' || (loading && !session)) return <main className="loading-screen"><div className="logo">Z</div><p>Checking admin access…</p></main>;

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link href="/" className="backlink"><ArrowLeft size={17}/> Back to ZENO</Link>
        <span className="admin-brand"><Shield size={17}/> ZENO CONTROL CENTER</span>
      </header>
      <section className="admin-content">
        {['owner', 'admin', 'moderator'].includes(myRole) ? <>
          <div className="admin-title-row"><div><p className="eyebrow">SECURITY & COMMUNITY</p><h1>Admin workspace</h1><p className="muted">Manage registered accounts and access status.</p></div><button className="outline-button" onClick={() => load()} disabled={loading}><RefreshCw size={16}/> Refresh</button></div>
          <div className="admin-stats"><div className="admin-stat"><Users/><span>Registered accounts</span><b>{profiles.length}</b></div><div className="admin-stat"><Shield/><span>Restricted accounts</span><b>{profiles.filter(p => p.is_banned).length}</b></div></div>
          <div className="admin-table-card">
            <div className="admin-table-heading"><div><h2>Accounts</h2><p className="muted">Role changes and restrictions are checked by secure database functions.</p></div><input className="admin-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search username or role…"/></div>
            {loading ? <p className="muted">Loading accounts…</p> : <div className="table-scroll"><table><thead><tr><th>Account</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
              {visibleProfiles.map(person => <tr key={person.id}>
                <td><b>{person.display_name || person.username}</b><small>@{person.username}</small></td>
                <td><span className={`role-pill ${person.role}`}>{person.role}</span></td>
                <td><span className={person.is_banned ? 'status-banned' : 'status-active'}>{person.is_banned ? 'Restricted' : 'Active'}</span></td>
                <td>{new Date(person.created_at).toLocaleDateString()}</td>
                <td><div className="action-row">
                  {person.id !== session?.user.id && person.role !== 'owner' && <>
                    {(myRole === 'owner' || myRole === 'admin') && <select aria-label={`Change role for ${person.username}`} value={person.role} disabled={busyId === person.id} onChange={e => runAdminAction(person.id, e.target.value as 'user' | 'moderator' | 'admin')}><option value="user">User</option><option value="moderator">Moderator</option>{myRole === 'owner' && <option value="admin">Admin</option>}</select>}
                    {(myRole === 'owner' || myRole === 'admin') && <button className={person.is_banned ? 'unban-button' : 'ban-button'} disabled={busyId === person.id} onClick={() => runAdminAction(person.id, person.is_banned ? 'unban' : 'ban')}>{person.is_banned ? <CheckCircle2 size={15}/> : <Ban size={15}/>} {person.is_banned ? 'Restore' : 'Restrict'}</button>}
                  </>}
                  {person.id === session?.user.id && <span className="muted">You</span>}
                </div></td>
              </tr>)}
              {visibleProfiles.length === 0 && <tr><td colSpan={5} className="empty-cell">No matching accounts.</td></tr>}
            </tbody></table></div>}
          </div>
        </> : <div className="denied-card"><Shield size={34}/><h1>Access denied</h1><p>This account does not have an admin, moderator, or owner role.</p><Link href="/">Return to ZENO</Link></div>}
        {error && <p className="error admin-message">{error}</p>}
        {notice && <p className="success admin-message">{notice}</p>}
      </section>
    </main>
  );
}
