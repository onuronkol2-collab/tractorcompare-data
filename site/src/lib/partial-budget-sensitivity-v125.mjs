import {partialBudget} from "./partial-budget-v124.mjs";
// Symmetric stress of aggregate annual benefits and burdens, not a forecast.
export function partialBudgetSensitivity(input, percent){
  if(typeof percent!=="number"||!Number.isFinite(percent)||percent<0||percent>100)throw new RangeError("Invalid stress percentage");
  const base=partialBudget(input);
  const total=base.benefits+base.costs;
  const swing=total*(percent/100);
  return {...base, adverse:base.net-swing, favorable:base.net+swing,
    breakEvenAdversePercent:total>0&&base.net>=0?100*(base.net/total):null};
}
