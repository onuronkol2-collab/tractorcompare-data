/** Search-only Hindi brand spelling candidates. Not legal brand names, canonical
 * identity, transliteration of arbitrary models, market or variant evidence. */
const entries=Object.freeze([
 Object.freeze({brand:'mahindra',native:'महिंद्रा',terms:Object.freeze({'ओजा':'oja'})}),
 Object.freeze({brand:'sonalika',native:'सोनालिका',terms:Object.freeze({'टाइगर':'tiger'})}),
 Object.freeze({brand:'swaraj',native:'स्वराज',terms:Object.freeze({'ऑर्चर्ड':'orchard'})})
]);
const byBrand=new Map(entries.map(entry=>[entry.brand,entry]));
export function hindiBrandLabel(brand){
 return typeof brand==='string'?byBrand.get(brand.trim().toLowerCase())?.native??null:null;
}
/** Require the native brand to be the complete leading token; preserve all
 * other tokens. Do not drop colour, price, drive, suffix or unknown terms.
 * The caller must compare the exact record brand, not merely its search text. */
export function hindiBrandQuery(query,brand){
 if(typeof query!=='string'||query.length>100||typeof brand!=='string')return null;
 const entry=byBrand.get(brand.trim().toLowerCase());if(!entry)return null;
 const parts=query.normalize('NFC').trim().split(/\s+/u);
 if(parts[0]!==entry.native)return null;
 return [entry.brand,...parts.slice(1).map(part=>Object.hasOwn(entry.terms,part)?entry.terms[part]:part)].join(' ');
}
