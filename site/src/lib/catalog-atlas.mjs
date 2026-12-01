import {spreadsheetSafeCell as cell} from "./spreadsheet-safe-cell.mjs";
import {normalizeModelSearch} from "./farm-model-search.mjs";
export const ATLAS_GROUPS=["market","year","engine"];
const textValue=v=>typeof v==="string"&&v.trim()&&v.length<=400?v.trim():null;
export function catalogAtlas(records){
 const seen=new Set(),groups=Object.fromEntries(ATLAS_GROUPS.map(k=>[k,new Map()]));
 for(const r of records){
  if(!r||typeof r.id!=="string"||!r.id||seen.has(r.id)||typeof r.slug!=="string"||!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(r.slug)||!textValue(r.name))continue;
  seen.add(r.id);
  const year=Number.isInteger(r.year)&&r.year>=1800&&r.year<=2100?String(r.year):null;
  const engines=[...new Set((Array.isArray(r.engineLabels)?r.engineLabels:[]).map(textValue).filter(Boolean))];
  for(const [kind,value] of [["market",textValue(r.market)],["year",year],["engine",engines.length===1?engines[0]:null]]){
   const rows=groups[kind],entry=rows.get(value)||{value,count:0,examples:[]};
   entry.count++;
   if(entry.examples.length<3)entry.examples.push({slug:r.slug,name:r.name});
   rows.set(value,entry);
  }
 }
 return {count:seen.size,groups:Object.fromEntries(ATLAS_GROUPS.map(k=>[k,[...groups[k].values()].sort((a,b)=>a.value===null?1:b.value===null?-1:k==="year"?Number(b.value)-Number(a.value):b.count-a.count||a.value.localeCompare(b.value,"en"))]))};
}

export function atlasRows(atlas){
 return ATLAS_GROUPS.flatMap(group=>atlas.groups[group].map(r=>({group,value:r.value,count:r.count})));
}
export function atlasCoverage(atlas){
 return Object.fromEntries(ATLAS_GROUPS.map(group=>{
  const documented=atlas.groups[group].reduce((n,r)=>n+(r.value===null?0:r.count),0);
  return [group,{documented,unknown:atlas.count-documented,percent:atlas.count?documented/atlas.count*100:null}];
 }));
}
export function filterAtlasRows(rows,group="",state="",query=""){
 if(!["",...ATLAS_GROUPS].includes(group)||!["","known","unknown"].includes(state)||typeof query!=="string"||query.length>160)throw Error("invalid atlas filter");
 const terms=normalizeModelSearch(query).split(" ").filter(Boolean);
 return rows.filter(r=>(!group||r.group===group)&&(!state||(r.value===null)===(state==="unknown"))&&(!terms.length||r.value!==null&&terms.every(t=>normalizeModelSearch(r.value).includes(t))));
}
export function atlasRowsCsv(rows){
 return ["group,label,documented,model_records",...rows.map(r=>[r.group,cell(r.value??""),r.value===null?"false":"true",r.count].join(","))].join("\r\n");
}
export function atlasCsv(atlas){return atlasRowsCsv(atlasRows(atlas))}

