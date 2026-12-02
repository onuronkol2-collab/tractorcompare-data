import type {PublicSpec} from "./catalog.ts";
import {verifiedTimestamp} from "./source-verification-time.mjs";

export type TechnicalRecordReference={id:string;anchor:string;verifiedDate:string};
// The reference identifies one visible catalogue record, not the document's
// publication date or a new independent verification. IDs remain local.
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(id);
export function specificationAnchors(rows:readonly Pick<PublicSpec,"spec_id">[]):Map<string,string>{
 const counts=new Map<string,number>();
 for(const row of rows)if(validId(row.spec_id))counts.set(row.spec_id,(counts.get(row.spec_id)??0)+1);
 return new Map([...counts].filter(([,count])=>count===1).map(([id])=>[id,"spec-record-"+id]));
}
export function technicalRecordReference(spec:Pick<PublicSpec,"spec_id"|"verified_at">,anchors:ReadonlyMap<string,string>):TechnicalRecordReference|null{
 const anchor=anchors.get(spec.spec_id);
 const checked=verifiedTimestamp(spec.verified_at);
 if(!anchor||checked===null)return null;
 return {id:spec.spec_id,anchor,verifiedDate:new Date(checked).toISOString().slice(0,10)};
}

/** Only emit a focus target when a real answer points to exactly one rendered
 * record. Unreferenced specs need no extra navigation attributes. */
export function linkedSpecificationAnchors(
 rows:readonly Pick<PublicSpec,"spec_id">[],
 rendered:readonly Pick<PublicSpec,"spec_id">[],
 references:readonly TechnicalRecordReference[]
):Map<string,string>{
 const all=specificationAnchors(rows),visible=specificationAnchors(rendered);
 const linked=new Map<string,string>();
 for(const ref of references){
  if(all.get(ref.id)===ref.anchor&&visible.get(ref.id)===ref.anchor)linked.set(ref.id,ref.anchor);
 }
 return linked;
}
