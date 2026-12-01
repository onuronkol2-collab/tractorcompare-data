import test from "node:test";
import assert from "node:assert/strict";
import {catalogAtlas,atlasCsv,ATLAS_GROUPS} from "../src/lib/catalog-atlas.mjs";
const a={id:"a",slug:"a",name:"A",market:"TR",year:2026,engineLabels:["E1","E1"]};
test("one record per group; unknown and conflicting engine labels are not guessed",()=>{
 const atlas=catalogAtlas([a,a,{...a,id:"b",slug:"b",name:"B",market:null,year:null,engineLabels:["E1","E2"]}]);
 assert.equal(atlas.count,2);
 for(const k of ATLAS_GROUPS){assert.equal(atlas.groups[k].reduce((n,r)=>n+r.count,0),2);assert.equal(atlas.groups[k].at(-1).value,null)}
 assert.equal(atlas.groups.engine[0].value,"E1");
 assert.match(atlasCsv(atlas),/engine,"",false,1/);
});
test("CSV protects spreadsheet formulas and does not expose internal IDs",()=>{
 const csv=atlasCsv(catalogAtlas([{...a,id:"PRIVATE_ID",market:"=1+1"}]));
 assert.match(csv,/market,"'=1\+1",true,1/);assert.doesNotMatch(csv,/PRIVATE_ID/);
});
