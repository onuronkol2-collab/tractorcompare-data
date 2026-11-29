import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";
import {resolveApprovedPhotoSource} from "../src/lib/tractor-photos.ts";
import {approvedLocalMobileAsset,MOBILE_PILOT_IDS} from "../src/lib/approved-mobile-photo-assets.mjs";

const fileId="valtra-n135-beef7a3c";
const path=(size)=>"/images/tractors/"+fileId+"-"+size+".jpg";
const upstream1920=resolveApprovedPhotoSource(path(1920));
const upstream960=resolveApprovedPhotoSource(path(960));
const jpg=()=>new Response(new Uint8Array([255,216,255,217]),{
  status:200,headers:{"content-type":"image/jpeg"}
});
const env={
  ASSETS:{fetch:async()=>new Response("not found",{status:404})}
};
async function withFetch(fake,fn){
  const old=globalThis.fetch;
  globalThis.fetch=fake;
  try{return await fn()}finally{globalThis.fetch=old;}
}

test("valid approved 1920px Wikimedia image keeps high-quality first choice and caching",async()=>{
  const calls=[];
  await withFetch(async url=>{calls.push(String(url));return jpg();},async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(1920)),env);
    assert.equal(r.status,200);
    assert.equal(r.headers.get("Content-Type"),"image/jpeg");
    assert.equal(r.headers.get("X-TractorVS-Image-Fallback"),null);
    assert.match(r.headers.get("Cache-Control"),/s-maxage=604800/);
  });
  assert.deepEqual(calls,[upstream1920]);
});

test("failed 1920px source falls back only to the same approved 960px file with short cache",async()=>{
  const calls=[];
  await withFetch(async url=>{
    calls.push(String(url));
    if(String(url)===upstream1920)return new Response("temporary upstream error",{status:502});
    if(String(url)===upstream960)return jpg();
    throw Error("Unapproved upstream URL: "+url);
  },async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(1920)),env);
    assert.equal(r.status,200);
    assert.equal(r.headers.get("Content-Type"),"image/jpeg");
    assert.equal(r.headers.get("X-TractorVS-Image-Fallback"),"960");
    assert.match(r.headers.get("Cache-Control"),/s-maxage=1800/);
    assert.equal((await r.arrayBuffer()).byteLength,4);
  });
  assert.deepEqual(calls,[upstream1920,upstream960]);
});

test("wrong 1920px content-type also uses approved 960px source, without serving HTML as JPG",async()=>{
  const calls=[];
  await withFetch(async url=>{
    calls.push(String(url));
    return String(url)===upstream1920
      ? new Response("<html>Not found</html>",{status:200,headers:{"content-type":"text/html"}})
      : jpg();
  },async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(1920)),env);
    assert.equal(r.status,200);
    assert.equal(r.headers.get("X-TractorVS-Image-Fallback"),"960");
  });
  assert.deepEqual(calls,[upstream1920,upstream960]);
});

test("both sources unavailable remains HTTP 502/no-store rather than leaking upstream errors",async()=>{
  await withFetch(async()=>new Response("unavailable",{status:502}),async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(1920)),env);
    assert.equal(r.status,502);
    assert.equal(r.headers.get("Cache-Control"),"no-store");
    assert.doesNotMatch(await r.text(),/upload\.wikimedia\.org/);
  });
});

test("a 960px request does not change resolution or try an unapproved fallback",async()=>{
  const calls=[];
  await withFetch(async url=>{calls.push(String(url));return jpg();},async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(960)),env);
    assert.equal(r.status,200);
    assert.equal(r.headers.get("X-TractorVS-Image-Fallback"),null);
  });
  assert.deepEqual(calls,[upstream960]);
});

test("unknown or modified photo paths do not trigger any external fetch",async()=>{
  const calls=[];
  await withFetch(async url=>{calls.push(String(url));throw Error("unexpected network");},async()=>{
    for(const bad of [
      "/images/tractors/unknown-1920.jpg",
      "/images/tractors/"+fileId+"-1930.jpg",
      "/images/tractors/https:evil-1920.jpg"
    ]){
      const r=await worker.fetch(new Request("https://tractorvs.com"+bad),env);
      assert.equal(r.status,404);
    }
    const badMethod=await worker.fetch(new Request("https://tractorvs.com"+path(1920),{method:"POST"}),env);
    assert.equal(badMethod.status,405);
  });
  assert.deepEqual(calls,[]);
});

