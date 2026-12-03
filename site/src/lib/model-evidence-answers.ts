/**
 * Compact, answer-first facts for search and AI retrieval.
 *
 * Critical constraint: the answers are derived ONLY from the published model's
 * evidence-reviewed, source-linked specification rows. Neither product summary
 * fields nor a guessed value can generate a numerical claim here. Conflicting
 * variants/measurement conditions fail closed.
 */
import type {PublicSpec,TractorRecord} from "./catalog.ts";
import {reviewedSonalikaCategory} from "./sonalika-category-evidence.ts";
import {documentedPowerAnswers} from "./documented-power-answers.ts";
import {specificationAnchors,technicalRecordReference,type TechnicalRecordReference} from "./technical-record-reference.ts";
import {officialManufacturerSourceUrl,reviewedIndependentSourceUrl} from "./catalog.ts";

import {LOCALE_TAGS,type Locale} from "./locales.ts";
import {marketDisplayName} from "./market-display.ts";
import {hasUnresolvedTigreDisplacement,hasUnresolvedSteyrCylinders,isUnresolvedComparisonSpec} from "./manufacturer-conflicts.mjs";
import {MODEL_ANSWER_UI,localizedEvidenceCopy,hasModelAnswerTermGuides,type AnswerField} from "./model-evidence-answer-i18n.ts";

import {additionalEvidenceCopy,isAdditionalAnswerField,type AdditionalAnswerField} from "./additional-model-answer-i18n.ts";

