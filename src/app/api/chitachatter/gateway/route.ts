import { NextRequest, NextResponse } from 'next/server';
import { hasSession, sameOrigin } from '@/lib/chitachatter/storage-session';

export const runtime = 'nodejs';
export const maxDuration = 90;
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (!hasSession(req) || !sameOrigin(req)) return reply({ error: 'Unauthorized' }, 401);
  const token = process.env.OSIRIS_AGENCY_GATEWAY_TOKEN;
  const bypass = process.env.OSIRIS_AGENCY_PROTECTION_BYPASS;
  if (!token || token.length < 32 || !bypass) return reply({ error: 'Gateway not configured' }, 503);
  let body;
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 32000) return reply({ error: 'Request too large' }, 413);
    body = JSON.parse(raw);
  } catch { return reply({ error: 'Invalid request' }, 400); }
  if (body?.mode !== undefined && body.mode !== 'free') return reply({ error: 'Paid routing disabled' }, 403);
  if (typeof body?.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 12000) return reply({ error: 'Invalid prompt' }, 400);
  try {
    const result = await fetch('https://ai.chitachatter.com/api/osiris-gateway', {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'x-vercel-protection-bypass': bypass, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'free', prompt: body.prompt, maxTokens: 1000 }),
      signal: AbortSignal.timeout(80000)
    });
    if (!result.ok) {
      const data = await result.json().catch(() => null);
      const failures = Array.isArray(data?.failures) ? data.failures.filter((x: unknown) => typeof x === 'string' && /^(openrouter|groq|gemini|cloudflare): (not configured|HTTP \d{3}|empty response|timeout|network error)$/.test(x)).slice(0,4) : [];
      console.warn('[osiris-ai] gateway HTTP', result.status, failures);
      return reply({ error: 'Free AI unavailable — gateway HTTP ' + result.status + (failures.length ? ': ' + failures.join('; ') : '') + '. No paid fallback.' }, 503);
    }
    const data = await result.json();
    if (typeof data?.text !== 'string' || !data.text.trim()) return reply({ error: 'Empty gateway response' }, 502);
    return reply({ text: data.text, provider: typeof data.provider === 'string' ? data.provider : 'unknown', mode: 'free' });
  } catch (e) { const reason = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'timeout' : 'network or invalid response'; console.warn('[osiris-ai] gateway ' + reason); return reply({ error: 'Free AI unavailable — gateway ' + reason + '. No paid fallback.' }, 503); }
}
