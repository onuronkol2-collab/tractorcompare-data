import {knowledgeIndex,findKnowledge} from "./knowledge-path.mjs";
export function mountKnowledgePath(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),rows=knowledgeIndex(JSON.parse(root.dataset.models)),prefix=root.dataset.prefix;
 if(!/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/$/.test(prefix))return;
 const q=s=>root.querySelector(s),input=q("[data-knowledge-query]"),list=q("[data-knowledge-results]"),status=q("[data-knowledge-status]"),progress=q("[data-learning-progress]"),checks=[...root.querySelectorAll("[data-learning-read]")],fmt=new Intl.NumberFormat(root.dataset.locale);
 const render=()=>{
  const result=findKnowledge(rows,input.value);list.replaceChildren();
  status.textContent=result.state==="results"?c.matches+": "+fmt.format(result.count)+(result.count>20?" · "+c.limit:""):c[result.state];
  for(const r of result.rows){const li=document.createElement("li"),a=document.createElement("a");a.href=prefix+r.slug+"/#model-answers-heading";a.textContent=r.label+" · "+c.open;li.append(a);list.append(li)}
 };
 const updateProgress=()=>progress.textContent=c.progress+": "+fmt.format(checks.filter(x=>x.checked).length)+" / "+fmt.format(checks.length);
 input.addEventListener("input",render);input.disabled=false;
 for(const check of checks){check.disabled=false;check.addEventListener("change",updateProgress)}
 render();updateProgress();
}
