/** Exact reviewed, source-gated search title pilot. No global title rewriting. */
const ID='163f043b-3592-4fd8-8d71-a2a6fc5d6a7a';
const SOURCE='https://www.tumosan.com.tr/tr/urunler/8095';
const BASE='Tümosan 8095 teknik özellikleri — Türkiye | TractorVS';
const CANDIDATE='Tümosan 8095 (95 HP) teknik özellikleri — Türkiye | TractorVS';
const TAFE_SOURCE='https://tafetractors.com/en-tr/products/tafe-6028m-4wd';
const TAFE_ID='9686ae98-bf8d-4971-85b6-51b198b711d9';
// Preserve the Türkiye 4WD identity, including on Portuguese-language pages.
function reviewedTafeTitle(title,tractor,lang,approvedSource){
  if(!['tr','pt-br'].includes(lang)||!title.startsWith('TAFE 6028 M ')||
      title.includes('(24 HP)')||!title.includes('4WD')||
      !title.includes(lang==='tr'?'Türkiye':'Turquia')||
      !tractor||tractor.tractor_id!==TAFE_ID||tractor.slug!=='tafe-6028-m-9686ae98'||
      tractor.brand_name!=='TAFE'||tractor.model_name!=='6028 M'||tractor.market!=='Turkey'||
      tractor.variant!=='4WD'||tractor.model_year!==null||!Array.isArray(tractor.specifications)||
      typeof approvedSource!=='function')return title;
  const power=tractor.specifications.filter(s=>s&&(/^(?:engine_.*(?:power|hp)|(?:rated|manufacturer)_.*power)/i.test(s.canonical_key||'')||/\b(?:engine|motor|manufacturer)\b.*\b(?:power|hp)\b/i.test(s.spec_name||'')));
  if(power.length!==1)return title;
  const s=power[0];
  if(s.spec_id!=='04b240ad-9869-4d15-a35a-9444bd79b0b8'||s.canonical_key!=='engine_power'||
      s.spec_value!=='24'||s.unit!=='hp'||s.measurement_standard!==null||s.rated_rpm!==null||
      s.source_url!==TAFE_SOURCE||s.source_type!=='manufacturer_specification'||
      !s.verified_at||!Number.isFinite(Date.parse(s.verified_at))||Date.parse(s.verified_at)>Date.now()||
      typeof s.evidence_text!=='string'||!s.evidence_text.includes('TAFE 6028 M (4WD, Türkiye). Engine Power: 24 HP')||
      approvedSource(s,tractor.brand_name)!==TAFE_SOURCE)return title;
  const candidate=title.replace('TAFE 6028 M ','TAFE 6028 M (24 HP) ');
  return candidate.length<=105?candidate:title;
}
export function reviewedPowerSearchTitle(title,tractor,lang,approvedSource){
  if(tractor?.tractor_id===TAFE_ID)return reviewedTafeTitle(title,tractor,lang,approvedSource);
  if(lang!=='tr'||title!==BASE||!tractor||tractor.tractor_id!==ID||
      tractor.slug!=='tumosan-8095-163f043b'||tractor.brand_name!=='Tümosan'||
      tractor.model_name!=='8095'||tractor.market!=='Türkiye'||tractor.variant!==null||
      tractor.model_year!==null||!Array.isArray(tractor.specifications)||typeof approvedSource!=='function')return title;
  const power=tractor.specifications.filter(s=>s&&typeof s.canonical_key==='string'&&/^engine_.*power/.test(s.canonical_key));
  if(power.length!==1)return title;
  const s=power[0];
  if(s.canonical_key!=='engine_rated_power'||s.spec_value!=='95'||s.unit!=='hp'||
      s.measurement_standard!==null||s.rated_rpm!==null||s.source_url!==SOURCE||
      s.source_type!=='manufacturer_specification'||typeof s.verified_at!=='string'||
      !Number.isFinite(Date.parse(s.verified_at))||Date.parse(s.verified_at)>Date.now()||
      typeof s.evidence_text!=='string'||!s.evidence_text.trim())return title;
  if(approvedSource(s,tractor.brand_name)!==SOURCE)return title;
  return CANDIDATE;
}