export type AnswerLanguage=Locale;
export interface EvidenceAnswer {
  id:string;
  question:string;
  answer:string;
  sourceUrl:string;
  sourceType:"manufacturer"|"independent";
  guidePath:string|null;
  measurementNote:string|null;
  record:TechnicalRecordReference;
}
// Explicit exact-identity pilot. A power category is not rated output.
// Do not generalize other range rows or choose an endpoint as horsepower.
const SWARAJ_735_CATEGORY_SOURCE="https://www.swarajtractors.com/swaraj-735-fe-tractor";
type PowerCategoryModel=Pick<TractorRecord,"brand_name"|"model_name"|"specifications">&Partial<Pick<TractorRecord,"tractor_id"|"variant"|"market"|"model_year">>;
const CATEGORY_COPY:Record<Locale,{question:(name:string)=>string;answer:string;snippet:string}>={
 en:{question:n=>`What power class does the manufacturer list for ${n}?`,answer:"The manufacturer lists a 31–40 HP power category, not a single rated engine output or measured PTO power.",snippet:"Manufacturer power class: 31–40 HP."},
 tr:{question:n=>`${n} hangi güç sınıfındadır?`,answer:"Üretici 31–40 HP güç sınıfı bildiriyor; bu, tek bir anma motor gücü veya ölçülmüş PTO gücü değildir.",snippet:"Üretici güç sınıfı: 31–40 HP."},
 zh:{question:n=>`${n} 的厂家功率等级是多少？`,answer:"厂家标注的功率等级为 31–40 HP，并非单一额定发动机功率或实测动力输出轴功率。",snippet:"厂家功率等级：31–40 HP。"},
 hi:{question:n=>`${n} को निर्माता किस पावर श्रेणी में रखता है?`,answer:"निर्माता 31–40 HP की पावर श्रेणी बताता है। यह कोई एक निश्चित रेटेड इंजन पावर या मापी गई PTO पावर नहीं है।",snippet:"निर्माता की पावर श्रेणी: 31–40 HP।"},
 "pt-br":{question:n=>`Qual é a categoria de potência de ${n} indicada pelo fabricante?`,answer:"O fabricante indica uma categoria de 31–40 HP, não uma potência nominal única do motor nem potência medida na TDP.",snippet:"Categoria de potência do fabricante: 31–40 HP."},
 fr:{question:n=>`Quelle catégorie de puissance le constructeur indique-t-il pour ${n} ?`,answer:"Le constructeur indique une catégorie de 31–40 HP, et non une puissance nominale unique du moteur ou une puissance mesurée à la prise de force.",snippet:"Catégorie constructeur : 31–40 HP."},
 de:{question:n=>`Welche Leistungsklasse nennt der Hersteller für ${n}?`,answer:"Der Hersteller nennt die Leistungsklasse 31–40 HP, keine einzelne Motornennleistung oder gemessene Zapfwellenleistung.",snippet:"Hersteller-Leistungsklasse: 31–40 HP."},
 ru:{question:n=>`Какой класс мощности у ${n} по данным производителя?`,answer:"Производитель указывает класс мощности 31–40 HP, а не конкретную номинальную мощность двигателя или измеренную мощность ВОМ.",snippet:"Класс мощности производителя: 31–40 HP."},
 ja:{question:n=>`${n} のメーカー公表の出力区分は？`,answer:"メーカー公表の出力区分は31–40 HPです。単一の定格エンジン出力や実測PTO出力ではありません。",snippet:"メーカー公表の出力区分：31–40 HP。"},
 es:{question:n=>`¿Qué categoría de potencia indica el fabricante para ${n}?`,answer:"El fabricante indica una categoría de 31–40 HP, no una potencia nominal única del motor ni potencia medida en la TDF.",snippet:"Categoría de potencia del fabricante: 31–40 HP."}
};
const SWARAJ_744_CATEGORY_SOURCE="https://www.swarajtractors.com/swaraj-744-xt";
// The existing 744 XT record contains a reviewed legacy category row, not a
// measured horsepower value. Keep the original unit, exact row and identity.
function reviewed744Category(tractor:PowerCategoryModel,lang:Locale){
 if(tractor.tractor_id!=="c16bdd6d-be90-49d1-be80-43443be3743c"||tractor.brand_name!=="Swaraj"||tractor.model_name!=="744 XT"||tractor.market!=="India"||tractor.variant!==null||tractor.model_year!==null)return null;
 const rows=tractor.specifications.filter(s=>/^(?:engine_.*(?:power|hp)|(?:rated|manufacturer)_.*power)/i.test((s.canonical_key||"").trim())||/\b(?:engine|motor|manufacturer)\b.*\b(?:power|hp)\b/i.test(s.spec_name||""));
 if(rows.length!==1)return null;
 const row=rows[0];
 if(row.spec_id!=="7fda0e60-e3bc-43e8-a2a1-3347361be258"||row.canonical_key!==null||row.spec_name!=="Manufacturer power class (not exact rated HP)"||row.spec_value!=="46-50 HP"||row.unit!==null||row.measurement_standard!=="India manufacturer 41-45/46-50 HP POWER CLASS: do not treat as exact model power."||row.rated_rpm!==null||row.source_url!==SWARAJ_744_CATEGORY_SOURCE||row.source_type!=="manufacturer_specification"||!row.verified_at||!Number.isFinite(Date.parse(row.verified_at))||Date.parse(row.verified_at)>Date.now()||!row.evidence_text?.includes("744 XT (2WD)")||!row.evidence_text?.includes("Manufacturer CATEGORY, not precise rated/model horsepower.")||officialManufacturerSourceUrl(row,tractor.brand_name)!==SWARAJ_744_CATEGORY_SOURCE)return null;
 const copy=CATEGORY_COPY[lang];
 const record=technicalRecordReference(row,specificationAnchors(tractor.specifications));
 if(!record)return null;
 return {...copy,answer:copy.answer.replace("31–40","46–50"),snippet:copy.snippet.replace("31–40","46–50"),sourceUrl:SWARAJ_744_CATEGORY_SOURCE,record};
}
export function reviewedManufacturerPowerCategory(tractor:PowerCategoryModel,lang:Locale){
 if(tractor.tractor_id==="c16bdd6d-be90-49d1-be80-43443be3743c")return reviewed744Category(tractor,lang);
 if(tractor.tractor_id!=="7c7b069f-e650-4e5b-9976-c8264d80cf5b"||tractor.brand_name!=="Swaraj"||tractor.model_name!=="735 FE"||tractor.market!=="India"||tractor.variant!==null||tractor.model_year!==null)return null;
 const rows=tractor.specifications.filter(spec=>/^engine_.*power/.test((spec.canonical_key||"").trim().toLowerCase()));
 if(rows.length!==1)return null;
 const row=rows[0];
 if(row.canonical_key!=="engine_power_range"||row.spec_value!=="31-40"||row.unit!=="HP"||row.measurement_standard!==null||row.rated_rpm!==null||row.source_url!==SWARAJ_735_CATEGORY_SOURCE||row.source_type!=="official_product_specification"||!row.verified_at||!Number.isFinite(Date.parse(row.verified_at))||Date.parse(row.verified_at)>Date.now()||!row.evidence_text?.includes("manufacturer CLASS range, not exact output")||officialManufacturerSourceUrl(row,tractor.brand_name)!==SWARAJ_735_CATEGORY_SOURCE)return null;
 const record=technicalRecordReference(row,specificationAnchors(tractor.specifications));
 if(!record)return null;
 return {...CATEGORY_COPY[lang],sourceUrl:SWARAJ_735_CATEGORY_SOURCE,record};
}

