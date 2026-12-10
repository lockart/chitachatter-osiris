import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { COOKIE, issueVerifiedSession, allowedEmail } from '@/lib/chitachatter/storage-session';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const ORIGIN='https://osiris.chitachatter.com';
const REDIRECT=ORIGIN+'/api/chitachatter/google/callback';
const FLOW='__Host-osiris-google-flow';
function error(code:string){const res=NextResponse.redirect(ORIGIN+'/login?error='+code);res.cookies.delete(FLOW);res.headers.set('Cache-Control','no-store');return res;}
export async function GET(req:NextRequest,{params}:{params:Promise<{action:string}>}){
  const {action}=await params;
  const id=process.env.OSIRIS_GOOGLE_CLIENT_ID, secret=process.env.OSIRIS_GOOGLE_CLIENT_SECRET;
  if(!id||!secret)return error('configuration');
  if(action==='start'){
    const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({client_id:id,redirect_uri:REDIRECT,response_type:'code',scope:'openid email',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}).toString();
    const res=NextResponse.redirect(url);res.cookies.set(FLOW,state+'.'+verifier,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:600});res.headers.set('Cache-Control','no-store');return res;
  }
  if(action!=='callback')return error('invalid');
  const raw=req.cookies.get(FLOW)?.value||'', [state,verifier]=raw.split('.');
  const actual=req.nextUrl.searchParams.get('state')||'',code=req.nextUrl.searchParams.get('code');
  if(!state||!verifier||!code||actual.length!==state.length||!timingSafeEqual(Buffer.from(actual),Buffer.from(state)))return error('invalid');
  try{
    const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:id,client_secret:secret,code,code_verifier:verifier,redirect_uri:REDIRECT,grant_type:'authorization_code'}),signal:AbortSignal.timeout(10000),cache:'no-store'});
    if(!token.ok)return error('google');
    const t=await token.json();
    if(typeof t.access_token!=='string')return error('google');
    const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(10000),cache:'no-store'});
    if(!profile.ok)return error('google');
    const u=await profile.json();
    if(u.email_verified!==true||typeof u.email!=='string'||!allowedEmail(u.email))return error('denied');
    const session=issueVerifiedSession(u.email);if(!session)return error('configuration');
    const res=NextResponse.redirect(ORIGIN+'/');res.cookies.set(COOKIE,session.value,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:session.maxAge});res.cookies.delete(FLOW);res.headers.set('Cache-Control','no-store');return res;
  }catch{return error('google');}
}
