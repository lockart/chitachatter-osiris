'use client';
import { useEffect, useState } from 'react';
import { loginStorage, logoutStorage, loadSetting, saveSetting, type StorageKey } from '@/lib/chitachatter/storage-client';

const keys: [StorageKey, string][] = [
  ['dashboard_preferences', 'osiris:style-studio'],
  ['saved_map_areas', 'osiris.aoi.shapes.v1'],
  ['watchlist', 'osiris.markets.watchlist'],
];

export default function CloudSettings() {
  const [panel, setPanel] = useState<'account' | 'ai' | null>(null);
  const [key, setKey] = useState('');
  const [status, setStatus] = useState('Checking session…');
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [aiStatus, setAiStatus] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/chitachatter/session', { cache: 'no-store' })
      .then(r => r.json()).then(d => {
        if (active) { setSignedIn(d.signedIn === true); setStatus(d.signedIn ? 'Connecting cloud sync…' : 'Sign in to enable cloud sync and Free AI'); }
      }).catch(() => { if (active) setStatus('Session check unavailable'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let active = true, syncing = false, initialized = false;
    const previous = new Map<StorageKey, string | null>();
    async function sync() {
      if (!active || syncing) return;
      syncing = true;
      try {
        if (!initialized) {
          // Fetch all categories before changing local data; never upload when a restore fails.
          const initial = await Promise.all(keys.map(async ([id, local]) => ({ id, local, cloud: await loadSetting(id) })));
          if (!active) return;
          let reload = false;
          for (const { id, local, cloud } of initial) {
            const raw = localStorage.getItem(local);
            if (cloud !== null) {
              const restored = JSON.stringify(cloud);
              if (raw !== restored) { localStorage.setItem(local, restored); reload = true; }
              previous.set(id, restored);
            } else if (raw !== null) {
              await saveSetting(id, JSON.parse(raw));
              if (!active) return;
              previous.set(id, raw);
            } else previous.set(id, null);
          }
          initialized = true;
          if (reload && active) { window.location.reload(); return; }
        }
        for (const [id, local] of keys) {
          if (!active) return;
          const raw = localStorage.getItem(local);
          if (raw !== null && raw !== previous.get(id)) {
            await saveSetting(id, JSON.parse(raw));
            previous.set(id, raw);
          }
        }
        if (active) setStatus('Cloud sync active');
      } catch (e) {
        if (!active) return;
        const message = e instanceof Error ? e.message : 'Cloud sync unavailable';
        if (message.includes('(401)')) { setSignedIn(false); setStatus('Session expired — sign in again'); }
        else setStatus('Cloud sync retrying — ' + message);
      } finally { syncing = false; }
    }
    void sync();
    const timer = window.setInterval(() => void sync(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [signedIn]);

  async function signIn() {
    setBusy(true);
    try { await loginStorage(key); setKey(''); setSignedIn(true); setStatus('Connecting cloud sync…'); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Sign-in failed'); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true);
    try { await logoutStorage(); setSignedIn(false); setStatus('Signed out'); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Sign-out failed'); }
    finally { setBusy(false); }
  }
  async function ask() {
    setAsking(true); setAnswer(''); setAiStatus('');
    try {
      const response = await fetch('/api/chitachatter/gateway', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({mode:'free', prompt}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'AI unavailable');
      setAnswer(data.text); setAiStatus('Free AI: ' + data.provider);
    } catch (e) { setAiStatus(e instanceof Error ? e.message : 'AI unavailable'); }
    finally { setAsking(false); }
  }
  return <div className="fixed top-20 right-3 z-[10000] text-xs font-mono pointer-events-auto">
    <div className="flex gap-2 justify-end">
      <button className="rounded border border-cyan-700 bg-slate-950 text-cyan-200 px-3 py-2" onClick={() => setPanel(v => v === 'account' ? null : 'account')}>{signedIn ? 'CLOUD SYNC' : 'SIGN IN'}</button>
      <button className="rounded border border-cyan-700 bg-slate-950 text-cyan-200 px-3 py-2" onClick={() => setPanel(v => v === 'ai' ? null : 'ai')}>CHITACHATTER AI</button>
    </div>
    {panel === 'account' && <section className="mt-2 ml-auto w-72 max-w-[90vw] rounded border border-cyan-700 bg-slate-950 text-white p-3 space-y-3 max-h-[calc(100dvh-7rem)] overflow-y-auto">
      <p>Dashboard preferences, saved map areas and watchlist sync automatically when signed in.</p>
      <p role="status" aria-live="polite" className="rounded border border-cyan-700 p-2 text-cyan-200">{busy ? 'Working…' : status}</p>
      {signedIn ? <button disabled={busy} className="border rounded px-2 py-1" onClick={() => void signOut()}>Sign out</button> :
      <form onSubmit={e => { e.preventDefault(); void signIn(); }} className="space-y-2">
        <input aria-label="Cloud access key" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} className="w-full border rounded bg-slate-900 p-2" placeholder="Cloud access key" />
        <button disabled={busy || !key} type="submit" className="border rounded px-2 py-1">Sign in</button>
      </form>}
    </section>}
    {panel === 'ai' && <section className="mt-2 ml-auto w-80 max-w-[90vw] rounded border border-cyan-700 bg-slate-950 text-white p-3 space-y-3 max-h-[calc(100dvh-7rem)] overflow-y-auto">
      <div>ChitaChatter AI — Free mode</div>
      {!signedIn ? <button className="border rounded px-2 py-1" onClick={() => setPanel('account')}>Sign in to use AI</button> : <form className="space-y-2" onSubmit={e => { e.preventDefault(); void ask(); }}>
        <textarea aria-label="AI question" value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={12000} className="w-full border rounded bg-slate-900 p-2" placeholder="Ask a question" />
        <button disabled={asking || !prompt.trim()} className="border rounded px-2 py-1" type="submit">{asking ? 'Asking…' : 'Ask AI'}</button>
        {aiStatus && <p role="status" className="text-cyan-200">{aiStatus}</p>}
        {answer && <pre className="whitespace-pre-wrap break-words max-h-60 overflow-auto">{answer}</pre>}
      </form>}
    </section>}
  </div>;
}
