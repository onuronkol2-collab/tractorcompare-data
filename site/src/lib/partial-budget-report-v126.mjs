import {BUDGET_KEYS} from "./partial-budget-v124.mjs";
import {partialBudgetSensitivity} from "./partial-budget-sensitivity-v125.mjs";
export const BUDGET_REPORT_SOURCES=Object.freeze([
 "https://extension.psu.edu/partial-budgeting-for-agricultural-businesses",
 "https://extension.okstate.edu/fact-sheets/machinery-ownership-versus-custom-harvest"
]);
export function buildPartialBudgetReport(input,percent,labels,locale){
 const result=partialBudgetSensitivity(input,percent);
 if(!Array.isArray(labels)||labels.length!==23||labels.some(s=>typeof s!=="string"||!s.trim()||s.length>4000||/[\r\n\u0000]/.test(s)))throw new TypeError("Invalid report labels");
 const fmt=new Intl.NumberFormat(locale,{maximumSignificantDigits:10});
 const line=(label,value)=>label+": "+value;
 return ["TractorVS — "+labels[0],labels[1],"",
  ...BUDGET_KEYS.map((key,i)=>line(labels[2+i],String(input[key]))),line(labels[15],String(percent)),"",
  line(labels[7],fmt.format(result.benefits)),line(labels[8],fmt.format(result.costs)),line(labels[9],fmt.format(result.net)),
  line(labels[16],fmt.format(result.adverse)),line(labels[17],fmt.format(result.favorable)),
  line(labels[18],result.breakEvenAdversePercent===null?labels[20]:fmt.format(result.breakEvenAdversePercent)+" %"),"",labels[19],labels[11],"",labels[13],
  ...BUDGET_REPORT_SOURCES,"https://tractorvs.com/"].join("\r\n")+"\r\n";
}
