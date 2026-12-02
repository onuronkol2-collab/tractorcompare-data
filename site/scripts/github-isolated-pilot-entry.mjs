// Staged beside the verified prebundled Worker, not imported in production.
import worker from "./bundle/index.mjs";
const headers={"X-Robots-Tag":"noindex, nofollow, noarchive","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
function sameToken(a,b){
 if(typeof a!=="string"||typeof b!=="string"||b.length<32||a.length!==b.length)return false;
 let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);return mismatch===0;
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(url.pathname==="/robots.txt")return new Response(request.method==="HEAD"?null:"User-agent: *\nDisallow: /\n",{headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
  if(!["GET","HEAD"].includes(request.method)||!sameToken(request.headers.get("Authorization"),"Bearer "+(env.PILOT_READ_TOKEN??""))||typeof env.PILOT_READ_TOKEN!=="string"||env.PILOT_READ_TOKEN.length<32)return new Response(null,{status:404,headers});
  // Static assets and the existing read-only Worker routes are accessible
  // only after authentication; never forward the pilot credential upstream.
  const h=new Headers(request.headers);h.delete("authorization");h.delete("cookie");
  const clean=new Request(request,{headers:h});
  const response=await worker.fetch(clean,env,ctx);
  const resultHeaders=new Headers(response.headers);
  for(const [k,v] of Object.entries(headers))resultHeaders.set(k,v);
  resultHeaders.delete("set-cookie");
  return new Response(request.method==="HEAD"?null:response.body,{status:response.status,statusText:response.statusText,headers:resultHeaders});
 }
};
