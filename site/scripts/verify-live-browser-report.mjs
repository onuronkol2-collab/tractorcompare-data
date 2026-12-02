import {readFileSync,appendFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const projects=["chromium","firefox","webkit","mobile-chromium"];
// PR runs read the deployed baseline. Candidate-only interactions have a fixed
// explicit scope; after publication every one of the 63 cases must execute.
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
const familyTitle=lang=>"live reviewed IMPULS family "+lang+" source table and pair navigation";
const deferred=new Set([
 ...locales.flatMap(lang=>[
  "live "+lang+" language switch retains dynamically selected pair",
  "live "+lang+" research sidebar filters published tractors and preserves SEO",
  "live "+lang+" shared technical view remains active after language change",
  familyTitle(lang)
 ]),
 "live mobile comparison announces loading, recovers from a failed request and preserves citations",
 "live different-entry view and empty catalogue reset survive real user interactions"
]);
const baseline=new Set([
 "live initial warning survives native selection, common-data filter and swap",
 "live MF 5S.125 and TYM option rows carry separate source-based transmission cautions",
 ...locales.filter(lang=>lang!=="tr").map(lang=>"live "+lang+" comparison preserves localized source cautions across real interactions"),
 ...locales.map(lang=>"live farm tools "+lang+" calculation and local shortlist")
]);
export function verifyLiveBrowserReport(report,project,predeploy=false){
 if(!projects.includes(project)||typeof predeploy!=="boolean")throw Error("Invalid project scope");
 const stats=report?.stats;
 if(!stats||!Number.isInteger(stats.expected)||!Number.isInteger(stats.skipped)||
    stats.unexpected!==0||stats.flaky!==0||!Array.isArray(report.suites)||
    !Array.isArray(report.errors)||report.errors.length)throw Error("Incomplete, failed or flaky browser report");
 let passed=0,skipped=0;
 const seen=new Set(),skippedTitles=new Set();
 function visit(suite){
  for(const spec of suite.specs??[]){
   if(!Array.isArray(spec.tests)||spec.tests.length!==1||typeof spec.title!=="string")throw Error("Missing or duplicate test evidence");
   const test=spec.tests[0];
   if(test.projectName!==project||seen.has(spec.title))throw Error("Unexpected browser or duplicate test: "+spec.title);
   seen.add(spec.title);
   if(test.status==="skipped"){
    const known=deferred.has(spec.title);
    if(!predeploy||!known)throw Error("Unexpected skipped test: "+spec.title);
    if(test.expectedStatus!=="skipped"||!Array.isArray(test.results)||test.results.length!==1||test.results[0].status!=="skipped")throw Error("Missing explicit skipped evidence: "+spec.title);
    skippedTitles.add(spec.title);skipped++;continue;
   }
   if(test.status!=="expected"||test.expectedStatus!=="passed"||!Array.isArray(test.results)||
      test.results.length!==1||test.results[0].status!=="passed")throw Error("Non-passing or retried test: "+spec.title);
   passed++;
  }
  for(const child of suite.suites??[])visit(child);
 }
 report.suites.forEach(visit);
 const required=[...baseline,...deferred];
 if(required.some(title=>!seen.has(title)))throw Error("Missing named localized or baseline browser evidence");
 if(passed!==stats.expected||skipped!==stats.skipped||passed+skipped<required.length||
    (predeploy?(passed<baseline.size||skipped!==deferred.size||[...deferred].some(title=>!skippedTitles.has(title))):(passed<required.length||skipped!==0)))throw Error("Missing or inconsistent execution evidence");
 if(!Number.isFinite(stats.duration)||stats.duration<0)throw Error("Missing duration evidence");
 return {project,scope:predeploy?"predeployment":"production",passed,skipped,flaky:0,durationMs:stats.duration};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const flag=process.argv[4];
  if(!["true","false"].includes(flag))throw Error("Invalid predeployment flag");
  const result=verifyLiveBrowserReport(JSON.parse(readFileSync(process.argv[2],"utf8")),process.argv[3],flag==="true");
  console.log("TRACTORVS_LIVE_BROWSER_EVIDENCE "+JSON.stringify(result));
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   "### "+result.project+" ("+result.scope+")\nPassed: "+result.passed+"; skipped: "+result.skipped+"; flaky: 0; duration: "+Math.round(result.durationMs/1000)+" s.\n");
 }catch(error){console.error("Live browser execution evidence rejected: "+error.message);process.exitCode=1;}
}
