// Stage only; does not upload or enable a URL. Expected digest must come
// from successful github-pilot-extract.py in the same trusted runner.
import {readFileSync} from "node:fs";
import {prepareIsolatedPilot} from "./github-isolated-pilot.mjs";
const [directory,output,digestFile,commit,runId,attempt,account]=process.argv.slice(2);
if(process.argv.length!==9)throw Error("usage: node github-pilot-stage.mjs <verified-dir> <new-output-dir> <verified-digest-json> <sha> <run> <attempt> <pilot-account>");
const d=JSON.parse(readFileSync(digestFile,"utf8"));
if(d.productionEligible!==false)throw Error("invalid pilot digest record");
const proof=await prepareIsolatedPilot({directory,output,commit,runId,attempt,account,manifestSha256:d.manifestSha256});
console.log(JSON.stringify(proof,null,2));
