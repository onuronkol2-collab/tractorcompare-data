import {farmAreaInHectares} from "./farm-cost.mjs";
export const FIELD_UNITS=Object.freeze(["ha","decare","acre","m2","mu","tan"]);
export function fieldObservation(record){
 if(!record||typeof record!=="object")throw new TypeError("record");
 const {area,unit,hours,width,speed,fuel=null}=record;
 const bounded=(v,min,max,name)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw new RangeError(name);return v;};
 const ha=farmAreaInHectares(area,unit);
 bounded(hours,0.01,8760,"hours");bounded(width,0.01,100,"width");bounded(speed,0.01,100,"speed");
 if(fuel!==null)bounded(fuel,0,1e8,"fuel");
 const theoretical=width*speed/10,actual=ha/hours,efficiency=100*actual/theoretical;
 if(efficiency>100+1e-9)throw new RangeError("inconsistent field observation");
 return {theoretical,actual,efficiency:Math.min(100,efficiency),fuelPerHa:fuel===null?null:fuel/ha,fuelPerHour:fuel===null?null:fuel/hours};
}
