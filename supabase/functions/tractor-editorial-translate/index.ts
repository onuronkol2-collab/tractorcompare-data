// Server-side editorial translator. No database operations and no browser access.
// Invoked only by the private GitHub translation workflow via existing queue credentials.
const SECRET=Deno.env.get("TC_QUEUE_SECRET")||"";
const API_KEY=Deno.env.get("GEMINI_API_KEY")||"";
const API="https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL="gemini-4-hydrogen";
const FALLBACK_MODEL="gemini-3.8-flash";
const langs={"zh":"Simplified Chinese, mainland tractor engineering terminology","hi":"natural modern Hindi for Indian farmers","pt-br":"Brazilian Portuguese for farmers, with TDP as the local PTO name","fr":"French for agricultural machinery, with prise de force","de":"German for agricultural machinery, with Zapfwelle","ru":"Russian for agricultural machinery, with вал отбора мощности (ВОМ)","ja":"Japanese for agricultural machinery, with PTO / 動力取出軸","es":"Spain/Latin-American neutral agricultural Spanish, with toma de fuerza (TDF)"} as const;
type Locale=keyof typeof langs;
type Row={id:string;english:Record<string,string>;turkish?:Record<string,string>};
function json(status:number,data:unknown){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}})}
function equalSecret(value:string){if(!SECRET||!value||value.length!==SECRET.length)return false;let diff=0;for(let i=0;i<value.length;i++)diff|=value.charCodeAt(i)^SECRET.charCodeAt(i);return diff===0}
function dataValid(body:any):boolean{
 if(!(body.target in langs)||!Array.isArray(body.records)||body.records.length<1||body.records.length>7)return false;
 const ids=new Set<string>();let total=0;
 for(const rec of body.records as Row[]){
  if(!rec||typeof rec.id!=="string"||!/^[a-z0-9_-]{2,90}$/i.test(rec.id)||ids.has(rec.id))return false;
  ids.add(rec.id);
  const fields=Object.entries(rec.english||{});
  if(fields.length<1||fields.length>9||fields.some(([k,v])=>!/^[a-z][a-z0-9_]*$/.test(k)||typeof v!=="string"||!v.trim()||v.length>2000))return false;
  for(const [,v] of fields)total+=v.length;
  if(rec.turkish){
   if(Object.keys(rec.turkish).some(k=>!(k in rec.english)))return false;
   for(const value of Object.values(rec.turkish))if(typeof value!=="string"||value.length>2000)return false;
  }
 }
 return total>=10&&total<=13000;
}
function schemaFor(rows:Row[]){
 return {type:"object",properties:{records:{type:"array",items:{type:"object",properties:{
  id:{type:"string"},fields:{type:"object",properties:Object.fromEntries(
   [...new Set(rows.flatMap(r=>Object.keys(r.english)))].map(k=>[k,{type:"string"}])
  ),required:[...new Set(rows.flatMap(r=>Object.keys(r.english)))]}
 },required:["id","fields"]}}},required:["records"]};
}
function modelText(interaction:any):string{
 if(typeof interaction.output_text==="string")return interaction.output_text;
 return (interaction.steps||[]).filter((s:any)=>s?.type==="model_output")
  .flatMap((s:any)=>Array.isArray(s.content)?s.content:[])
  .filter((c:any)=>c?.type==="text").map((c:any)=>String(c.text||"")).join("\n");
}
function digits(str:string){return [...str.matchAll(/(?<![A-Za-z])\d+(?:[.,]\d+)?(?:E)?/g)].map(m=>m[0]);}
function inspectResult(rows:Row[],target:Locale,output:any){
 if(!Array.isArray(output?.records)||output.records.length!==rows.length)
  throw Error("Wrong translation record count");
 const ids=new Set();let scriptEvidence=0;
 for(const original of rows){
  const translated=output.records.find((r:any)=>r?.id===original.id);
  if(!translated||ids.has(translated.id))throw Error("Missing or duplicated ID "+original.id);
  ids.add(translated.id);
  const keys=Object.keys(original.english);
  if(!translated.fields||Object.keys(translated.fields).length!==keys.length)
   throw Error("Field shape differs for "+original.id);
  for(const key of keys){
   const english=original.english[key],value=translated.fields[key];
   if(typeof value!=="string"||!value.trim()||value.length>Math.max(30,english.length*4))
     throw Error("Empty or unexpectedly long translation "+original.id+"/"+key);
   if(english.length>=65&&value.trim().toLowerCase()===english.trim().toLowerCase())
     throw Error("Untranslated sentence "+original.id+"/"+key);
   const expected=digits(english);
   for(const number of expected)if(!value.includes(number))
     throw Error("Changed or missing technical number "+number+" in "+original.id+"/"+key);
   if(target==="zh"&&/[\u4e00-\u9fff]/.test(value))scriptEvidence++;
   if(target==="ja"&&/[\u3040-\u30ff\u4e00-\u9fff]/.test(value))scriptEvidence++;
   if(target==="hi"&&/[\u0900-\u097f]/.test(value))scriptEvidence++;
   if(target==="ru"&&/[\u0400-\u052f]/.test(value))scriptEvidence++;
  }
 }
 if(["zh","ja","hi","ru"].includes(target)&&scriptEvidence<rows.length)
  throw Error("Wrong target language script");
}
const coach=`Translate accurately for TractorVS, a technical encyclopedia of agricultural tractors.
You are a professional native-speaking agricultural machinery technical translator, not a marketer.
The English text is the primary meaning; Turkish is an additional reference for practical nuance.
Translate every field completely into TARGET LANGUAGE, preserving the original simple readable style.
Use correct in-market agricultural vocabulary (PTO/TDF/TDP/Zapfwelle/ВОМ), units, ISO/OECD standards.
DO NOT alter numbers (use the same ASCII digits including e.g. 540E, 610 mm, 2WD/4WD, 1000);
do not change a caution into a recommendation, soften safety warnings, add unsupported facts,
add invented maintenance instructions, change risk, model identity or test conditions.
Preserve distinctions: PTO vs engine power, hydraulic pressure vs flow vs lift,
capacity measured at links vs 610 mm behind links, rated/maximum/boost power.
Avoid literal awkward translations: translate naturally for farmers in the target country.
No padding, headings or extra explanations. Return only JSON with records in original order,
same IDs and exactly the same field names. Review your own translation against all source fields
before returning.`;
Deno.serve(async req=>{
 if(req.method!=="POST")return json(405,{error:"POST required"});
 if(!equalSecret(req.headers.get("x-queue-secret")||""))return json(401,{error:"Unauthorized"});
 if(!API_KEY)return json(503,{error:"Translation provider secret unavailable"});
 let body:any;try{body=await req.json()}catch{return json(400,{error:"Invalid JSON"})}
 if(body.action==="start"){
  if(!dataValid(body))return json(400,{error:"Invalid translation batch"});
  const target=body.target as Locale,records=body.records as Row[];
  const hints=body.terminology&&typeof body.terminology==="object"?Object.entries(body.terminology):[];
  if(hints.length>25||hints.some(([k,v])=>typeof k!=="string"||k.length>85||typeof v!=="string"||v.length>160))
   return json(400,{error:"Invalid technical terminology reference"});
  const prompt=coach+"\nTARGET: "+langs[target]+
   "\nPREFERRED LOCAL TECHNICAL VOCABULARY (adapt grammar naturally; preserve engineering meaning): "+JSON.stringify(Object.fromEntries(hints))+
   "\nConvert this structured public editorial text to TARGET language, retaining all IDs and field names:\n"+
   JSON.stringify(records);
  const payload={
   model:MODEL,input:[{type:"text",text:prompt}],
   response_format:{type:"text",mime_type:"application/json",schema:schemaFor(records)},
   generation_config:{max_output_tokens:8192,thinking_level:"low"},
   store:true,background:false
  };
  for(const model of [MODEL,FALLBACK_MODEL]){
   try{
    const res=await fetch(API,{method:"POST",headers:{"content-type":"application/json",
     "x-goog-api-key":API_KEY,"Api-Revision":"2026-05-20"},
     body:JSON.stringify({...payload,model}),signal:AbortSignal.timeout(60000)});
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.id){
     console.log("TractorVS editorial translation: "+model+" accepted, status="+String(data.status||"unknown"));
     return json(200,{interaction_id:data.id,status:data.status||"in_progress",target,model});
    }
    const msg=String(data?.error?.message||"").slice(0,250);
    // Use a distinct stable model only for transient primary capacity failures.
    if(model===MODEL&&[500,502,503,504].includes(res.status)){
     console.warn("Primary Gemini model capacity issue; one fallback attempt");
     continue;
    }
    return json(502,{error:"Gemini request rejected",providerStatus:res.status,details:msg});
   }catch(err){
    if(model===MODEL)continue;
    return json(502,{error:"Translation provider unavailable",reason:String(err).slice(0,160)});
   }
  }
  return json(503,{error:"Neither approved Gemini model is currently available"})
 }
 if(body.action==="poll"){
  if(!/^([A-Za-z0-9_-]{8,256})$/.test(String(body.interaction_id||"")))return json(400,{error:"Missing interaction"});
  if(!dataValid(body))return json(400,{error:"Missing original batch for verification"});
  const target=body.target as Locale,rows=body.records as Row[];
  try{
   const res=await fetch(API+"/"+encodeURIComponent(body.interaction_id),{headers:{
    "x-goog-api-key":API_KEY,"Api-Revision":"2026-05-20"},signal:AbortSignal.timeout(24000)});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)return json(502,{error:"Gemini status failed",providerStatus:res.status,details:String(data?.error?.message||"").slice(0,200)});
   const status=String(data.status||"").toLowerCase();
   if(status==="failed"||status==="cancelled"||status==="incomplete")return json(409,{error:"Model interaction did not complete",status});
   if(status!=="completed")return json(200,{status,complete:false});
   const txt=modelText(data);
   let output:any;
   try{output=JSON.parse(txt.trim().replace(/^\x60\x60\x60(?:json)?/i,"").replace(/\x60\x60\x60$/,""))}
   catch{return json(422,{error:"Translation JSON is not parseable",status})}
   try{inspectResult(rows,target,output)}
   catch(e){return json(422,{error:"Automated technical translation QA failed",reason:String(e).slice(0,350),status})}
   return json(200,{status,complete:true,target,records:output.records,model:MODEL,usage:data.usage||null});
  }catch{return json(502,{error:"Translation interaction status unreachable"})}
 }
 return json(400,{error:"Unknown action"});
});