function buildSmoke(env, http, now, makeSignal) {
  let used=false;
  const source="The tractor has four wheels.";
  function equal(a,b){if(!a||!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
  async function call(name,url,headers,payload,extract){
    try{
      const r=await http(url,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(payload),redirect:"error",signal:makeSignal(25000)});
      if(!r.ok)return {name,ok:false,status:r.status};
      const data=await r.json();const t=extract(data);
      if(typeof t!=="string"||!t.trim()||t.length>250||t.trim()===source||!/\b(?:tracteur|quatre|roues)\b/i.test(t))return {name,ok:false,status:r.status,reason:"unexpected-output"};
      return {name,ok:true,status:r.status,translation:t.trim()};
    }catch{return {name,ok:false,reason:"request-failed"};}
  }
  return async function handle(req){
    if(req.method!=="POST")return {status:405,body:{error:"POST required"}};
    if(!equal(req.headers.get("x-queue-secret")||"",env("TC_QUEUE_SECRET")||""))return {status:401,body:{error:"Unauthorized"}};
    if(now()>=Date.parse("2026-11-29T00:00:00Z"))return {status:410,body:{error:"Diagnostic expired"}};
    if(req.headers.get("x-translation-diagnostic")!=="fixed-public-text-20261128")return {status:400,body:{error:"Invalid diagnostic"}};
    if(used)return {status:409,body:{error:"Already used in this isolate; do not retry"}};
    const key=env("GEMINI_API_KEY"),account=env("CLOUDFLARE_ACCOUNT_ID"),token=env("CLOUDFLARE_API_TOKEN");
    used=true;
    const results=await Promise.all([
      key?call("Gemini 3.8 Flash","https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",{"x-goog-api-key":key},{contents:[{parts:[{text:"Translate only this English sentence into French: "+source}]}],generationConfig:{maxOutputTokens:256,thinkingConfig:{thinkingLevel:"LOW"}}},d=>d.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||"").join(" ")):Promise.resolve({name:"Gemini 3.8 Flash",ok:false,reason:"secret-missing"}),
      account&&/^[a-f0-9]{32}$/i.test(account)&&token?call("M2M100","https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/run/@cf/meta/m2m100-1.2b",{Authorization:"Bearer "+token},{text:source,source_lang:"en",target_lang:"fr"},d=>d.success===true?d.result?.translated_text:undefined):Promise.resolve({name:"M2M100",ok:false,reason:"secret-missing-or-invalid"})
    ]);
    return {status:200,body:{scope:"synthetic public text only",source,results,reviewed:false,publication:false}};
  };
}
const handle=buildSmoke(k=>Deno.env.get(k),fetch,Date.now,ms=>AbortSignal.timeout(ms));
Deno.serve(async req=>{const out=await handle(req);return new Response(JSON.stringify(out.body),{status:out.status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})});
