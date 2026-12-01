// Explicit temporary Cloudflare installer exception, never an unbounded fallback.
export const runtimePolicy=Object.freeze({ci:"26.14.0",cloudflare:"26.13.1",npm:"12.2.3"});
export function verifyRuntimeVersion(actual,expected){
 if(![runtimePolicy.ci,runtimePolicy.cloudflare].includes(expected)||actual!==expected)throw Error("Unapproved Node runtime: "+actual+" expected "+expected);
}
