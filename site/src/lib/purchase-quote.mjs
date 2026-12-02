import {validDate} from "./farm-planner.mjs";
import {buildPlanningReport} from "./farm-planning-report.mjs";
// All money is parsed into integer hundredths of the entered currency.
// No exchange rates, market prices, financing, automatic recommendation or storage.
export const QUOTE_MAX=999999999999.99;
export function quoteHundredths(raw){
 if(typeof raw!=="string"||!/^(?:\d{1,12}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))throw Error("invalid amount");
 const [whole,fraction=""]=raw.split(".");
 const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(cents)||cents<0||cents>99999999999999)throw Error("invalid amount");
 return cents;
}
const contextOk=s=>typeof s==="string"&&s.trim().length>0&&s.length<=160&&!/[\u0000-\u001f\u007f]/.test(s);
export function comparePurchaseQuotes(x){
 if(!x||x.sameScope!==true||!contextOk(x.context)||typeof x.currency!=="string"||!/^[A-Z]{3}$/.test(x.currency))throw Error("invalid scope");
 const offers=[x.a,x.b].map(o=>{
  if(!o||!validDate(o.date)||typeof o.expiry!=="string"||o.expiry!==""&&(!validDate(o.expiry)||o.expiry<o.date))throw Error("invalid quote dates");
  const price=quoteHundredths(o.price),charges=quoteHundredths(o.charges),credit=quoteHundredths(o.credit),gross=price+charges;
  if(price<=0||credit>gross)throw Error("invalid price or trade-in");
  return {date:o.date,expiry:o.expiry,price,charges,credit,gross,net:gross-credit};
 });
 return {context:x.context.trim(),currency:x.currency,offers,grossDifference:offers[1].gross-offers[0].gross,netDifference:offers[1].net-offers[0].net};
}
export function purchaseQuoteReport(x,c,format=String){
 const r=comparePurchaseQuotes(x),money=n=>format(n/100)+" "+r.currency;
 return buildPlanningReport(c.title,c.note+" "+c.checkTerms,[
  {title:"",entries:[[c.context,r.context],[c.currency,r.currency],[c.sameScope,"✓"]]},
  ...r.offers.map((o,i)=>({title:i===0?c.offerA:c.offerB,entries:[[c.offerDate,o.date],...(o.expiry?[[c.validUntil,o.expiry]]:[]),...[["price",o.price],["charges",o.charges],["credit",o.credit],["gross",o.gross],["net",o.net]].map(([key,value])=>[c[key],money(value)])]})),
  {title:c.difference,entries:[[c.gross,money(r.grossDifference)],[c.net,money(r.netDifference)]]}
 ]);
}
