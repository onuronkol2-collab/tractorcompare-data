import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonEvidenceCsv} from '../src/lib/comparison-evidence-export.mjs';
const spec={key:'power',value:'75',unit:'hp',context:'ECE R120',rpm:2200,source:'https://example.org/manual.pdf',independent:false,notice:null};
const input=()=>({locale:'tr',view:'all',models:[{id:'a',brand:'A',modelName:'75',variantFull:'4WD; cab',rawMarket:'Turkey',year:2026,title:'A 75 · 4WD',url:'/tr/tractors/a-75/',notices:['Unresolved source conflict']},{id:'b',brand:'B',modelName:'75',variantFull:null,rawMarket:null,year:null,title:'B 75',url:'/tr/tractors/b-75/',notices:[]}],rows:[{key:'power',label:'Motor gücü',left:[spec],right:[],caution:'Different measurement context'}]});
test('UTF8 export preserves identities and evidence and explicitly marks missing rows',()=>{const csv=comparisonEvidenceCsv(input());assert.ok(csv.startsWith('\uFEFF'));assert.match(csv,/"75","hp","ECE R120","2200","https:\/\/example.org\/manual.pdf","manufacturer"/);assert.match(csv,/"not_published"/);assert.match(csv,/Unresolved source conflict/);assert.match(csv,/Different measurement context/);});
test('keeps multiple distinct source entries and independent provenance',()=>{const x=input();x.rows[0].left=[spec,{...spec,value:'76',independent:true}];assert.match(comparisonEvidenceCsv(x),/"76".*"independent"/);});
test('neutralizes formula prefixes and escapes quotes and multiline text',()=>{const x=input();x.rows[0].left=[{...spec,value:' \t=HYPERLINK("x")',context:'note,\n"quoted"'}];const csv=comparisonEvidenceCsv(x);assert.ok(csv.includes('"\' \t=HYPERLINK(""x"")"'));assert.ok(csv.includes('"note,\n""quoted"""'));});
test('invalid source links never become source evidence',()=>{const x=input();x.rows[0].left=[{...spec,source:'javascript:alert(1)'}];const csv=comparisonEvidenceCsv(x);assert.doesNotMatch(csv,/javascript:/);assert.match(csv,/"unconfirmed"/);});
test('rejects external model links, same model, empty and mismatched rows',()=>{for(const mutate of [x=>x.models[0].url='https://other.example/tractors/a/',x=>x.models[1].id='a',x=>x.rows=[],x=>x.rows[0].left=[{...spec,key:'pto'}]]){const x=input();mutate(x);assert.throws(()=>comparisonEvidenceCsv(x));}});

test('keeps full raw market, variant and year for every row including notices',()=>{const csv=comparisonEvidenceCsv(input());assert.match(csv,/"model_variant_full","recorded_market","model_year"/);assert.match(csv,/"Unresolved source conflict","","A","75","4WD; cab","Turkey","2026"/);assert.match(csv,/"not_published".*"B","75","","",""/);});
test('missing identity context is not silently exported as verified',()=>{const x=input();delete x.models[0].year;assert.throws(()=>comparisonEvidenceCsv(x));});

test("comparison CSV still handles invisible and full-width formula prefixes",()=>{
 for(const value of ["\u200B=1+1","＝1+1","＋1","－1","＠SUM(1)"]){
  const x=input();x.rows[0].left=[{...spec,value}];
  assert.ok(comparisonEvidenceCsv(x).includes('"'+ "'"+value+'"'),JSON.stringify(value));
 }
});

test("missing or malformed attribution cannot turn a source URL into a manufacturer claim",()=>{
 for(const patch of [{independent:undefined},{independent:null},{independent:"false"},{source:"http://example.org/manual"},{source:"https://name:secret@example.org/manual"}]){
  const x=input();x.rows[0].left=[{...spec,...patch}];
  const csv=comparisonEvidenceCsv(x);
  assert.match(csv,/"unconfirmed"/);
  assert.doesNotMatch(csv,/"manufacturer"|name:secret@|http:\/\/example.org/);
 }
});
