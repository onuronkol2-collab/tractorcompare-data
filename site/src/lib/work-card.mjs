import {JOB_TYPES,MAX_JOBS,validJob,totals} from "./field-log.mjs";
export const MAX_CARD_BYTES=4096;
const keys=["format","version","kind","count","area","fuel","hours"];
const num=(v,lo,hi)=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi;
export function validateWorkCard(card){
 if(!card||typeof card!=="object"||Array.isArray(card)||Object.keys(card).length!==keys.length||keys.some(k=>!Object.hasOwn(card,k))||card.format!=="tractorvs-work-card"||card.version!==1||!JOB_TYPES.includes(card.kind)||!Number.isSafeInteger(card.count)||card.count<1||card.count>MAX_JOBS||!num(card.area,0.001*card.count*(1-1e-12),100000*card.count*(1+1e-12))||!num(card.fuel,0,1000000*card.count)||!num(card.hours,0.01*card.count*(1-1e-12),10000*card.count*(1+1e-12)))throw Error("invalid work card");
 return Object.fromEntries(keys.map(k=>[k,card[k]]));
}
export function makeWorkCard(rows,kind){
 if(!JOB_TYPES.includes(kind))throw Error("invalid operation");
 const valid=rows.filter(j=>validJob(j)&&j.kind===kind);if(!valid.length)return null;
 const t=totals(valid);
 return validateWorkCard({format:"tractorvs-work-card",version:1,kind,count:valid.length,area:t.area,fuel:t.fuel,hours:t.hours});
}
export function parseWorkCard(raw){if(typeof raw!=="string"||raw.length>MAX_CARD_BYTES||new TextEncoder().encode(raw).length>MAX_CARD_BYTES)throw Error("invalid file");return validateWorkCard(JSON.parse(raw))}
export function cardRates(card){const c=validateWorkCard(card);return {fuelPerArea:c.fuel/c.area,areaPerHour:c.area/c.hours,fuelPerHour:c.fuel/c.hours}}
export function compareCards(own,other){const a=validateWorkCard(own),b=validateWorkCard(other);if(a.kind!==b.kind)return null;const x=cardRates(a),y=cardRates(b);return {own:x,other:y,difference:Object.fromEntries(Object.keys(x).map(k=>[k,x[k]-y[k]]))}}

// Relative differences describe recorded work only. A zero baseline is
// undefined, not zero percent or infinite improvement.
export function cardRelativeDifferences(own,other){
 const result=compareCards(own,other);if(!result)return null;
 return Object.fromEntries(Object.keys(result.own).map(k=>[k,result.other[k]===0?null:result.difference[k]/result.other[k]]));
}
