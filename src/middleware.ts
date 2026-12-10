import { NextRequest, NextResponse } from 'next/server';
const COOKIE='__Host-osiris-storage';
async function verified(req:NextRequest){
  const key=process.env.OSIRIS_BROWSER_ACCESS_KEY,raw=req.cookies.get(COOKIE)?.value;
  if(!key||key.length<32||!raw||!/^\d{10}\.[A-Za-z0-9_-]{1,340}\.[a-f0-9]{64}$/.test(raw))return false;
  try{
    const [expiry,encoded,sig]=raw.split('.'),now=Math.floor(Date.now()/1000);
    if(Number(expiry)<=now||Number(expiry)>now+28800)return false;
    const email=atob(encoded.replace(/-/g,'+').replace(/_/g,'/')).toLowerCase();
    if(!(process.env.OSIRIS_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).includes(email))return false;
    const encoder=new TextEncoder(),cryptoKey=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('HMAC',cryptoKey,Uint8Array.from(sig.match(/../g)!,x=>parseInt(x,16)),encoder.encode('osiris-email-v1:'+expiry+'.'+encoded));
  }catch{return false;}
}
const roadRegions=new Set('us-east us-west utah oregon nevada idaho texas us-central michigan indiana iowa louisiana florida georgia southcarolina northcarolina delaware virginia arizona maryland alaska minnesota colorado nebraska kansas new-england new-york new-jersey pennsylvania connecticut missouri austin alabama south-dakota montana lexington mississippi west-virginia wisconsin ohio new-mexico arlington seattle king-county north-dakota lawrence beaufort'.split(' '));
export async function middleware(req:NextRequest){
  const path=req.nextUrl.pathname;
  if(path==='/login'||path==='/api/chitachatter/google/start'||path==='/api/chitachatter/google/callback')return NextResponse.next();
  // Keep the existing public-road catalogue and its public media routes usable by Navigation.
  if(req.method==='GET'&&path==='/api/cctv'){
    const region=req.nextUrl.searchParams.get('region');
    if(region && region.split(',').every(r=>roadRegions.has(r)) && !req.nextUrl.searchParams.has('bbox'))return NextResponse.next();
  }
  if(req.method==='GET'&&(/^\/api\/cctv\/(?:stream|proxy)$/.test(path)||path==='/api/cctv/texas/snapshot'))return NextResponse.next();
  if(await verified(req))return NextResponse.next();
  if(path.startsWith('/api/'))return NextResponse.json({error:'Sign-in required'},{status:401,headers:{'Cache-Control':'no-store'}});
  const res=NextResponse.redirect(new URL('/login',req.url));res.headers.set('Cache-Control','no-store');return res;
}
export const config={matcher:['/((?!_next/static|_next/image|vendor|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mjs|js|css|json|pbf|mvt|woff|woff2|ico|txt)$).*)']};
