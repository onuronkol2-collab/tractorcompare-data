import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {APPROVED_TRACTOR_PHOTOS} from "../src/lib/tractor-photos.ts";
import {guidePhotos,glossaryHero,glossaryShowcase} from "../src/lib/editorial-photos.ts";
import {tractorPhotoSrcset,tractorThumbnailWidth} from "../src/lib/tractor-photo-srcset.mjs";
const evidence=JSON.parse(readFileSync(new URL("../docs/photo-family-follow-up-evidence-20261201.json",import.meta.url),"utf8"));
const gallery=readFileSync(new URL("../src/components/TractorPhoto.astro",import.meta.url),"utf8");
const photos=new Map(APPROVED_TRACTOR_PHOTOS.map(photo=>[photo.fileId,photo]));
test("responsive gallery widths follow reviewed native JPEG dimensions, not legacy route labels",()=>{
  assert.ok(gallery.includes("srcset={tractorPhotoSrcset(photo,mobile)}"));
  for(const group of evidence.groups){
    const photo=photos.get(group.fileId);
    assert.ok(photo,group.fileId);
    const thumb=group.derivatives.find(a=>a.routeLabel===480);
    const display=group.derivatives.find(a=>a.routeLabel===960);
    assert.equal(tractorPhotoSrcset(photo),`${photo.thumbUrl} ${thumb.width}w, ${photo.displayUrl} ${display.width}w`);
    assert.equal(tractorPhotoSrcset(photo,{jpegUrl:"/fixture-mobile.jpg"}),`${photo.thumbUrl} ${thumb.width}w, /fixture-mobile.jpg 720w, ${photo.displayUrl} ${display.width}w`);
    assert.equal(tractorPhotoSrcset(photo).includes(photo.fullUrl),false,"Native full route is not advertised as a 1920w source");
  }
  assert.equal(tractorPhotoSrcset({fileId:"fixture",thumbUrl:"/fixture-480.jpg",displayUrl:"/fixture-480.jpg",localOnly480:true},{jpegUrl:"/fixture-mobile.jpg"}),"/fixture-480.jpg 480w");
});

test("the three technical guides and glossary still use actual 480px thumbnails",()=>{
  for(const photo of [...guidePhotos.values(),glossaryHero,...glossaryShowcase]) {
    assert.equal(tractorThumbnailWidth(photo.fileId),480,photo.fileId);
  }
});