type Candidate={
  value:number;
  unit:string;
  sourceUrl:string;
  sourceType:"manufacturer"|"independent";
  standard:string|null;
  ratedRpm:number|null;
  key:string;
  originalDisplacementCc:number|null;
  record:TechnicalRecordReference;
};
type Field={
 id:AnswerField|AdditionalAnswerField;
 keys:readonly string[];
 unit:string;
 min:number;
 max:number;
};
const fields:readonly Field[]=[
 {id:"rated-power",keys:["engine_power","engine_rated_power","rated_engine_power"],unit:"hp",min:5,max:999},
 {id:"pto-power",keys:["pto_power_hp","rear_pto_power_hp"],unit:"hp",min:5,max:999},
 // Engine displacement alone permits an exact cm³-to-litre conversion.
 // Mass, hydraulic force, engine/PTO power and other units are not interchanged.
 // Optional hitch equipment and measurement points are not normalized away.
 {id:"engine-displacement",keys:["engine_displacement","engine_displacement_l"],unit:"l",min:0.5,max:35},
 {id:"rear-hitch-lift",keys:["rear_lift_capacity","rear_lift_capacity_kg","rear_hitch_lift_capacity_kg"],unit:"kg",min:100,max:30000},
 {id:"wheelbase",keys:["wheelbase","wheelbase_mm"],unit:"mm",min:800,max:7000},
 {id:"fuel",keys:["fuel_tank_capacity","fuel_tank_capacity_l"],unit:"l",min:5,max:3000},
 {id:"engine-cylinders",keys:["engine_cylinders"],unit:"count",min:1,max:16},
 {id:"hydraulic-main-flow",keys:["hydraulic_main_flow"],unit:"l/min",min:1,max:500},
 {id:"hydraulic-implement-flow",keys:["hydraulic_implement_flow"],unit:"l/min",min:1,max:500},
 {id:"hydraulic-total-flow",keys:["hydraulic_total_flow"],unit:"l/min",min:1,max:800},
 {id:"hydraulic-steering-flow",keys:["hydraulic_steering_flow"],unit:"l/min",min:1,max:300},
 {id:"ground-clearance",keys:["ground_clearance"],unit:"mm",min:50,max:2000},
];

