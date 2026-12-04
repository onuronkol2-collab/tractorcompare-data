import {validDate} from "./farm-planner.mjs";
import {buildPlanningReport} from "./farm-planning-report.mjs";
// All money is parsed into integer hundredths of the entered currency.
// No exchange rates, market prices, financing, automatic recommendation or storage.
export const QUOTE_MAX=999999999999.99;
export function quoteHundredths(raw){
 if(typeof raw!=="string"||/[^0-9.]/.test(raw)||!/^(?:\d{1,12}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))throw Error("invalid amount");
 const [whole,fraction=""]=raw.split(".");
 const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(cents)||cents<0||cents>99999999999999)throw Error("invalid amount");
 return cents;
}
const contextOk=s=>typeof s==="string"&&s.trim().length>0&&s.length<=160&&!/[\u0000-\u001f\u007f]/.test(s);
export function comparePurchaseQuotes(x){
 if(!x||x.sameScope!==true||!contextOk(x.context)||typeof x.currency!=="string"||x.currency.length!==3||!/^[A-Z]{3}$/.test(x.currency))throw Error("invalid scope");
 const offers=[x.a,x.b].map(o=>{
  if(!o||!validDate(o.date)||typeof o.expiry!=="string"||o.expiry!==""&&(!validDate(o.expiry)||o.expiry<o.date))throw Error("invalid quote dates");
  const price=quoteHundredths(o.price),charges=quoteHundredths(o.charges),credit=quoteHundredths(o.credit),gross=price+charges;
  if(price<=0||credit>gross)throw Error("invalid price or trade-in");
  return {date:o.date,expiry:o.expiry,price,charges,credit,gross,net:gross-credit};
 });
 const [a,b]=offers,netDifference=b.net-a.net;
 // Exact signed B−A differences; trade-in credit is subtracted from gross.
 const differences=Object.fromEntries(["price","charges","credit","gross","net"].map(key=>[key,b[key]-a[key]]));
 const netParity=netDifference===0?null:{side:netDifference>0?"b":"a",reduction:Math.abs(netDifference)};
 return {context:x.context.trim(),currency:x.currency,offers,differences,grossDifference:differences.gross,netDifference,netParity};
}
/** Independent optional planning inputs; no inferred reserve, financing or date.
 * Negative cash margin denotes the shortfall for the entered assumptions. */
export function purchaseQuotePlanning(x){
 const result=comparePurchaseQuotes(x),budget=x.budget??"",reserve=x.reserve??"",checkDate=x.checkDate??"";
 if(typeof checkDate!=="string"||checkDate!==""&&!validDate(checkDate))throw Error("invalid check date");
 if((budget==="")!==(reserve===""))throw Error("enter both cash assumptions");
 const cash=budget===""?null:{budget:quoteHundredths(budget),reserve:quoteHundredths(reserve)};
 if(cash){cash.available=cash.budget-cash.reserve;cash.remaining=result.offers.map(o=>cash.available-o.net)}
 const dates=checkDate===""?null:result.offers.map(o=>checkDate<o.date?"notStarted":o.expiry===""?"expiryUnknown":checkDate>o.expiry?"expired":"withinDates");
 return {...result,cash,checkDate,dates};
}
export function purchaseQuoteReport(x,c,format=String){
 const r=purchaseQuotePlanning(x),money=n=>format(n/100)+" "+r.currency;
 return buildPlanningReport(c.title,[c.note,c.checkTerms,...(r.cash?[c.cashNote]:[]),...(r.dates?[c.dateNote]:[])].join(" "),[
  {title:"",entries:[[c.context,r.context],[c.currency,r.currency],[c.sameScope,"✓"]]},
  ...r.offers.map((o,i)=>({title:i===0?c.offerA:c.offerB,entries:[[c.offerDate,o.date],...(o.expiry?[[c.validUntil,o.expiry]]:[]),...[["price",o.price],["charges",o.charges],["credit",o.credit],["gross",o.gross],["net",o.net]].map(([key,value])=>[c[key],money(value)])]})),
  {title:c.difference,entries:["price","charges","credit","gross","net"].map(key=>[c[key],money(r.differences[key])])},
  {title:c.parityHeading,entries:[[r.netParity?(r.netParity.side==="a"?c.offerA:c.offerB):c.net,r.netParity?money(r.netParity.reduction):c.parityEqual],[c.parityHeading,c.parityNote]]},
  ...(r.cash?[{title:c.cashHeading,entries:[[c.cashBudget,money(r.cash.budget)],[c.reserve,money(r.cash.reserve)],[c.cashAvailable,money(r.cash.available)],[c.offerA+" — "+c.cashMargin,money(r.cash.remaining[0])],[c.offerB+" — "+c.cashMargin,money(r.cash.remaining[1])]]}]:[]),
  ...(r.dates?[{title:c.dateStatus,entries:[[c.checkDate,r.checkDate],[c.offerA,c[r.dates[0]]],[c.offerB,c[r.dates[1]]]]}]:[])
 ]);
}
