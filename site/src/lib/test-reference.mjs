export function testReferences(records){
 const docs=new Map(),seen=new Set();
 for(const r of records){
  if(!r||typeof r.id!=="string"||!r.id||seen.has(r.id)||typeof r.slug!=="string"||!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(r.slug)||typeof r.label!=="string"||!r.label.trim()||r.label.length>500||!Array.isArray(r.sources))continue;
  seen.add(r.id);const local=new Map(),ids=new Set();
  for(const s of r.sources){
   if(!s||typeof s.id!=="string"||!s.id||ids.has(s.id)||typeof s.url!=="string"||s.kind!=="independent_test")continue;
   let u;try{u=new URL(s.url)}catch{continue}
   if(u.protocol!=="https:"||u.username||u.password||u.port)continue;
   ids.add(s.id);local.set(u.href,(local.get(u.href)||0)+1);
  }
  for(const [url,count] of local){
   const row=docs.get(url)||{url,hostname:new URL(url).hostname,count:0,models:[]};
   row.count+=count;row.models.push({slug:r.slug,label:r.label});docs.set(url,row);
  }
 }
 return [...docs.values()].sort((a,b)=>a.hostname.localeCompare(b.hostname,"en")||a.url.localeCompare(b.url,"en"));
}
const csvCell=v=>'"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(String(v))?"'"+v:String(v)).replaceAll('"','""')+'"';
export function testReferenceCsv(rows){
 return ["source_url,model_records,linked_technical_entries",...rows.map(r=>[csvCell(r.url),r.models.length,r.count].join(","))].join("\r\n");
}
