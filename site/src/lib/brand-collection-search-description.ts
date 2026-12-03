import {LOCALE_TAGS,type Locale} from "./locales.ts";
import {brandDirectoryText} from "./brand-directory-i18n.ts";

// Metadata only. Keep the full visible directory scope, exact manufacturer
// identity, actual published record count, and available-source qualification.
// 160 is an editorial advisory, not an indexing or ranking requirement.
const compactScope:Record<Locale,string>={
 en:"Browse models by market and available source links. Not the manufacturer's full range.",
 tr:"Modelleri pazara ve mevcut kaynaklara göre inceleyin. Üreticinin tüm ürünlerini kapsamaz.",
 zh:"按市场和现有来源链接浏览型号，并非制造商的完整产品范围。",
 hi:"बाज़ार और उपलब्ध स्रोत लिंक के अनुसार मॉडल देखें। निर्माता की पूरी उत्पाद श्रेणी नहीं।",
 "pt-br":"Consulte modelos por mercado e fontes disponíveis. Não cobre toda a linha da fabricante.",
 fr:"Consultez les modèles par marché et sources disponibles. Pas toute la gamme du constructeur.",
 de:"Modelle nach Markt und verfügbaren Quellen ansehen. Nicht das gesamte Herstellerangebot.",
 ru:"Модели по рынкам и доступным источникам. Не весь ассортимент производителя.",
 ja:"市場と利用可能な出典からモデルを探せます。メーカーの全製品は網羅していません。",
 es:"Consulta modelos por mercado y fuentes disponibles. No abarca toda la gama del fabricante."
};
export function brandCollectionSearchDescription(lang:Locale,name:string,recordCount:number):string{
 const copy=brandDirectoryText(lang);
 const identity=name+" — "+new Intl.NumberFormat(LOCALE_TAGS[lang]).format(recordCount)+" "+copy[3]+". ";
 const original=identity+copy[1];
 return original.length>160?identity+compactScope[lang]:original;
}