test("HEAD response from fallback keeps status and diagnostic header without a body",async()=>{
  await withFetch(async url=>String(url)===upstream1920
    ? new Response("not found",{status:404}):jpg(),async()=>{
    const r=await worker.fetch(new Request("https://tractorvs.com"+path(1920),{method:"HEAD"}),env);
    assert.equal(r.status,200);
    assert.equal(r.headers.get("X-TractorVS-Image-Fallback"),"960");
    assert.equal(await r.text(),"");
  });
});

test("three local 720px JPEG/WebP assets use static ASSETS with correct MIME, never Wikimedia",async()=>{
  const fileId=MOBILE_PILOT_IDS[0];
  const requests=[],outside=[];
  const localEnv={ASSETS:{fetch:async request=>{
    requests.push(new URL(request.url).pathname);
    const data=approvedLocalMobileAsset(new URL(request.url).pathname);
    return new Response(new Uint8Array([255,216,255,217]),
      {status:200,headers:{"Content-Type":data.mime}});
  }}};
  await withFetch(async url=>{outside.push(String(url));throw Error("No upstream permitted");},async()=>{
    for(const extension of ["jpg","webp"]){
      const path="/images/tractors/"+fileId+"-720."+extension;
      const r=await worker.fetch(new Request("https://tractorvs.com"+path),localEnv);
      assert.equal(r.status,200);
      assert.equal(r.headers.get("Content-Type"),extension==="jpg"?"image/jpeg":"image/webp");
      assert.match(r.headers.get("Cache-Control"),/s-maxage=604800/);
      assert.equal(r.headers.get("X-Content-Type-Options"),"nosniff");
      const head=await worker.fetch(new Request("https://tractorvs.com"+path,{method:"HEAD"}),localEnv);
      assert.equal(head.status,200);
      assert.equal(await head.text(),"");
    }
  });
  assert.equal(requests.length,4);
  assert.deepEqual(outside,[]);
});
test("missing or incorrect local MIME fails closed, with no upstream or model swapping",async()=>{
 const path="/images/tractors/"+MOBILE_PILOT_IDS[0]+"-720.webp";
 const noAsset={ASSETS:{fetch:async()=>new Response("missing",{status:404})}};
 const wrongMime={ASSETS:{fetch:async()=>new Response("html",{status:200,headers:{"Content-Type":"text/html"}})}};
 await withFetch(async()=>{throw Error("Do not call Commons");},async()=>{
   for(const environment of [noAsset,wrongMime]){
     const r=await worker.fetch(new Request("https://tractorvs.com"+path),environment);
     assert.equal(r.status,502);
     assert.equal(r.headers.get("Cache-Control"),"no-store");
   }
   const post=await worker.fetch(new Request("https://tractorvs.com"+path,{method:"POST"}),noAsset);
   assert.equal(post.status,405);
 });
});

