 'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Bell, Compass, LogOut, Menu, MessageCircle, Search, Send,
  Settings, Shield, Users, X, Plus, Smile,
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
};
type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  created_at: string;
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
      supabase.from('profiles').select('id,username,display_name,avatar_url,role,is_banned').eq('id', session.user.id).single(),
      supabase.from('profiles').select('id,username,display_name,avatar_url,role,is_banned').neq('id', session.user.id).eq('is_banned', false).order('display_name'),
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
      .select('id,sender_id,receiver_id,body,created_at')
      .or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${person.id}),and(sender_id.eq.${person.id},receiver_id.eq.${session.user.id})`)
      .order('created_at', { ascending: true })
      .limit(200);
    if (queryError) setError(queryError.message);
    else setMessages((data || []) as Message[]);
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
    }).select('id,sender_id,receiver_id,body,created_at').single();
    if (sendError) setError(sendError.message);
    else if (data) {
      setMessages(current => current.some(item => item.id === data.id) ? current : [...current, data as Message]);
      setMessageText('');
    }
    setBusy(false);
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
            <div className="avatar">{(profile?.display_name || 'Z').slice(0, 1).toUpperCase()}</div>
            <div className="account-copy"><b>{profile?.display_name || 'ZENO User'}</b><small>{session.user.email}</small></div>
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
              <div className="avatar">{(person.display_name || person.username || '?').slice(0, 1).toUpperCase()}</div>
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
            <div className="avatar">{(selected.display_name || '?').slice(0, 1).toUpperCase()}</div>
            <div><b>{selected.display_name || selected.username}</b><small>@{selected.username}</small></div>
          </> : <div><b>Welcome to ZENO</b><small>Select a person to start a private conversation</small></div>}
        </header>
        <div className="message-thread">
          {selected ? messages.map(message => (
            <article key={message.id} className={`message-bubble ${message.sender_id === session.user.id ? 'mine' : 'theirs'}`}>
              <p>{message.body}</p>
              <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
            </article>
          )) : <div className="welcome-state"><div className="welcome-mark">✦</div><h2>Your conversations, your space.</h2><p>Choose a registered user to open a private chat.</p></div>}
          {selected && messages.length === 0 && <p className="empty-thread">No messages in this conversation yet. Send the first one.</p>}
        </div>
        {selected && <form className="message-composer" onSubmit={sendMessage}>
          <input value={messageText} onChange={event => setMessageText(event.target.value)} placeholder="Write a message…" maxLength={5000} aria-label="Message"/>
          <button className="send-button" disabled={!messageText.trim() || busy} aria-label="Send message"><Send size={18}/></button>
        </form>}
      </section>

      {error && <button className="toast" onClick={() => setError('')} role="alert">{error} <span>×</span></button>}
    </main>
  );
}
