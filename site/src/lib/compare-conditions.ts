/**
 * Presentation-only gate for manufacturer measurements whose source conditions
 * can denote different configurations or measurement points. Never mutate or
 * silently select a preferred specification. Public measurements retain their
 * original keys, units, contexts and source links.
 */
const CONDITION_SENSITIVE_KEYS = new Set([
  "rear_lift_capacity",
  "overall_height",
  "wheelbase",
  "overall_width","overall_width_mm","overall_height_mm","ground_clearance",
  "engine_rated_power","rated_engine_power","engine_power","engine_power_kw",
  "engine_rated_power_ece_r120_kw","engine_rated_power_ece_r120_cv",
  "engine_max_power_kw","engine_max_power_ece_r120_kw","engine_max_power_ece_r120_cv",
  "engine_max_power_iso14396_kw","engine_power_max_iso14396_kw",
  "engine_boost_power_kw","engine_boost_power_hp","engine_max_torque","engine_max_torque_nm",
  "pto_power_hp","rear_pto_power_hp","pto_speeds",
  "hydraulic_main_flow","hydraulic_implement_flow","hydraulic_total_flow","hydraulic_steering_flow",
  "hydraulic_service_flow_standard_lpm",
]);

export type ComparedMeasurement = {
  context: string | null;
  unit?: string | null;
  rpm?: number | null;
};

function signature(spec: ComparedMeasurement,includeRpm:boolean): string {
  const context = spec.context?.trim().replace(/\s+/g, " ").toLowerCase() || "__unspecified__";
  const unit = spec.unit?.trim().toLowerCase() || "__unspecified__";
  // An omitted speed and a recorded speed are not equal conditions.
  const rpm=spec.rpm==null?"__unspecified__":Number.isFinite(spec.rpm)&&spec.rpm>0?spec.rpm:"__invalid__";
  return JSON.stringify(includeRpm?[context,unit,rpm]:[context,unit]);
}

/**
 * A warning is not a verdict that either source is wrong. It means the
 * compared entries do not document identical measurement conditions.
 * Display all source rows; ask the visitor to check configurations first.
 */
export function requiresConditionCaution(
  key: string, left: readonly ComparedMeasurement[], right: readonly ComparedMeasurement[]
): boolean {
  if (!CONDITION_SENSITIVE_KEYS.has(key)) return false;
  const rows = [...left, ...right];
  if (rows.length < 2) return false;
  return new Set(rows.map(spec=>signature(spec,true))).size > 1;
}

/**
 * Transmission gear counts/ranges are not measurements and must never reuse
 * the lift/height/wheelbase measurement warning. Only configurations explicitly
 * identified by manufacturer context can trigger this presentation-only note.
 */
const TRANSMISSION_OPTION_KEYS = new Set([
  "forward_gears",
  "reverse_gears",
  "transmission_forward_gears",
  "transmission_reverse_gears",
  "transmission_gear_configuration",
]);
const TRANSMISSION_CONTEXT = /\b(?:hst|hydrostatic|hydrostat|mechanical|manual|powershift|power-shift|shuttle|ss|cvt|dct|i-hmt)\b|\bdyna[\s-]?[46]\b/i;

export function requiresTransmissionCaution(
  key: string, left: readonly ComparedMeasurement[], right: readonly ComparedMeasurement[]
): boolean {
  if (!TRANSMISSION_OPTION_KEYS.has(key)) return false;
  const rows = [...left, ...right];
  if (rows.length < 2) return false;
  // A different count alone does not prove a different configuration.
  // At least one source must explicitly name a transmission option.
  if (!rows.some(spec => TRANSMISSION_CONTEXT.test(spec.context || ""))) return false;
  return new Set(rows.map(spec=>signature(spec,false))).size > 1;
}
