import test from "node:test";
import assert from "node:assert/strict";
import {blockedCanonicalPaths,inspectPublicRobotsCoverage} from "../scripts/canonical-robots-coverage.mjs";
const routes=["/","/tr/tractors/","/de/tractors/model/","/fr/articles/","/ja/"];
const check=(robots,expected)=>assert.deepEqual(blockedCanonicalPaths(robots,routes),expected);
test("Googlebot groups override wildcard and merge repeated groups",()=>{
 check("User-agent: *\nDisallow: /\nUser-agent: Googlebot\nAllow: /\n",[]);
 check("User-agent: *\nAllow: /\nUser-agent: Googlebot\nDisallow: /de/\nUser-agent: googlebot/1.2\nDisallow: /fr/\n",["/de/tractors/model/","/fr/articles/"]);
 check("User-agent: *\nAllow: /\nUser-agent: Googlebot-News\nDisallow: /\n",[]);
});
test("specific allow and equal rule ties win; case and anchors preserved",()=>{
 check("User-agent: *\nDisallow: /\nAllow: /$\nAllow: /tr/\nAllow: /de/\nDisallow: /de/tractors/model/\nAllow: /de/tractors/model/\n",["/fr/articles/","/ja/"]);
 check("User-agent: *\nDisallow: /FR/\n",[]);
 check("User-agent: *\nDisallow: /*/tractors/*model/$\n",["/de/tractors/model/"]);
 check("User-agent: *\nDisallow: /%74r/\n",["/tr/tractors/"]);
});
test("empty rules, comments and intervening sitemap records",()=>{
 check("User-agent: Otherbot\nSitemap: https://tractorvs.com/sitemap-index.xml\nUser-agent: Googlebot\nDisallow: /ja/ # comment\nDisallow:\n",["/ja/"]);
 check("User-agent: *\nDisallow: /language/\nDisallow: /comparison-data/\n",[]);
 assert.throws(()=>blockedCanonicalPaths(" ".repeat(500001),routes),/size/);
});

test("public crawler groups and exact uncommented sitemap declarations are all audited",()=>{
 const sitemap=["sitemap-index.xml","image-sitemap.xml","forum-sitemap.xml"].map(x=>"Sitemap: https://tractorvs.com/"+x).join("\n");
 const robots="User-agent: *\nAllow: /\n"+sitemap;
 assert.deepEqual(inspectPublicRobotsCoverage(robots,routes,["https://tractorvs.com/sitemap-0.xml"]),[]);
 assert.ok(inspectPublicRobotsCoverage(robots+"\nUser-agent: OAI-SearchBot\nDisallow: /tr/",routes).includes("blocked:oai-searchbot:/tr/tractors/"));
 assert.ok(inspectPublicRobotsCoverage(robots+"\nUser-agent: Bingbot\nDisallow: /sitemap-0.xml",routes,["https://tractorvs.com/sitemap-0.xml"]).includes("blocked:bingbot:/sitemap-0.xml"));
 assert.ok(inspectPublicRobotsCoverage(robots+"\nUser-agent: Googlebot-Image\nDisallow: /",routes).includes("blocked:googlebot-image:/"));
 assert.ok(inspectPublicRobotsCoverage(robots+"\nUser-agent: Googlebot-Image\nDisallow: /assets/",routes,[],["/assets/photo.jpg"]).includes("blocked:googlebot-image:/assets/photo.jpg"));
 assert.ok(inspectPublicRobotsCoverage(robots.replace("Sitemap: https://tractorvs.com/image-sitemap.xml","# Sitemap: https://tractorvs.com/image-sitemap.xml"),routes).includes("missing-sitemap-declaration:/image-sitemap.xml"));
 assert.ok(inspectPublicRobotsCoverage(robots+"\nSitemap: https://other.example/sitemap.xml",routes).includes("unexpected-sitemap-declaration:https://other.example/sitemap.xml"));
 assert.ok(inspectPublicRobotsCoverage(robots+"\n"+sitemap,routes).includes("duplicate-sitemap-declaration"));
});

test("additional search agents inherit public access and explicit blocks are detected",()=>{
 const sitemap=["sitemap-index.xml","image-sitemap.xml","forum-sitemap.xml"].map(x=>"Sitemap: https://tractorvs.com/"+x).join("\n");
 const robots="User-agent: *\nAllow: /\n"+sitemap;
 for(const [agent,token] of [["Claude-SearchBot","claude-searchbot"],["PerplexityBot","perplexitybot"],["Yandex","yandex"],["Yeti","yeti"]])
  assert.ok(inspectPublicRobotsCoverage(robots+"\nUser-agent: "+agent+"\nDisallow: /de/",routes).includes("blocked:"+token+":/de/tractors/model/"));
 assert.deepEqual(inspectPublicRobotsCoverage(robots+"\nUser-agent: GPTBot\nDisallow: /",routes),[]);
 for(const url of ["https://evil.example/sitemap-0.xml","https://tractorvs.com:8443/sitemap-0.xml","https://tractorvs.com/sitemap-0.xml?x=1","https://user@tractorvs.com/sitemap-0.xml"])assert.throws(()=>inspectPublicRobotsCoverage(robots,routes,[url]));
});
