import {LOCALE_TAGS, isLocale, localizedPath, type Locale} from "./locales.ts";

type Labels = [heading:string, description:string, search:string, catalogue:string, home:string];
const labels:Record<Locale, Labels> = {
  en:["Page not found","This address may have changed. You can look up the tractor by brand or model.","Search for a model","Tractor catalogue","Home"],
  tr:["Sayfa bulunamadı","Bu adres değişmiş olabilir. Aradığınız traktörü marka veya model adıyla bulabilirsiniz.","Model ara","Traktör kataloğu","Ana sayfa"],
  zh:["找不到页面","此地址可能已更改。您可以按品牌或型号查找拖拉机。","搜索型号","拖拉机目录","首页"],
  hi:["पृष्ठ नहीं मिला","इस पृष्ठ का पता बदल गया हो सकता है। आप ब्रांड या मॉडल के नाम से ट्रैक्टर खोज सकते हैं।","मॉडल खोजें","ट्रैक्टर सूची","मुखपृष्ठ"],
  "pt-br":["Página não encontrada","Este endereço pode ter mudado. Procure o trator pela marca ou pelo modelo.","Buscar modelo","Catálogo de tratores","Início"],
  fr:["Page introuvable","Cette adresse a peut-être changé. Recherchez le tracteur par marque ou par modèle.","Rechercher un modèle","Catalogue des tracteurs","Accueil"],
  de:["Seite nicht gefunden","Die Adresse hat sich möglicherweise geändert. Suchen Sie den Traktor nach Marke oder Modell.","Modell suchen","Traktorkatalog","Startseite"],
  ru:["Страница не найдена","Возможно, адрес изменился. Найдите трактор по марке или модели.","Найти модель","Каталог тракторов","Главная"],
  ja:["ページが見つかりません","ページのアドレスが変わった可能性があります。メーカー名や型式からトラクターを探せます。","型式で検索","トラクターカタログ","ホーム"],
  es:["Página no encontrada","Es posible que la dirección haya cambiado. Busca el tractor por marca o modelo.","Buscar un modelo","Catálogo de tractores","Inicio"],
};

export function notFoundContent(locale:Locale){
  const [heading,description,search,catalogue,home]=labels[locale];
  const links=[
    {href:localizedPath(locale,"/explore/"),label:search},
    {href:localizedPath(locale,"/tractors/"),label:catalogue},
    {href:localizedPath(locale,"/"),label:home},
  ];
  return {heading,description,links};
}

// Only literal editorial copy and allowlisted paths enter this document. The URL,
// query, cookies and language preferences are never interpolated or forwarded.
export function notFoundDocument(pathname:string){
  const segment=pathname.split("/")[1];
  const locale=isLocale(segment)?segment:"en";
  const {heading,description,links}=notFoundContent(locale);
  const languageTag=LOCALE_TAGS[locale];
  const html=`<!doctype html><html lang="${languageTag}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${heading} | TractorVS</title>
<style>html{color-scheme:light dark}body{font:1.1rem/1.55 system-ui,sans-serif;margin:0}main{max-width:40rem;margin:auto;padding:clamp(1.5rem,8vw,6rem) 1.25rem}h1{font-size:clamp(2rem,7vw,3rem);line-height:1.15}ul{padding-inline-start:1.3rem}a{display:inline-block;padding:.65rem 0;text-underline-offset:.2em}a:focus-visible{outline:3px solid currentColor;outline-offset:3px}</style>
<main><p>TractorVS · 404</p><h1>${heading}</h1><p>${description}</p>
<ul>${links.map(link=>`<li><a href="${link.href}">${link.label}</a></li>`).join("")}</ul></main></html>`;
  return {html,languageTag};
}
