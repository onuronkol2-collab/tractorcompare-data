import { pairs, reportBase } from "./pairs.mjs";

const hectares = { ha: 1, da: 0.1, acre: 0.40468564224, "亩": 1/15, "反": 12000/121/1000 };
const currencies = ["TRY","USD","EUR","GBP","INR","BRL","CNY","JPY","RUB"];
const storageKey = "tractorvs-fuel-decision-v1";
const limits = { area:[0.0001,1e8], diesel:[0.0001,1e6], premium:[-1e12,1e12], years:[0.1,80], a:[0.01,300], b:[0.01,300] };

export function validScenario(s) {
  if (!s || (s.v !== 1 && s.v !== 2) || typeof s.unit!=="string" || !Object.hasOwn(hectares,s.unit) || !currencies.includes(s.currency) || typeof s.custom !== "boolean") return false;
  if(s.v===2 && (typeof s.pair!=="string" || !Object.hasOwn(pairs,s.pair) || typeof s.ownA!=="boolean" || typeof s.ownB!=="boolean"))return false;
  return Object.entries(limits).every(([k,[min,max]]) => Number.isFinite(s[k]) && s[k]>=min && s[k]<=max);
}

export function estimate(s) {
  const pair=pairs[s.v===1?"t7":s.pair];
  const a=s.custom && (s.v===1 || s.ownA) ? s.a : pair.a.rate;
  const b=s.custom && (s.v===1 || s.ownB) ? s.b : pair.b.rate;
  const saving=(a-b)*s.diesel;
  const gap = s.premium - s.years*s.area*hectares[s.unit]*saving;
  const crossing = saving === 0 ? null : s.premium / (s.years*saving*hectares[s.unit]);
  return {gap: Math.abs(gap)<0.000001?0:gap, crossing, identical:saving===0 && s.premium===0};
}

