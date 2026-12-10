import { NextRequest, NextResponse } from 'next/server';
import { hasSession, sameOrigin } from '@/lib/chitachatter/storage-session';

export const runtime = 'nodejs';
export const maxDuration = 90;
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (!hasSession(req) || !sameOrigin(req)) return reply({ error: 'Unauthorized' }, 401);
  const token = process.env.OSIRIS_AGENCY_GATEWAY_TOKEN;
  if (!token || token.length < 32) return reply({ error: 'Gateway not configured' }, 503);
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
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'free', prompt: body.prompt, maxTokens: 1000 }),
      signal: AbortSignal.timeout(80000)
    });
    if (!result.ok) return reply({ error: 'Free AI unavailable', upstreamStatus: result.status }, 503);
    const data = await result.json();
    if (typeof data?.text !== 'string' || !data.text.trim()) return reply({ error: 'Empty gateway response' }, 502);
    return reply({ text: data.text, provider: typeof data.provider === 'string' ? data.provider : 'unknown', mode: 'free' });
  } catch { return reply({ error: 'Free AI unavailable. No paid fallback.' }, 503); }
}
