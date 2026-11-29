import {fieldObservation} from "./field-observation-v149.mjs";
import {farmAreaInHectares} from "./farm-cost.mjs";
export function summarizeFieldObservations(records){
 if(!Array.isArray(records)||records.length<1||records.length>100)throw new RangeError("records");
 let area=0,hours=0,potentialArea=0,fuel=0,completeFuel=true;
 for(const record of records){
  const r=fieldObservation(record);
  area+=farmAreaInHectares(record.area,record.unit);hours+=record.hours;
  potentialArea+=r.theoretical*record.hours;
  if(record.fuel==null)completeFuel=false;else fuel+=record.fuel;
 }
 return {count:records.length,area,hours,theoretical:potentialArea/hours,actual:area/hours,efficiency:Math.min(100,100*area/potentialArea),fuelPerHa:completeFuel?fuel/area:null,fuelPerHour:completeFuel?fuel/hours:null};
}
export const EXAMPLE_OBSERVATIONS=Object.freeze([
 Object.freeze({area:6,unit:"ha",hours:5,width:3,speed:6,fuel:40}),
 Object.freeze({area:1.5,unit:"ha",hours:1,width:3,speed:6,fuel:9})
]);
