import {purchaseQuotePlanning,purchaseQuoteReport} from "./purchase-quote.mjs";
import {mountProjectReportPreview} from "./project-report-preview.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountPurchaseQuotes(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),p=JSON.parse(root.dataset.projectCopy),q=s=>root.querySelector(s),form=q("form"),status=q("[data-quote-status]"),result=q("[data-quote-results]"),download=q("[data-quote-download]"),cells=[...root.querySelectorAll("[data-quote-result]")],dates=[...root.querySelectorAll("[data-quote-date]")],parity=q("[data-quote-parity]"),fmt=new Intl.NumberFormat(root.dataset.locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 const get=name=>form.elements.namedItem(name);
 const read=()=>({context:get("context").value,currency:get("currency").value.toUpperCase(),sameScope:get("sameScope").checked,budget:get("budget").value,reserve:get("reserve").value,checkDate:get("checkDate").value,...Object.fromEntries(["a","b"].map(side=>[side,Object.fromEntries(["date","expiry","price","charges","credit"].map(key=>[key,get(side+"-"+key).value]))]))});
 const cashRows=[...root.querySelectorAll("[data-quote-cash-row],[data-quote-cash-note]")],dateRows=[...root.querySelectorAll("[data-quote-date-status],[data-quote-date-note]")],extraCells=[...root.querySelectorAll("[data-quote-cash-available],[data-quote-cash-margin],[data-quote-date-state]")];
 let snapshot="",report="";
 const current=()=>!!report&&form.checkValidity()&&JSON.stringify(read())===snapshot;
 const preview=mountProjectReportPreview(root,()=>{if(current())return true;clear();return false});
 const clear=()=>{snapshot=report="";preview.clear();download.disabled=true;result.hidden=true;status.textContent="";parity.textContent="";for(const cell of [...cells,...dates,...extraCells])cell.textContent="—";for(const row of [...cashRows,...dateRows])row.hidden=true};
 for(const event of ["input","change","reset"])form.addEventListener(event,clear);
 form.addEventListener("invalid",clear,true);
 form.addEventListener("submit",e=>{
  e.preventDefault();clear();if(!form.reportValidity())return;
  try{
   const x=read(),out=purchaseQuotePlanning(x);
   for(const cell of cells){const [key,side]=cell.dataset.quoteResult.split(":");const cents=side==="difference"?out.differences[key]:out.offers[side==="a"?0:1][key];cell.textContent=fmt.format(cents/100)+" "+out.currency}
   for(const cell of dates){const [key,side]=cell.dataset.quoteDate.split(":");cell.textContent=out.offers[side==="a"?0:1][key]||"—"}
   const money=n=>fmt.format(n/100)+" "+out.currency;
   parity.textContent=out.netParity?(out.netParity.side==="a"?c.offerA:c.offerB)+": "+money(out.netParity.reduction):c.parityEqual;
   if(out.cash){q("[data-quote-cash-available]").textContent=money(out.cash.available);for(const [i,side] of ["a","b"].entries())q('[data-quote-cash-margin="'+side+'"]').textContent=money(out.cash.remaining[i]);for(const row of cashRows)row.hidden=false}
   if(out.dates){for(const [i,side] of ["a","b"].entries())q('[data-quote-date-state="'+side+'"]').textContent=c[out.dates[i]];for(const row of dateRows)row.hidden=false}
   result.hidden=false;status.textContent=c.title;
   try{report=purchaseQuoteReport(x,c,n=>fmt.format(n));snapshot=JSON.stringify(x);preview.show(report);download.disabled=false}catch{status.textContent=p.reportUnavailable}
  }catch{clear();status.textContent=c.invalid}
 });
 download.onclick=()=>{if(!current()){clear();return}try{downloadLocalText("tractorvs-purchase-quotes.txt",report)}catch{status.textContent=p.downloadFailed;preview.reveal()}};
 q("[data-quote-clear-planning]").onclick=()=>{for(const name of ["budget","reserve","checkDate"]){const el=get(name);el.value="";el.setCustomValidity("")}clear();get("budget").focus()};
 q("[data-quote-controls]").disabled=false;
}
