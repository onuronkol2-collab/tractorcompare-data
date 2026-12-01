import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const inv=JSON.parse(readFileSync(new URL("../docs/tractorvs-2030/project-inventory.json",import.meta.url),"utf8"));
test("content-backed scope retains all stable IDs and never claims unverified releases",()=>{
 assert.equal(inv.version,3);assert.equal(inv.projects.length,53);assert.equal(inv.cancelledProjects.length,85);
 const ids=[...inv.projects,...inv.cancelledProjects].map(p=>p.id);assert.equal(ids.length,138);assert.deepEqual([...new Set(ids)].sort((a,b)=>a-b),Array.from({length:138},(_,i)=>i+1));
 const retained=new Set(inv.projects.map(p=>p.id));
 for(const p of inv.projects){assert.ok(p.id<76||p.id>89);assert.ok(p.readiness.acceptance.length>20);assert.ok(p.readiness.remaining.length>3);assert.equal(p.readiness.gate,"not_release_verified");assert.ok(p.readiness.relatedCode.length>0);for(const path of p.readiness.relatedCode)assert.ok(existsSync(new URL("../../"+path,import.meta.url)),path)}
 for(const p of inv.cancelledProjects){assert.equal(p.status,"cancelled_by_owner");if(p.retainedUtilityProjectId)assert.ok(retained.has(p.retainedUtilityProjectId));}
 for(let id=76;id<=89;id++)assert.ok(!retained.has(id));
});

test("every retained project has traceable acceptance suites and an honest release state",()=>{
 for(const p of inv.projects){const plan=p.readiness.releasePlan;assert.ok(plan.route.startsWith("/"));assert.equal(plan.state,"prepared_not_run");assert.equal(plan.production,"not_verified");assert.ok(plan.testFiles.some(f=>f.startsWith("site/tests/")));assert.ok(plan.testFiles.some(f=>f.startsWith("site/e2e/")));for(const f of plan.testFiles)assert.ok(existsSync(new URL("../../"+f,import.meta.url)),f)}
});
