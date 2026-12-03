// Independent locale cases may be divided only when no assertion depends on
// state from a preceding locale. Keep all ten language identities exactly once.
export const TEN_LOCALES=Object.freeze(["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]);
export function partitionTenLocales(entries,localeOf=x=>x){
 if(!Array.isArray(entries)||entries.length!==TEN_LOCALES.length||typeof localeOf!=="function")throw Error("Expected ten locale cases");
 const keys=entries.map(localeOf);
 if(new Set(keys).size!==TEN_LOCALES.length||TEN_LOCALES.some(key=>!keys.includes(key)))throw Error("Missing, duplicate or unknown locale");
 return Array.from({length:5},(_,i)=>entries.slice(i*2,i*2+2));
}
