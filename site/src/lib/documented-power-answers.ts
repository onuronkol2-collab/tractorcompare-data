import type {PublicSpec,TractorRecord} from "./catalog.ts";
import {officialManufacturerSourceUrl} from "./catalog.ts";
import {LOCALE_TAGS,type Locale} from "./locales.ts";
import type {EvidenceAnswer} from "./model-evidence-answers.ts";
import {hasModelAnswerTermGuides} from "./model-evidence-answer-i18n.ts";
import {isUnresolvedComparisonSpec} from "./manufacturer-conflicts.mjs";
import {specificationAnchors,technicalRecordReference} from "./technical-record-reference.ts";

// Exact key / source-context / name combinations observed in reviewed published
// records. They do not generalize to other rating standards or units.
const rules = [
 {id:"engine-rated-kw",keys:["engine_rated_power_ece_r120_kw"],kind:0},
 {id:"engine-maximum-kw",keys:["engine_max_power_kw","engine_max_power_ece_r120_kw","engine_max_power_iso14396_kw","engine_power_max_iso14396_kw"],kind:1},
 {id:"engine-boost-kw",keys:["engine_boost_power_kw"],kind:2},
] as const;
const copy:Record<Locale,readonly [string,string,string,string,string,string,string]>={
  "en": [
    "Rated engine power",
    "Maximum engine power",
    "Maximum boost power",
    "Manufacturer specification",
    "ISO standard number not specified in the brochure",
    "Engine output is not PTO or drawbar power. Check the operating conditions and rating method.",
    "Boost depends on operating conditions; it is not a continuous or PTO power guarantee."
  ],
  "tr": [
    "Anma motor gücü",
    "Azami motor gücü",
    "Takviyeli azami motor gücü",
    "Üretici teknik verisi",
    "Broşürde ISO standardının numarası belirtilmemiş",
    "Motor gücü, kuyruk mili veya çeki gücü değildir. Çalışma koşullarını ve ölçüm standardını kontrol edin.",
    "Takviyeli güç çalışma koşullarına bağlıdır; sürekli güç veya PTO gücü garantisi değildir."
  ],
  "zh": [
    "额定发动机功率",
    "最大发动机功率",
    "增功最大功率",
    "厂家技术资料",
    "手册未注明 ISO 标准编号",
    "发动机功率并非动力输出轴或牵引功率，请核对工况与额定方法。",
    "增功取决于工况，并非持续输出或 PTO 功率保证。"
  ],
  "hi": [
    "रेटेड इंजन शक्ति",
    "अधिकतम इंजन शक्ति",
    "बूस्ट के साथ अधिकतम शक्ति",
    "निर्माता के तकनीकी आँकड़े",
    "ब्रोशर में ISO मानक की संख्या नहीं दी गई",
    "इंजन शक्ति PTO या ड्रॉबार शक्ति नहीं है। संचालन स्थितियाँ और रेटिंग की विधि जाँचें।",
    "बूस्ट संचालन स्थितियों पर निर्भर है; यह लगातार उपलब्ध या PTO शक्ति की गारंटी नहीं है।"
  ],
  "pt-br": [
    "Potência nominal do motor",
    "Potência máxima do motor",
    "Potência máxima com boost",
    "Especificação do fabricante",
    "Número da norma ISO não informado na brochura",
    "Potência do motor não é potência na TDP nem na barra de tração. Verifique as condições e o método de medição.",
    "O boost depende das condições de operação; não garante potência contínua nem potência na TDP."
  ],
  "fr": [
    "Puissance moteur nominale",
    "Puissance moteur maximale",
    "Puissance maximale avec boost",
    "Donnée technique du constructeur",
    "Numéro de la norme ISO non précisé dans la brochure",
    "La puissance moteur n'est pas la puissance à la prise de force ni à la barre de traction. Vérifiez les conditions et la méthode de mesure.",
    "Le boost dépend des conditions de fonctionnement ; il ne garantit pas une puissance continue ni à la prise de force."
  ],
  "de": [
    "Motornennleistung",
    "Maximale Motorleistung",
    "Maximale Boost-Leistung",
    "Technische Herstellerangabe",
    "ISO-Normnummer im Prospekt nicht angegeben",
    "Motorleistung ist nicht Zapfwellen- oder Zugleistung. Prüfen Sie Betriebsbedingungen und Messverfahren.",
    "Boost hängt von den Betriebsbedingungen ab und garantiert weder Dauerleistung noch Zapfwellenleistung."
  ],
  "ru": [
    "Номинальная мощность двигателя",
    "Максимальная мощность двигателя",
    "Максимальная мощность с форсированием",
    "Технические данные производителя",
    "Номер стандарта ISO в брошюре не указан",
    "Мощность двигателя не равна мощности на ВОМ или на тяговом устройстве. Проверьте условия работы и метод измерения.",
    "Форсирование зависит от условий работы и не гарантирует постоянную мощность или мощность на ВОМ."
  ],
  "ja": [
    "定格エンジン出力",
    "最大エンジン出力",
    "ブースト時最大出力",
    "メーカー技術資料",
    "カタログにISO規格番号の記載なし",
    "エンジン出力はPTO出力やけん引出力ではありません。運転条件と測定方法を確認してください。",
    "ブーストは運転条件に依存し、連続出力やPTO出力を保証するものではありません。"
  ],
  "es": [
    "Potencia nominal del motor",
    "Potencia máxima del motor",
    "Potencia máxima con refuerzo",
    "Especificación del fabricante",
    "Número de norma ISO no indicado en el folleto",
    "La potencia del motor no es la potencia en la TDF ni en la barra de tiro. Compruebe las condiciones y el método de medición.",
    "El refuerzo depende de las condiciones de funcionamiento; no garantiza potencia continua ni potencia en la TDF."
  ]
};
const conditions:Record<Locale,readonly [string,string,string]>={
  "en": [
    "without boost",
    "Boost operating conditions apply",
    "Boost may depend on PTO, road speed or traction"
  ],
  "tr": [
    "takviye olmadan",
    "Takviyeli güç çalışma koşullarına bağlıdır",
    "Takviye PTO'ya, yol hızına veya çeki koşullarına bağlı olabilir"
  ],
  "zh": [
    "不含增功",
    "增功有工况限制",
    "增功可能取决于PTO、行驶速度或牵引条件"
  ],
  "hi": [
    "बूस्ट के बिना",
    "बूस्ट की संचालन शर्तें लागू हैं",
    "बूस्ट PTO, सड़क गति या खिंचाव पर निर्भर हो सकता है"
  ],
  "pt-br": [
    "sem boost",
    "Aplicam-se condições de operação do boost",
    "O boost pode depender da TDP, velocidade em estrada ou tração"
  ],
  "fr": [
    "sans boost",
    "Conditions de fonctionnement du boost applicables",
    "Le boost peut dépendre de la PDF, de la vitesse routière ou de la traction"
  ],
  "de": [
    "ohne Boost",
    "Boost-Betriebsbedingungen gelten",
    "Boost kann von Zapfwelle, Fahrgeschwindigkeit oder Zugbetrieb abhängen"
  ],
  "ru": [
    "без форсирования",
    "Применяются условия работы форсирования",
    "Форсирование может зависеть от ВОМ, скорости движения или тяги"
  ],
  "ja": [
    "ブーストなし",
    "ブーストの作動条件が適用されます",
    "ブーストはPTO、走行速度またはけん引条件に依存する場合があります"
  ],
  "es": [
    "sin refuerzo",
    "Se aplican las condiciones de funcionamiento del refuerzo",
    "El refuerzo puede depender de la TDF, velocidad de circulación o tracción"
  ]
};
const valtraBrochure="https://www.valtra.com/content/dam/Brands/Valtra/en/Products/Brochures/2025/Valtra_Modelrange_brochure_2025_UK_screen-0201.pdf";
function approvedContext(spec:PublicSpec,brand:string):string|null{
 const k=spec.canonical_key,s=spec.measurement_standard,n=spec.spec_name;
 if(k==="engine_rated_power_ece_r120_kw"&&s==="ECE R120, nominal power"&&n==="Nominal motor gücü (ECE R120, kW)")return "ECE R120";
 if(k==="engine_max_power_ece_r120_kw"&&s==="ECE R120, maximum power"&&n==="Azami motor gücü (ECE R120, kW)")return "ECE R120";
 if(k==="engine_max_power_iso14396_kw"&&s==="ISO 14396"&&["Azami motor gücü (ISO 14396, kW)","Maximum power ISO 14396"].includes(n))return "ISO 14396";
 if(k==="engine_max_power_kw"&&["Max. power (kW)","Maximum engine power","Maximum engine power (kW)","Maximum engine power without boost"].includes(n)){
  if(s==="ECE R120"||s==="ECE R120; maximum engine power")return "ECE R120";
  if(s==="ISO TR 14396"||s==="ISO (number unspecified in brochure)")return s;
 }
 if(k==="engine_boost_power_kw"&&brand==="Valtra"&&spec.source_url===valtraBrochure&&n==="Maximum boost power (kW)"&&["Boost operating conditions apply","Boost may depend on PTO, road speed or traction","Boost conditions apply"].includes(s||""))return s;
 return null;
}
type Model=Pick<TractorRecord,"brand_name"|"model_name"|"specifications">&Partial<Pick<TractorRecord,"tractor_id"|"market"|"variant"|"model_year">>;
export function documentedPowerAnswers(tractor:Model,name:string,lang:Locale):EvidenceAnswer[]{
 const c=copy[lang],fmt=new Intl.NumberFormat(LOCALE_TAGS[lang],{maximumFractionDigits:2});
 const result:EvidenceAnswer[]=[];
 const anchors=specificationAnchors(tractor.specifications);
 for(const rule of rules){
  const rows=tractor.specifications.filter(s=>(rule.keys as readonly string[]).includes((s.canonical_key||"").trim().toLowerCase()));
  if(!rows.length)continue;
  const found=rows.map(s=>{
   const context=approvedContext(s,tractor.brand_name),source=officialManufacturerSourceUrl(s,tractor.brand_name);
   const record=technicalRecordReference(s,anchors);
   if(isUnresolvedComparisonSpec(tractor,s)||!record||!context||!source||s.unit?.trim().toLowerCase()!=="kw"||s.rated_rpm!==null||!/^\d{1,4}(?:\.\d{1,2})?$/.test(s.spec_value.trim()))return null;
   const value=Number(s.spec_value);
   return value>0&&value<=1000?{value,context,source,record,rawContext:s.measurement_standard,withoutBoost:s.spec_name==="Maximum engine power without boost"}:null;
  });
  if(found.some(x=>x===null))continue;
  const entries=found.filter((x):x is NonNullable<typeof x>=>x!==null);
  const first=entries[0];
  if(!first||entries.some(x=>x.value!==first.value||x.context!==first.context||x.rawContext!==first.rawContext||x.withoutBoost!==first.withoutBoost))continue;
  const selected=[...entries].sort((a,b)=>a.source.localeCompare(b.source)||a.record.id.localeCompare(b.record.id))[0];
  const label=c[rule.kind]+(first.withoutBoost?" ("+conditions[lang][0]+")":""),value=fmt.format(first.value);
  // Keep raw operating conditions for boost; do not invent a numbered ISO standard.
  const context=first.context==="ISO (number unspecified in brochure)"?c[4]:rule.kind===2?conditions[lang][first.rawContext==="Boost may depend on PTO, road speed or traction"?2:1]:first.context;
  result.push({id:rule.id,question:name+" — "+label+"?",answer:name+": "+label+" — "+value+" kW. "+c[3]+". "+c[rule.kind===2?6:5],sourceUrl:selected.source,sourceType:"manufacturer",record:selected.record,guidePath:hasModelAnswerTermGuides(lang)?"/guides/tractor-engine-power-and-torque/":null,measurementNote:context});
 }
 return result;
}
