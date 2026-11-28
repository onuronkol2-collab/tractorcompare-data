import {REFERENCE_INPUT,fieldCapacityReference} from './field-capacity-reference.mjs';
// Public, fixed illustrative inputs only. Never use URL parameters, user inputs or storage.
export const FIELD_REFERENCE_CSV_PATH='/comparison-data/field-capacity-reference.csv';
export const FIELD_REFERENCE_SOURCE='https://tractorvs.com/guides/farm-cost-calculator/#field-capacity-reference';
export function fieldReferenceCsv(){
 const {area,width,speed,fuel}=REFERENCE_INPUT;
 const header='area_ha,working_width_m,speed_km_h,assumed_fuel_l_h,field_efficiency_percent,capacity_ha_h,estimated_time_h,estimated_fuel_l,data_kind,reference_url';
 const rows=fieldCapacityReference().map(r=>[area,width,speed,fuel,r.efficiency,r.capacity.toFixed(2),r.time.toFixed(2),r.litres.toFixed(2),'illustrative_calculation',FIELD_REFERENCE_SOURCE].join(','));
 return [header,...rows].join('\r\n')+'\r\n';
}
