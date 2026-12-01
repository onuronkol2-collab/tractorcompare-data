export const REQUEST_TYPES=["buy","sell","implement","rental","service","dealer","mechanic","parts","job","exchange","cooperative","auction","transport","wanted"];
const clean=(s,max,required=false)=>{
 if(typeof s!=="string"||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)||(required&&!s.trim()))throw Error("invalid field");
 return s.trim();
};
export function requestDraft(x,c){
 if(!REQUEST_TYPES.includes(x?.kind))throw Error("invalid type");
 const item=clean(x.item,160,true),region=clean(x.region,120),requirements=clean(x.requirements,1600,true),budget=clean(x.budget,160);
 return [c.draft,c.kind+": "+c.types[x.kind],c.item+": "+item,...(region?[c.region+": "+region]:[]),c.requirements+": "+requirements,...(budget?[c.budget+": "+budget]:[])].join("\n");
}
