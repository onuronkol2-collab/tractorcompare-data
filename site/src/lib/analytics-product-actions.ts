// Non-identifying product-intent analytics names shared by the opt-in tracker.
// No form fields, URLs, model identifiers, or visitor data accompany events.
export const PRODUCT_ACTION_EVENTS = Object.freeze({
  compareLaunch: "tractor_compare_launch",
  advisorCalculated: "tractor_advisor_calculated",
  fuelComplete: "tractor_fuel_decision_complete",
  sharedStart: "tractor_shared_start",
  fuelRemix: "tractor_fuel_shared_remix",
  fuelReturn: "tractor_fuel_saved_return",
  blindPrediction: "tractor_blind_prediction",
  blindResponse: "tractor_blind_response",
  passportReport: "tractor_passport_report",
  farmResponse: "tractor_field_response",
  farmToolCalculated: "tractor_farm_tool_calculated",
} as const);

// The advisor emits this local DOM event only after rendering valid results.
export const ADVISOR_CALCULATION_DONE_EVENT = "tractorvs:advisor-calculation-complete" as const;

export const FARM_TOOL_DONE_EVENT = "tractorvs:farm-tool-calculation-complete" as const;
