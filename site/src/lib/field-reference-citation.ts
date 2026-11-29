import {localizedPath,type Locale} from "./locales.ts";
const copy:Record<Locale,readonly [string,string,string]>={
 en:["Cite this calculation","Field capacity reference table","This table contains illustrative calculations, not measured tractor performance."],
 tr:["Bu hesaplamaya atıf yap","Tarla iş kapasitesi referans tablosu","Tablo örnek hesaplamalar içerir; ölçülmüş traktör performansı değildir."],
 zh:["引用此计算","田间作业能力参考表","此表为示例计算，并非拖拉机实测性能。"],
 hi:["इस गणना का संदर्भ दें","खेत कार्य क्षमता संदर्भ तालिका","तालिका में उदाहरणात्मक गणनाएँ हैं, ट्रैक्टर का मापा गया प्रदर्शन नहीं।"],
 "pt-br":["Citar este cálculo","Tabela de referência de capacidade de campo","A tabela contém cálculos ilustrativos, não desempenho medido do trator."],
 fr:["Citer ce calcul","Tableau de référence du débit de chantier","Ce tableau présente des calculs illustratifs, non des performances mesurées du tracteur."],
 de:["Diese Berechnung zitieren","Referenztabelle zur Flächenleistung","Die Tabelle enthält Beispielrechnungen, keine gemessene Traktorleistung."],
 ru:["Сослаться на этот расчёт","Справочная таблица полевой производительности","В таблице приведены расчётные примеры, а не измеренные показатели трактора."],
 ja:["この計算を引用する","ほ場作業能力の参考表","この表は計算例であり、トラクターの実測性能ではありません。"],
 es:["Citar este cálculo","Tabla de referencia de capacidad de campo","La tabla contiene cálculos ilustrativos, no rendimiento medido del tractor."],
};
export function fieldReferenceCitation(lang:Locale){
 const [label,title,note]=copy[lang];
 const url=new URL(localizedPath(lang,"/guides/farm-cost-calculator/")+"#field-capacity-reference","https://tractorvs.com").href;
 return {label,note,url,text:"TractorVS — "+title+". "+url};
}
