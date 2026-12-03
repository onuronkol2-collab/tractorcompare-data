import test from "node:test";
import assert from "node:assert/strict";
import {extractCanonicalAnchors,summarizeCanonicalGraph,canonicalGraphProblems} from "../scripts/production-internal-link-graph.mjs";
const root="https://tractorvs.com/",a=root+"brands/a/",b=root+"tractors/b/",c=root+"tractors/c/",d=root+"tr/";
const inventory=new Set([root,a,b,c,d]);
const read=(html,source=root)=>extractCanonicalAnchors(html,source,inventory);
test("only real canonical HTML anchors count, including relative and quoted hrefs",()=>{
 const html='<link rel="canonical" href="'+b+'"><a data-href="'+c+'">fake</a><a title="x > y" href="/brands/a/#spec">a</a><a href=tractors/b/>b</a><a href="/brands/a/">duplicate</a><a href="/tr/?q=x">query</a><a href="/tractors/c">alias</a><a href="#main">self</a><a href="https://other.example/tractors/c/">offsite</a><a href="/tractors/c/" rel="NOFOLLOW external">hint</a>';
 assert.deepEqual(read(html),{targets:[a,b],unsupportedBase:false});
});
test("scripts comments templates raw text and head metadata cannot manufacture links",()=>{
 const html='<script>const h="<a href=/tractors/c/>"</script><!-- <a href="/tractors/c/"> --><template><template><a href="/tractors/c/">x</a></template></template><textarea><a href="/tractors/c/"></textarea><style>x{content:"<a href=/tractors/c/>"}</style><a href="/tr/">real</a>';
 assert.deepEqual(read(html).targets,[d]);
 assert.deepEqual(read('<base href="/brands/"><a href="/tr/">x</a>'),{targets:[],unsupportedBase:true});
});
test("complete graph distinguishes zero incoming, disconnected cycles and entry roots",()=>{
 const observations=new Map([[root,read('<a href="/brands/a/">x</a>')],[a,read('<a href="/brands/a/">self</a>',a)],[b,read('<a href="/tractors/c/">c</a>',b)],[c,read('<a href="/tractors/b/">b</a>',c)],[d,read("",d)]]);
 const result=summarizeCanonicalGraph(inventory,observations,{fullCoverage:true,roots:[root,d]});
 assert.equal(result.complete,true);
 assert.deepEqual(result.noIncoming,[]);
 assert.deepEqual(result.unreachable,[b,c]);
 assert.equal(result.verifiedEdges,3);
 const orphan=summarizeCanonicalGraph(inventory,new Map([...observations,[b,read("",b)],[c,read("",c)]]),{fullCoverage:true,roots:[root,d]});
 assert.deepEqual(orphan.noIncoming,[b,c]);
});
test("partial or unresolved coverage never labels unobserved pages orphan",()=>{
 const observations=new Map([[root,read('<a href="/brands/a/">x</a>')]]);
 const partial=summarizeCanonicalGraph(inventory,observations,{fullCoverage:false,roots:[root]});
 assert.equal(partial.complete,false);assert.equal(partial.noIncoming,null);assert.equal(partial.unreachable,null);
 const full=new Map([...inventory].map(url=>[url,read("",url)]));
 full.set(a,read('<base href="/foo/">',a));
 assert.equal(summarizeCanonicalGraph(inventory,full,{fullCoverage:true,roots:[root]}).complete,false);
});

test("full live crawl cannot silently pass disconnected URLs or missing roots; daily sampling stays advisory",()=>{
 const graph={complete:true,roots:[root],noIncoming:[b],unreachable:[b,c]};
 assert.deepEqual(canonicalGraphProblems(graph),[]);
 assert.deepEqual(canonicalGraphProblems(graph,{fullCoverage:true,expectedRoots:[root,d]}),[
  {code:"link-graph-missing-root",url:d},{code:"link-graph-no-incoming",url:b},{code:"link-graph-unreachable",url:b},{code:"link-graph-unreachable",url:c}]);
 assert.deepEqual(canonicalGraphProblems({complete:false},{fullCoverage:true}),[{code:"link-graph-incomplete",url:null}]);
});

test("safe canonical-path fast path matches original URL resolution and nofollow rules",()=>{
 const urls=new Set([root,a,b,c,d,root+"a_b-2/",root+"a.b/",root+"a/../"]); 
 const source=a;
 const hrefs=["/","/brands/a/","/tractors/b/","/tractors/c/","/tr/","/a_b-2/","/a.b/","/a/../","../","/brands/../tractors/b/","/tractors/b/#detail","/tractors/b/?q=1","//other.example/tr/","/tr/%2e%2e/","https://tractorvs.com/tr/","https://user@tractorvs.com/tr/"," /tr/ ","/bad%2fpath/","javascript:alert(1)","/tr/?a=1&amp;b=2"];
 const expected=new Set();
 for(const href of hrefs){try{const target=new URL(href.replaceAll("&amp;","&"),source);if(target.origin!==new URL(source).origin||target.username||target.password||target.search)continue;target.hash="";if(target.href!==source&&urls.has(target.href))expected.add(target.href);}catch{}}
 const markup=hrefs.map(h=>'<a rel="nofollow" href="'+h+'">hint</a><a href="'+h+'">actual</a><a href="'+h+'">duplicate</a>').join("");
 assert.deepEqual(extractCanonicalAnchors(markup,source,urls),{targets:[...expected].sort(),unsupportedBase:false});
 assert.deepEqual(extractCanonicalAnchors(markup+'<base href="/tr/">',source,urls),{targets:[],unsupportedBase:true});
});
