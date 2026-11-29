/** Spreadsheet-safe export of the CURRENT published comparison, without inferred values. */
const ORIGIN='https://tractorvs.com';
const HEADERS=['locale','view','side','model_id','model_identity','model_url','spec_key','spec_label','status','value','unit','measurement_context','rated_rpm','source_url','source_type','source_notice','comparison_caution','model_brand','model_name','model_variant_full','recorded_market','model_year'];
// Quote all cells, preserve UTF-8 text, neutralize spreadsheet formulas including leading whitespace/control chars.
const cell=value=>{
 let s=String(value??'');
 if(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
};
function sourceUrl(raw){if(typeof raw!=='string'||!raw.trim()||/[\p{Cc}]/u.test(raw))return '';try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function modelContext(m){
 if(typeof m.brand!=='string'||!m.brand.trim()||typeof m.modelName!=='string'||!m.modelName.trim()||
  ![m.variantFull,m.rawMarket].every(v=>v===null||typeof v==='string')||
  !(m.year===null||(Number.isInteger(m.year)&&m.year>0)))throw Error('Invalid model context');
 return [m.brand,m.modelName,m.variantFull,m.rawMarket,m.year];
}
function modelUrl(raw){if(typeof raw!=='string'||!raw.trim()||/[\p{Cc}]/u.test(raw))return '';try{const u=new URL(raw,ORIGIN);return u.origin===ORIGIN&&!u.search&&!u.hash&&!u.username&&!u.password&&/^\/(?:(?:tr|de|fr|es|pt-br|ru|zh|hi|ja)\/)?tractors\/[a-z0-9-]+\/$/.test(u.pathname)?u.href:'';}catch{return '';}}
export function comparisonEvidenceCsv({locale,view,models,rows}){
 if(!['en','tr','de','fr','es','pt-br','ru','zh-Hans','hi','ja','zh','pt-BR'].includes(locale)||!['all','shared','different'].includes(view)||!Array.isArray(models)||models.length!==2||!Array.isArray(rows)||!rows.length)throw Error('Invalid comparison export');
 if(models.some(m=>!m||typeof m.id!=='string'||!m.id||typeof m.title!=='string'||!m.title||!modelUrl(m.url))||models[0].id===models[1].id)throw Error('Invalid comparison identity');
 const contexts=models.map(modelContext);
 const lines=[HEADERS],keys=new Set();
 for(const row of rows){
  if(!row||typeof row.key!=='string'||!row.key.trim()||keys.has(row.key)||typeof row.label!=='string'||!row.label.trim()||!Array.isArray(row.left)||!Array.isArray(row.right)||(!row.left.length&&!row.right.length)||(view!=='all'&&(!row.left.length||!row.right.length)))throw Error('Invalid comparison row');
  keys.add(row.key);
  for(const [index,side] of ['left','right'].entries()){
   const m=models[index],specs=row[side];
   const common=[locale,view,side,m.id,m.title,modelUrl(m.url),row.key,row.label];
   if(!specs.length){lines.push([...common,'not_published','','','','','','','',row.caution??'',...contexts[index]]);continue;}
   for(const spec of specs){
    if(!spec||spec.key!==row.key||typeof spec.value!=='string'||!spec.value.trim())throw Error('Invalid source row');
    const source=sourceUrl(spec.source);
    lines.push([...common,'published',spec.value,spec.unit,spec.context,spec.rpm,source,source?(spec.independent===true?'independent':'manufacturer'):'unconfirmed',spec.notice,row.caution??'',...contexts[index]]);
   }
  }
 }
 // Include notices for BOTH models, even when the current filter hides the affected row.
 for(const [index,side] of ['left','right'].entries()){
  const m=models[index];
  for(const note of new Set((m.notices??[]).filter(x=>typeof x==='string'&&x.trim())))lines.push([locale,view,side,m.id,m.title,modelUrl(m.url),'','','model_notice','','','','','','',note,'',...contexts[index]]);
 }
 return '\uFEFF'+lines.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
