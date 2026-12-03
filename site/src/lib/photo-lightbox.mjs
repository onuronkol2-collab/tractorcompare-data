// Only the existing approved photo metadata reaches this presentation boundary.
// Relative source or rights links must not silently resolve to the current page.
export function photoDialogUrl(raw,origin,allowRootRelative=false){
 if(typeof raw!=="string"||!raw.trim()||/[\u0000-\u001f\u007f\\]/u.test(raw))return null;
 const value=raw.trim(),absolute=/^https?:\/\//i.test(value),local=allowRootRelative&&/^\/(?!\/)/.test(value);
 if(!absolute&&!local)return null;
 try{
  const u=new URL(value,origin);
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password||local&&u.origin!==origin)return null;
  return u.href;
 }catch{return null;}
}
const loadErrors=Object.freeze({
 en:"The full-size photo could not be loaded. The credited source and license are available below.",
 tr:"Tam boyutlu fotoğraf yüklenemedi. Fotoğraf kaynağı ve lisansı aşağıda bulunuyor.",
 zh:"无法加载完整尺寸的照片。下方仍提供署名来源和许可信息。",
 hi:"पूर्ण आकार की फ़ोटो लोड नहीं हो सकी। श्रेयित स्रोत और लाइसेंस नीचे उपलब्ध हैं।",
 "pt-br":"Não foi possível carregar a foto em tamanho integral. A fonte creditada e a licença estão abaixo.",
 fr:"La photo en taille réelle n’a pas pu être chargée. La source créditée et la licence sont disponibles ci-dessous.",
 de:"Das Foto in voller Größe konnte nicht geladen werden. Die Quellenangabe und Lizenz stehen unten.",
 ru:"Не удалось загрузить полноразмерную фотографию. Источник с указанием авторства и лицензия доступны ниже.",
 ja:"フルサイズの写真を読み込めませんでした。出典とライセンスは下に記載されています。",
 es:"No se pudo cargar la foto a tamaño completo. La fuente acreditada y la licencia están disponibles abajo."
});
export function photoLoadErrorText(locale){
 return Object.hasOwn(loadErrors,locale)?loadErrors[locale]:loadErrors.en;
}
