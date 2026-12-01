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

/** Source references are user-entered plain text, not verified links. */
export function priceObservationReport(x,c,format=String){
 const result=comparePriceObservations(x);
 const observation=(prefix,title)=>({title,entries:[[c[8],x[prefix+"Date"]],[c[9],format(x[prefix+"Price"])],...(x[prefix+"Reference"]?.trim()?[[c[15],x[prefix+"Reference"].trim()]]:[])]});
 return buildPlanningReport(c[0],c[1]+" "+c[14]+" "+c[17],[
  {title:"",entries:[["item",2],["market",3],["currency",4],["unit",5]].map(([key,label])=>[c[label],x[key].trim()])},
  observation("first",c[6]),observation("last",c[7]),
  {title:"",entries:[[c[11],format(result.difference)],[c[12],format(result.percent)+"%"]]}
 ]);
}
