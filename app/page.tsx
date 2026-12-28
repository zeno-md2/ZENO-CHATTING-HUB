"use client";

import { useMemo, useState } from "react";
import { Bell, Search, Settings, Users, MessageCircle, Shield, Moon, Paperclip, Smile, Send, MoreHorizontal, Phone, Video, Crown, Compass, Plus, CheckCheck } from "lucide-react";

const chats = [
  { name: "Nobita Here 👑", msg: "Okay bro 👍", time: "11:42", unread: 5, avatar: "N", online: true },
  { name: "ZENO Squad", msg: "Haha 😂", time: "11:40", unread: 2, avatar: "Z", online: true },
  { name: "Ayesha ♡", msg: "See you soon 💕", time: "11:38", unread: 0, avatar: "A", online: true },
  { name: "Gaming Zone", msg: "Game tonight?", time: "11:35", unread: 1, avatar: "G", online: true },
  { name: "Tech World", msg: "New update!", time: "Yesterday", unread: 0, avatar: "T", online: false },
  { name: "Family Group", msg: "Allah Hafiz ❤️", time: "Dec 26", unread: 0, avatar: "F", online: false },
];

export default function Home() {
  const [active, setActive] = useState(chats[0]);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [sent, setSent] = useState<string[]>([]);
  const filtered = useMemo(() => chats.filter(c => c.name.toLowerCase().includes(search.toLowerCase())), [search]);
  const send = () => { if (message.trim()) { setSent([...sent, message.trim()]); setMessage(""); } };
  return <main className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <section className="workspace">
      <aside className="rail">
        <div className="brand"><div className="brand-mark">Z</div><b>ZENO</b><span>CHATTING HUB</span><small>Chat · Connect · Share</small></div>
        <nav className="nav"><a className="nav-item selected"><MessageCircle size={19}/>Chats <i>12</i></a><a className="nav-item"><Users size={19}/>Contacts</a><a className="nav-item"><Compass size={19}/>Discover</a><a className="nav-item"><Settings size={19}/>Settings</a><a className="nav-item"><Bell size={19}/>Notifications <i>3</i></a></nav>
        <div className="connect-card"><Crown size={23}/><b>Stay connected</b><span>Good conversations start here.</span><div className="card-orbit">Z</div></div>
        <div className="self"><div className="avatar">Z<span/></div><div><b>Zeno User</b><small><em/> Online</small></div><MoreHorizontal size={20}/></div>
      </aside>
      <section className="chat-list"><div className="list-head"><div><span className="eyebrow">YOUR SPACE</span><h2>Messages</h2></div><button className="round"><Plus size={18}/></button></div>
        <label className="search"><Search size={17}/><input placeholder="Search conversations" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <div className="filter-row"><span>All chats</span><span>Unread</span><span>Groups</span></div>
        <div className="chats">{filtered.map(c=><button key={c.name} onClick={()=>setActive(c)} className={`chat-row ${active.name===c.name?"active":""}`}><div className={`avatar avatar-${c.avatar}`}>{c.avatar}{c.online&&<span/>}</div><div className="chat-meta"><b>{c.name}</b><small>{c.msg}</small></div><div className="chat-time"><small>{c.time}</small>{c.unread>0&&<i>{c.unread}</i>}</div></button>)}</div>
        <div className="list-footer"><span className="pulse"/> You're all caught up</div>
      </section>
      <section className="conversation"><header className="conversation-head"><div className="avatar avatar-N">{active.avatar}{active.online&&<span/>}</div><div className="person"><b>{active.name}</b><small><em/> {active.online?"Active now":"Last seen recently"}</small></div><div className="head-actions"><button className="round"><Phone size={17}/></button><button className="round"><Video size={18}/></button><button className="round"><MoreHorizontal size={19}/></button></div></header>
        <div className="messages"><div className="date-chip">TODAY</div><div className="bubble incoming">Hey bro! 👋 <small>11:36</small></div><div className="bubble outgoing">Hello! How are you? 😊 <small>11:37 <CheckCheck size={13}/></small></div><div className="bubble incoming">I'm good bro 😎<br/>Wbu? <small>11:38</small></div><div className="bubble outgoing">I'm also good ❤️ <small>11:39 <CheckCheck size={13}/></small></div><div className="bubble incoming">Great! Let's chat more later 😁 <small>11:41</small></div>{sent.map((s,i)=><div className="bubble outgoing" key={i}>{s}<small>Now <CheckCheck size={13}/></small></div>)}<div className="sticker">✦</div></div>
        {showEmoji&&<div className="emoji-pop"><div className="emoji-title">Quick reactions <span>iOS emoji</span></div><div className="emoji-grid">{["😀","🥹","😂","😍","🥰","😎","😭","🔥","❤️","💙","✨","🙏","🤝","👀","🎉","👍"].map(e=><button key={e} onClick={()=>setMessage(m=>m+e)}>{e}</button>)}</div></div>}
        <div className="composer"><button className="icon-btn"><Paperclip size={19}/></button><input value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Write a message..."/><button className="icon-btn" onClick={()=>setShowEmoji(!showEmoji)}><Smile size={20}/></button><button className="send" onClick={send}><Send size={18}/></button></div>
      </section>
      <aside className="profile"><div className="profile-top"><span className="eyebrow">CONTACT DETAILS</span><MoreHorizontal size={20}/></div><div className="profile-avatar">N<span/></div><h2>{active.name}</h2><p className="online"><em/> {active.online?"Online":"Offline"}</p><p className="bio">A good place for good conversations. ✨</p><div className="stats"><div><b>12</b><small>Chats</small></div><div><b>05</b><small>Groups</small></div><div><b>1.2K</b><small>Friends</small></div></div><div className="profile-section"><b>About</b><p>Welcome to the ZENO community 💙</p></div><div className="profile-section"><b>Quick settings</b><div className="setting-line"><Moon size={17}/> Appearance <span>Dark</span></div><div className="setting-line"><Shield size={17}/> Privacy <span>›</span></div></div><a className="admin-link" href="/admin"><Shield size={16}/> Admin panel preview <span>↗</span></a><div className="signature">ZENO <small>CHAT · CONNECT · SHARE</small></div></aside>
    </section>
    <footer className="mobile-note">ZENO CHATTING HUB <span>Designed to connect.</span></footer>
  </main>;
}
