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

test("numeric evidence coverage counts exact review facts by category and excludes conflicts",()=>{
 const pto={key:"pto_power_hp",unit:"hp",value:50,context:"Rated",rpm:540,url:"https://example.org/pto"};
 const flow={key:"hydraulic_service_flow_standard_lpm",unit:"l/min",value:40,context:"Standard",rpm:null,url:"https://example.org/flow"};
 const lift={key:"rear_lift_capacity",unit:"kg",value:1000,context:"At link ends",rpm:null,url:"https://example.org/lift"};
 const rows=coverageRows([{id:"a",brand:"A",facts:[],review:[pto,flow,lift]},{id:"b",brand:"A",facts:[],review:[pto,{...pto,value:55},flow]},{id:"b",brand:"B",facts:[],review:[lift]},{id:"c",brand:"B",facts:[],review:[{...lift,unit:"lb"}]}],{numeric:true});
 assert.deepEqual(rows,[{brand:"A",total:2,covered:0,pto:1,flow:2,lift:1,allThree:1},{brand:"B",total:1,covered:0,pto:0,flow:0,lift:0,allThree:0}]);
 assert.match(coverageCsv(rows),/numeric_pto,numeric_flow,numeric_lift,all_three_categories/);
 assert.ok(coverageCsv(rows).includes('"A",2,0,1,2,1,1'));
});
test("equipment coverage CSV protects Unicode and control-prefixed formulas; sparse pairs rejected",()=>{
 for(const brand of ["＝1+1","\u200b=1+1","\u0001@SUM(1)","＋1","－1","＠SUM(1)"])assert.ok(coverageCsv([{brand,total:1,covered:1}]).includes('"'+ "'"+brand+'"'));
 assert.equal(validReportPairs([[1,2],, [null,3]]),false);
 assert.equal(validReportPairs([[1,2],[,2],[null,null]]),false);
});
