/** Single, fail-closed publication policy. A preview may render content, but
 * cannot advertise its own URLs as indexable merely because a flag was copied.
 * Astro supplies a URL object; config receives the original environment string.
 * Never accept a different host, protocol, path, query, fragment or credential.
 * This is not access control; private content must never be exported. */
export const PUBLIC_ORIGIN="https://tractorvs.com";
export function productionIndexingEnabled(flag,site,indexable=true){
 const value=site instanceof URL?site.href:site;
 return flag==="true"&&indexable===true&&
  (value===PUBLIC_ORIGIN||value===PUBLIC_ORIGIN+"/");
}
