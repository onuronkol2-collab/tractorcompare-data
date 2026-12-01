import test from "node:test";
import assert from "node:assert/strict";
import {sourceNetwork,networkCsv,serviceReport} from "../src/lib/source-network.mjs";
import {readFileSync} from "node:fs";
const labels=JSON.parse(readFileSync(new URL("../src/lib/source-network-copy.json",import.meta.url),"utf8"));
test("source aggregates count distinct model IDs and allow category overlap",()=>{
 const doc={url:"https://example.org/a",kind:"manufacturer",specificationCount:3};
 const a={id:"a",slug:"model-a",name:"A",documents:[doc,doc,{...doc,url:"https://example.org/b",kind:"independent",specificationCount:2}]};
 const b={id:"b",slug:"model-b",name:"B",documents:[{...doc,url:"https://example.org/c"},{...doc,url:"javascript:alert(1)"}]};
 const rows=sourceNetwork([a,a,b]);
 assert.deepEqual(rows,[{domain:"example.org",models:2,linked:8,manufacturer:2,independent:1,examples:[{slug:"model-a",name:"A"},{slug:"model-b",name:"B"}]}]);
 assert.match(networkCsv(rows),/"example.org",2,8,2,1$/);
});
test("report is observations only and rejects invalid values",()=>{
 const input={model:"Synthetic tractor",kind:"start",when:"Cold morning",warning:"",observation:"Did not start"};
 assert.match(serviceReport(input,labels.en),/Synthetic tractor/);
 assert.throws(()=>serviceReport({...input,kind:"unknown"},labels.en));
 assert.throws(()=>serviceReport({...input,observation:" "},labels.en));
 assert.throws(()=>serviceReport({...input,model:"x".repeat(121)},labels.en));
});
test("ten locale arrays are complete",()=>{
 assert.equal(Object.keys(labels).length,10);
 for(const c of Object.values(labels))assert.equal(c.length,33);
});

test("CSV text cell encoding stays formula-safe even for malformed caller rows",()=>{
 for(const domain of [" \t=1+1","\u200B@SUM(1)","＝1+1","＋1","－1","＠SUM(1)"]){
  const result=networkCsv([{domain,models:1,linked:1,manufacturer:1,independent:0}]);
  assert.ok(result.includes('"'+ "'"+domain+'",1,1,1,0'),JSON.stringify(domain));
 }
 assert.match(networkCsv([{domain:'example,"x"',models:1,linked:1,manufacturer:1,independent:0}]),/"example,""x""",1,1,1,0$/);
});
