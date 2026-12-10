import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
export const COOKIE = '__Host-osiris-storage';
const TTL = 8 * 60 * 60;
function secret() { const key = process.env.OSIRIS_BROWSER_ACCESS_KEY; return key && key.length >= 32 ? key : null; }
export function allowedEmail(email: string) { return (process.env.OSIRIS_ALLOWED_EMAILS || '').split(',').map(x=>x.trim().toLowerCase()).includes(email.trim().toLowerCase()); }
export function sameOrigin(req: NextRequest) { return req.headers.get('origin') === req.nextUrl.origin; }
export function issueVerifiedSession(email: string) {
  const key=secret(); email=email.trim().toLowerCase();
  if (!key || !allowedEmail(email)) return null;
  const expiry=String(Math.floor(Date.now()/1000)+TTL);
  const payload=expiry+'.'+Buffer.from(email).toString('base64url');
  return {value:payload+'.'+createHmac('sha256',key).update('osiris-email-v1:'+payload).digest('hex'),maxAge:TTL};
}
export function hasSession(req: NextRequest) {
  const key=secret(), raw=req.cookies.get(COOKIE)?.value;
  if(!key || !raw || !/^\d{10}\.[A-Za-z0-9_-]{1,340}\.[a-f0-9]{64}$/.test(raw)) return false;
  const [expiry, encoded, signature]=raw.split('.');
  const now=Math.floor(Date.now()/1000);
  if(Number(expiry)<=now || Number(expiry)>now+TTL) return false;
  if(!allowedEmail(Buffer.from(encoded,'base64url').toString('utf8'))) return false;
  return timingSafeEqual(Buffer.from(signature,'hex'),createHmac('sha256',key).update('osiris-email-v1:'+expiry+'.'+encoded).digest());
}
