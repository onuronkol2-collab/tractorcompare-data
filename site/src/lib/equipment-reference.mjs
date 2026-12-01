import {implementScreenDetails} from "./farm-decision.mjs";
export const EQUIPMENT_EXAMPLES=Object.freeze([
 {id:"equipment-example-met",pairs:[[60,50],[65,50],[2500,2000]]},
 {id:"equipment-example-short",pairs:[[40,50],[65,50],[2500,2000]]},
 {id:"equipment-example-missing",pairs:[[60,50],[null,50],[2500,2000]]}
]);
export const EQUIPMENT_KEYS=["pto","flow","lift"];
export const EQUIPMENT_UNITS=["kW","L/min","kg"];
export function coverageRows(records){
 const brands=new Map(),seen=new Set();
 for(const r of records){
  if(!r||typeof r.id!=="string"||!r.id||seen.has(r.id)||typeof r.brand!=="string"||!r.brand.trim())continue;
  seen.add(r.id);
  const brand=r.brand.trim(),v=brands.get(brand)||{brand,total:0,covered:0};
  v.total++;
  if(Array.isArray(r.facts)&&r.facts.some(f=>{
   if(typeof f?.value!=="string"||!f.value.trim()||typeof f.source!=="string")return false;
   try{const url=new URL(f.source);return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password}catch{return false}
  }))v.covered++;
  brands.set(brand,v);
 }
 return [...brands.values()].sort((a,b)=>a.brand.localeCompare(b.brand,"en"));
}
export function exampleRows(){
 return EQUIPMENT_EXAMPLES.map(e=>({...e,result:implementScreenDetails(e.pairs)}));
}
export function validReportPairs(pairs){
 return Array.isArray(pairs)&&pairs.length===3&&pairs.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>v===null||typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1e9))&&pairs.some(p=>p.every(v=>v!==null));
}

/** Quoted, formula-safe CSV for public brand-level aggregate data. */
export function coverageCsv(rows){
 const cell=s=>{const value=String(s);return '"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value).replaceAll('"','""')+'"'};
 return ["brand,published_model_records,records_with_reviewed_equipment_fact",...rows.map(r=>[cell(r.brand),r.total,r.covered].join(","))].join("\r\n");
}
