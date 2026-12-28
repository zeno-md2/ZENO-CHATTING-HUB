 'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { supabase, getSupabaseConfigError } from '../../lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/');
    });
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError(getSupabaseConfigError() || 'Supabase is unavailable.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (authError) {
      setError(authError.message);
      setBusy(false);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  async function resetPassword() {
    if (!supabase) {
      setError(getSupabaseConfigError() || 'Supabase is unavailable.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetError) setError(resetError.message);
    else setNotice('If an account exists for this email, a password-reset link has been sent.');
    setBusy(false);
  }

  return (
    <main className="auth-wrap">
      <Link className="auth-back" href="/"><ArrowLeft size={16} /> Back to hub</Link>
      <section className="auth-card">
        <img className="logo auth-logo" src="/zeno-logo.png" alt="ZENO emblem" />
        <p className="eyebrow center">CHAT · CONNECT · SHARE</p>
        <h1>Welcome back</h1>
        <p className="auth-subtitle">Sign in to continue to ZENO.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field-label">Email address</label>
          <div className="field"><Mail size={17}/><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></div>
          <label className="field-label">Password</label>
          <div className="field"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" required minLength={6}/><button className="field-action" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
          <button className="text-action forgot" type="button" onClick={resetPassword} disabled={busy}>Forgot password?</button>
          <button className="primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
        {!supabase && <p className="error">{getSupabaseConfigError()}</p>}
        <p className="auth-switch">New to ZENO? <Link href="/signup">Create an account</Link></p>
      </section>
    </main>
  );
}
