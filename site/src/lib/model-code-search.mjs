/** Search-only matching of separator variations. Never use as a model ID,
 * alias registry, canonical URL, source match, photo match or data merge key. */
export function compactModelCode(normalized){
 if(typeof normalized!=="string"||normalized.length>64||!/^[a-z0-9]+(?:[ .-]+[a-z0-9]+)*$/.test(normalized))return null;
 const compact=normalized.replace(/[ .-]/g,"");
 if(compact.length>32||(compact.match(/[0-9]/g)||[]).length<2)return null;
 return compact;
}
/** Brand and model must be separate normalized catalogue fields.
 * Caller keeps original literal matching and ranking as the first choice. */
export function modelCodeForQuery(normalizedQuery,normalizedBrand){
 if(typeof normalizedQuery!=="string"||normalizedQuery.length>100||typeof normalizedBrand!=="string")return null;
 const prefix=normalizedBrand?normalizedBrand+" ":null;
 const candidate=prefix&&normalizedQuery.startsWith(prefix)?normalizedQuery.slice(prefix.length):normalizedQuery;
 return compactModelCode(candidate);
}
export function matchesModelCode(normalizedQuery,normalizedBrand,modelCode){
 return Boolean(modelCode)&&modelCodeForQuery(normalizedQuery,normalizedBrand)===modelCode;
}
