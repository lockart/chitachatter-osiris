'use client';
import { useState } from 'react';
import { loginStorage, logoutStorage, loadSetting, saveSetting, type StorageKey } from '@/lib/chitachatter/storage-client';

const keys: [StorageKey, string, string][] = [
  ['dashboard_preferences', 'osiris:style-studio', 'Dashboard style'],
  ['saved_map_areas', 'osiris.aoi.shapes.v1', 'Saved map areas'],
  ['watchlist', 'osiris.markets.watchlist', 'Market watchlist'],
];

export default function CloudSettings() {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  async function run(fn: () => Promise<void>) {
    setBusy(true); setStatus('');
    try { await fn(); } catch (e) { setStatus(e instanceof Error ? e.message : 'Cloud storage unavailable'); }
    finally { setBusy(false); }
  }
  return <div className="fixed top-20 right-3 z-[10000] text-xs font-mono pointer-events-auto">
    <button className="rounded border border-cyan-700 bg-slate-950 text-cyan-200 px-3 py-2" onClick={() => setOpen(v => !v)}>CLOUD SETTINGS</button>
    {open && <section className="mt-2 w-72 max-w-[90vw] rounded border border-cyan-700 bg-slate-950 text-white p-3 space-y-3 max-h-[calc(100dvh-7rem)] overflow-y-auto">
      <p>Private cloud storage. Save or restore each category explicitly.</p>
      <p role="status" aria-live="polite" className="rounded border border-cyan-700 p-2 text-cyan-200">{busy ? 'Working…' : status || (signedIn ? 'Signed in' : 'Not signed in')}</p>
      <form onSubmit={e => { e.preventDefault(); void run(async () => { await loginStorage(key); setKey(''); setSignedIn(true); setStatus('Signed in'); }); }} className="space-y-2">
        <input aria-label="Cloud access key" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} className="w-full border rounded bg-slate-900 p-2" placeholder="Cloud access key" />
        <button disabled={busy || !key} type="submit" className="border rounded px-2 py-1">Sign in</button>
        <button disabled={busy} type="button" className="border rounded px-2 py-1 ml-2" onClick={() => void run(async () => { await logoutStorage(); setSignedIn(false); setStatus('Signed out'); })}>Sign out</button>
      </form>
      {keys.map(([id, local, label]) => <div key={id} className="border-t border-slate-700 pt-2">
        <div>{label}</div>
        <button disabled={busy} className="border rounded px-2 py-1 mt-1" onClick={() => void run(async () => {
          const raw = localStorage.getItem(local);
          if (raw === null) throw new Error('No local settings to save');
          await saveSetting(id, JSON.parse(raw)); setStatus(label + ' saved');
        })}>Save</button>
        <button disabled={busy} className="border rounded px-2 py-1 ml-2" onClick={() => {
          if (!window.confirm('Replace local ' + label.toLowerCase() + ' with cloud settings and reload?')) return;
          void run(async () => {
            const data = await loadSetting(id);
            if (data === null) throw new Error('No saved cloud settings');
            localStorage.setItem(local, JSON.stringify(data)); window.location.reload();
          });
        }}>Restore</button>
      </div>)}
      <form className="border-t border-slate-700 pt-2 space-y-2" onSubmit={e => { e.preventDefault(); setAnswer(''); void run(async () => {
        const response = await fetch('/api/chitachatter/gateway', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({mode:'free', prompt}) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'AI unavailable');
        setAnswer(data.text); setStatus('Free AI: ' + data.provider);
      }); }}>
        <div>ChitaChatter AI — Free mode</div>
        <textarea aria-label="AI question" value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={12000} className="w-full border rounded bg-slate-900 p-2" placeholder="Ask a question" />
        <button disabled={busy || !prompt.trim()} className="border rounded px-2 py-1" type="submit">Ask AI</button>
        {answer && <pre className="whitespace-pre-wrap break-words max-h-48 overflow-auto">{answer}</pre>}
      </form>
    </section>}
  </div>;
}
