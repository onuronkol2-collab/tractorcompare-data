import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {catalogModelSlug} from "../src/lib/catalog-route-slug.mjs";

export const VST_LOCALES = Object.freeze(["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]);
const localeTags = Object.freeze({en:"en",tr:"tr",zh:"zh-Hans",hi:"hi","pt-br":"pt-BR",fr:"fr",de:"de",ru:"ru",ja:"ja",es:"es"});
export const VST_MODELS = Object.freeze([
  {name:"929 FENTM EX",drive:"2WD",tractorId:"89a944b0-ee17-4806-a719-92d77377be1e",tokens:["27","1590","87","24","750","980","24.87"]},
  {name:"929 FENTM EX",drive:"4WD",tractorId:"cc5c18b2-58d0-4ffc-b952-553d7fce8570",tokens:["27","1590","87","24","750","980","24.87"]},
  {name:"929 FENTM VX",drive:"2WD",tractorId:"65732d20-e99b-4990-a88a-fc743dd409e1",tokens:["30","1590","91","26","750","860","24.87"]},
  {name:"929 FENTM VX",drive:"4WD",tractorId:"11497977-814f-4a68-911f-c6a69d26f306",tokens:["30","1590","91","26","750","860","24.87"]},
  {name:"932 DI",drive:"2WD",tractorId:"1dd2b867-cd62-48ef-8a1a-e597b130d8e7",tokens:["32","1642","109.4","24","1250","1240","2.08","22.3"]},
  {name:"932 DI",drive:"4WD",tractorId:"c5c3e58d-5f36-4631-a61e-c8c3a0307703",tokens:["32","1642","109.4","24","1250","1240","2.08","25.65"]},
  {name:"939 DI",drive:"2WD",tractorId:"651a8b32-fb4b-4243-85f3-728734dc4883",tokens:["39","1642","107.2","28.85","1250","1260","2.28","28.05"]},
  {name:"939 DI",drive:"4WD",tractorId:"8f7851c3-ff69-4b5b-8619-904b413fa879",tokens:["39","1642","107.2","28.85","1250","1260","2.28","28.05"]},
  {name:"MT 180 FENTM",drive:"2WD",tractorId:"669955ec-063c-4e72-a53a-8ae4f1407d19",tokens:["19","1193","65","16.56","750","840","22"]},
  {name:"MT 180 FENTM",drive:"4WD",tractorId:"15d6246c-4821-44c1-8dc6-7b7defd543d6",tokens:["19","1193","65","16.56","750","840","22"]},
  {name:"MT 180 HS FENTM",drive:"2WD",tractorId:"479a9d5a-471f-45c2-9757-8df64fd1301e",tokens:["19","1193","65","16.56","750","840","22"]},
  {name:"MT 180 HS FENTM",drive:"4WD",tractorId:"a9a6f1ad-6c7f-41bf-89b8-9386dc3988f1",tokens:["19","1193","65","16.56","750","840","22"]},
  {name:"MT 224 1D FENTM",drive:"2WD",tractorId:"2fe886ac-a36a-427f-a3ac-a4cfc3fe2c3b",tokens:["23","1193","68","19.52","750","860","25.79"]},
  {name:"MT 224 1D FENTM",drive:"4WD",tractorId:"82f64f31-2456-4e60-9a38-d8fcd7b6022a",tokens:["23","1193","68","19.52","750","860","25.79"]},
  {name:"MT 225 1D FENTM",drive:"2WD",tractorId:"c6fcbc8e-b34f-4e65-8d4f-cbcec5d7e112",tokens:["23","1193","68","19.52","750","860","25.79"]},
  {name:"MT 225 1D FENTM",drive:"4WD",tractorId:"5597687f-f2ca-4d78-8d40-4c8bdd62283f",tokens:["23","1193","68","19.52","750","860","25.79"]}
].map(model => Object.freeze({...model,slug:catalogModelSlug("VST",model.name,model.tractorId)})));

export function vstModelPageUrl(locale,slug,origin="https://tractorvs.com"){
  if(!VST_LOCALES.includes(locale))throw new Error("Unsupported VST proof locale");
  const prefix=locale==="en"?"":"/"+locale;
  return origin.replace(/\/$/,"")+prefix+"/tractors/"+slug+"/";
}
function attr(tag,name){
  const match=tag.match(new RegExp("\\b"+name+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i"));
  return match?.[1]||match?.[2]||null;
}
function containsNumber(text,token){
  const candidates=[token,token.replace(".",",")];
  return candidates.some(value=>{
    let index=text.indexOf(value);
    while(index!==-1){
      const before=index>0?text[index-1]:"";
      const after=text[index+value.length]||"";
      const beforeDigit=before>="0"&&before<="9";
      const afterDigit=after>="0"&&after<="9";
      if(!beforeDigit&&!afterDigit)return true;
      index=text.indexOf(value,index+1);
    }
    return false;
  });
}
function stripRawTextElement(input,tag){
  const marker="<"+tag,closing="</"+tag;
  let html=input,lower=html.toLowerCase(),cursor=0,result="";
  const boundary=character=>character===undefined||character===" "||character==="\t"||character==="\n"||character==="\r"||character==="\f"||character==="/"||character===">";
  while(cursor<html.length){
    const opening=lower.indexOf(marker,cursor);
    if(opening<0)return result+html.slice(cursor);
    const openingNameEnd=opening+marker.length;
    if(!boundary(lower[openingNameEnd])){cursor=openingNameEnd;continue;}
    const openingEnd=html.indexOf(">",openingNameEnd);
    if(openingEnd<0)return result+html.slice(cursor,opening);
    let close=lower.indexOf(closing,openingEnd+1);
    while(close>=0&&!boundary(lower[close+closing.length]))close=lower.indexOf(closing,close+closing.length);
    if(close<0)return result+html.slice(cursor,opening);
    const closeEnd=html.indexOf(">",close+closing.length);
    if(closeEnd<0)return result+html.slice(cursor,opening);
    result+=html.slice(cursor,opening)+" ";
    cursor=closeEnd+1;
  }
  return result;
}
function visibleBody(html){
  const body=html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1]??html;
  return stripRawTextElement(stripRawTextElement(body,"script"),"style")
    .replace(/<[^>]*>/g," ")
    .replace(/&nbsp;|&#160;/gi," ")
    .replace(/&amp;/gi,"&")
    .replace(/\s+/g," ");
}
async function boundedFetch(fetchFn,url){
  for(let attempt=0;attempt<3;attempt++){
    const response=await fetchFn(url,{
      redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(20000),
      headers:{"User-Agent":"TractorVS-VST-16-Model-Live-Proof/1.0","Accept":"text/html"}
    });
    if(![429,502,503,504].includes(response.status)||attempt===2)return response;
    const retry=Number(response.headers?.get?.("retry-after"));
    const wait=Number.isFinite(retry)&&retry>0?Math.min(30000,retry*1000):1000*(attempt+1);
    await new Promise(resolve=>setTimeout(resolve,wait));
  }
  throw new Error("Bounded production retry exhausted");
}
export async function proveVstBatchLivePages({fetchFn=fetch,origin="https://tractorvs.com"}={}){
  if(typeof fetchFn!=="function")throw new Error("A fetch function is required");
  const cases=VST_MODELS.flatMap(model=>VST_LOCALES.map(locale=>({model,locale,url:vstModelPageUrl(locale,model.slug,origin)})));
  const errors=[];
  for(let offset=0;offset<cases.length;offset+=8){
    await Promise.all(cases.slice(offset,offset+8).map(async item=>{
      const {model,locale,url}=item;
      try{
        const response=await boundedFetch(fetchFn,url);
        if(response.status!==200){errors.push(locale+"/"+model.slug+": HTTP "+response.status);return;}
        if(!/text\/html/i.test(response.headers?.get?.("content-type")||"")){errors.push(locale+"/"+model.slug+": response is not HTML");return;}
        const html=(await response.text()).slice(0,4000000);
        const canonical=[...html.matchAll(/<link\b[^>]*>/gi)].filter(match=>/\brel=[\"']canonical[\"']/i.test(match[0]));
        if(canonical.length!==1||attr(canonical[0][0],"href")!==url)errors.push(locale+"/"+model.slug+": canonical mismatch");
        const lang=html.match(/<html\b[^>]*\blang=[\"']([^\"']+)[\"']/i)?.[1];
        if(lang!==localeTags[locale])errors.push(locale+"/"+model.slug+": html lang mismatch");
        if(!/<h1\b[^>]*>/i.test(html))errors.push(locale+"/"+model.slug+": H1 missing");
        const robots=[...html.matchAll(/<meta\b[^>]*>/gi)].find(match=>/\bname=[\"']robots[\"']/i.test(match[0]));
        if(robots&&/\bnoindex\b/i.test(attr(robots[0],"content")||""))errors.push(locale+"/"+model.slug+": noindex present");
        const visible=visibleBody(html);
        if(!visible.includes(model.name))errors.push(locale+"/"+model.slug+": exact model identity missing");
        if(!visible.includes(model.drive))errors.push(locale+"/"+model.slug+": drivetrain variant missing");
        for(const token of model.tokens)if(!containsNumber(visible,token))errors.push(locale+"/"+model.slug+": technical value missing "+token);
      }catch(error){
        errors.push(locale+"/"+model.slug+": "+String(error?.message||error).slice(0,160));
      }
    }));
  }
  return {ok:errors.length===0,origin,models:VST_MODELS.length,locales:VST_LOCALES.length,checked_pages:cases.length,errors};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await proveVstBatchLivePages();
  console.log("TRACTORVS_VST_BATCH_LIVE_PROOF "+JSON.stringify(result));
  if(!result.ok)process.exitCode=1;
}
