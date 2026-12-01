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
const cell=s=>'"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(String(s))?"'"+s:String(s)).replaceAll('"','""')+'"';
export function atlasCsv(atlas){
 return ["group,label,documented,model_records",...ATLAS_GROUPS.flatMap(k=>atlas.groups[k].map(r=>[k,cell(r.value??""),r.value===null?"false":"true",r.count].join(",")))].join("\r\n");
}
