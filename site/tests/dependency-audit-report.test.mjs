import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pinnedTool,validateAuditReport,qaToolGraphs} from "../scripts/audit-locked-dependency-graphs.mjs";
const empty=()=>({metadata:{vulnerabilities:{info:0,low:0,moderate:0,high:0,critical:0,total:0}},vulnerabilities:{}});
test("committed and QA graph audit rejects unavailable, malformed or inconsistent success evidence",()=>{
 const x=empty();assert.deepEqual(validateAuditReport(x,0).counts,x.metadata.vulnerabilities);
 for(const malformed of [{}, {error:{code:"E403"},...empty()}, {metadata:{vulnerabilities:{total:0}},vulnerabilities:{}}])
  assert.throws(()=>validateAuditReport(malformed,0),/Incomplete/);
 assert.throws(()=>validateAuditReport(x,1),/Unexpected audit process/);
 const y=empty();y.metadata.vulnerabilities.high=1;y.metadata.vulnerabilities.total=1;
 assert.throws(()=>validateAuditReport(y,1),/findings do not match/);
 const z=empty();z.metadata.vulnerabilities.total=1;
 assert.throws(()=>validateAuditReport(z,0),/Incomplete/);
});
test("high and critical findings remain blocking; complete lower severity evidence stays visible",()=>{
 const x=empty();x.vulnerabilities.ws={severity:"high",range:"8.21.0"};x.vulnerabilities.example={severity:"critical",range:"1.0.0"};
 Object.assign(x.metadata.vulnerabilities,{high:1,critical:1,total:2});
 const y=validateAuditReport(x,1);assert.equal(y.blocking,2);assert.deepEqual(y.affected.map(v=>v.name),["ws","example"]);
 assert.throws(()=>validateAuditReport(x,0),/Unexpected audit process/);
 const low=empty();low.vulnerabilities.example={severity:"moderate",range:"1.0.0"};Object.assign(low.metadata.vulnerabilities,{moderate:1,total:1});
 assert.equal(validateAuditReport(low,0).blocking,0);assert.equal(validateAuditReport(low,0).counts.moderate,1);
});
test("only a consistent exact stable package pin may define a QA graph",()=>{
 assert.equal(pinnedTool("npm install @playwright/test@1.65.2","@playwright/test"),"@playwright/test@1.65.2");
 for(const s of ["npm install @playwright/test@latest","npm install @playwright/test@^1.65.2","npm install @playwright/test@1.65.2-beta.1","npm install @playwright/test@1.65.2\nnpm install @playwright/test@1.65.1","npm install unrelated@1.65.2"])
  assert.throws(()=>pinnedTool(s,"@playwright/test"),/Missing or inconsistent/);
 assert.equal(pinnedTool('npx --yes lighthouse@13.6.0 "$url"',"lighthouse"),"lighthouse@13.6.0");
});
test("all actual QA pins are covered separately; cross-workflow Playwright drift fails closed",()=>{
 const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
 const graphs=qaToolGraphs(read);
 assert.deepEqual(graphs.map(g=>[g.id,g.layout,g.tools.length]),[["qa-comparison","workspace",1],["qa-accessibility","workspace",2],["qa-lighthouse","isolated",1]]);
 assert.equal(graphs[0].tools[0],graphs[1].tools[0]);
 assert.throws(()=>qaToolGraphs(p=>p.endsWith("playwright-accessibility.yml")?read(p).replace(/@playwright\/test@\d+\.\d+\.\d+/g,"@playwright/test@0.0.1"):read(p)),/pins drift/);
});
