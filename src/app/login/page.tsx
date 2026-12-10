export const metadata={title:'OSIRIS | Sign in',robots:{index:false,follow:false}};
export default async function Login({searchParams}:{searchParams:Promise<{error?:string}>}){
const {error}=await searchParams;
return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#06060c',color:'#e8e8e8'}}><section style={{maxWidth:420,padding:32,border:'1px solid #48505a',borderRadius:12,textAlign:'center'}}><h1 style={{fontSize:28,color:'#D4AF37'}}>OSIRIS</h1><p style={{margin:'18px 0'}}>Private access. Sign in with your authorized Google account.</p>{error&&<p role="alert" style={{color:'#fca5a5',marginBottom:16}}>{error==='denied'?'This account is not authorized.':error==='configuration'?'Sign-in is not configured yet.':'Sign-in failed. Please try again.'}</p>}<a href="/api/chitachatter/google/start" style={{display:'block',background:'#fff',color:'#111',padding:12,borderRadius:6,fontWeight:600}}>Continue with Google</a></section></main>;
}
