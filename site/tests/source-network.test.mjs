import test from "node:test";
import assert from "node:assert/strict";
import {sourceNetwork,networkCsv,serviceReport,filterNetworkRows} from "../src/lib/source-network.mjs";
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
 for(const c of Object.values(labels))assert.equal(c.length,43);
});

test("CSV text cell encoding stays formula-safe even for malformed caller rows",()=>{
 for(const domain of [" \t=1+1","\u200B@SUM(1)","＝1+1","＋1","－1","＠SUM(1)"]){
  const result=networkCsv([{domain,models:1,linked:1,manufacturer:1,independent:0}]);
  assert.ok(result.includes('"'+ "'"+domain+'",1,1,1,0'),JSON.stringify(domain));
 }
 assert.match(networkCsv([{domain:'example,"x"',models:1,linked:1,manufacturer:1,independent:0}]),/"example,""x""",1,1,1,0$/);
});

test("source filters preserve category overlap and sort without modifying input",()=>{
 const rows=[{domain:"a.example",models:2,linked:8,manufacturer:1,independent:1},{domain:"b.example",models:3,linked:4,manufacturer:3,independent:0},{domain:"c.example",models:1,linked:9,manufacturer:0,independent:1}];
 assert.deepEqual(filterNetworkRows(rows,"both"),[rows[0]]);
 assert.deepEqual(filterNetworkRows(rows,"independent","","linked"),[rows[2],rows[0]]);
 assert.deepEqual(filterNetworkRows(rows,"","B.EXAMPLE"),[rows[1]]);
 assert.equal(rows[0].domain,"a.example");
 assert.throws(()=>filterNetworkRows(rows,"unknown"));assert.throws(()=>filterNetworkRows(rows,"","","reliability"));
});
test("source network excludes non-HTTPS, credentials and alternate ports",()=>{
 const r={id:"a",slug:"a",name:"A",documents:["http://example.org/a","https://user:pass@example.org/a","https://example.org:8443/a","https://example.org/b"].map(url=>({url,kind:"manufacturer",specificationCount:1}))};
 assert.equal(sourceNetwork([r])[0].linked,1);
});