function evidenceSource(spec:PublicSpec,brand:string){
 const official=officialManufacturerSourceUrl(spec,brand);
 if(official)return {sourceUrl:official,sourceType:"manufacturer" as const};
 const independent=reviewedIndependentSourceUrl(spec);
 return independent?{sourceUrl:independent,sourceType:"independent" as const}:null;
}
function evidenceUnit(spec:PublicSpec,field:Field):string|null {
 const unit=(spec.unit||"").trim().toLowerCase().replace("litres","l").replace("liters","l");
 if(field.unit==="count")return ["","count","cylinder","cylinders","adet"].includes(unit)?"count":null;
 if(field.unit==="l/min"){
  if(["l/min","lpm"].includes(unit))return "l/min";
  if(["us gal/min","us gpm"].includes(unit))return "US gal/min";
  return null;
 }
 if(field.id==="ground-clearance")return ["mm","in"].includes(unit)?unit:null;
 if(field.id==="engine-displacement"&&spec.canonical_key==="engine_displacement"&&["cc","cm³","cm3"].includes(unit))return "l";
 if(field.unit==="l")return ["l","liter","litre"].includes(unit)?"l":null;
 return unit===field.unit?unit:null;
}
function displacementCc(spec:PublicSpec,field:Field):number|null {
 if(field.id!=="engine-displacement"||spec.canonical_key!=="engine_displacement"||!["cc","cm³","cm3"].includes((spec.unit||"").trim().toLowerCase()))return null;
 const raw=spec.spec_value.trim();
 return /^\d{1,5}(?:[.,]\d{1,2})?$/.test(raw)?Number(raw.replace(",",".")):null;
}
function parseValue(spec:PublicSpec,field:Field):number|null {
 const unit=evidenceUnit(spec,field);
 if(unit===null)return null;
 const raw=spec.spec_value.trim();
 const sourceCc=field.id==="engine-displacement"&&spec.canonical_key==="engine_displacement"&&["cc","cm³","cm3"].includes((spec.unit||"").trim().toLowerCase());
 const cc=displacementCc(spec,field);
 if(sourceCc&&cc===null)return null;
 const precision=field.id==="engine-displacement"&&!sourceCc?5:2;
 if(!(precision===5?/^\d{1,5}(?:[.,]\d{1,5})?$/:/^\d{1,5}(?:[.,]\d{1,2})?$/).test(raw))return null;
 const value=cc===null?Number(raw.replace(",",".")):Number((cc/1000).toFixed(5));
 // Inches have a distinct plausibility interval; do not convert or round.
 const min=unit==="in"?2:field.min;
 const max=unit==="in"?80:field.max;
 return Number.isFinite(value)&&value>=min&&value<=max&&(field.unit!=="count"||Number.isInteger(value))?value:null;
}
function selectUnambiguous(rows:PublicSpec[],field:Field,brand:string,anchors:ReadonlyMap<string,string>=specificationAnchors(rows)):Candidate|null{
 const candidates:Candidate[]=[];
 for(const spec of rows){
  const key=(spec.canonical_key||"").trim().toLowerCase();
  if(!field.keys.includes(key))continue;
  // Every public row for this exact field participates in the ambiguity gate.
  // Unsupported evidence must not disappear so that another value looks settled.
  const record=technicalRecordReference(spec,anchors);
  if(!record||!spec.evidence_text?.trim())return null;
  // A flattened horsepower-class endpoint is not an exact engine rating.
  if(field.id==="rated-power"&&/\b(?:power|hp)\s*(?:category|class|range)\b|\bengine\s*(?:power|hp)\s*[:–-]?\s*\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?/i.test((spec.spec_name||"")+" "+(spec.evidence_text||"")))return null;
  const source=evidenceSource(spec,brand);
  const value=parseValue(spec,field);
  if(!source)return null;
  // A second reviewed range or unit cannot substantiate one exact figure.
  if(value===null)return null;
  const standard=spec.measurement_standard?.trim()||null;
  const ratedRpm=spec.rated_rpm??null;
  if(ratedRpm!==null && (!Number.isFinite(ratedRpm)||ratedRpm<=0))return null;
  const unit=evidenceUnit(spec,field);
  if(unit===null)return null;
  candidates.push({value,unit,...source,standard,ratedRpm,key,originalDisplacementCc:displacementCc(spec,field),record});
 }
 if(!candidates.length)return null;
 // Rated, gross and maximum power measurements can differ. Do not average or
 // silently pick the highest figure. Different recorded standards fail closed.
 const uniqueValues=new Set(candidates.map(c=>c.value));
 const standards=new Set(candidates.map(c=>c.standard?.toLowerCase()||""));
 const keys=new Set(candidates.map(c=>c.key));
 if(uniqueValues.size!==1||standards.size!==1||new Set(candidates.map(c=>c.unit)).size!==1||new Set(candidates.map(c=>c.ratedRpm)).size!==1||(field.id==="rated-power"&&keys.size>1))return null;
 return candidates.sort((a,b)=>
  Number(b.sourceType==="manufacturer")-Number(a.sourceType==="manufacturer") ||
  a.sourceUrl.localeCompare(b.sourceUrl))[0];
}
/**
 * May the model's prominent horsepower summary be described as source-backed?
 * Use the same evidence, model identity, value and measurement conflict gate
 * already used for short factual answers. A matching database headline alone
 * never verifies engine/PTO/maximum power equivalence.
 */
