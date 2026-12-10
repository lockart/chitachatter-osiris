import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, issueSession, sameOrigin, hasSession } from '@/lib/chitachatter/storage-session';

export const runtime = 'nodejs';
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: 'Forbidden' }, 403);
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 2048) return reply({ error: 'Invalid request' }, 400);
    const body = JSON.parse(raw);
    const session = typeof body?.accessKey === 'string' && issueSession(body.accessKey);
    if (!session) return reply({ error: 'Unauthorized' }, 401);
    const res = reply({ ok: true });
    res.cookies.set(COOKIE, session.value, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: session.maxAge });
    return res;
  } catch { return reply({ error: 'Invalid request' }, 400); }
}
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: 'Forbidden' }, 403);
  const res = reply({ ok: true });
  res.cookies.set(COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 });
  return res;
}

export async function GET(req: NextRequest) { return reply({ signedIn: hasSession(req) }); }
