import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registryInventory,classifyTag,auditRegistry,verifyLockParity} from "../scripts/dependency-version-audit.mjs";
const read=p=>JSON.parse(readFileSync(new URL("../../"+p,import.meta.url),"utf8"));
test("both actual lockfiles contain the same public registry package resolutions",()=>{
 const root=read("package-lock.json"),site=read("site/package-lock.json");
 const count=verifyLockParity(root,site);assert.ok(count>0);
 const entries=registryInventory({root,site});
 assert.ok(entries.length>0&&entries.length<=count);
 const ws=entries.find(x=>x.name==="ws");assert.ok(ws.requirements.some(x=>x.parent==="node_modules/miniflare"));
 const drift=structuredClone(site);drift.packages["node_modules/ws"].version="0.0.0";
 assert.throws(()=>verifyLockParity(root,drift),/resolution drift/);
});
test("latest tag reports a difference without claiming a safe upgrade",()=>{
 const item={name:"ws",versions:["8.21.0"],records:[],requirements:[{range:"8.21.0"}]};
 assert.equal(classifyTag(item,{latest:"8.23.1"}).status,"different-from-latest");
 assert.equal(classifyTag(item,{latest:"8.21.0"}).status,"matches-latest");
 assert.equal(classifyTag(item,{latest:"9.0.0-beta.1"}).status,"prerelease-tag-review");
 assert.throws(()=>classifyTag(item,{}),/invalid latest/);
});
test("429 stops scanning and explicitly preserves unverified packages",async()=>{
 const items=["a","b","c"].map(name=>({name,versions:["1.0.0"],records:[],requirements:[]}));
 let requests=0;const fetcher=async()=>{requests++;return {ok:false,status:429}};
 const report=await auditRegistry(items,{fetcher,concurrency:1});
 assert.equal(requests,1);assert.equal(report.complete,false);assert.equal(report.counts.unverified,3);
});