test("legacy Q225 960 failure serves exact approved local 480 without another upstream request",async()=>{
 const id="valtra-q225-a6c1308e",p="/images/tractors/"+id+"-960.jpg",sibling="/images/tractors/"+id+"-480.jpg";
 const requests=[],outside=[];
 const bytes=new Uint8Array([255,216,255,1,2,3,255,217]);
 const localEnv={ASSETS:{fetch:async request=>{
  const q=new URL(request.url).pathname;requests.push(q);
  return q===sibling?new Response(bytes,{headers:{"Content-Type":"image/jpeg"}}):new Response("missing",{status:404});
 }}};
 await withFetch(async url=>{outside.push(String(url));return new Response("unavailable",{status:502});},async()=>{
  const res=await worker.fetch(new Request("https://tractorvs.com"+p),localEnv);
  assert.equal(res.status,200);assert.equal(res.headers.get("X-TractorVS-Image-Fallback"),"480");
  assert.equal(res.headers.get("X-TractorVS-Image-Source"),"local");
  assert.match(res.headers.get("Cache-Control"),/s-maxage=1800/);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()),bytes);
 });
 assert.deepEqual(requests,[p,sibling]);assert.deepEqual(outside,[resolveApprovedPhotoSource(p)]);
});
test("local fallback never serves HTML or another photo; persistent failure stays red",async()=>{
 const p=path(960),requests=[],outside=[];
 const bad={ASSETS:{fetch:async req=>{requests.push(new URL(req.url).pathname);return new Response("<html>bad</html>",{headers:{"content-type":"text/html"}});}}};
 await withFetch(async url=>{outside.push(String(url));return new Response("bad",{status:502});},async()=>{
  const res=await worker.fetch(new Request("https://tractorvs.com"+p),bad);
  assert.equal(res.status,502);assert.equal(res.headers.get("Cache-Control"),"no-store");
 });
 assert.deepEqual(requests,[p,path(720),path(480)]);assert.deepEqual(outside,[upstream960]);
});
test("provider throttling never falls through to another Commons request",async()=>{
 for(const [status,headers] of [[429,{}],[403,{}],[503,{}],[502,{"Retry-After":"120"}]]){
  const calls=[];
  await withFetch(async url=>{calls.push(String(url));return new Response("wait",{status,headers});},async()=>{
   const res=await worker.fetch(new Request("https://tractorvs.com"+path(1920)),env);
   assert.equal(res.status,502);assert.equal(res.headers.get("Cache-Control"),"no-store");
  });
  assert.deepEqual(calls,[upstream1920]);
 }
});
test("full-size failure prefers existing exact local 960 bytes over further network",async()=>{
 const calls=[];
 const localEnv={ASSETS:{fetch:async req=>new URL(req.url).pathname===path(960)?jpg():new Response("missing",{status:404})}};
 await withFetch(async url=>{calls.push(String(url));return new Response("wait",{status:429});},async()=>{
  const res=await worker.fetch(new Request("https://tractorvs.com"+path(1920),{method:"HEAD"}),localEnv);
  assert.equal(res.status,200);assert.equal(res.headers.get("X-TractorVS-Image-Fallback"),"960");
  assert.equal(res.headers.get("X-TractorVS-Image-Source"),"local");assert.equal(await res.text(),"");
 });
 assert.deepEqual(calls,[upstream1920]);
});

test("all 72 legacy approvals retain exact local 480 on full-size failure and provider hold",async()=>{
 const {readFileSync,existsSync}=await import("node:fs");
 const {APPROVED_TRACTOR_PHOTOS}=await import("../src/lib/tractor-photos.ts");
 const legacy=APPROVED_TRACTOR_PHOTOS.filter(p=>!p.localOnly480&&[960,1920].some(n=>!existsSync(new URL("../public/images/tractors/"+p.fileId+"-"+n+".jpg",import.meta.url))));
 assert.ok(legacy.length>0);
 for(const photo of legacy){
  const p="/images/tractors/"+photo.fileId+"-1920.jpg",sibling=p.replace("-1920.jpg","-480.jpg");
  const bytes=readFileSync(new URL("../public"+sibling,import.meta.url));
  assert.ok(bytes.length>10000);assert.equal(bytes[0],255);assert.equal(bytes[1],216);
  const local={ASSETS:{fetch:async req=>new URL(req.url).pathname===sibling?new Response(bytes,{headers:{"content-type":"image/jpeg"}}):new Response("missing",{status:404})}};
  const calls=[];
  await withFetch(async source=>{calls.push(String(source));return new Response("wait",{status:429,headers:{"Retry-After":"60"}});},async()=>{
   const res=await worker.fetch(new Request("https://tractorvs.com"+p),local);
   assert.equal(res.status,200,photo.fileId);assert.equal(res.headers.get("X-TractorVS-Image-Fallback"),"480");
   assert.equal(res.headers.get("X-TractorVS-Image-Source"),"local");assert.match(res.headers.get("Cache-Control"),/s-maxage=1800/);
   assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
  });
  assert.deepEqual(calls,[resolveApprovedPhotoSource(p)]);
 }
});
test("full-size fallback retains remote 960 quality if available; otherwise exact 480 or real failure",async()=>{
 for(const id of ["tafe-7515-d8c32d69","valtra-a85-af39c01a"]){
  const p="/images/tractors/"+id+"-1920.jpg",sibling=p.replace("-1920.jpg","-480.jpg");
  const local={ASSETS:{fetch:async req=>new URL(req.url).pathname===sibling?jpg():new Response("missing",{status:404})}};
  for(const good of [true,false]){
   const calls=[];
   await withFetch(async source=>{calls.push(String(source));return good&&source===resolveApprovedPhotoSource(p.replace("-1920.jpg","-960.jpg"))?jpg():new Response("bad",{status:502});},async()=>{
    const res=await worker.fetch(new Request("https://tractorvs.com"+p),local);
    assert.equal(res.status,200);assert.equal(res.headers.get("X-TractorVS-Image-Fallback"),good?"960":"480");
    assert.equal(res.headers.get("X-TractorVS-Image-Source"),good?null:"local");
   });
   assert.deepEqual(calls,[resolveApprovedPhotoSource(p),resolveApprovedPhotoSource(p.replace("-1920.jpg","-960.jpg"))]);
  }
 }
});

