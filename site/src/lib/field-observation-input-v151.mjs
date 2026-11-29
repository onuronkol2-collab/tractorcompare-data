import {summarizeFieldObservations} from "./field-observation-summary-v150.mjs";
import {FIELD_UNITS} from "./field-observation-v149.mjs";
const numeric=(value,optional=false)=>{
 if(typeof value!=="string")throw new TypeError("input must be text");
 if(optional&&value.trim()==="")return null;
 if(!/^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(value.trim()))throw new RangeError("invalid number");
 const n=Number(value);if(!Number.isFinite(n))throw new RangeError("invalid number");return n;
};
export function parseObservationFields(row){
 if(!row||typeof row!=="object"||!FIELD_UNITS.includes(row.unit))throw new RangeError("area unit");
 return {area:numeric(row.area),unit:row.unit,hours:numeric(row.hours),width:numeric(row.width),speed:numeric(row.speed),fuel:numeric(row.fuel,true)};
}
export function summarizeObservationFields(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>100)throw new RangeError("record count");
 return summarizeFieldObservations(rows.map(parseObservationFields));
}
