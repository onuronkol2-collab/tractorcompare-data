import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,copyFile,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
test("pilot wrapper denies anonymous and writes, strips credentials and overrides caching",async()=>{
 const root=await mkdtemp(join(tmpdir(),"tractorvs-pilot-entry-"));
 try{
  await mkdir(join(root,"bundle"));
  await copyFile(new URL("../scripts/github-isolated-pilot-entry.mjs",import.meta.url),join(root,"pilot-entry.mjs"));
  await writeFile(join(root,"bundle","index.mjs"),'export default {async fetch(req){return new Response(JSON.stringify({auth:req.headers.get("authorization"),cookie:req.headers.get("cookie")}),{headers:{"cache-control":"public","set-cookie":"secret=1"}})}}');
  const worker=(await import(pathToFileURL(join(root,"pilot-entry.mjs")).href)).default;
  const env={PILOT_READ_TOKEN:"a".repeat(40)},origin="https://pilot.invalid";
  const run=(path,options,bindings=env)=>worker.fetch(new Request(origin+path,options),bindings);
  assert.equal((await run("/tr/")).status,404);
  assert.equal((await run("/tr/",{headers:{Authorization:"Bearer "+env.PILOT_READ_TOKEN}},{})).status,404);
  assert.equal((await run("/tr/",{method:"POST",headers:{Authorization:"Bearer "+env.PILOT_READ_TOKEN}})).status,404);
  assert.match(await (await run("/robots.txt")).text(),/Disallow: \//);
  const res=await run("/tr/",{headers:{Authorization:"Bearer "+env.PILOT_READ_TOKEN,Cookie:"session=secret"}});
  assert.equal(res.status,200);assert.match(res.headers.get("X-Robots-Tag"),/noindex/);
  assert.equal(res.headers.get("Cache-Control"),"private, no-store");assert.equal(res.headers.get("set-cookie"),null);
  assert.deepEqual(await res.json(),{auth:null,cookie:null});
 }finally{await rm(root,{recursive:true,force:true});}
});
