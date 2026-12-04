/** Offline candidate. Nominal economic cost of completing the SAME annual workload.
 * All monetary inputs use one currency and tax basis. No inferred prices, finance
 * cash flows, market data, storage, or network. Unknowns must remain null.
 */
const MAX=1e12;
function finite(v,min,max,key){if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw new RangeError(`Invalid ${key}`);return v;}
function optional(v,min,max,key){return v===null?null:finite(v,min,max,key);}
const fields={purchase:[0,MAX],resale:[0,MAX],annualFixed:[0,MAX],annualHours:[0.01,8760],fuelPerHour:[0,10000],fuelPrice:[0,1e9],otherPerHour:[0,1e9]};
function alternative(row,years){
 if(!row||typeof row!=="object"||Array.isArray(row))throw new RangeError("Invalid alternative");
 const values=Object.fromEntries(Object.entries(fields).map(([k,[min,max]])=>[k,optional(row[k],min,max,k)]));
 const missing=Object.keys(values).filter(k=>values[k]===null);
 if(missing.length)return {missing,annualFixed:null,annualVariable:null,annualCost:null,periodCost:null,hourlyCost:null,annualHours:values.annualHours};
 const {purchase,resale,annualFixed,annualHours,fuelPerHour,fuelPrice,otherPerHour}=values;
 // Resale above purchase is permitted: appreciation is an explicit assumption, not a prediction.
 const fixed=(purchase-resale)/years+annualFixed;
 const variable=annualHours*(fuelPerHour*fuelPrice+otherPerHour);
 const total=fixed+variable;
 return {missing,annualFixed:fixed,annualVariable:variable,annualCost:total,periodCost:total*years,hourlyCost:total/annualHours,annualHours};
}
export function compareOwnershipAlternatives(input){
 if(!input||typeof input!=="object")throw new RangeError("Invalid input");
 const years=finite(input.years,1,30,"years");
 if(!Number.isInteger(years))throw new RangeError("Whole years required");
 const workload=optional(input.annualWorkload,0.01,1e9,"annualWorkload");
 if(typeof input.sameWork!=="boolean")throw new RangeError("Work equivalence must be explicit");
 const low=finite(input.lowFactor,0.1,1,"lowFactor"), high=finite(input.highFactor,1,3,"highFactor");
 const left=alternative(input.left,years),right=alternative(input.right,years);
 const complete=left.missing.length===0&&right.missing.length===0;
 const blocked=!input.sameWork?"different-work":!complete?"missing-input":null;
 if(blocked)return {years,left,right,blocked,scenarios:[],crossing:null,crossingState:"unavailable",crossingDetails:null,feasibleLimit:null};
 const limits={left:8760/left.annualHours,right:8760/right.annualHours};
 const feasibleLimit=Math.min(limits.left,limits.right);
 const feasible=f=>f<=feasibleLimit;
 const scenario=(factor)=>{
  if(!feasible(factor))return {factor,feasible:false,infeasibleSides:["left","right"].filter(side=>factor>limits[side]),left:null,right:null,difference:null,perWorkloadLeft:null,perWorkloadRight:null};
  const a=left.annualFixed+left.annualVariable*factor,b=right.annualFixed+right.annualVariable*factor;
  return {factor,feasible:true,infeasibleSides:[],left:a,right:b,difference:b-a,perWorkloadLeft:workload===null?null:a/(workload*factor),perWorkloadRight:workload===null?null:b/(workload*factor)};
 };
 const dFixed=right.annualFixed-left.annualFixed,dVariable=right.annualVariable-left.annualVariable;
 let crossing=null,crossingState="none";
 if(dVariable===0){if(dFixed===0)crossingState="equal-all";}
 else {const f=-dFixed/dVariable;if(Number.isFinite(f)&&f>0&&f>=low&&f<=high&&feasible(f)){crossing=f;crossingState="within-range";}else if(Number.isFinite(f)&&f>0){crossingState="outside-range";}}
 // A finite crossing within the selected feasible range is an arithmetic
 // workload point, not an endorsement of either tractor or actual capacity.
 const crossingDetails=crossing===null?null:{annualHoursLeft:left.annualHours*crossing,annualHoursRight:right.annualHours*crossing,annualWorkload:workload===null?null:workload*crossing};
 return {years,left,right,blocked:null,scenarios:[scenario(low),scenario(1),scenario(high)],crossing,crossingState,crossingDetails,feasibleLimit};
}

/** Breakdown at the original equivalent workload; do not add these totals again.
 * Reuses the validated comparison and keeps all amounts in the entered currency. */
export function ownershipCostBreakdown(input){
 const out=compareOwnershipAlternatives(input);
 if(out.blocked)return null;
 const describe=(row,result)=>({
  annualHours:row.annualHours,
  annualFuelLitres:row.annualHours*row.fuelPerHour,
  annualDepreciation:(row.purchase-row.resale)/out.years,
  annualFixedCash:row.annualFixed,
  annualFuel:row.annualHours*row.fuelPerHour*row.fuelPrice,
  annualOther:row.annualHours*row.otherPerHour,
  annualTotal:result.annualCost,
  periodTotal:result.periodCost
 });
 const left=describe(input.left,out.left),right=describe(input.right,out.right);
 return {left,right,difference:Object.fromEntries(Object.keys(left).map(key=>[key,right[key]-left[key]]))};
}
