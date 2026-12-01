const safeSlug=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=160;
export function knowledgeIndex(rows){
 const used=new Set(),out=[];
 for(const r of rows){
  if(!r||!safeSlug(r.slug)||used.has(r.slug)||typeof r.label!=="string"||!r.label.trim()||r.label.length>500||!Number.isInteger(r.count)||r.count<1||r.count>100)continue;
  used.add(r.slug);out.push({slug:r.slug,label:r.label.trim(),count:r.count});
 }
 return out.sort((a,b)=>a.label.localeCompare(b.label,"en")||a.slug.localeCompare(b.slug));
}
const normalize=s=>s.normalize("NFKC").toLocaleLowerCase("en").normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu,"$1").normalize("NFC").replaceAll("ı","i").replace(/[^\p{L}\p{N}\p{M}]+/gu," ").trim();
export function findKnowledge(rows,query){
 if(typeof query!=="string"||query.length>160)return {state:"minimum",count:0,rows:[]};
 const q=normalize(query);if(Array.from(q).length<2)return {state:"minimum",count:0,rows:[]};
 const terms=q.split(" "),all=rows.filter(r=>{const s=normalize(r.label),slug=normalize(r.slug);return terms.every(t=>s.includes(t)||slug.includes(t))});
 return {state:all.length?"results":"empty",count:all.length,rows:all.slice(0,20)};
}
