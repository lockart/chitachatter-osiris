import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

export const COOKIE = '__Host-osiris-storage';
const TTL = 8 * 60 * 60;
function equal(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function secret() {
  const key = process.env.OSIRIS_BROWSER_ACCESS_KEY;
  return key && key.length >= 32 ? key : null;
}
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  return !!origin && origin === req.nextUrl.origin;
}
export function issueSession(accessKey: string) {
  const key = secret();
  if (!key || !equal(key, accessKey)) return null;
  const expiry = String(Math.floor(Date.now() / 1000) + TTL);
  const signature = createHmac('sha256', key).update('osiris-storage-v1:' + expiry).digest('hex');
  return { value: expiry + '.' + signature, maxAge: TTL };
}
export function hasSession(req: NextRequest) {
  const key = secret();
  const raw = req.cookies.get(COOKIE)?.value;
  if (!key || !raw || !/^\d{10}\.\w{64}$/.test(raw)) return false;
  const [expiry, signature] = raw.split('.');
  const now = Math.floor(Date.now() / 1000);
  if (Number(expiry) <= now || Number(expiry) > now + TTL) return false;
  return equal(signature, createHmac('sha256', key).update('osiris-storage-v1:' + expiry).digest('hex'));
}
