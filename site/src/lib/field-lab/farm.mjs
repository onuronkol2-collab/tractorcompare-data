const areaUnits={ha:1,da:0.1,acre:0.40468564224};
const jobs=["plough","disc","seed"],soils=["dry","moist","wet"];
export function validFarm(s){
  return !!s && s.v===1 && jobs.includes(s.job) && soils.includes(s.soil) && typeof s.unit==="string" && Object.hasOwn(areaUnits,s.unit)
    && Number.isFinite(s.depth) && s.depth>0 && s.depth<=150
    && Number.isFinite(s.area) && s.area>=0.001 && s.area<=1000000
    && Number.isFinite(s.litres) && s.litres>=0.001 && s.litres<=10000000;
}
export const farmRate=s=>s.litres/(s.area*areaUnits[s.unit]);
export function farmView(c,f,lang){
  const select=(name,label,choices)=>`<label>${label}<select name="${name}">${choices.map(([v,t])=>`<option value="${v}">${t}</option>`).join("")}</select></label>`;
  const number=(name,label,min,max)=>`<label>${label}<input type="number" required inputmode="decimal" step="any" min="${min}" max="${max}" name="${name}"></label>`;
  const measures=()=>number("area",f.area,0.001,1000000)+select("unit",f.unit,(lang==="tr"?["da","ha","acre"]:["ha","da","acre"]).map(k=>[k,k]))+number("litres",f.used,0.001,10000000);
  return `<section id="farm" class="lab-section" data-clarity-mask="true"><h2>${f.make}</h2><p>${f.info}</p>
   <form data-author><fieldset data-ready disabled><div class="fields">${select("job",f.job,jobs.map(k=>[k,f[k]]))}${select("soil",f.soil,soils.map(k=>[k,f[k]]))}${number("depth",f.depth,0.01,150)}${measures()}</div><button>${f.prepare}</button></fieldset></form>
   <div data-farm-game hidden><p data-conditions></p>
   <form data-predict><h3>${f.question}</h3>${number("prediction",c.enter+" (L)",0,1e12)}<button>${c.lock}</button></form>
   <div data-farm-result hidden tabindex="-1"><h3>${f.declared}</h3><p data-reading></p><p data-user-guess></p>
   <button type="button" data-farm-share>${f.share}</button><label data-farm-link hidden>${c.copy}<input readonly></label><output data-farm-status></output>
   <details><summary>${f.compare}</summary><p>${f.hint}</p><form data-own><div class="fields">${measures()}</div><button>${f.submit}</button><output aria-live="polite"></output></form></details></div></div>
   </section>`;
}
export function wireFarm(root,c,f,lang,options){
  const find=s=>root.querySelector(s), author=find("[data-author]"), predict=find("[data-predict]"), own=find("[data-own]");
  const fmt=n=>new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(n);
  let current=null;
  function open(raw,incoming){
    if(!validFarm(raw))return false;
    predict.toggleAttribute("data-shared-start", incoming);
    const {v,job,soil,unit,depth,area,litres}=raw;
    current={v,job,soil,unit,depth,area,litres};author.hidden=incoming;
    predict.reset();own.reset();own.querySelector("output").textContent="";
    find("[data-farm-link]").hidden=true;find("[data-farm-status]").textContent="";
    find("[data-farm-game]").hidden=false;find("[data-conditions]").textContent=[f[job],f[soil],fmt(depth)+" cm"].join(" · ");
    find("[data-farm-result]").hidden=incoming;predict.hidden=!incoming;
    find("[data-farm-result] details").open=false;
    find("[data-reading]").textContent="";
    find("[data-user-guess]").textContent="";
    if(!incoming)reveal(null);
    return true;
  }
  function reveal(guess){
    const s=current,rate=farmRate(s);
    find("[data-reading]").textContent=fmt(s.litres)+" L / "+fmt(s.area)+" "+s.unit+" → "+fmt(rate)+" L/ha → "+fmt(rate*10)+" L / 10 ha";
    find("[data-user-guess]").textContent=guess===null?"":c.yours+" · "+fmt(guess)+" L / "+c.error+" · "+fmt(Math.abs(guess-rate*10))+" L";
    predict.hidden=true;find("[data-farm-result]").hidden=false;find("[data-farm-result]").focus();
    if(guess!==null)window.dispatchEvent(new Event("tractorvs:farm-response"));
  }
  author.oninput=()=>{current=null;find("[data-farm-game]").hidden=true};
  author.onsubmit=e=>{
    e.preventDefault();if(!author.reportValidity())return;
    const a=author.elements;
    open({v:1,job:a.job.value,soil:a.soil.value,depth:a.depth.valueAsNumber,area:a.area.valueAsNumber,unit:a.unit.value,litres:a.litres.valueAsNumber},false);
  };
  predict.onsubmit=e=>{e.preventDefault();if(current && predict.reportValidity())reveal(predict.elements.prediction.valueAsNumber)};
  own.onsubmit=e=>{
    e.preventDefault();if(!current || !own.reportValidity())return;
    const a=own.elements,rate=farmRate({area:a.area.valueAsNumber,unit:a.unit.value,litres:a.litres.valueAsNumber});
    const diff=rate-farmRate(current);
    own.querySelector("output").textContent=f.your+" · "+fmt(rate)+" L/ha / "+f.diff+" · "+(diff>0?"+":"")+fmt(diff)+" L/ha";
  };
  find("[data-farm-share]").onclick=async()=>{
    if(!current)return;
    if(options.download){options.download({farm:current});return}
    const url=new URL(location.pathname,location.origin);url.hash=new URLSearchParams({farm:JSON.stringify(current)});
    try{if(navigator.share)await navigator.share({title:f.make,text:f.question,url:url.href});
      else{await navigator.clipboard.writeText(url.href);find("[data-farm-status]").textContent=url.href}}
    catch(err){if(err.name==="AbortError")return;find("[data-farm-link]").hidden=false;const box=find("[data-farm-link] input");box.value=url.href;box.select()}
  };
  function receive(){
    const raw=new URLSearchParams(location.hash.slice(1)).get("farm");
    let data=options.seed?.farm;
    if(raw && raw.length<512){try{data=JSON.parse(raw)}catch{return}}
    if(data && open(data,true))root.scrollIntoView({block:"start"});
  }
  receive();
  return receive;
}
