/** Shared input composition and localized count presentation.
 * No query storage, network access or URL mutation in this module.
 */
const tags={en:"en",tr:"tr",zh:"zh-Hans",hi:"hi","pt-br":"pt-BR",fr:"fr",de:"de",ru:"ru",ja:"ja",es:"es"};
// Cache only the fixed supported locale tags. No unbounded visitor-key cache.
const supportedTags=new Set(Object.values(tags));
const countFormatters=new Map();
function countFormatter(locale){
 const tag=Object.hasOwn(tags,locale)?tags[locale]:locale;
 if(!supportedTags.has(tag))return new Intl.NumberFormat(tag);
 let formatter=countFormatters.get(tag);
 if(!formatter){formatter=new Intl.NumberFormat(tag);countFormatters.set(tag,formatter);}
 return formatter;
}
export function formatResultCount(template,visible,total,locale){
 if(!Number.isSafeInteger(visible)||!Number.isSafeInteger(total)||visible<0||total<visible)throw new RangeError("Invalid catalogue count");
 if(typeof template!=="string")throw new TypeError("Invalid catalogue count template");
 // Legacy templates with no placeholders must remain harmless.
 const number=countFormatter(locale);
 return template.replaceAll("{visible}",number.format(visible)).replaceAll("{total}",number.format(total));
}
/** Keep the previous committed query during composition, including when
 * another filter changes. Reset synchronizes programmatic edits without
 * invoking the search callback twice. */
export function bindCommittedSearch(input,apply){
 let composing=false,last=input.value;
 const commit=()=>{const next=input.value;if(next===last)return;last=next;apply(next);};
 input.addEventListener("compositionstart",()=>{composing=true;});
 input.addEventListener("compositionend",()=>{composing=false;commit();});
 input.addEventListener("input",event=>{
  // Deferred initialization can miss compositionstart. Once a native
  // composing input is observed, keep the last committed query until end.
  if(event?.isComposing){composing=true;return;}
  if(!composing)commit();
 });
 return {value:()=>last,isComposing:()=>composing,reset(){composing=false;last=input.value;}};
}
