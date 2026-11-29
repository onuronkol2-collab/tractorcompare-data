// UI-only: UTF-16 length deliberately matches textarea.maxLength.
// No persistence, validation, translation, or change to submitted content.
const TAGS=Object.freeze({en:'en',tr:'tr',zh:'zh-Hans',hi:'hi','pt-br':'pt-BR',fr:'fr',de:'de',ru:'ru',ja:'ja',es:'es'});
export function forumLanguageTag(locale){
 if(typeof locale!=='string')return null;
 const normalized=locale.trim().toLowerCase();
 if(normalized==='zh-hans')return TAGS.zh;
 return Object.hasOwn(TAGS,normalized)?TAGS[normalized]:null;
}
const segments=new Map();
export function forumWordCount(value,locale,Segmenter=globalThis.Intl?.Segmenter){
 const tag=forumLanguageTag(locale),text=String(value??'');
 if(!tag||typeof Segmenter!=='function')return null;
 if(!text.trim())return 0;
 try{
  // Test injection bypasses cache; unsupported locale/engine fails closed.
  let segmenter=Segmenter===globalThis.Intl?.Segmenter?segments.get(tag):null;
  if(!segmenter){
   if(!Segmenter.supportedLocalesOf([tag]).length)return null;
   segmenter=new Segmenter(tag,{granularity:'word'});
   if(Segmenter===globalThis.Intl?.Segmenter)segments.set(tag,segmenter);
  }
  let count=0;
  for(const part of segmenter.segment(text))if(part.isWordLike)count++;
  return count;
 }catch{return null;}
}
export function forumMetricText(value,maxLength,sourceLocale,uiLocale,copy,Segmenter=globalThis.Intl?.Segmenter){
 const text=String(value??'');
 const fmt=new Intl.NumberFormat(forumLanguageTag(uiLocale)||'en');
 const words=forumWordCount(text,sourceLocale,Segmenter);
 const length=fmt.format(text.length)+(Number.isSafeInteger(maxLength)&&maxLength>=0?'/'+fmt.format(maxLength):'');
 return [words===null?null:copy.words+': '+fmt.format(words),copy.characters+': '+length].filter(Boolean).join(' · ');
}
