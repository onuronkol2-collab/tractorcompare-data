import {validDate} from "./farm-planner.mjs";
import {buildPlanningReport} from "./farm-planning-report.mjs";
const text=(s,max,required)=>typeof s==="string"&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s)&&(!required||s.trim());
export function comparePriceObservations(x){
 if(!x||!validDate(x.firstDate)||!validDate(x.lastDate)||x.firstDate>x.lastDate)throw Error("invalid dates");
 for(const n of [x.firstPrice,x.lastPrice])if(!Number.isFinite(n)||n<0||n>1e12)throw Error("invalid price");
 if(x.firstPrice<.000001)throw Error("invalid baseline");
 for(const key of ["item","market","currency","unit"])if(!text(x[key],120,true))throw Error("invalid context");
 for(const key of ["firstReference","lastReference"])if(x[key]!==undefined&&!text(x[key],240,false))throw Error("invalid reference");
 return {difference:x.lastPrice-x.firstPrice,percent:(x.lastPrice-x.firstPrice)/x.firstPrice*100};
}

/** Optional same-quantity budget effect, not a forecast or historical expense. */
export function priceObservationImpact(x,quantity=null){
 const base=comparePriceObservations(x);
 const elapsedDays=(Date.parse(x.lastDate+"T00:00:00Z")-Date.parse(x.firstDate+"T00:00:00Z"))/86400000;
 if(quantity===null)return {elapsedDays,quantity:null,earlier:null,later:null,difference:null};
 if(typeof quantity!=="number"||!Number.isFinite(quantity)||quantity<=0||quantity>1e9)throw Error("invalid quantity");
 return {elapsedDays,quantity,earlier:x.firstPrice*quantity,later:x.lastPrice*quantity,difference:base.difference*quantity};
}
/** Source references are user-entered plain text, not verified links. */
export function priceObservationReport(x,c,format=String,options=null){
 const result=comparePriceObservations(x);
 const impact=options?priceObservationImpact(x,options.quantity):null,p=options?.copy;
 const observation=(prefix,title)=>({title,entries:[[c[8],x[prefix+"Date"]],[c[9],format(x[prefix+"Price"])],...(x[prefix+"Reference"]?.trim()?[[c[15],x[prefix+"Reference"].trim()]]:[])]});
 return buildPlanningReport(c[0],c[1]+" "+c[14]+" "+c[17]+(impact?" "+p.priceImpactNote:""),[
  {title:"",entries:[["item",2],["market",3],["currency",4],["unit",5]].map(([key,label])=>[c[label],x[key].trim()])},
  observation("first",c[6]),observation("last",c[7]),
  {title:"",entries:[[c[11],format(result.difference)],[c[12],format(result.percent)+"%"]]},
  ...(impact?[{title:p.priceImpact,entries:[[p.elapsedDays,format(impact.elapsedDays)],...(impact.quantity===null?[]:[[p.quantity,format(impact.quantity)],[p.originalTotal,format(impact.earlier)],[p.laterTotal,format(impact.later)],[p.totalDifference,format(impact.difference)]])]}]:[])
 ]);
}
