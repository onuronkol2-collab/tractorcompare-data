/** Locale-aware literal token search, no regex interpolation or network. */
export function normalizeModelSearch(value){
 return typeof value==="string"?value.normalize("NFKD").replace(/(\p{Script=Latin})\p{M}+/gu,"$1").normalize("NFC").toLowerCase().replace(/ı/g,"i").trim().replace(/\s+/g," "):"";
}
export function matchingModelIndexes(names,query){
 if(!Array.isArray(names)||typeof query!=="string"||query.length>120)return [];
 const tokens=normalizeModelSearch(query).split(" ").filter(Boolean);
 // Normalize each row at most once per multi-token query. Empty searches
 // preserve every present row (including the legacy sparse-array behavior).
 const matches=[];
 names.forEach((name,index)=>{
  if(!tokens.length){matches.push(index);return;}
  const key=normalizeModelSearch(name);
  if(tokens.every(token=>key.includes(token)))matches.push(index);
 });
 return matches;
}
