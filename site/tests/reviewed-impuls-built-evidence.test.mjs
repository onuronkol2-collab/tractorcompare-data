import test from "node:test";
import assert from "node:assert/strict";
import {IMPULS_PAGE_URLS,inspectReviewedImpulsInventory,inspectReviewedImpulsBuiltPage} from "../scripts/reviewed-impuls-built-evidence.mjs";
const source="https://cnhi-p-001-delivery.sitecorecontenthub.cloud/api/public/content/7eeca058f2bd4fe6892c36fcb39769a1?v=ebff5e26";
const ids=["9f638dfa-335e-43a3-b11c-2bb914558c19","9660dc5e-dfab-49e3-8777-5bab71ad71ab","15383bd8-8678-489f-b752-67070dc9756d"];
const model=["6170","6180","6200"];
const sample=prefix=>'<html><body><main><section class="reviewed-family" aria-labelledby="reviewed-family-heading">'+
 '<p class="family-current-power">Current power</p><aside class="family-decision">Guidance</aside>'+
 '<table><thead><tr>'+ids.map((id,i)=>'<th><a href="'+prefix+'/tractors/steyr-'+model[i]+'-impuls-'+id.slice(0,8)+'/"'+(i===2?' aria-current="page"':'')+'>Model</a></th>').join("")+
 '</tr></thead><tbody>'+Array.from({length:8},()=>'<tr>'+ids.map(()=>'<td><a href="'+source+'">Source</a></td>').join("")+'</tr>').join("")+'</tbody></table>'+
 ids.slice(0,2).map(id=>'<a data-family-compare rel="nofollow" href="'+prefix+'/compare/?left='+ids[2]+'&amp;right='+id+'">Compare</a>').join("")+
 '</section></main></body></html>';
test("every reviewed IMPULS route has actual table citations, guidance and two locale-matched comparison links",()=>{
 assert.equal(IMPULS_PAGE_URLS.length,10);
 assert.deepEqual(inspectReviewedImpulsInventory(new Set(IMPULS_PAGE_URLS)),[]);
 for(const url of IMPULS_PAGE_URLS){
  const prefix=new URL(url).pathname.split("/tractors/")[0];
  assert.deepEqual(inspectReviewedImpulsBuiltPage(sample(prefix),url),[]);
 }
 assert.equal(inspectReviewedImpulsInventory(new Set(IMPULS_PAGE_URLS.slice(1))).length,1);
});
test("missing, forged or wrong-source family content cannot pass candidate build acceptance",()=>{
 const html=sample(""),url=IMPULS_PAGE_URLS[0];
 assert.ok(inspectReviewedImpulsBuiltPage(html.replace(source,"https://example.org/"),url).includes("impuls-family-table-evidence"));
 assert.ok(inspectReviewedImpulsBuiltPage(html.replace(ids[0]+"\">Compare",ids[1]+"\">Compare"),url).includes("impuls-family-pair-links"));
 assert.ok(inspectReviewedImpulsBuiltPage(html.replace('aria-current="page"',''),url).includes("impuls-family-current-model"));
 assert.ok(inspectReviewedImpulsBuiltPage("<!--"+html+"-->",url).includes("impuls-family-section"));
 assert.ok(inspectReviewedImpulsBuiltPage("<template>"+html+"</template>",url).includes("impuls-family-section"));
 assert.deepEqual(inspectReviewedImpulsBuiltPage("", "https://tractorvs.com/tractors/other/"),[]);
});