export function matchedHeadlinePowerSource(
 tractor:Pick<TractorRecord,"brand_name"|"horsepower"|"specifications">
):{value:number;sourceUrl:string;sourceType:"manufacturer"|"independent"}|null{
 const headline=tractor.horsepower;
 if(typeof headline!=="number"||!Number.isFinite(headline))return null;
 const candidate=selectUnambiguous(tractor.specifications,fields[0],tractor.brand_name);
 if(!candidate||candidate.value!==headline)return null;
 return {value:candidate.value,sourceUrl:candidate.sourceUrl,sourceType:candidate.sourceType};
}

// Short nominal facts for search previews. Reuse the exact reviewed evidence
// gate. Do not summarize PTO, lift, test performance or fuel consumption here:
// those require additional measurement context. Manufacturer-only provenance
// is explicit; independent or ambiguous values remain in their own context.
const NOMINAL_SNIPPET_COPY:Record<Locale,{displacement:(n:string)=>string;tank:(n:string)=>string}>={
 en:{displacement:n=>`Manufacturer: ${n} L engine displacement.`,tank:n=>`Manufacturer: ${n} L fuel tank.`},
 tr:{displacement:n=>`Üretici verisi: ${n} L motor hacmi.`,tank:n=>`Üretici verisi: ${n} L yakıt deposu.`},
 zh:{displacement:n=>`厂家数据：发动机排量 ${n} L。`,tank:n=>`厂家数据：油箱容积 ${n} L。`},
 hi:{displacement:n=>`निर्माता के अनुसार इंजन क्षमता: ${n} L।`,tank:n=>`निर्माता के अनुसार ईंधन टैंक: ${n} L।`},
 "pt-br":{displacement:n=>`Fabricante: cilindrada do motor de ${n} L.`,tank:n=>`Fabricante: tanque de combustível de ${n} L.`},
 fr:{displacement:n=>`Constructeur : cylindrée de ${n} L.`,tank:n=>`Constructeur : réservoir de carburant de ${n} L.`},
 de:{displacement:n=>`Herstellerangabe: ${n} l Hubraum.`,tank:n=>`Herstellerangabe: ${n} l Kraftstofftank.`},
 ru:{displacement:n=>`По данным производителя: объём двигателя ${n} л.`,tank:n=>`По данным производителя: топливный бак ${n} л.`},
 ja:{displacement:n=>`メーカー公表の排気量：${n} L。`,tank:n=>`メーカー公表の燃料タンク容量：${n} L。`},
 es:{displacement:n=>`Fabricante: cilindrada de ${n} L.`,tank:n=>`Fabricante: depósito de combustible de ${n} L.`},
};
const WHEELBASE_SNIPPET:Record<Locale,(n:string)=>string>={
 en:n=>`Manufacturer: ${n} mm wheelbase.`,tr:n=>`Üretici verisi: ${n} mm dingil mesafesi.`,zh:n=>`厂家数据：轴距 ${n} mm。`,hi:n=>`निर्माता के अनुसार व्हीलबेस: ${n} mm।`,
 "pt-br":n=>`Fabricante: distância entre eixos de ${n} mm.`,fr:n=>`Constructeur : empattement de ${n} mm.`,de:n=>`Herstellerangabe: ${n} mm Radstand.`,ru:n=>`По данным производителя: колёсная база ${n} мм.`,ja:n=>`メーカー公表のホイールベース：${n} mm。`,es:n=>`Fabricante: distancia entre ejes de ${n} mm.`,
};
export function nominalManufacturerSnippet(
 tractor:Pick<TractorRecord,"brand_name"|"specifications">&Partial<Pick<TractorRecord,"tractor_id"|"model_name"|"variant"|"market"|"model_year">>,lang:Locale,includeWheelbase=false
):string|null {
 // On the Turkish 8095 page, surface the documented tank capacity first.
 // Both candidates still pass the same source, unit and ambiguity checks.
 const preferTank = lang === "tr" && tractor.tractor_id === "163f043b-3592-4fd8-8d71-a2a6fc5d6a7a"
   && tractor.brand_name === "Tümosan" && tractor.model_name === "8095"
   && tractor.market === "Türkiye" && tractor.variant === null && tractor.model_year === null;
 const ids: ("fuel"|"engine-displacement"|"wheelbase")[] = preferTank
   ? ["fuel","engine-displacement"] : ["engine-displacement","fuel"];
 if(includeWheelbase)ids.push("wheelbase");
 // Build anchors from the ENTIRE specification list, including unrelated
 // fields, so duplicate IDs never become a valid link after filtering.
 let anchors:ReturnType<typeof specificationAnchors>|undefined;
 for(const id of ids){
  if(id==="engine-displacement"&&hasUnresolvedTigreDisplacement(tractor))continue;
  const field=fields.find(f=>f.id===id);
  if(!field)continue;
  // The optional wheelbase fact requires every matching public row to be supported;
  // never choose a nominal value from a contradictory or unreviewed configuration.
  if(id==="wheelbase"&&tractor.specifications.filter(spec=>field.keys.includes((spec.canonical_key||"").trim().toLowerCase())).some(spec=>!spec.verified_at||!Number.isFinite(Date.parse(spec.verified_at))||Date.parse(spec.verified_at)>Date.now()||!officialManufacturerSourceUrl(spec,tractor.brand_name)))continue;
  anchors??=specificationAnchors(tractor.specifications);
  const candidate=selectUnambiguous(tractor.specifications,field,tractor.brand_name,anchors);
  if(!candidate||candidate.sourceType!=="manufacturer"||candidate.ratedRpm!==null)continue;
  // These are nominal capacities, not a measured output. Leave any explicitly
  // conditional or equipment-dependent values to the complete technical row.
  const standard=candidate.standard?.trim();
  if(standard&&!/^(?:official brochure|manufacturer specification|manufacturer brochure)$/i.test(standard))continue;
  const n=formatNumber(candidate.value,lang,id==="engine-displacement"?5:2);
  const copy=NOMINAL_SNIPPET_COPY[lang];
  return id==="engine-displacement"?copy.displacement(n):id==="fuel"?copy.tank(n):WHEELBASE_SNIPPET[lang](n);
 }
 return null;
}

