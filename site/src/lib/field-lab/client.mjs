import {rounds,trials,weekRound,workTotals,lookup,sourceURL} from "./evidence.mjs";
import {passportCard} from "./view.mjs";
import {wireFarm} from "./farm.mjs";

export function mountLab(root,c,lang,options={}){
  const el=s=>root.querySelector(s);
  const fmt=value=>new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(value);
  const recordsKey="tractorvs-field-challenges-v1";
  let active=weekRound(), guess=null, peer=null, records={};
  try{
    const saved=JSON.parse(localStorage.getItem(recordsKey));
    if(saved && typeof saved==="object" && !Array.isArray(saved))records=saved;
  }catch{}
  function getChallenge(){
    const args=new URLSearchParams(location.hash.slice(1));
    const key=args.get("round")??options.seed?.round;
    const round=rounds.find(r=>r.key===key);
    const raw=args.get("guess")??options.seed?.guess;
    const n=raw==null || String(raw).trim()===""?NaN:Number(raw);
    return {round,peer:round && Number.isFinite(n) && n>=0 && n<=100000?n:null};
  }
  function answer(r){return r.cycle==="field"?r.trial.rate*100:r.trial.roadRate*10}
  function history(){
    const list=document.createElement("ul");
    for(const r of rounds){
      if(!Number.isFinite(records[r.key]))continue;
      const li=document.createElement("li");
      li.textContent=r.trial.model+" · "+r.trial.name+" · "+(r.cycle==="field"?"100 ha":"1,000 t·km")+" · "+c.yours+" "+fmt(records[r.key])+" L · "+c.result+" "+fmt(answer(r))+" L";
      list.append(li);
    }
    el("[data-history]").replaceChildren(list);
    el("details").hidden=!list.children.length;
  }
  function updateWork(){
    const area=el('[name="area"]').valueAsNumber,haul=el('[name="haul"]').valueAsNumber;
    const node=el("[data-totals]");
    if(!el('[name="area"]').validity.valid || !el('[name="haul"]').validity.valid || !Number.isFinite(area+haul) || area+haul<=0){
      node.textContent=c.invalid;return;
    }
    const table=document.createElement("table");
    const head=table.createTHead().insertRow();
    for(const label of [c.transmission,c.fuel+" (L)",c.time+" (h)"]){
      const th=document.createElement("th");th.scope="col";th.textContent=label;head.append(th);
    }
    const body=table.createTBody();
    for(const t of trials.filter(t=>t.pair===active.trial.pair)){
      const row=body.insertRow(),result=workTotals(t,area,haul);
      const a=document.createElement("a");a.href=sourceURL(t);a.textContent=t.name+" ↗";row.insertCell().append(a);
      row.insertCell().textContent=fmt(result.litres);row.insertCell().textContent=fmt(result.hours);
    }
    node.replaceChildren(table);
  }
  function start(round,sender=null){
    active=round;peer=sender;guess=null;
    el("[data-guess]").toggleAttribute("data-shared-start", sender !== null);
    const t=active.trial,isField=active.cycle==="field";
    el("[data-week]").textContent=peer!==null?c.shared:active.key===weekRound().key?c.weekly:"DLG PowerMix";
    el("[data-question]").textContent=isField?c.fieldQ:c.roadQ;
    el("[data-clues]").textContent=c.power+" · "+fmt(t.boost)+" kW  /  "+(isField?c.area+" · "+fmt(t.areaRate)+" ha/h":c.capacity+" · "+fmt(t.haulRate)+" t·km/h");
    el("[data-reveal]").hidden=true;el("[data-work]").hidden=true;
    el("[data-guess]").hidden=false;el("[name=guess]").value="";
    el("[data-share]").disabled=true;el("[data-manual]").hidden=true;el("[data-status]").textContent="";
    // Keep earlier answers out of sight when beginning a blind round.
    el("details").open=false;
  }
  function enter(){
    const link=getChallenge();
    start(link.round??weekRound(),link.peer);
  }
  el("[data-guess]").addEventListener("submit",event=>{
    event.preventDefault();const f=el("[name=guess]");
    if(guess!==null || !f.reportValidity() || !Number.isFinite(f.valueAsNumber))return;
    guess=f.valueAsNumber;
    const t=active.trial,result=answer(active);
    el("[data-model]").textContent=t.model+" · "+t.name;
    const field=active.cycle==="field";
    el("[data-answer]").textContent=c.result+" · "+fmt(result)+" L  ("+fmt(field?t.rate:t.roadRate)+(field?" L/ha × 100 ha":" L/100 t·km × 10")+")";
    el("[data-score]").textContent=c.yours+" · "+fmt(guess)+" L / "+c.error+" · "+fmt(Math.abs(guess-result))+" L"+(peer!==null?" / "+c.peer+" · "+fmt(peer)+" L":"");
    el("[data-source]").href=sourceURL(t);
    el("[data-reveal]").hidden=false;el("[data-guess]").hidden=true;el("[data-work]").hidden=false;
    el("[data-share]").disabled=false;el("[data-source]").textContent=c.open+" · DLG "+t.report+" ↗";
    el("[data-cost]").href=(options.costPath||"../fuel-decision/")+"#pair="+t.pair;
    if(!Number.isFinite(records[active.key])){
      records[active.key]=guess;try{localStorage.setItem(recordsKey,JSON.stringify(records))}catch{}
    }
    updateWork();history();el("[data-reveal]").focus();
    window.dispatchEvent(new Event(peer===null?"tractorvs:blind-prediction":"tractorvs:blind-response"));
  });
  el("[data-next]").onclick=()=>{
    if(new URLSearchParams(location.hash.slice(1)).has("round")){
      try{window.history.replaceState(null,"",location.pathname+location.search+"#experiment")}catch{}
    }
    start(rounds[(rounds.indexOf(active)+1)%rounds.length]);el("[name=guess]").focus();
  };
  for(const name of ["area","haul"])el('[name="'+name+'"]').oninput=updateWork;
  if(options.openCost)el("[data-cost]").onclick=e=>{e.preventDefault();options.openCost(active.trial.pair)};
  el("[data-share]").onclick=async()=>{
    if(guess===null)return;
    const seed={round:active.key,guess};
    if(options.download){options.download(seed);return}
    const link=new URL(location.pathname,location.origin);
    link.hash=new URLSearchParams(seed);
    try{
      if(navigator.share)await navigator.share({title:c.challenge,text:c.intro,url:link.href});
      else{await navigator.clipboard.writeText(link.href);el("[data-status]").textContent=link.href}
    }catch(err){if(err.name==="AbortError")return;el("[data-manual]").hidden=false;const f=el("[data-manual] input");f.value=link.href;f.select()}
  };
  if(options.download)el("[data-share]").textContent=c.download;
  const search=el("[name=lookup]");
  search.oninput=()=>{
    const found=lookup(search.value);
    el("[data-passports]").innerHTML=found.map(p=>passportCard(p,c)).join("");
    el("[data-count]").textContent=found.length?String(found.length):c.none;
  };
  el("[data-passports]").addEventListener("click",e=>{
    if(e.target.closest("[data-report]"))window.dispatchEvent(new Event("tractorvs:passport-report"));
  });
  const receiveFarm=wireFarm(el("#farm"),c,options.farmCopy,lang,options);
  const onHash=()=>{if(!root.isConnected){window.removeEventListener("hashchange",onHash);return}
    el("[data-guess]").removeAttribute("data-shared-start");
    el("[data-predict]").removeAttribute("data-shared-start");
    if(new URLSearchParams(location.hash.slice(1)).has("farm"))receiveFarm();
    if(new URLSearchParams(location.hash.slice(1)).has("round"))enter()};
  window.addEventListener("hashchange",onHash);history();enter();
  for(const fieldset of root.querySelectorAll("[data-ready]"))fieldset.disabled=false;
  return ()=>window.removeEventListener("hashchange",onHash);
}
