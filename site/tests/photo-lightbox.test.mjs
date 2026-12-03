import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {photoDialogUrl,photoLoadErrorText} from "../src/lib/photo-lightbox.mjs";
import {LOCALES} from "../src/lib/locales.ts";
const origin="https://tractorvs.com";
test("lightbox permits approved first-party image paths without accepting relative attribution",()=>{
 assert.equal(photoDialogUrl("/images/tractors/example-1920.jpg",origin,true),origin+"/images/tractors/example-1920.jpg");
 assert.equal(photoDialogUrl("https://commons.wikimedia.org/wiki/File:Example.jpg",origin),"https://commons.wikimedia.org/wiki/File:Example.jpg");
 for(const value of [""," ","#source","relative.jpg","/source","//example.org/file","javascript:alert(1)","data:image/png;base64,abc","https://user:password@example.org/file","https://example.org\\fake","https://example.org/\nfile"])
  assert.equal(photoDialogUrl(value,origin),null,value);
 for(const value of ["//example.org/file","/\\example.org/file","javascript:alert(1)","https://user@example.org/file"])
  assert.equal(photoDialogUrl(value,origin,true),null,value);
});
test("all ten locales expose an honest image transport error without changing attribution",()=>{
 for(const locale of LOCALES)assert.ok(photoLoadErrorText(locale).length>20,locale);
 assert.equal(new Set(LOCALES.map(photoLoadErrorText)).size,10);
 const src=readFileSync(new URL("../src/components/PhotoLightbox.astro",import.meta.url),"utf8");
 assert.match(src,/id="tractor-photo-dialog-error" role="status" hidden/);
 assert.match(src,/img\.naturalWidth!==0/);
 assert.match(src,/if\(!dialog\|\|dialog\.open\)return;/);
 assert.match(src,/opener\.focus\(\{preventScroll:true\}\)/);
 assert.match(src,/sourceAnchor\(credit,source/);
 assert.match(src,/sourceAnchor\(license,rights/);
});
