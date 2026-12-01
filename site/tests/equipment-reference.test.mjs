import test from "node:test";
import assert from "node:assert/strict";
import {coverageRows,exampleRows,validReportPairs} from "../src/lib/equipment-reference.mjs";
test("public examples represent met, short and missing thresholds without real model claims",()=>{
 assert.deepEqual(exampleRows().map(x=>x.result.state),["matched","insufficient","unknown"]);
 assert.deepEqual(exampleRows()[1].result.rows.map(x=>x.margin),[-10,15,500]);
});
test("coverage counts exact published IDs, valid source URLs and separates brands",()=>{
 const fact={value:"50 kW",source:"https://example.org/fact"};
 assert.deepEqual(coverageRows([{id:"a",brand:"A",facts:[fact]},{id:"a",brand:"A",facts:[fact]},{id:"b",brand:"A",facts:[]},{id:"c",brand:"B",facts:[{...fact,source:"javascript:alert(1)"}]}]),[{brand:"A",total:2,covered:1},{brand:"B",total:1,covered:0}]);
});
test("reports reject empty and invalid measurements",()=>{
 assert.ok(validReportPairs([[1,2],[null,null],[null,3]]));assert.equal(validReportPairs([[null,null],[null,null],[null,null]]),false);assert.equal(validReportPairs([[1,2],[Infinity,3],[null,null]]),false);
});

import {coverageCsv} from "../src/lib/equipment-reference.mjs";
test("coverage CSV escapes brand text and spreadsheet formulas",()=>{
 const csv=coverageCsv([{brand:'=TEST("x")',total:2,covered:1}]);
 assert.equal(csv.split("\r\n")[1],'"\'=TEST(""x"")",2,1');
});
