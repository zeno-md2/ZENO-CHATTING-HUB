 'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Bell, Compass, LogOut, Menu, MessageCircle, Search, Send,
  Settings, Shield, Users, X, Plus, Smile, MoreHorizontal, Pin, Star, Copy, Forward, Trash2, Pencil, Check, Image as ImageIcon,
} from 'lucide-react';
import { supabase, getSupabaseConfigError } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role: 'user' | 'moderator' | 'admin' | 'owner';
  is_banned?: boolean;
  bio?: string;
  font_style?: string;
};
type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  created_at: string;
  edited_at?: string | null;
  is_pinned?: boolean;
  is_starred?: boolean;
};

const navigation = [
  { label: 'Chats', icon: MessageCircle },
  { label: 'Contacts', icon: Users },
  { label: 'Discover', icon: Compass },
] as const;

export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('Chats');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [mobileChat, setMobileChat] = useState(false);
  const [actionMessage, setActionMessage] = useState<Message | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [profileEditor, setProfileEditor] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editFont, setEditFont] = useState('default');
  const [reactions, setReactions] = useState<Record<string, {emoji:string;user_id:string}[]>>({});
  const [pressTimer, setPressTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!supabase) {
      setError(getSupabaseConfigError() || 'Supabase is unavailable.');
      setLoading(false);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setLoading(false);
      if (!data.session) router.replace('/login');
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) router.replace('/login');
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const loadWorkspace = useCallback(async () => {
    if (!supabase || !session) return;
    setError('');
    const [{ data: me, error: meError }, { data: people, error: peopleError }] = await Promise.all([
      supabase.from('profiles').select('id,username,display_name,avatar_url,role,is_banned,bio,font_style').eq('id', session.user.id).single(),
      supabase.from('profiles').select('id,username,display_name,avatar_url,role,is_banned,bio,font_style').neq('id', session.user.id).eq('is_banned', false).order('display_name'),
    ]);
    if (meError) setError(meError.message);
    else if (me?.is_banned) {
      setError('This account is currently restricted. Contact the project owner.');
      await supabase.auth.signOut();
      return;
    } else setProfile(me as Profile);
    if (peopleError) setError(peopleError.message);
    else setUsers((people || []) as Profile[]);
  }, [session]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  const loadMessages = useCallback(async (person: Profile) => {
    if (!supabase || !session) return;
    setSelected(person);
    setMobileChat(true);
    setMessages([]);
    setError('');
    const { data, error: queryError } = await supabase
      .from('messages')
      .select('id,sender_id,receiver_id,body,created_at,edited_at,is_pinned,is_starred')
      .or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${person.id}),and(sender_id.eq.${person.id},receiver_id.eq.${session.user.id})`)
      .order('created_at', { ascending: true })
      .limit(200);
    if (queryError) setError(queryError.message);
    else {
      const rows = (data || []) as Message[];
      setMessages(rows);
      if (rows.length) {
        const { data: reactionRows } = await supabase.from('message_reactions').select('message_id,user_id,emoji').in('message_id', rows.map(row => row.id));
        const grouped: Record<string, {emoji:string;user_id:string}[]> = {};
        (reactionRows || []).forEach((r:any) => { (grouped[r.message_id] ||= []).push({emoji:r.emoji,user_id:r.user_id}); });
        setReactions(grouped);
      }
    }
  }, [session]);

  useEffect(() => {
    if (!supabase || !session || !selected) return;
    const channel = supabase
      .channel(`private-dm-${[session.user.id, selected.id].sort().join('-')}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        const incoming = payload.new as Message;
        const belongsToThisChat =
          (incoming.sender_id === session.user.id && incoming.receiver_id === selected.id) ||
          (incoming.sender_id === selected.id && incoming.receiver_id === session.user.id);
        if (belongsToThisChat) {
          setMessages(current => current.some(item => item.id === incoming.id) ? current : [...current, incoming]);
        }
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [session, selected]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = messageText.trim();
    if (!supabase || !session || !selected || !trimmed || busy) return;
    setBusy(true);
    setError('');
    const { data, error: sendError } = await supabase.from('messages').insert({
      sender_id: session.user.id,
      receiver_id: selected.id,
      body: trimmed,
    }).select('id,sender_id,receiver_id,body,created_at,edited_at,is_pinned,is_starred').single();
    if (sendError) setError(sendError.message);
    else if (data) {
      setMessages(current => current.some(item => item.id === data.id) ? current : [...current, data as Message]);
      setMessageText('');
    }
    setBusy(false);
  }

  function startMessageHold(message: Message) {
    const timer = setTimeout(() => {
      if (selectionMode) setSelectedIds(ids => ids.includes(message.id) ? ids : [...ids, message.id]);
      else setActionMessage(message);
    }, 520);
    setPressTimer(timer);
  }
  function cancelMessageHold() { if (pressTimer) clearTimeout(pressTimer); setPressTimer(null); }
  async function reactToMessage(emoji: string) {
    if (!supabase || !session || !actionMessage) return;
    const existing = (reactions[actionMessage.id] || []).find(r => r.user_id === session.user.id);
    const result = existing?.emoji === emoji
      ? await supabase.from('message_reactions').delete().eq('message_id', actionMessage.id).eq('user_id', session.user.id)
      : await supabase.from('message_reactions').upsert({message_id:actionMessage.id,user_id:session.user.id,emoji},{onConflict:'message_id,user_id'});
    if (result.error) setError(result.error.message);
    else {
      setReactions(current => ({...current,[actionMessage.id]:[...(current[actionMessage.id]||[]).filter(r=>r.user_id!==session.user.id), ...(existing?.emoji===emoji?[]:[{emoji,user_id:session.user.id}])]}));
    }
    setActionMessage(null);
  }
  async function updateMessage(patch: Partial<Message>, id?: string) {
    if (!supabase) return;
    const target = id || actionMessage?.id;
    if (!target) return;
    const {error: updateError} = await supabase.from('messages').update(patch).eq('id',target);
    if (updateError) setError(updateError.message);
    else setMessages(rows=>rows.map(row=>row.id===target?{...row,...patch}:row));
    setActionMessage(null);
  }
  async function deleteMessages(ids: string[]) {
    if (!supabase || !ids.length) return;
    const {error: deleteError}=await supabase.from('messages').delete().in('id',ids);
    if(deleteError) setError(deleteError.message);
    else setMessages(rows=>rows.filter(row=>!ids.includes(row.id)));
    setSelectedIds([]); setSelectionMode(false); setActionMessage(null);
  }
  async function forwardMessages(ids: string[]) {
    if (!supabase || !session || !ids.length) return;
    const choices=users.filter(u=>u.id!==session.user.id);
    const targetName=window.prompt(`Forward to which username?\n${choices.map(u=>'@'+u.username).join(', ')}`);
    const target=choices.find(u=>u.username.toLowerCase()===targetName?.replace('@','').trim().toLowerCase());
    if(!target){ if(targetName) setError('Username not found.'); return; }
    const originals=messages.filter(m=>ids.includes(m.id));
    const {error:forwardError}=await supabase.from('messages').insert(originals.map(m=>({sender_id:session.user.id,receiver_id:target.id,body:m.body,forwarded_from:m.id})));
    if(forwardError) setError(forwardError.message);
    setSelectedIds([]); setSelectionMode(false); setActionMessage(null);
  }
  async function saveProfile() {
    if(!supabase || !session || !profile) return;
    const username=editUsername.trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(username)){setError('Username must be 3-24 characters: letters, numbers or underscore.');return;}
    const {data,error:profileError}=await supabase.from('profiles').update({display_name:editName.trim().slice(0,40),username,bio:editBio.slice(0,160),font_style:editFont}).eq('id',session.user.id).select('id,username,display_name,avatar_url,role,is_banned,bio,font_style').single();
    if(profileError) setError(profileError.message);
    else {setProfile(data as Profile);setProfileEditor(false);void loadWorkspace();}
  }
  async function uploadAvatar(file?: File) {
    if(!supabase || !session || !file) return;
    if(!file.type.startsWith('image/')){setError('Please choose an image file.');return;}
    const path=`${session.user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g,'_')}`;
    const {error:uploadError}=await supabase.storage.from('zeno-avatars').upload(path,file,{upsert:true});
    if(uploadError){setError(uploadError.message);return;}
    const {data}=supabase.storage.from('zeno-avatars').getPublicUrl(path);
    const {error:saveError}=await supabase.from('profiles').update({avatar_url:data.publicUrl}).eq('id',session.user.id);
    if(saveError)setError(saveError.message); else {setProfile(p=>p?{...p,avatar_url:data.publicUrl}:p);void loadWorkspace();}
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    else router.replace('/login');
  }

  const filteredUsers = useMemo(() => users.filter(person => {
    const haystack = `${person.display_name} ${person.username}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  }), [users, query]);

  if (loading) return <main className="loading-screen"><img className="logo" src="/zeno-logo.png" alt="ZENO" /><p>Connecting to ZENO…</p></main>;
  if (!session) return <main className="loading-screen"><p>Opening secure sign-in…</p></main>;

  return (
    <main className="app-shell">
      <aside className={`sidebar ${drawer ? 'open' : ''}`}>
        <div className="brand">
          <img className="logo small" src="/zeno-logo.png" alt="ZENO" />
          <div><b>ZENO</b><small>CHATTING HUB</small></div>
          <button className="close mobile-only" onClick={() => setDrawer(false)} aria-label="Close menu"><X/></button>
        </div>
        <p className="eyebrow">WORKSPACE</p>
        {navigation.map(({ label, icon: Icon }) => (
          <button key={label} className={`nav-item ${section === label ? 'active' : ''}`} onClick={() => { setSection(label); setDrawer(false); }}>
            <Icon size={19}/>{label}
          </button>
        ))}
        <div className="sidebar-bottom">
          {(profile?.role === 'owner' || profile?.role === 'admin' || profile?.role === 'moderator') &&
            <Link className="nav-item" href="/admin"><Shield size={19}/>Admin panel</Link>}
          <div className="account-card">
            <button className="avatar avatar-button" onClick={() => {setEditName(profile?.display_name||'');setEditUsername(profile?.username||'');setEditBio(profile?.bio||'');setEditFont(profile?.font_style||'default');setProfileEditor(true);}} title="Edit profile">{profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile"/> : (profile?.display_name || 'Z').slice(0, 1).toUpperCase()}</button>
            <div className="account-copy"><b>{profile?.display_name || 'ZENO User'}</b><small>{session.user.email}</small></div>
            <button className="icon-button" onClick={() => {setEditName(profile?.display_name||'');setEditUsername(profile?.username||'');setEditBio(profile?.bio||'');setEditFont(profile?.font_style||'default');setProfileEditor(true);}} title="Edit profile"><Settings size={17}/></button>
            <button className="icon-button" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={18}/></button>
          </div>
        </div>
      </aside>

      <section className={`people-panel ${mobileChat ? 'hide-mobile' : ''}`}>
        <header className="panel-heading">
          <button className="icon-button mobile-only" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu/></button>
          <div><p className="eyebrow">YOUR SPACE</p><h2>{section}</h2></div>
          <button className="icon-button" onClick={() => setSection('Discover')} title="Discover people" aria-label="Discover people"><Plus/></button>
        </header>
        <label className="search-box"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search people…"/></label>
        <div className="user-list">
          {filteredUsers.map(person => (
            <button key={person.id} className={`person-row ${selected?.id === person.id ? 'chosen' : ''}`} onClick={() => loadMessages(person)}>
              <div className="avatar">{person.avatar_url ? <img src={person.avatar_url} alt=""/> : (person.display_name || person.username || '?').slice(0, 1).toUpperCase()}</div>
              <span className="person-copy"><b>{person.display_name || person.username}</b><small>@{person.username}</small></span>
              <span className="row-chevron">›</span>
            </button>
          ))}
          {filteredUsers.length === 0 && <p className="empty-note">No registered users match this search.</p>}
        </div>
        <p className="privacy-note"><Shield size={13}/> Private messages are protected by Supabase Row Level Security.</p>
      </section>

      <section className={`conversation-panel ${mobileChat ? 'show-mobile' : ''}`}>
        <header className="conversation-heading">
          <button className="icon-button mobile-only" onClick={() => setMobileChat(false)} aria-label="Back to chats"><ArrowLeft/></button>
          {selected ? <>
            <div className="avatar">{selected.avatar_url ? <img src={selected.avatar_url} alt=""/> : (selected.display_name || '?').slice(0, 1).toUpperCase()}</div>
            <div><b>{selected.display_name || selected.username}</b><small>@{selected.username}</small></div>
          </> : <div><b>Welcome to ZENO</b><small>Select a person to start a private conversation</small></div>}
        </header>
        <div className="message-thread">
          {selected ? messages.map(message => (
            <article key={message.id} onPointerDown={()=>startMessageHold(message)} onPointerUp={cancelMessageHold} onPointerLeave={cancelMessageHold} onContextMenu={e=>{e.preventDefault();setActionMessage(message);}} onClick={()=>{if(selectionMode)setSelectedIds(ids=>ids.includes(message.id)?ids.filter(id=>id!==message.id):[...ids,message.id]);}} className={`message-bubble ${message.sender_id === session.user.id ? 'mine' : 'theirs'} ${selectedIds.includes(message.id)?'message-selected':''}`}>
              {message.is_pinned && <small className="message-flag">📌 Pinned</small>}
              <p>{message.body}</p>
              <time dateTime={message.created_at}>{message.edited_at?'edited · ':''}{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
              {(reactions[message.id]||[]).length>0 && <div className="reaction-row">{(reactions[message.id]||[]).map((r,i)=><span key={i}>{r.emoji}</span>)}</div>}
            </article>
          )) : <div className="welcome-state"><div className="welcome-mark">✦</div><h2>Your conversations, your space.</h2><p>Choose a registered user to open a private chat.</p></div>}
          {selected && messages.length === 0 && <p className="empty-thread">No messages in this conversation yet. Send the first one.</p>}
        </div>
        {selectionMode && <div className="selection-toolbar"><b>{selectedIds.length} selected</b><button onClick={()=>void forwardMessages(selectedIds)}><Forward size={16}/> Forward</button><button onClick={()=>void deleteMessages(selectedIds.filter(id=>messages.some(m=>m.id===id && m.sender_id===session.user.id)))}><Trash2 size={16}/> Delete mine</button><button onClick={()=>{setSelectionMode(false);setSelectedIds([]);}}>Cancel</button></div>}
        {selected && <form className="message-composer" onSubmit={sendMessage}>
          <input value={messageText} onChange={event => setMessageText(event.target.value)} placeholder="Write a message…" maxLength={5000} aria-label="Message"/>
          <button className="send-button" disabled={!messageText.trim() || busy} aria-label="Send message"><Send size={18}/></button>
        </form>}
      </section>

      {actionMessage && <div className="modal-backdrop" onClick={()=>setActionMessage(null)}><div className="message-actions" onClick={e=>e.stopPropagation()}>
        <div className="reaction-picker">{['👍','❤️','😂','😮','😢','🙏','🔥','🎉'].map(emoji=><button key={emoji} onClick={()=>void reactToMessage(emoji)}>{emoji}</button>)}</div>
        <div className="action-grid">
          <button onClick={()=>{setMessageText(`↪ ${actionMessage.body.slice(0,100)}\n`);setActionMessage(null);}}><MessageCircle/> Reply</button>
          <button onClick={()=>void forwardMessages([actionMessage.id])}><Forward/> Forward</button>
          <button onClick={()=>{void navigator.clipboard.writeText(actionMessage.body);setActionMessage(null);}}><Copy/> Copy</button>
          {actionMessage.sender_id===session.user.id && <button onClick={()=>void updateMessage({is_starred:!actionMessage.is_starred})}><Star/> {actionMessage.is_starred?'Unstar':'Star'}</button>}
          {actionMessage.sender_id===session.user.id && <button onClick={()=>void updateMessage({is_pinned:!actionMessage.is_pinned})}><Pin/> {actionMessage.is_pinned?'Unpin':'Pin'}</button>}
          {actionMessage.sender_id===session.user.id && <button onClick={()=>{const next=window.prompt('Edit message',actionMessage.body);if(next?.trim())void updateMessage({body:next.trim(),edited_at:new Date().toISOString()});else setActionMessage(null);}}><Pencil/> Edit</button>}
          {actionMessage.sender_id===session.user.id && <button className="danger-action" onClick={()=>void deleteMessages([actionMessage.id])}><Trash2/> Delete</button>}
          <button onClick={()=>{setSelectionMode(true);setSelectedIds([actionMessage.id]);setActionMessage(null);}}><Check/> Select more</button>
        </div>
      </div></div>}
      {profileEditor && <div className="modal-backdrop" onClick={()=>setProfileEditor(false)}><div className="profile-editor" onClick={e=>e.stopPropagation()}><h2>Edit ZENO profile</h2>
        <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void uploadAvatar(e.target.files?.[0])}/></label>
        <label>Display name<input value={editName} onChange={e=>setEditName(e.target.value)} maxLength={40}/></label>
        <label>Username<input value={editUsername} onChange={e=>setEditUsername(e.target.value)} maxLength={24}/></label>
        <label>Bio<input value={editBio} onChange={e=>setEditBio(e.target.value)} maxLength={160}/></label>
        <label>Font style<select value={editFont} onChange={e=>setEditFont(e.target.value)}><option value="default">Default</option><option value="serif">Serif</option><option value="mono">Monospace</option></select></label>
        <div className="modal-buttons"><button onClick={()=>setProfileEditor(false)}>Cancel</button><button className="primary" onClick={()=>void saveProfile()}>Save profile</button></div>
      </div></div>}
      {error && <button className="toast" onClick={() => setError('')} role="alert">{error} <span>×</span></button>}
    </main>
  );
}
