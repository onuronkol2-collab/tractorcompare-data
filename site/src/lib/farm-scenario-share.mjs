// Explicitly shared field inputs only. Never serialize prices, other costs,
// identifiers or analytics. URL fragments are not sent in HTTP requests;
// the caller must still avoid analytics collection of the fragment.
import {compareFieldScenarios} from "./farm-extras.mjs";
const PREFIX="#field-scenario-v1=";
const KEYS=["area","unit","dailyHours","a-width","a-speed","a-efficiency","a-fuel","b-width","b-speed","b-efficiency","b-fuel"];
const NUMBER=/^(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i;
function clean(input){
 const entries=KEYS.map(key=>{
  const value=input[key];
  if(key==="unit"){if(typeof value!=="string"||!["ha","decare","acre","m2","mu","tan"].includes(value))throw new RangeError("Invalid area unit");return [key,value];}
  if(typeof value!=="number"||!Number.isFinite(value)||value<0)throw new RangeError("Invalid field input");
  return [key,value];
 });
 const fields=Object.fromEntries(entries);
 const side=name=>Object.fromEntries(["width","speed","efficiency","fuel"].map(key=>[key,fields[name+"-"+key]]));
 compareFieldScenarios({area:fields.area,unit:fields.unit,dailyHours:fields.dailyHours,price:0},{...side("a"),other:0},{...side("b"),other:0});
 return fields;
}
export function encodeFieldScenario(input){
 const fields=clean(input);
 const hash=PREFIX+new URLSearchParams(KEYS.map(key=>[key,String(fields[key])])).toString();
 if(hash.length>1024)throw new RangeError("Field link too long");
 return hash;
}
export function decodeFieldScenario(hash){
 if(typeof hash!=="string"||!hash.startsWith(PREFIX)||hash.length>1024)return null;
 try{
  const pairs=[...new URLSearchParams(hash.slice(PREFIX.length))];
  if(pairs.length!==KEYS.length||new Set(pairs.map(([key])=>key)).size!==KEYS.length||pairs.some(([key])=>!KEYS.includes(key)))return null;
  const input=Object.fromEntries(pairs.map(([key,value])=>{
   if(key==="unit")return [key,value];
   if(!NUMBER.test(value))throw new RangeError("Invalid numeric encoding");
   const number=Number(value);
   // A positive encoded value below the floating-point range must not
   // silently become an asserted zero fuel/physical value.
   if(number===0&&/[1-9]/.test(value.split(/e/i)[0]))throw new RangeError("Unrepresentable numeric encoding");
   return [key,number];
  }));
  return clean(input);
 }catch{return null;}
}