export function mountDecision(root,c,portable=false,seed=null,originalPeer=undefined) {
  const f=root.querySelector("form"), fields=f.elements;
  const el=selector=>root.querySelector(selector);
  const fmt=new Intl.NumberFormat(root.lang,{maximumFractionDigits:2});
  const status=el("[data-status]"), notice=el("[data-notice]");
  let previousUnit=fields.unit.value, fromPeer=false, lastCompleted="", savedAt=0, peerScenario=null;
  const parse=value=>{try{return JSON.parse(value)}catch{return null}};
  let manual={a:false,b:false};
  function selectPair(id){
    const p=pairs[id];
    fields.pair.value=id;
    for(const side of ["a","b"]){
      const entry=p[side], link=el('[data-report="'+side+'"]');
      link.href=reportBase+entry.pdf;
      link.querySelector("span").textContent=side.toUpperCase()+" · "+entry.name;
      link.querySelector("strong").textContent=fmt.format(entry.rate)+" L/ha";
      link.querySelector("small").textContent="DLG "+entry.report+" ↗";
      fields[side].value=entry.rate;
      fields[side].parentElement.firstChild.textContent=side.toUpperCase()+" · "+entry.name+" · L/ha";
    }
    manual={a:false,b:false};fields.custom.checked=false;
    fields.premium.value=fields.premium.defaultValue;
  }
  function read(){
    const s={v:2,pair:fields.pair.value,ownA:manual.a && fields.custom.checked,ownB:manual.b && fields.custom.checked,unit:fields.unit.value,currency:fields.currency.value,custom:fields.custom.checked};
    for(const k of Object.keys(limits))s[k]=fields[k].valueAsNumber;
    if(!s.ownA)s.a=pairs[s.pair].a.rate;
    if(!s.ownB)s.b=pairs[s.pair].b.rate;
    return s;
  }
  function restore(s){
    selectPair(s.v===1?"t7":s.pair);
    manual={a:s.v===1?s.custom:s.ownA,b:s.v===1?s.custom:s.ownB};
    for(const k of [...Object.keys(limits),"currency","unit"])fields[k].value=s[k];
    if(!manual.a)fields.a.value=pairs[fields.pair.value].a.rate;
    if(!manual.b)fields.b.value=pairs[fields.pair.value].b.rate;
    fields.custom.checked=s.custom;previousUnit=s.unit;
  }
  let saved;
  try {saved=parse(localStorage.getItem(storageKey))} catch {}
  if(validScenario(saved?.scenario)) savedAt=Number(saved.at)||0;
  const shared=new URLSearchParams(location.hash.slice(1)).get("scenario");
  const incoming=originalPeer===undefined && shared && shared.length<1200?parse(shared):seed;
  const requestedPair=new URLSearchParams(location.hash.slice(1)).get("pair");
  if(validScenario(incoming)){
    restore(incoming);
    peerScenario=originalPeer===undefined?read():originalPeer;
    fromPeer=Boolean(peerScenario);notice.textContent=c.shared+" · "+c.prompt;notice.hidden=!fromPeer;
    f.toggleAttribute("data-shared-start", fromPeer);
  }else if(requestedPair && Object.hasOwn(pairs,requestedPair)){
    selectPair(requestedPair);
  }else if(validScenario(saved?.scenario)){
    restore(saved.scenario);notice.textContent=c.saved;notice.hidden=false;
  }
  let original=JSON.stringify(read());
  function summary(s){
    const {gap}=estimate(s),p=pairs[s.pair];
    const winner=gap===0?c.equal:c.winner+" · "+(gap>0?p.a.name:p.b.name);
    return winner+" · "+fmt.format(Math.abs(gap))+" "+s.currency;
  }
  function show(){
    const s=read();
    const group=el("fieldset");group.disabled=!s.custom;group.hidden=!s.custom;
    const valid=validScenario(s);
    for(const button of root.querySelectorAll(".fuel-actions button"))button.disabled=!valid;
    const peer=el("[data-peer]");
    peer.hidden=!peerScenario;
    if(peerScenario)peer.textContent=c.sender+" · "+pairs[peerScenario.pair].label+" · "+fmt.format(peerScenario.area)+" "+peerScenario.unit+" · "+summary(peerScenario);
    if(!valid){
      el("[data-threshold]").textContent="—";el("[data-totals]").textContent=c.invalid;
      el("[data-basis]").textContent="";el(".fuel-next").textContent=c.next;el(".fuel-scale i").style.width="0%";return;
    }
    const r=estimate(s), p=pairs[s.pair];
    el("[data-threshold]").textContent=r.identical?c.allEqual:r.crossing>0?fmt.format(r.crossing)+" "+s.unit:c.noCross;
    el("[data-totals]").textContent=(peerScenario?c.yours+" · ":"")+summary(s);
    el("[data-basis]").textContent=["a","b"].map(side=>p[side].name+" · "+fmt.format(s[side])+" L/ha · "+(s["own"+side.toUpperCase()]?c.own:"DLG "+p[side].report)).join(" / ");
    const target=s.premium/(s.area*hectares[s.unit]*s.years*s.diesel);
    el(".fuel-next").textContent=c.target+" (A − B) · "+fmt.format(target)+" L/ha. "+(s.ownA!==s.ownB?c.mixed:c.next);
    fields.slider.max=Math.max(800/hectares[s.unit],s.area,Math.min(r.crossing>0?r.crossing*1.3:0,1e8));
    fields.slider.value=s.area;
    el(".fuel-scale i").style.width=r.crossing>0?Math.min(100,100*s.area/r.crossing)+"%":"0%";
  }
  f.addEventListener("input",e=>{
    if(e.target===fields.pair)selectPair(fields.pair.value);
    if(e.target===fields.a)manual.a=true;
    if(e.target===fields.b)manual.b=true;
    if(e.target===fields.unit){
      if(Number.isFinite(fields.area.valueAsNumber)) fields.area.value=Number((fields.area.valueAsNumber*hectares[previousUnit]/hectares[fields.unit.value]).toPrecision(12));
      previousUnit=fields.unit.value;
    }
    if(e.target===fields.slider)fields.area.value=Number(Number(fields.slider.value).toPrecision(6));
    status.textContent="";el("[data-manual]").hidden=true;show();
  });
  const signal=name=>window.dispatchEvent(new Event("tractorvs:fuel-"+name));
  window.addEventListener("hashchange",()=>{
    if(!root.isConnected)return;
    f.removeAttribute("data-shared-start");
    const raw=new URLSearchParams(location.hash.slice(1)).get("scenario");
    const s=raw && raw.length<1200 ? parse(raw) : null;
    if(!validScenario(s))return;
    restore(s);peerScenario=read();original=JSON.stringify(peerScenario);fromPeer=true;lastCompleted="";
    f.setAttribute("data-shared-start", "");
    notice.textContent=c.shared+" · "+c.prompt;notice.hidden=false;show();
  });
  f.addEventListener("submit",e=>{
    e.preventDefault();const s=read();if(!validScenario(s))return;
    show();const key=JSON.stringify(s);
    if(key!==lastCompleted && (key!==original || savedAt)){
      signal("complete");
      if(fromPeer && key!==JSON.stringify(peerScenario)){signal("remix");fromPeer=false}
      if(savedAt && Date.now()-savedAt>=7*86400000)signal("return");
      lastCompleted=key;
    }
    el(".fuel-result").scrollIntoView({block:"center",behavior:"instant"});
    el("[data-threshold]").setAttribute("tabindex","-1");el("[data-threshold]").focus({preventScroll:true});
  });
  el("[data-save]").onclick=()=>{try{localStorage.setItem(storageKey,JSON.stringify({at:Date.now(),scenario:read()}));status.textContent=c.saved}catch{status.textContent=c.share}};
  function download(blob,name){
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  const share=el("[data-share]");
  if(portable)share.textContent=c.offline;
  share.onclick=async()=>{
    const s=read();if(!validScenario(s))return;
    if(portable){
      const doc=document.documentElement.cloneNode(true);
      doc.querySelector("#portable-seed").textContent=JSON.stringify(s);
      doc.querySelector("#portable-root").replaceChildren();
      doc.setAttribute("lang",root.lang);
      download(new Blob(["<!doctype html>\n",doc.outerHTML],{type:"text/html;charset=utf-8"}),"TractorVS-scenario.html");return;
    }
    const url=new URL(location.pathname,location.origin);
    url.hash=new URLSearchParams({scenario:JSON.stringify(s)}).toString();
    try{
      if(navigator.share){await navigator.share({title:c.title,text:c.prompt,url:url.href});}
      else{await navigator.clipboard.writeText(url.href);status.textContent=c.copied;}
    }catch(error){
      if(error.name==="AbortError")return;
      const box=el("[data-manual]");box.value=url.href;box.hidden=false;box.select();status.textContent=c.blocked;
    }
  };
  el("[data-card]").onclick=()=>{
    const s=read();if(!validScenario(s))return;
    const canvas=document.createElement("canvas");canvas.width=1100;canvas.height=780;
    const ctx=canvas.getContext("2d");if(!ctx)return;
    ctx.fillStyle="#183e33";ctx.fillRect(0,0,1100,850);let y=66;
    function line(t,size,color="#f9f6e9"){
      ctx.font="600 "+size+"px system-ui";ctx.fillStyle=color;ctx.fillText(t,48,y,1004);y+=size+22;
    }
    const p=pairs[s.pair];
    line("TractorVS   /   "+p.label,28);
    line(c.threshold,40);line(el("[data-threshold]").textContent,62,"#f4d985");
    const crossing=estimate(s).crossing;
    if(crossing>0){
      ctx.fillStyle="#517563";ctx.fillRect(48,y-38,1004,10);
      ctx.fillStyle="#f4d985";ctx.fillRect(48,y-38,1004*Math.min(1,s.area/crossing),10);
    }
    line(el("[data-totals]").textContent,28);
    if((s.premium===30000 && s.diesel===50)||(s.premium===600 && s.diesel===1))line(c.example,20);
    line(c.area+" · "+fmt.format(s.area)+" "+s.unit,23);
    line(c.premium+" · "+fmt.format(s.premium)+" "+s.currency,23);
    line(c.diesel+" · "+fmt.format(s.diesel)+" "+s.currency,23);
    line(c.years+" · "+fmt.format(s.years),23);
    for(const side of ["a","b"]){
      const source=s["own"+side.toUpperCase()]?c.own:"DLG "+p[side].report;
      line(p[side].name+" · "+fmt.format(s[side])+" L/ha · "+source,24);
    }
    line(c.result+" · "+c.scope,20);line(c.prompt,25,"#f4d985");
    canvas.toBlob(blob=>{if(blob)download(blob,"TractorVS-"+s.pair+".png")},"image/png");
  };
  show();
  const journal=el("[data-log]"), history=el("[data-log-output]");
  const prefix="tractorvs-field-diesel-v1:";
  function renderJournal(){
    const rows=Object.keys(localStorage).filter(k=>k.startsWith(prefix))
      .map(k=>parse(localStorage.getItem(k)))
      .filter(r=>r && typeof r.job==="string" && Number.isFinite(r.time) && Number.isFinite(r.rate))
      .sort((a,b)=>a.time-b.time);
    const lastByJob=new Map(), list=document.createElement("ul");
    for(const r of rows){
      const key=JSON.stringify([r.machine||"",r.job.normalize("NFC").toLowerCase()]), previous=lastByJob.get(key);
      lastByJob.set(key,r);
      const delta=previous ? r.rate-previous.rate : 0;
      const comparison=previous ? c.change+" "+(delta>0?"+":"")+fmt.format(delta)+" L/ha" : c.first;
      const item=document.createElement("li");
      item.textContent=new Date(r.time).toLocaleDateString(root.lang)+" · "+r.job+" · "+fmt.format(r.rate)+" L/ha · "+comparison;
      const [id,side]=(typeof r.machine==="string"?r.machine:"").split("/");
      if(Object.hasOwn(pairs,id) && ["a","b"].includes(side)){
        const machine=pairs[id].label+" "+pairs[id][side].name;
        item.prepend(machine+" · ");
        if(r.rate>=limits.a[0] && r.rate<=limits.a[1]){
          const use=document.createElement("button");use.type="button";use.textContent=c.useReading+" · "+pairs[id][side].name;
          use.onclick=()=>{
            if(fields.pair.value!==id)selectPair(id);
            fields.custom.checked=true;manual[side]=true;fields[side].value=String(r.rate);
            show();status.textContent=c.own+" · "+machine;fields[side].focus();
          };
          item.append(use);
        }
      }
      list.prepend(item);
    }
    history.replaceChildren(list);
    return rows;
  }
  try{renderJournal()}catch{history.textContent=c.failed}
  journal.addEventListener("submit",e=>{
    e.preventDefault();
    const j=journal.elements, job=j.job.value.trim();
    if(!job || !journal.reportValidity())return;
    const rate=j.litres.valueAsNumber/(j.plot.valueAsNumber*hectares[j.areaUnit.value]);
    if(!Number.isFinite(rate) || rate<=0)return;
    const time=Date.now();
    try{
      localStorage.setItem(prefix+crypto.randomUUID(),JSON.stringify({job,machine:j.machine.value,time,rate,litres:j.litres.valueAsNumber,area:j.plot.valueAsNumber,unit:j.areaUnit.value}));
      const rows=renderJournal();
      if(rows.some(r=>time-r.time>=7*86400000))signal("return");
      j.litres.value="";j.plot.value="";
    }catch{history.textContent=c.failed}
  });
  return { read, peer:()=>peerScenario };
}