const text={
 en:{
  rated:(name:string,v:string,s:string)=>({
   question:`What verified engine power is reported for ${name}?`,
   answer:`${name}: A reviewed source reports ${v} hp of engine power${s}. This is an engine measurement, not a PTO or drawbar power test. Check the exact model and test conditions in the linked source.`,
  }),
  pto:(name:string,v:string,s:string)=>({
   question:`What published PTO power is documented for ${name}?`,
   answer:`${name}: A reviewed source reports ${v} hp at the PTO${s}. PTO output should not be confused with rated engine power. Verify the speed and test method before comparing another model.`,
  }),
  "engine-displacement":(name:string,v:string,s:string)=>({
   question:`What is the documented engine displacement of ${name}?`,
   answer:`${name}: The reviewed technical source lists an engine displacement of ${v} litres${s}. Displacement is engine volume, not horsepower or fuel consumption. Check the exact variant in the linked source.`,
  }),
  "rear-hitch-lift":(name:string,v:string,s:string)=>({
   question:`What rear hitch lift capacity is documented for ${name}?`,
   answer:`${name}: A reviewed source lists ${v} kg for the rear hitch lift capacity${s}. Capacity depends on the measurement point and fitted equipment; confirm the conditions before comparing tractors.`,
  }),
  wheelbase:(name:string,v:string,s:string)=>({
   question:`What is the documented wheelbase of ${name}?`,
   answer:`${name}: The reviewed specification gives a wheelbase of ${v} mm${s}. Wheelbase is the distance between front and rear axle centres, not the tractor's overall length.`,
  }),
  fuel:(name:string,v:string,s:string)=>({
   question:`How large is the documented fuel tank of ${name}?`,
   answer:`${name}: The reviewed source lists a fuel tank capacity of ${v} litres${s}. Tank size does not tell you the tractor's fuel consumption per hour.`,
  })
 },
 tr:{
  rated:(name:string,v:string,s:string)=>({
   question:`${name} modelinin kaynaklı motor gücü kaç beygir?`,
   answer:`${name}: İncelenen kaynakta motor gücü ${v} HP olarak belirtiliyor${s}. Bu değer kuyruk mili veya tekerleklerde ölçülen güç değildir. Doğru model ve test koşullarını bağlantılı kaynaktan kontrol edin.`,
  }),
  pto:(name:string,v:string,s:string)=>({
   question:`${name} modelinin belgelenmiş kuyruk mili gücü kaç HP?`,
   answer:`${name}: İncelenen kaynak kuyruk mili gücünü ${v} HP olarak veriyor${s}. Bu sayı motor beygiriyle aynı şey değildir. Başka traktörle karşılaştırırken PTO devrini ve ölçüm yöntemini kontrol edin.`,
  }),
  "engine-displacement":(name:string,v:string,s:string)=>({
   question:`${name} modelinin belgelenmiş motor hacmi kaç litre?`,
   answer:`${name}: İncelenen teknik kaynakta motor hacmi ${v} litre olarak belirtiliyor${s}. Motor hacmi, beygir gücü veya yakıt tüketimi değildir. Varyantı bağlantılı kaynaktan kontrol edin.`,
  }),
  "rear-hitch-lift":(name:string,v:string,s:string)=>({
   question:`${name} modelinin belgelenmiş arka kaldırma kapasitesi kaç kilogram?`,
   answer:`${name}: İncelenen kaynak arka askı kaldırma kapasitesini ${v} kg olarak veriyor${s}. Değer ölçüm noktasına ve takılı donanıma bağlı olabilir; modelleri karşılaştırmadan önce koşulları kontrol edin.`,
  }),
  wheelbase:(name:string,v:string,s:string)=>({
   question:`${name} modelinin dingil mesafesi kaç milimetre?`,
   answer:`${name}: Kaynağa bağlı teknik değere göre dingil mesafesi ${v} mm${s}. Bu, ön ve arka aksların merkezleri arasındaki mesafedir; traktörün toplam uzunluğu değildir.`,
  }),
  fuel:(name:string,v:string,s:string)=>({
   question:`${name} modelinin mazot deposu kaç litre?`,
   answer:`${name}: İncelenen teknik kaynakta yakıt deposu ${v} litre olarak belirtiliyor${s}. Depo hacmi, traktörün saatte kaç litre yakıt tükettiğini göstermez.`,
  })
 }
} as const;
// Fixed internal language/precision combinations only. No model or visitor
// values are cached, and incomplete ICU retains the same formatter behavior.
const evidenceNumberFormats=new Map<string,Intl.NumberFormat>();
function formatNumber(value:number,lang:AnswerLanguage,maximumFractionDigits=2){
 const locale=lang==="tr"?"tr-TR":lang==="en"?"en-US":LOCALE_TAGS[lang];
 const key=locale+":"+maximumFractionDigits;
 let format=evidenceNumberFormats.get(key);
 if(!format){
  format=new Intl.NumberFormat(locale,{maximumFractionDigits});
  if(Object.hasOwn(LOCALE_TAGS,lang)&&[2,5].includes(maximumFractionDigits))evidenceNumberFormats.set(key,format);
 }
 return format.format(value);
}
function safeStandard(s:string|null):string {
 // Include concise, printable test context only. Never turn large database notes
 // or arbitrary HTML into a confident interpretation.
 if(!s||s.length>90||/[<>\r\n]/.test(s))return "";
 return s;
}
export function modelEvidenceAnswers(tractor:Pick<TractorRecord,"brand_name"|"model_name"|"specifications">&Partial<Pick<TractorRecord,"tractor_id"|"variant"|"market"|"model_year">>,lang:AnswerLanguage):EvidenceAnswer[]{
 const baseName=tractor.brand_name+" "+tractor.model_name;
 const variant=tractor.variant?.trim();
 // Preserve short, actual variant identities such as GEAR vs HST; long
 // source/marketing notes remain in the original visible record and source.
 const shortIdentity=(value:string|null|undefined,max:number):string|null=>{
  const clean=value?.trim();
  return clean&&clean.length<=max&&!/[<>\r\n]/.test(clean)?clean:null;
 };
 const shortVariant=shortIdentity(variant,24);
 const variantName=shortVariant&&!baseName.toLowerCase().includes(shortVariant.toLowerCase())?baseName+" ("+shortVariant+")":baseName;
 // Recorded identity only; no market or year inferred from page language.
 const market=shortIdentity(tractor.market,40);
 const localizedMarket=market?shortIdentity(marketDisplayName(market,lang),60):null;
 const year=Number.isInteger(tractor.model_year)&&Number(tractor.model_year)>0?String(tractor.model_year):null;
 const scope=[localizedMarket,year].filter(Boolean).join(" · ");
 const name=variantName+(scope?" — "+scope:"");
 const answers:EvidenceAnswer[]=[];
 const category=reviewedManufacturerPowerCategory(tractor,lang)??reviewedSonalikaCategory(tractor,lang);
 if(category)answers.push({id:"manufacturer-power-category",question:category.question(name),answer:name+": "+category.answer,sourceUrl:category.sourceUrl,sourceType:"manufacturer",guidePath:hasModelAnswerTermGuides(lang)?"/guides/tractor-engine-power-and-torque/":null,measurementNote:null,record:category.record});
 let anchors:ReturnType<typeof specificationAnchors>|undefined;
 for(const field of fields){
  if(field.id==="engine-displacement"&&hasUnresolvedTigreDisplacement(tractor))continue;
  if(field.id==="engine-cylinders"&&hasUnresolvedSteyrCylinders(tractor))continue;
  if(tractor.specifications.some(spec=>field.keys.includes((spec.canonical_key||"").trim().toLowerCase())&&isUnresolvedComparisonSpec(tractor,spec)))continue;
  anchors??=specificationAnchors(tractor.specifications);
  const found=selectUnambiguous(tractor.specifications,field,tractor.brand_name,anchors);
  if(!found)continue;
  const originalLanguage=lang==="en"||lang==="tr";
  const standard=originalLanguage?safeStandard(found.standard):"";
  const standardSuffix=standard?(lang==="tr"?" (ölçüm bilgisi: "+standard+")":" (reported context: "+standard+")"):"";
  const rpm=found.ratedRpm===null?null:formatNumber(found.ratedRpm,lang)+" "+MODEL_ANSWER_UI[lang].rpm;
  const originalVolume=found.originalDisplacementCc===null?null:formatNumber(found.originalDisplacementCc,lang)+" cm³";
  const measurementNote=[standard&&!isAdditionalAnswerField(field.id)?null:found.standard,rpm,originalVolume].filter(Boolean).join(" · ")||null;
  const v=formatNumber(found.value,lang,field.id==="engine-displacement"?5:2);
  const copy=isAdditionalAnswerField(field.id)?additionalEvidenceCopy(lang,field.id,name,v,found.unit):lang==="en"||lang==="tr"
   ? (text[lang] as Record<string,(n:string,v:string,s:string)=>{question:string;answer:string}>)[field.id==="rated-power"?"rated":field.id==="pto-power"?"pto":field.id](name,v,standardSuffix)
   : localizedEvidenceCopy(lang,field.id,name,v);
  answers.push({
   id:field.id,question:copy.question,answer:copy.answer,measurementNote,
   sourceUrl:found.sourceUrl,sourceType:found.sourceType,record:found.record,
   guidePath:!hasModelAnswerTermGuides(lang)?null:field.id==="rated-power"?"/guides/tractor-engine-power-and-torque/":
     field.id==="pto-power"?"/guides/pto-and-power-take-off/":
     field.id==="rear-hitch-lift"?"/guides/tractor-hydraulic-lift-explained/":
     null
  });
  // At most one answer per exact field; keep every independently qualified original fact.
 }
 answers.push(...documentedPowerAnswers(tractor,name,lang));
 return answers;
}
