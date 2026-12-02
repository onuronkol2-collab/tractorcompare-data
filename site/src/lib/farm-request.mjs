export const REQUEST_TYPES=["buy","sell","implement","rental","service","dealer","mechanic","parts","job","exchange","cooperative","auction","transport","wanted"];
const clean=(s,max,required=false)=>{
 if(typeof s!=="string"||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)||(required&&!s.trim()))throw Error("invalid field");
 return s.trim();
};
// Guidance is scoped to the existing 14 draft types; no supplier/offer claims.
export const REQUEST_GUIDES=Object.freeze({buy:"tradeGuide",sell:"tradeGuide",implement:"tradeGuide",rental:"rentalGuide",service:"serviceGuide",dealer:"tradeGuide",mechanic:"serviceGuide",parts:"partsGuide",job:"jobGuide",exchange:"tradeGuide",cooperative:"cooperativeGuide",auction:"tradeGuide",transport:"transportGuide",wanted:"tradeGuide"});
export const REQUEST_EXTRA_FIELDS=Object.freeze([["timing",240],["included",600],["questions",600]]);
export function requestDraft(x,c,p={}){
 if(!REQUEST_TYPES.includes(x?.kind))throw Error("invalid type");
 const item=clean(x.item,160,true),region=clean(x.region,120),requirements=clean(x.requirements,1600,true),budget=clean(x.budget,160);
 const extras=REQUEST_EXTRA_FIELDS.flatMap(([key,max])=>{const value=clean(x[key]??"",max);if(!value)return [];if(typeof p[key]!=="string"||!p[key].trim())throw Error("missing field label");return [p[key]+": "+value]});
 return [c.draft,c.kind+": "+c.types[x.kind],c.item+": "+item,...(region?[c.region+": "+region]:[]),c.requirements+": "+requirements,...(budget?[c.budget+": "+budget]:[]),...extras].join("\n");
}
