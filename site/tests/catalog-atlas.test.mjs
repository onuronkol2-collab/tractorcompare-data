import test from "node:test";
import assert from "node:assert/strict";
import {catalogAtlas,atlasCsv,ATLAS_GROUPS,atlasRows,atlasCoverage,filterAtlasRows,atlasRowsCsv,atlasBrandCoverage,filterAtlasBrands,atlasBrandCsv} from "../src/lib/catalog-atlas.mjs";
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

test("CSV uses the same Unicode formula guard as comparison evidence exports",()=>{
 for(const value of ["＝1+1","\u200B=1+1","\u0001@SUM(1)","＋1","－1","＠SUM(1)"]){
  const result=atlasCsv(catalogAtlas([{...a,market:value}]));
  assert.ok(result.includes('market,"'+ "'"+value+'",true,1'),JSON.stringify(value));
 }
 const value='Source, "quoted"';
 assert.ok(atlasCsv(catalogAtlas([{...a,market:value}])).includes('market,"Source, ""quoted""",true,1'));
});

test("coverage counts are independent and unknown is not zero records",()=>{
 const atlas=catalogAtlas([a,{...a,id:"b",slug:"b",market:null,year:null,engineLabels:["E1","E2"]}]);
 assert.deepEqual(atlasCoverage(atlas).market,{documented:1,unknown:1,percent:50});
 assert.deepEqual(atlasCoverage(catalogAtlas([])).year,{documented:0,unknown:0,percent:null});
});
test("group filters and scoped CSV never combine counts across categories",()=>{
 const atlas=catalogAtlas([a,{...a,id:"b",slug:"b",market:"Türkiye",year:null,engineLabels:[]}]);
 const rows=atlasRows(atlas),known=filterAtlasRows(rows,"market","known","turkiye");
 assert.deepEqual(known,[{group:"market",value:"Türkiye",count:1}]);
 assert.equal(filterAtlasRows(rows,"engine","unknown").length,1);
 assert.equal(filterAtlasRows(rows,"engine","unknown","E1").length,0);
 assert.match(atlasRowsCsv(known),/market,"Türkiye",true,1/);assert.doesNotMatch(atlasRowsCsv(known),/engine|year/);
 assert.throws(()=>filterAtlasRows(rows,"invalid"));assert.throws(()=>filterAtlasRows(rows,"","invalid"));
});

test("brand documentation coverage reconciles with atlas identity and distinct unknown groups",()=>{
 const records=[{...a,brand:"Başak"},{...a,brand:"Duplicate identity"},{...a,id:"b",slug:"b",brand:"Başak",market:null,year:null,engineLabels:["E1","E2"]},{...a,id:"c",slug:"c",brand:"Other"},{...a,id:"d",slug:"d",brand:null,market:null,year:null,engineLabels:[]},{...a,id:"e",slug:"../unsafe",brand:"Other"}];
 const brands=atlasBrandCoverage(records);
 assert.equal(brands.reduce((n,row)=>n+row.total,0),catalogAtlas(records).count);
 for(const key of ATLAS_GROUPS)assert.equal(brands.reduce((n,row)=>n+row[key],0),atlasCoverage(catalogAtlas(records))[key].documented);
 assert.deepEqual(filterAtlasBrands(brands,"basak"),[{brand:"Başak",total:2,market:1,year:1,engine:1}]);
 assert.equal(brands.at(-1).brand,null);
 assert.equal(filterAtlasBrands(brands,"unknown").length,0);
 assert.ok(atlasBrandCsv(filterAtlasBrands(brands,"basak")).includes('"Başak",2,1,1,1'));
 assert.ok(!atlasBrandCsv(brands).includes("Duplicate identity"));
 assert.ok(atlasBrandCsv(atlasBrandCoverage([{...a,brand:"＝1+1"}])).includes("\"'＝1+1\""));
});


test("atlas cached public text matches the original multi-term filter and invalidates edited text",async()=>{
 const {normalizeModelSearch}=await import("../src/lib/farm-model-search.mjs");
 const labels=["Başak Türkiye","भारत ट्रैक्टर","日本 ディーゼル","中国 柴油","МТЗ Россия","München Diesel","Brésil Brasil","España motor","United Kingdom","France moteur",null];
 const rows=Array.from({length:440},(_,i)=>({group:ATLAS_GROUPS[i%3],value:labels[i%labels.length],count:i+1}));
 const brands=labels.map((brand,i)=>({brand,total:i,market:i,year:0,engine:0}));
 const queries=["","  ","basak turkiye","भारत ट्रैक्टर","日本 ディーゼル","中国 柴油","мтз россия","munchen diesel","bresil brasil","espana motor","united kingdom","france moteur","no match"];
 const expected=(row,key,query)=>{const terms=normalizeModelSearch(query).split(" ").filter(Boolean);return !terms.length||row[key]!==null&&terms.every(t=>normalizeModelSearch(row[key]).includes(t));};
 for(const query of queries)for(const group of ["",...ATLAS_GROUPS])for(const state of ["","known","unknown"]){
  assert.deepEqual(filterAtlasRows(rows,group,state,query),rows.filter(r=>(!group||r.group===group)&&(!state||(r.value===null)===(state==="unknown"))&&expected(r,"value",query)));
 }
 for(const query of queries)assert.deepEqual(filterAtlasBrands(brands,query),brands.filter(r=>expected(r,"brand",query)));
 rows[0].value="Changed market";brands[0].brand="Changed brand";
 assert.equal(filterAtlasRows(rows,"","","basak").includes(rows[0]),false);
 assert.deepEqual(filterAtlasRows(rows,"","","changed market"),[rows[0]]);
 assert.deepEqual(filterAtlasBrands(brands,"changed brand"),[brands[0]]);
 assert.deepEqual(filterAtlasBrands(brands,"basak"),[]);
 assert.throws(()=>filterAtlasRows(rows,"","","x".repeat(161)));
});
test("atlas filters avoid rewriting unchanged rows and counts, keeping scoped CSV actions",async()=>{
 const {readFileSync}=await import("node:fs");
 const client=readFileSync(new URL("../src/lib/catalog-atlas-client.mjs",import.meta.url),"utf8");
 assert.match(client,/if\(row.el.hidden!==hidden\)row.el.hidden=hidden/g);
 assert.match(client,/if\(status.textContent!==message\)status.textContent=message/);
 assert.match(client,/if\(brandStatus.textContent!==message\)brandStatus.textContent=message/);
 assert.match(client,/save\(atlasRowsCsv\(selected\),"tractorvs-catalog-atlas-filtered.csv"\)/);
 assert.match(client,/save\(atlasBrandCsv\(matching\),"tractorvs-catalog-brand-coverage.csv"\)/);
});
