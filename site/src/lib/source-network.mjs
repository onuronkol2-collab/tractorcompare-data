import {spreadsheetSafeCell as cell} from "./spreadsheet-safe-cell.mjs";
export function sourceNetwork(records){
 const domains=new Map(),seen=new Set();
 for(const r of records){
  if(!r||typeof r.id!=="string"||!r.id||seen.has(r.id)||typeof r.slug!=="string"||!(/^[a-z0-9-]{1,160}$/).test(r.slug)||typeof r.name!=="string"||!r.name.trim()||!Array.isArray(r.documents))continue;
  seen.add(r.id);const local=new Map(),urls=new Set();
  for(const d of r.documents){
   if(!d||typeof d.url!=="string"||!["manufacturer","independent"].includes(d.kind)||!Number.isSafeInteger(d.specificationCount)||d.specificationCount<1||d.specificationCount>1000000)continue;
   let u;try{u=new URL(d.url)}catch{continue}
   if(u.protocol!=="https:"||u.username||u.password||u.port||urls.has(u.href))continue;
   urls.add(u.href);
   const v=local.get(u.hostname)||{linked:0,manufacturer:false,independent:false};
   v.linked+=d.specificationCount;v[d.kind]=true;local.set(u.hostname,v);
  }
  for(const [domain,v] of local){
   const item=domains.get(domain)||{domain,models:0,linked:0,manufacturer:0,independent:0,examples:[]};
   item.models++;item.linked+=v.linked;item.manufacturer+=Number(v.manufacturer);item.independent+=Number(v.independent);
   if(item.examples.length<3)item.examples.push({slug:r.slug,name:r.name});
   domains.set(domain,item);
  }
 }
 return [...domains.values()].sort((a,b)=>b.models-a.models||a.domain.localeCompare(b.domain,"en"));
}
/** Domain filters describe source coverage, not trust or test results. */
export function filterNetworkRows(rows,kind="",query="",sort="models"){
 if(!["","manufacturer","independent","both"].includes(kind)||!["models","linked","domain"].includes(sort)||typeof query!=="string"||query.length>160)throw Error("invalid network filter");
 const q=query.trim().toLowerCase();
 return rows.filter(r=>(!q||r.domain.toLowerCase().includes(q))&&(!kind||(kind==="both"?r.manufacturer>0&&r.independent>0:r[kind]>0))).sort((a,b)=>(sort==="domain"?0:b[sort]-a[sort])||a.domain.localeCompare(b.domain,"en"));
}
export function networkCsv(rows){

 return ["source_domain,model_records,linked_technical_entries,manufacturer_linked_models,independent_linked_models",...rows.map(r=>[cell(r.domain),r.models,r.linked,r.manufacturer,r.independent].join(","))].join("\r\n");
}
export const SYMPTOMS=["start","engine","hydraulic","drive","electrical","other"];
const clean=(value,max,required=true)=>{
 if(typeof value!=="string"||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)||required&&!value.trim())throw Error("invalid report field");
 return value.trim();
};
export const SERVICE_EXTRA_FIELDS=Object.freeze([["frequency",240],["recentWork",600]]);
export function serviceReport(input,labels,p={}){
 if(!SYMPTOMS.includes(input?.kind))throw Error("invalid symptom");
 const fields=[clean(input.model,120),labels[14+SYMPTOMS.indexOf(input.kind)],clean(input.when,240),clean(input.warning,120,false),clean(input.observation,1200)];
 const extras=SERVICE_EXTRA_FIELDS.flatMap(([key,max])=>{const value=clean(input[key]??"",max,false);if(!value)return [];if(typeof p[key]!=="string"||!p[key].trim())throw Error("missing field label");return [p[key]+": "+value]});
 const meter=input.meter??"";if(typeof meter!=="string"||meter!==""&&(meter.length>40||!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(meter)||!Number.isFinite(Number(meter))||Number(meter)<0||Number(meter)>1000000))throw Error("invalid meter");
 if(meter!==""){if(typeof p.meter!=="string"||!p.meter.trim())throw Error("missing meter label");extras.push(p.meter+": "+meter)}
 return [labels[10],labels[11],...fields.map((v,i)=>[labels[[12,13,20,21,22][i]],v].join(": ")),...extras,labels[27]].join("\n");
}
