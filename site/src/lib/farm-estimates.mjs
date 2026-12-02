import {buildPlanningReport} from "./farm-planning-report.mjs";
export const ESTIMATE_TOOLS={
 irrigation:{title:4,fields:[["area",5,.0001,1e6],["depth",6,0,1e4],["efficiency",7,.01,100]],outputs:[8,9],note:10},
 pricing:{title:11,fields:[["hours",12,.01,1e5],["hourly",13,0,1e12],["other",14,0,1e12],["markup",15,0,10000]],outputs:[16,17,18],note:19},
 energy:{title:20,fields:[["power",21,0,1e6],["hours",22,0,1e5],["load",23,0,100]],outputs:[24,25],note:26},
 emissions:{title:27,fields:[["litres",28,0,1e9],["factor",29,0,1e4]],outputs:[30,31],note:32}
};
export function farmEstimate(kind,input){
 if(!Object.hasOwn(ESTIMATE_TOOLS,kind)||!input||typeof input!=="object")throw Error("invalid estimate");
 const x={};for(const [key,,min,max] of ESTIMATE_TOOLS[kind].fields){const v=input[key];if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw Error("invalid "+key);x[key]=v}
 switch(kind){
 case "irrigation":{const net=x.area*x.depth*10;return [net/(x.efficiency/100),net]}
 case "pricing":{const cost=x.hours*x.hourly+x.other,quote=cost*(1+x.markup/100);return [cost,quote,quote/x.hours]}
 case "energy":{const mean=x.power*x.load/100;return [mean*x.hours,mean]}
 case "emissions":{const kg=x.litres*x.factor;return [kg,kg/1000]}
 }
}

/** Reports contain only submitted values, results and the existing scope note. */
export function farmEstimateReport(kind,input,c,format=String){
 const values=farmEstimate(kind,input),tool=ESTIMATE_TOOLS[kind];
 return buildPlanningReport(c[tool.title],c[1]+" "+c[tool.note],[
  {title:c[34],entries:tool.fields.map(([key,label])=>[c[label],format(input[key])])},
  {title:c[35],entries:tool.outputs.map((label,i)=>[c[label],format(values[i])])}
 ]);
}

/** One-assumption comparison. Never recommends an alternative or assumes a measured value. */
export const ESTIMATE_SCENARIOS=Object.freeze({
 irrigation:{field:"efficiency",input:{area:2,depth:10,efficiency:80},alternative:60},
 pricing:{field:"markup",input:{hours:5,hourly:100,other:100,markup:20},alternative:10},
 energy:{field:"load",input:{power:50,hours:4,load:50},alternative:75},
 emissions:{field:"litres",input:{litres:100,factor:2},alternative:80}
});
export function farmEstimateScenario(kind,input,alternative){
 if(!Object.hasOwn(ESTIMATE_SCENARIOS,kind))throw Error("unknown scenario");
 const field=ESTIMATE_SCENARIOS[kind].field;
 const baseline=farmEstimate(kind,input),compared=farmEstimate(kind,{...input,[field]:alternative});
 return {field,baseline,compared,difference:compared.map((value,i)=>value-baseline[i])};
}
export function farmEstimateScenarioReport(kind,input,alternative,c,copy,format=String){
 const result=farmEstimateScenario(kind,input,alternative),tool=ESTIMATE_TOOLS[kind],label=tool.fields.find(row=>row[0]===result.field)[1];
 return buildPlanningReport(c[tool.title],c[1]+" "+c[tool.note]+" "+copy.scenarioNote,[
  {title:c[34],entries:tool.fields.map(([key,i])=>[c[i],format(input[key])])},
  {title:copy.baseline,entries:tool.outputs.map((i,j)=>[c[i],format(result.baseline[j])])},
  {title:copy.alternative,entries:[[c[label],format(alternative)],...tool.outputs.map((i,j)=>[c[i],format(result.compared[j])])]},
  {title:copy.difference,entries:tool.outputs.map((i,j)=>[c[i],format(result.difference[j])])}
 ]);
}
