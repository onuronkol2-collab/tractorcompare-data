import type {APIRoute} from 'astro';
import {fieldReferenceCsv} from '../../lib/field-reference-export.mjs';
// Existing /comparison-data/* static header policy adds X-Robots-Tag: noindex.
export const prerender=true;
export const GET:APIRoute=()=>new Response(fieldReferenceCsv(),{headers:{
 'Content-Type':'text/csv; charset=utf-8',
 'Content-Disposition':'attachment; filename="field-capacity-reference.csv"',
 'X-Robots-Tag':'noindex',
}});
