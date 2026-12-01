import {validDate} from "./farm-planner.mjs";
export function comparePriceObservations(x){
 if(!x||!validDate(x.firstDate)||!validDate(x.lastDate)||x.firstDate>x.lastDate)throw Error("invalid dates");
 for(const n of [x.firstPrice,x.lastPrice])if(!Number.isFinite(n)||n<0||n>1e12)throw Error("invalid price");
 if(x.firstPrice<.000001)throw Error("invalid baseline");
 for(const key of ["item","market","currency","unit"])if(typeof x[key]!=="string"||!x[key].trim()||x[key].length>120)throw Error("invalid context");
 return {difference:x.lastPrice-x.firstPrice,percent:(x.lastPrice-x.firstPrice)/x.firstPrice*100};
}
