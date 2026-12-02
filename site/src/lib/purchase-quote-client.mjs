import {comparePurchaseQuotes,purchaseQuoteReport} from "./purchase-quote.mjs";
import {mountProjectReportPreview} from "./project-report-preview.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountPurchaseQuotes(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),p=JSON.parse(root.dataset.projectCopy),q=s=>root.querySelector(s),form=q("form"),status=q("[data-quote-status]"),result=q("[data-quote-results]"),download=q("[data-quote-download]"),cells=[...root.querySelectorAll("[data-quote-result]")],dates=[...root.querySelectorAll("[data-quote-date]")],fmt=new Intl.NumberFormat(root.dataset.locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 const get=name=>form.elements.namedItem(name);
 const read=()=>({context:get("context").value,currency:get("currency").value.toUpperCase(),sameScope:get("sameScope").checked,...Object.fromEntries(["a","b"].map(side=>[side,Object.fromEntries(["date","expiry","price","charges","credit"].map(key=>[key,get(side+"-"+key).value]))]))});
 let snapshot="",report="";
 const current=()=>!!report&&form.checkValidity()&&JSON.stringify(read())===snapshot;
 const preview=mountProjectReportPreview(root,()=>{if(current())return true;clear();return false});
 const clear=()=>{snapshot=report="";preview.clear();download.disabled=true;result.hidden=true;status.textContent="";for(const cell of [...cells,...dates])cell.textContent="—"};
 for(const event of ["input","change","reset"])form.addEventListener(event,clear);
 form.addEventListener("invalid",clear,true);
 form.addEventListener("submit",e=>{
  e.preventDefault();clear();if(!form.reportValidity())return;
  try{
   const x=read(),out=comparePurchaseQuotes(x);
   for(const cell of cells){const [key,side]=cell.dataset.quoteResult.split(":");const cents=side==="difference"?out[key+"Difference"]:out.offers[side==="a"?0:1][key];cell.textContent=fmt.format(cents/100)+" "+out.currency}
   for(const cell of dates){const [key,side]=cell.dataset.quoteDate.split(":");cell.textContent=out.offers[side==="a"?0:1][key]||"—"}
   result.hidden=false;status.textContent=c.title;
   try{report=purchaseQuoteReport(x,c,n=>fmt.format(n));snapshot=JSON.stringify(x);preview.show(report);download.disabled=false}catch{status.textContent=p.reportUnavailable}
  }catch{clear();status.textContent=c.invalid}
 });
 download.onclick=()=>{if(!current()){clear();return}try{downloadLocalText("tractorvs-purchase-quotes.txt",report)}catch{status.textContent=p.downloadFailed;preview.reveal()}};
 q("[data-quote-controls]").disabled=false;
}
