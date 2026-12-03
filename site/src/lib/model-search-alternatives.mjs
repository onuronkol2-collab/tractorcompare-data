import {modelCodeForQuery} from "./model-code-search.mjs";
import {hindiBrandQuery} from "./hindi-brand-search.mjs";

/** One synchronous search scan. Brand plans are reused only inside this
 * invocation, never across queries, page loads or users. Literal matching
 * and exact catalogue identity remain the caller's first priority.
 * @param {string} query Already normalized search text.
 * @returns {(brand:string,code:string|null,target:string)=>("compact"|"native"|null)}
 */
export function compileAlternativeModelSearch(query){
 if(typeof query!=="string"||query.length>100)return ()=>null;
 const plans=new Map();
 return (brand,code,target)=>{
  if(typeof brand!=="string")return null;
  let plan=plans.get(brand);
  if(!plan){
   const native=hindiBrandQuery(query,brand);
   plan={directCode:modelCodeForQuery(query,brand),
    nativeTerms:native===null?null:native.split(/\s+/u),
    nativeCode:native===null?null:modelCodeForQuery(native,brand)};
   plans.set(brand,plan);
  }
  if(code&&plan.directCode===code)return "compact";
  if(plan.nativeTerms!==null&&(plan.nativeTerms.every(term=>target.includes(term))||
     Boolean(code)&&plan.nativeCode===code))return "native";
  return null;
 };
}
