/** Exact reviewed, source-gated search title pilot. No global title rewriting. */
const ID='163f043b-3592-4fd8-8d71-a2a6fc5d6a7a';
const SOURCE='https://www.tumosan.com.tr/tr/urunler/8095';
const BASE='Tümosan 8095 teknik özellikleri — Türkiye | TractorVS';
const CANDIDATE='Tümosan 8095 (95 HP) teknik özellikleri — Türkiye | TractorVS';
export function reviewedPowerSearchTitle(title,tractor,lang,approvedSource){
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
