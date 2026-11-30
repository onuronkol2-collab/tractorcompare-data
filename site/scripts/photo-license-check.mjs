/**
 * Exact license allowlist for the current user-authorized TractorVS photo task.
 * Accepted only: CC0 1.0, Public Domain (CC Public Domain Mark 1.0 evidence),
 * CC BY 3.0/4.0 and CC BY-SA 3.0/4.0. This is not publication approval.
 */
function licenseFromName(value) {
  const name=String(value||"").trim().toLowerCase().replace(/[_\s]+/g," ");
  if(name==="cc0"||name==="cc0 1.0")return "cc0-1.0";
  if(name==="cc by 3.0")return "by-3.0";
  if(name==="cc by 4.0")return "by-4.0";
  if(name==="cc by-sa 3.0")return "by-sa-3.0";
  if(name==="cc by-sa 4.0")return "by-sa-4.0";
  if(name==="public domain"||name==="public domain mark 1.0")return "public-domain-1.0";
  return null;
}
function licenseFromUrl(value) {
  let url;
  try {url=new URL(String(value||""));}catch{return null;}
  if(url.protocol!=="https:"||!["creativecommons.org","www.creativecommons.org"].includes(url.hostname)||
    url.username||url.password||url.port||url.search||url.hash)return null;
  const path=url.pathname.toLowerCase().replace(/\/+$/,"");
  if(/^\/publicdomain\/zero\/1\.0(?:\/deed(?:\.[a-z-]+)?)?$/.test(path))return "cc0-1.0";
  if(/^\/publicdomain\/mark\/1\.0(?:\/deed(?:\.[a-z-]+)?)?$/.test(path))return "public-domain-1.0";
  const matched=path.match(/^\/licenses\/(by-sa|by)\/(3\.0|4\.0)(?:\/deed(?:\.[a-z-]+)?)?$/);
  return matched?matched[1]+"-"+matched[2]:null;
}
export function allowedPhotoReuseLicense(label,url) {
  const fromName=licenseFromName(label);
  const fromUrl=licenseFromUrl(url);
  return Boolean(fromName&&fromUrl&&fromName===fromUrl);
}
