// Annual incremental economic effect, not a cash-flow or investment appraisal.
export const BUDGET_KEYS=Object.freeze(["addedReturns","reducedCosts","addedCosts","reducedReturns"]);
export function partialBudget(input){
  if(!input || typeof input!=="object")throw new TypeError("Missing annual budget");
  for(const key of BUDGET_KEYS){
    if(!Object.hasOwn(input,key)||typeof input[key]!=="number"||!Number.isFinite(input[key])||input[key]<0||input[key]>1e12)throw new RangeError("Invalid annual amount: "+key);
  }
  const benefits=input.addedReturns+input.reducedCosts;
  const costs=input.addedCosts+input.reducedReturns;
  return {benefits,costs,net:benefits-costs};
}
export function parseBudgetAmount(raw){
  if(typeof raw!=="string"||!/^\d+(?:\.\d+)?$/.test(raw.trim()))throw new RangeError("Invalid amount");
  const n=Number(raw);if(!Number.isFinite(n)||n>1e12)throw new RangeError("Invalid amount");return n;
}
