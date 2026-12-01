/** Shared validation of visitor-selected public route state.
 * Never treat duplicate parameters as an arbitrary first/last choice.
 * Does not persist input, mutate URLs, or forward authentication state. */
export function singleQueryValue(params,key,validate=()=>true){
 const values=params.getAll(key);
 return values.length===1&&validate(values[0])?values[0]:"";
}
export function isPublicQueryText(value,limit=100){
 return typeof value==="string"&&Number.isSafeInteger(limit)&&limit>0&&
  value.length>0&&value.length<=limit&&value.trim().length>0&&
  !/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(value);
}
export function cleanPublicSearchQuery(value){
 if(typeof value!=="string"||!isPublicQueryText(value))return "";
 return value.trim();
}
