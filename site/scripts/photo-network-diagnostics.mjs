/** Fixed classifications, never emit raw URLs, errors, response bodies or secrets. */
export function networkFailure(error){
 const code=String(error?.cause?.code||error?.code||"");
 if(["ENOTFOUND","EAI_AGAIN","ENODATA","EAI_FAIL"].includes(code))return "dns";
 if(/^(ERR_TLS_|ERR_SSL_|CERT_|UNABLE_TO_|SELF_SIGNED_CERT|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(code))return "tls";
 if(error?.name==="TimeoutError"||["ETIMEDOUT","UND_ERR_CONNECT_TIMEOUT","UND_ERR_HEADERS_TIMEOUT","UND_ERR_BODY_TIMEOUT"].includes(code))return "timeout";
 if(["ECONNRESET","ECONNREFUSED","EHOSTUNREACH","ENETUNREACH","UND_ERR_SOCKET"].includes(code))return "connection";
 return "network_or_invalid_response";
}
const DAY=86400000;
export function providerPauseMs(status,retryAfter,now){
 if(status===401||status===403)return 7*DAY;
 if(status!==429&&status!==503)return 0;
 let n=0;
 if(typeof retryAfter==="string"){
  if(/^\d+$/.test(retryAfter)){const ms=Number(retryAfter)*1000;if(Number.isSafeInteger(ms))n=ms;}
  else{const date=Date.parse(retryAfter);if(Number.isFinite(date))n=Math.max(0,date-now);}
 }
 const delay=Math.max(DAY,n);
 if(!Number.isSafeInteger(now+delay))throw Error("Invalid provider cooldown");
 return delay;
}
export function extendOpenverseCooldown(state,now,delay){
 if(state?.version!==1||!Array.isArray(state.jobs)||!Array.isArray(state.cooldowns)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(delay)||delay<0||!Number.isSafeInteger(now+delay))throw Error("Invalid provider checkpoint");
 const existing=state.cooldowns.filter(c=>c.provider==="openverse");
 if(existing.length>1||existing.some(c=>!Number.isSafeInteger(c.until)||c.until<0))throw Error("Invalid Openverse cooldown");
 const until=Math.max(existing[0]?.until||0,now+delay);
 return {...state,cooldowns:[...state.cooldowns.filter(c=>c.provider!=="openverse"),{provider:"openverse",until}]};
}
