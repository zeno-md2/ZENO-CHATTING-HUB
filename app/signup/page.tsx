 'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { supabase, getSupabaseConfigError } from '../../lib/supabase';

export default function SignupPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError(getSupabaseConfigError() || 'Supabase is unavailable.');
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setError('Username must be 3–24 characters and use only letters, numbers, or underscores.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const { data, error: signupError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          username: cleanUsername,
          display_name: displayName.trim() || cleanUsername,
        },
        emailRedirectTo: `${window.location.origin}/`,
      },
    });
    if (signupError) {
      setError(signupError.message);
      setBusy(false);
      return;
    }
    if (data.session) {
      router.replace('/');
      router.refresh();
    } else {
      setNotice('Account created. Check your email to confirm your address, then sign in.');
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <Link className="auth-back" href="/"><ArrowLeft size={16}/> Back to hub</Link>
      <section className="auth-card">
        <img className="logo auth-logo" src="/zeno-logo.png" alt="ZENO emblem" />
        <p className="eyebrow center">YOUR SPACE STARTS HERE</p>
        <h1>Create account</h1>
        <p className="auth-subtitle">Join ZENO and start a real conversation.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field-label">Username</label>
          <div className="field"><UserRound size={17}/><input value={username} onChange={e => setUsername(e.target.value)} placeholder="your_username" autoComplete="username" minLength={3} maxLength={24} required /></div>
          <p className="field-hint">3–24 characters. Letters, numbers and underscores.</p>
          <label className="field-label">Display name <span>(optional)</span></label>
          <div className="field"><UserRound size={17}/><input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="How people see you" maxLength={40}/></div>
          <label className="field-label">Email address</label>
          <div className="field"><Mail size={17}/><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div>
          <label className="field-label">Password</label>
          <div className="field"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required/><button className="field-action" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
          <button className="primary auth-submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
        {!supabase && <p className="error">{getSupabaseConfigError()}</p>}
        <p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