test("every approved local 720 JPEG serves real same-photo bytes on 960 and 1920 provider hold",async()=>{
 const {readFileSync}=await import("node:fs");
 const {APPROVED_TRACTOR_PHOTOS}=await import("../src/lib/tractor-photos.ts");
 let checked=0;
 for(const photo of APPROVED_TRACTOR_PHOTOS){
  const sibling="/images/tractors/"+photo.fileId+"-720.jpg";
  if(approvedLocalMobileAsset(sibling)?.mime!=="image/jpeg")continue;
  const bytes=readFileSync(new URL("../public"+sibling,import.meta.url));
  const small=readFileSync(new URL("../public/images/tractors/"+photo.fileId+"-480.jpg",import.meta.url));
  assert.ok(bytes.length>9000);assert.equal(bytes.readUInt16BE(0),0xffd8);
  for(const size of [960,1920]){
   const p="/images/tractors/"+photo.fileId+"-"+size+".jpg";
   const local={ASSETS:{fetch:async req=>{
    const pathname=new URL(req.url).pathname;
    if(pathname===sibling)return new Response(bytes,{headers:{"Content-Type":"image/jpeg"}});
    if(pathname.endsWith("-480.jpg"))return new Response(small,{headers:{"Content-Type":"image/jpeg"}});
    return new Response("missing",{status:404});
   }}};
   const calls=[];
   await withFetch(async url=>{calls.push(String(url));return new Response("hold",{status:429});},async()=>{
    const res=await worker.fetch(new Request("https://tractorvs.com"+p),local);
    assert.equal(res.status,200,photo.fileId);
    assert.equal(res.headers.get("X-TractorVS-Image-Fallback"),"720");
    assert.equal(res.headers.get("X-TractorVS-Image-Source"),"local");
    assert.match(res.headers.get("Cache-Control"),/s-maxage=1800/);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
   });
   assert.deepEqual(calls,[resolveApprovedPhotoSource(p)]);
  }
  checked++;
 }
 assert.ok(checked>0,"at least one reviewed mobile fallback exercised");
});


test("explicit small photo uses its real local 480 bytes and never makes a remote request",async()=>{
 const {readFileSync}=await import("node:fs");
 const stem="/images/tractors/sonalika-worldtrac-90-rx-faridzaaroura";
 const p=stem+"-480.jpg",bytes=readFileSync(new URL("../public"+p,import.meta.url));
 const outside=[];
 await withFetch(async url=>{outside.push(String(url));throw Error("unexpected network");},async()=>{
  const env={ASSETS:{fetch:async req=>new URL(req.url).pathname===p?new Response(bytes,{headers:{"content-type":"image/jpeg"}}):new Response("missing",{status:404})}};
  const ok=await worker.fetch(new Request("https://tractorvs.com"+p),env);assert.equal(ok.status,200);assert.deepEqual(Buffer.from(await ok.arrayBuffer()),bytes);
  for(const w of [960,1920])assert.equal((await worker.fetch(new Request("https://tractorvs.com"+stem+"-"+w+".jpg"),env)).status,404);
  const missing=await worker.fetch(new Request("https://tractorvs.com"+p),{ASSETS:{fetch:async()=>new Response("missing",{status:404})}});assert.equal(missing.status,502);
 });assert.deepEqual(outside,[]);
});
