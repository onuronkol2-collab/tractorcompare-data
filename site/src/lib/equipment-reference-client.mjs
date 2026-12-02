import {mountProjectPublicSearch} from "./project-public-search.mjs";
import {EQUIPMENT_EXAMPLES,EQUIPMENT_KEYS,EQUIPMENT_UNITS,validReportPairs,coverageCsv,NUMERIC_COVERAGE_KEYS} from "./equipment-reference.mjs";
import {implementScreenDetails} from "./farm-decision.mjs";
export function mountEquipmentReference(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const form=document.querySelector('form[data-decision="equipment"]');
 if(!form)return;
 const {labels:c,names,states,manual,margin}=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),path=root.dataset.path;
 if(!/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?guides\/farm-cost-calculator\/$/.test(path))return;
 const url=anchor=>new URL(path+"#"+anchor,location.origin).href;
 const field=(i,j)=>form.elements.namedItem(EQUIPMENT_KEYS[i]+(j===0?"Available":"Required"));
 const readPairs=()=>EQUIPMENT_KEYS.map((_,i)=>[0,1].map(j=>{const el=field(i,j);return el.value===""?null:el.valueAsNumber}));
 const report=q("[data-equipment-report]"),reportValue=q("[data-equipment-report-value]"),reportWrap=q("[data-equipment-report-wrap]"),reportStatus=q("[data-equipment-report-status]");
 let reportRevision=0,linkRevision=0;
 const refresh=()=>{reportRevision++;report.disabled=!form.checkValidity()||!validReportPairs(readPairs());reportValue.value="";reportWrap.hidden=true;reportStatus.textContent=""};
 async function copyText(value,wrap,input,status,success,fallback,isCurrent){
  wrap.hidden=false;input.value=value;status.textContent="";
  try{await navigator.clipboard.writeText(value);if(isCurrent()&&input.value===value&&!wrap.hidden)status.textContent=success}
  catch{if(isCurrent()&&input.value===value&&!wrap.hidden){input.focus();input.select();status.textContent=fallback}}
 }
 for(const b of root.querySelectorAll("[data-equipment-example]")){
  b.disabled=false;b.onclick=()=>{
   const e=EQUIPMENT_EXAMPLES.find(x=>x.id===b.dataset.equipmentExample);if(!e)return;
   const selected=document.querySelector("[data-equipment-model]");if(selected){selected.value="";selected.dispatchEvent(new Event("change",{bubbles:true}))}
   for(let i=0;i<3;i++)for(let j=0;j<2;j++){const el=field(i,j);el.value=e.pairs[i][j]===null?"":String(e.pairs[i][j])}
   form.dispatchEvent(new Event("input",{bubbles:true}));form.requestSubmit();document.querySelector("#farm-equipment")?.scrollIntoView();field(0,0).focus({preventScroll:true});
  };
 }
 for(const b of root.querySelectorAll("[data-equipment-link]")){
  b.disabled=false;b.onclick=()=>{const e=EQUIPMENT_EXAMPLES.find(x=>x.id===b.dataset.equipmentLink);if(e){const ticket=++linkRevision;void copyText(url(e.id),q("[data-equipment-link-wrap]"),q("[data-equipment-link-value]"),q("[data-equipment-link-status]"),c[7],c[8],()=>ticket===linkRevision)}};
 }
 report.onclick=()=>{
  const pairs=readPairs();if(!form.checkValidity()||!validReportPairs(pairs))return;
  const result=implementScreenDetails(pairs);
  const lines=[c[16],...pairs.map((p,i)=>names[i]+": "+p.map(v=>v===null?"—":String(v)).join(" / ")+" "+EQUIPMENT_UNITS[i]+" · "+(result.rows[i].margin===null?"—":String(result.rows[i].margin)+" "+EQUIPMENT_UNITS[i])),states[result.state],margin,manual,url("farm-equipment")];
  const ticket=++reportRevision;
  void copyText(lines.join("\n"),reportWrap,reportValue,reportStatus,c[18],c[19],()=>ticket===reportRevision);
 };
 const coverageScope=q("[data-coverage-search]"),filtered=q("[data-coverage-filtered-export]"),search=coverageScope?mountProjectPublicSearch(coverageScope):null;
 if(search&&filtered){
  const visibleRows=()=>search.visibleRows().map(el=>({brand:el.dataset.coverageBrand,total:Number(el.dataset.coverageTotal),covered:Number(el.dataset.coverageCovered),pto:Number(el.dataset.coveragePto),flow:Number(el.dataset.coverageFlow),lift:Number(el.dataset.coverageLift),allThree:Number(el.dataset.coverageAllThree)}));
  const footer=coverageScope.querySelector("[data-coverage-footer]"),fmt=new Intl.NumberFormat(coverageScope.dataset.coverageLocale,{maximumFractionDigits:2});
  const sync=()=>{const rows=visibleRows();filtered.disabled=!rows.length;if(!footer)return;footer.hidden=!rows.length;const total=rows.reduce((acc,row)=>({total:acc.total+row.total,covered:acc.covered+row.covered}),{total:0,covered:0});footer.querySelector("[data-coverage-sum]").textContent=fmt.format(total.total);footer.querySelector("[data-coverage-covered-sum]").textContent=fmt.format(total.covered);footer.querySelector("[data-coverage-percent]").textContent=total.total?fmt.format(total.covered/total.total*100)+"%":"—";for(const key of NUMERIC_COVERAGE_KEYS){const cell=footer.querySelector('[data-numeric-total="'+key+'"]');if(cell)cell.textContent=fmt.format(rows.reduce((n,r)=>n+r[key],0))}};coverageScope.addEventListener("project-public-search-change",sync);sync();
  filtered.onclick=()=>{const rows=visibleRows();if(rows.length){const href=URL.createObjectURL(new Blob([coverageCsv(rows)],{type:"text/csv;charset=utf-8"}));try{const a=document.createElement("a");a.href=href;a.download="tractorvs-equipment-evidence-coverage-filtered.csv";a.click()}finally{setTimeout(()=>URL.revokeObjectURL(href),1000)}}};
 }
 const exportButton=q("[data-coverage-export]");
 if(exportButton){exportButton.disabled=false;exportButton.onclick=()=>{
  const blob=new Blob([root.dataset.coverageCsv||""],{type:"text/csv;charset=utf-8"}),href=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=href;a.download="tractorvs-equipment-evidence-coverage.csv";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
 }}
 form.addEventListener("input",refresh);form.addEventListener("change",refresh);form.addEventListener("reset",()=>queueMicrotask(refresh));document.querySelector("[data-model-context]")?.addEventListener("change",refresh);refresh();
}
