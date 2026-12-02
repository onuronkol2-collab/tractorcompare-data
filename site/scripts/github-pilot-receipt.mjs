// Read-only isolated pilot verification. Never creates a deployment or accepts
// pilot evidence as production authorization. Invoke only during authorized TEST.
import {createHash} from "node:crypto";
import {pilotName,productionAccount,verifyPilotDirectory} from "./github-isolated-pilot.mjs";
import {releasePages} from "./github-build-evidence.mjs";
import {hasReleaseSha} from "../src/lib/release-provenance.mjs";
const need=(ok,msg)=>{if(!ok)throw Error("[pilot receipt] "+msg);};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const sha256=b=>createHash("sha256").update(b).digest("hex");
export function pilotTarget({account,versionId,subdomain,versionUrl}){
 need(typeof account==="string"&&/^[a-f0-9]{32}$/.test(account)&&account!==productionAccount,"not separate account");
 need(typeof versionId==="string"&&uuid.test(versionId),"invalid provider version");
 need(typeof subdomain==="string"&&/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain),"invalid independently confirmed account subdomain");
 const url=new URL(versionUrl);
 const expected=versionId.slice(0,8)+"-"+pilotName+"."+subdomain+".workers.dev";
 need(url.href==="https://"+expected+"/","unexpected version URL, alias or redirect target");
 return {origin:url.origin,api:"https://api.cloudflare.com/client/v4/accounts/"+account+"/workers/scripts/"+pilotName+"/versions/"+versionId};
}
async function boundedBody(res,max){
 const reader=res.body?.getReader();need(reader,"missing response body");
 const chunks=[];let count=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;need(count<=max,"response exceeds budget");chunks.push(Buffer.from(value));}}
 finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,count);
}
const protectedHeaders=r=>/\bnoindex\b/i.test(r.headers.get("x-robots-tag")??"")&&/\bno-store\b/i.test(r.headers.get("cache-control")??"");
const pageRoute=p=>"/"+p.replace(/index\.html$/,"");
export async function verifyIsolatedReceipt(options,{fetcher=fetch}={}){
 const {account,versionId,subdomain,versionUrl,readToken,apiToken,notBefore}=options;
 const target=pilotTarget({account,versionId,subdomain,versionUrl});
 need(typeof readToken==="string"&&readToken.length>=32&&typeof apiToken==="string"&&apiToken.length>=20&&apiToken!==readToken,"separate credentials required");
 const start=Date.parse(notBefore);need(Number.isFinite(start)&&start<=Date.now(),"invalid upload start");
 const proof=await verifyPilotDirectory(options);
 const request=async(url,headers={},method="GET")=>fetcher(url,{method,headers,redirect:"manual",signal:AbortSignal.timeout(15000)});
 const api=await request(target.api,{Authorization:"Bearer "+apiToken});
 need(api.status===200,"provider read failed");
 const envelope=JSON.parse((await boundedBody(api,1024*1024)).toString("utf8")),v=envelope.result;
 need(envelope.success===true&&v?.id===versionId&&v.metadata?.source==="wrangler"&&v.metadata?.hasPreview===true,"provider version not verified");
 const created=Date.parse(v.metadata.created_on);
 need(Number.isFinite(created)&&created>=start&&created<=Date.now()+60000,"provider version timestamp mismatch");
 need(v.resources?.script_runtime?.compatibility_date===proof.config.compatibility_date,"runtime compatibility drift");
 need(Array.isArray(v.resources?.script?.handlers)&&v.resources.script.handlers.includes("fetch"),"missing fetch handler");
 const call=(path,authorized=false,method="GET")=>request(target.origin+path,authorized?{Authorization:"Bearer "+readToken}:{},method);
 for(const path of ["/","/tr/","/sitemap-index.xml"]){
  const denied=await call(path);need(denied.status===404&&protectedHeaders(denied),"anonymous access not denied");await denied.body?.cancel();
 }
 const robots=await call("/robots.txt");need(robots.status===200&&protectedHeaders(robots)&&/Disallow:\s*\//.test((await boundedBody(robots,4096)).toString("utf8")),"pilot robots unsafe");
 const deniedWrite=await call("/tr/",true,"POST");need(deniedWrite.status===404&&protectedHeaders(deniedWrite),"write not denied");await deniedWrite.body?.cancel();
 const byPath=new Map(proof.manifest.staticFiles.map(e=>[e.path,e]));
 const verifyBytes=async(path,url,checkSha=false)=>{
  const e=byPath.get(path);need(e,"missing manifest entry");
  const res=await call(url,true);need(res.status===200&&protectedHeaders(res),"bad preview response");
  const bytes=await boundedBody(res,e.bytes);need(bytes.length===e.bytes&&sha256(bytes)===e.sha256,"served bytes differ from verified artifact");
  if(checkSha)need(hasReleaseSha(bytes.toString("utf8"),options.commit),"served release SHA mismatch");
 };
 for(const path of releasePages)await verifyBytes(path,pageRoute(path),true);
 await verifyBytes("sitemap-index.xml","/sitemap-index.xml");
 // Check representative actual static assets, not synthetic routes. Limit
 // selection and request volume; exact full file inventory was checked locally.
 const samples=proof.manifest.staticFiles.filter(e=>/^_astro\/[a-zA-Z0-9._-]+\.(?:js|css)$/.test(e.path)&&e.bytes<=2*1024*1024).slice(0,4);
 need(samples.length>0,"no representative built assets");
 for(const e of samples)await verifyBytes(e.path,"/"+e.path);
 const alias=await call("/sitemap.xml",true);
 need(alias.status===308&&alias.headers.get("location")===target.origin+"/sitemap-index.xml"&&protectedHeaders(alias),"sitemap alias drift");await alias.body?.cancel();
 return {schema:1,kind:"isolated-version-http-proof",productionEligible:false,account,worker:pilotName,versionId,origin:target.origin,commit:options.commit,runId:options.runId,attempt:options.attempt,manifestSha256:options.manifestSha256,verifiedPages:releasePages.length,verifiedAssets:samples.length,verifiedAt:new Date().toISOString()};
}
