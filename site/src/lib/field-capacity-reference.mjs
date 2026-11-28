import {farmCost} from './farm-cost.mjs';

// Public illustrative inputs only. Never read a visitor's form or storage.
export const REFERENCE_INPUT=Object.freeze({area:10,width:3,speed:6,fuel:8,price:0,annualHours:0,other:0,fixed:0});
export function fieldCapacityReference(){
 return [60,75,90].map(efficiency=>{
  const {capacity,time,litres}=farmCost({...REFERENCE_INPUT,efficiency});
  return {efficiency,capacity,time,litres};
 });
}
