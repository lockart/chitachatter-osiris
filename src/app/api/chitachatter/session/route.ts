import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, sameOrigin, hasSession } from '@/lib/chitachatter/storage-session';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req:NextRequest){return reply({signedIn:hasSession(req)});}
export async function POST(){return reply({error:'Use verified Google sign-in'},403);}
export async function DELETE(req:NextRequest){if(!sameOrigin(req))return reply({error:'Forbidden'},403);const res=reply({ok:true});res.cookies.set(COOKIE,'',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0});return res;}
