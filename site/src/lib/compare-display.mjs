import {singleQueryValue} from "./public-query-state.mjs";
// Presentation only: compare the displayed value, unit, condition and RPM.
// This is NOT a normalized measurement, equivalence or performance judgment.
export function differentPublishedEntries(left, right) {
  if (!left.length || !right.length) return false;
  const signatures = entries => entries.map(spec => JSON.stringify([
    spec.value, spec.unit ?? null, spec.context ?? null, spec.rpm ?? null,
    spec.notice ?? null,
  ])).sort();
  const a = signatures(left), b = signatures(right);
  return a.length !== b.length || a.some((entry, index) => entry !== b[index]);
}


/** Share evidence eligibility between displayed citations and exported rows.
 * A URL alone cannot establish manufacturer or independent attribution. */
export function comparisonSourceEvidence(raw,independent){
 if(typeof raw!=="string"||!raw.trim()||/[\p{Cc}]/u.test(raw)||typeof independent!=="boolean")return null;
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password)return null;
  return {url:url.href,kind:independent?"independent":"manufacturer"};
 }catch{return null;}
}
// Malformed successful HTTP responses must follow the same recovery path as network errors.
export function isPublishedSpecList(payload) {
  const nullableString = value => value == null || typeof value === "string";
  return Array.isArray(payload) && payload.every(spec =>
    spec !== null && typeof spec === "object" &&
    typeof spec.key === "string" && spec.key.trim().length > 0 &&
    typeof spec.label === "string" && typeof spec.value === "string" &&
    ["unit","context","source","notice"].every(key=>nullableString(spec[key])) &&
    (spec.independent==null||typeof spec.independent==="boolean") &&
    (spec.rpm == null || (typeof spec.rpm === "number" && Number.isFinite(spec.rpm))));
}

// Copy only the active comparison state. Never propagate tracking, unknown
// query parameters, fragments, or URL credentials into the share link.
export function comparisonShareUrl(href, left, right, view = "all") {
  const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(id);
  if (!validId(left)||!validId(right)||left===right) return null;
  try {
    const url = new URL(href);
    if (!["https:", "http:"].includes(url.protocol)||!/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?compare\/$/.test(url.pathname)) return null;
    if (!["all", "shared", "different"].includes(view)) return null;
    url.username = ""; url.password = ""; url.hash = ""; url.search = "";
    url.searchParams.set("left", left); url.searchParams.set("right", right);
    if (view !== "all") url.searchParams.set("view", view);
    return url.href;
  } catch { return null; }
}

/** A link from a model page has one chosen model. Keep the other slot open.
 * A clean entry or filter-only URL keeps the server-rendered example pair. */
export function readComparisonRoute(params,modelIds){
 const ids=[...new Set(modelIds)];
 if(ids.length<2)throw Error("Two published models required");
 const allowed=new Set(ids);
 const requestedLeft=singleQueryValue(params,"left",id=>allowed.has(id));
 const requestedRight=singleQueryValue(params,"right",id=>allowed.has(id));
 const hasSelection=params.has("left")||params.has("right");
 const left=hasSelection?(requestedLeft||""):ids[0];
 const right=hasSelection?(requestedRight&&requestedRight!==left?requestedRight:""):ids[1];
 const view=singleQueryValue(params,"view",v=>["shared","different"].includes(v))||"all";
 return {left,right,view,explicit:["left","right","view"].some(key=>params.has(key))};
}
