import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { hasSession, sameOrigin } from '@/lib/chitachatter/storage-session';
import { hasSession, sameOrigin } from '@/lib/chitachatter/storage-session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const allowed = new Set(['dashboard_preferences', 'saved_map_areas', 'watchlist']);
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Server-to-server only. Never expose this token in browser code.
// A future authenticated UI must use a separate session-aware adapter.
function authorized(req: NextRequest): boolean {
  const token = process.env.OSIRIS_STORAGE_TOKEN;
  if (!token || token.length < 32) return false;
  const actual = Buffer.from(req.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function query(sql: string, params: string[]) {
  const connection = process.env.OSIRIS_DATABASE_URL;
  if (!connection) throw new Error('Storage unavailable');
  const url = new URL(connection);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech')) throw new Error('Storage unavailable');
  const endpoint = 'https://api.' + url.hostname.split('.').slice(1).join('.') + '/sql';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': connection, 'Neon-Raw-Text-Output': 'false', 'Neon-Array-Mode': 'false' },
    body: JSON.stringify({ query: sql, params }),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Storage unavailable');
  return (await res.json()).rows;
}

const owner = 'chitachatter-owner';

export async function GET(req: NextRequest) {
  if (!authorized(req) && !hasSession(req)) return reply({ error: 'Unauthorized' }, 401);
  const key = req.nextUrl.searchParams.get('key') || '';
  if (!allowed.has(key)) return reply({ error: 'Invalid key' }, 400);
  try {
    const rows = await query('SELECT setting_value, updated_at FROM osiris.user_settings WHERE user_id = $1 AND setting_key = $2', [owner, key]);
    return reply({ setting: rows[0] ?? null });
  } catch { return reply({ error: 'Storage unavailable' }, 503); }
}

export async function PUT(req: NextRequest) {
  if (!authorized(req) && !(hasSession(req) && sameOrigin(req))) return reply({ error: 'Unauthorized' }, 401);
  let body: { key?: unknown; value?: unknown };
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 65536) return reply({ error: 'Payload too large' }, 413);
    body = JSON.parse(raw);
  } catch { return reply({ error: 'Invalid JSON' }, 400); }
  if (!body || typeof body.key !== 'string' || !allowed.has(body.key) || body.value === undefined) return reply({ error: 'Invalid setting' }, 400);
  try {
    await query('INSERT INTO osiris.user_settings (user_id, setting_key, setting_value) VALUES ($1, $2, $3::jsonb) ON CONFLICT (user_id, setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = now()', [owner, body.key, JSON.stringify(body.value)]);
    return reply({ ok: true });
  } catch { return reply({ error: 'Storage unavailable' }, 503); }
}
