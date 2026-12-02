import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {knowledgeIndex,findKnowledge} from "./knowledge-path.mjs";
import {bindCommittedSearch} from "./committed-search.mjs";
export function mountKnowledgePath(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),rows=knowledgeIndex(JSON.parse(root.dataset.models)),prefix=root.dataset.prefix;
 if(!/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/$/.test(prefix))return;
 const q=s=>root.querySelector(s),input=q("[data-knowledge-query]"),list=q("[data-knowledge-results]"),status=q("[data-knowledge-status]"),nav=q("[data-knowledge-pages]"),prev=q("[data-knowledge-prev]"),next=q("[data-knowledge-next]"),progress=q("[data-learning-progress]"),checks=[...root.querySelectorAll("[data-learning-read]")],fmt=new Intl.NumberFormat(root.dataset.locale);
 let query=input.value,page=1;
 const render=()=>{
  const result=findKnowledge(rows,query,page);page=result.page;list.replaceChildren();
  status.textContent=result.state==="results"?c.matches+": "+fmt.format(result.count)+" · "+c.pageRange.replace("{from}",fmt.format((page-1)*20+1)).replace("{to}",fmt.format((page-1)*20+result.rows.length)).replace("{total}",fmt.format(result.count)):c[result.state];
  nav.hidden=result.pages<=1;prev.disabled=page<=1;next.disabled=page>=result.pages;
  for(const r of result.rows){const li=document.createElement("li"),a=document.createElement("a");a.href=prefix+r.slug+"/#model-answers-heading";a.textContent=r.label+" · "+c.open;li.append(a);list.append(li)}
 };
 const resetLearning=q("[data-learning-reset]");
 const updateProgress=()=>{const done=checks.filter(x=>x.checked).length;progress.textContent=c.progress+": "+fmt.format(done)+" / "+fmt.format(checks.length);if(resetLearning)resetLearning.disabled=!done};
 if(resetLearning)resetLearning.onclick=()=>{checks.forEach(check=>check.checked=false);updateProgress();checks[0]?.focus()};
 window.addEventListener("pageshow",updateProgress);
 const binding=bindCommittedSearch(input,value=>{query=value;page=1;render()});input.disabled=false;
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[input],()=>{query=binding.value();page=1;render()},{binding});
 prev.onclick=()=>{page--;render();if(prev.disabled&&!next.disabled)next.focus()};
 next.onclick=()=>{page++;render();if(next.disabled&&!prev.disabled)prev.focus()};
 for(const check of checks){check.disabled=false;check.addEventListener("change",updateProgress)}
 render();updateProgress();
}
