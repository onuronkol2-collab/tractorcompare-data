import type {TractorRecord} from "./catalog.ts";
import type {Locale} from "./locales.ts";
import {HISTORICAL_LICENSED_PHOTOS} from "./historical-licensed-photos.ts";
import {COMPLETION_FAMILY_PHOTO_SCOPES,RESTORED_LOCAL_PHOTO_IDS} from "./completion-photo-batch-20261130.ts";

/* Rights are NOT transferred by adding a TractorVS label. */
export interface TractorPhoto {
  brand:string; model:string; fileId:string;
  /** Actual pictured model/variant label for an explicitly representative photo. */
  depictedModel?:string;
  // Explicitly bind variant-sensitive photos to one published tractor UUID.
  // Omitted for historic model-level photographs.
  tractorId?:string;
  // Optional, exact UUID + displayed base-model scoped illustrative use.
  // Never infer a trim/gearbox or share it with an unrelated model identity.
  illustrativeOn?:readonly {tractorId:string;model:string}[];
  thumbUrl:string; displayUrl:string; fullUrl:string;
  width:number; height:number; sourcePage:string;
  photographer:string; licenseName:string; licenseUrl:string;
  configurationExact:boolean;
  /** Explicit notice for resized/re-encoded first-party derivatives. */
  resizedDerivative?:boolean;
  /** Verified single small local JPEG; do not advertise nonexistent larger sizes. */
  localOnly480?:boolean;
  // A holder notice is emitted ONLY after the exact Commons File page
  // independently attests Own work + self-applied license (not merely attribution).
  copyrightOwner?:string;
  copyrightClaimUrl?:string;
  copyrightEvidence?:"commons-own-work-self-license";
  originThumbUrl:string; originDisplayUrl:string; originFullUrl:string;
}
const W="https://upload.wikimedia.org/wikipedia/commons/";
// Since 2026 Wikimedia's direct thumbnail origin only accepts fixed widths.
// Arbitrary 640/720/800px paths return HTTP 400, not a resized JPEG.
// Avoid image SEO regressions by rejecting an unsupported upstream before
// the Worker fetches it; full original URLs stay explicitly allowed.
export const COMMONS_THUMBNAIL_STEPS=new Set([20,40,60,120,250,330,500,960,1280,1920,3840]);
export function isSupportedCommonsPhotoOrigin(source:string):boolean{
  let url:URL;
  try{url=new URL(source);}catch{return false;}
  // Compare the complete normalized HTTPS origin, including the effective
  // port. A matching hostname on an alternate port is not the approved CDN.
  if(url.origin!=="https://upload.wikimedia.org"||
     url.username||url.password||url.search||url.hash||
     !url.pathname.startsWith("/wikipedia/commons/"))return false;
  if(!url.pathname.startsWith("/wikipedia/commons/thumb/"))return true;
  const match=/\/(\d+)px-[^/]+$/.exec(url.pathname);
  return Boolean(match&&COMMONS_THUMBNAIL_STEPS.has(Number(match[1])));
}

/* Photographer Homoatrox, own work, CC BY-SA 3.0, Belagro 2019. */
const ORIGINAL_PHOTO_ORIGINS:readonly Omit<TractorPhoto,"originThumbUrl"|"originDisplayUrl"|"originFullUrl">[]=[
  {brand:"Belarus",model:"82.1",fileId:"belarus-82-1-homoatrox-2019",
    thumbUrl:W+"thumb/6/67/Belarus_MTZ-82_1_tractor_%2802%29.jpg/480px-Belarus_MTZ-82_1_tractor_%2802%29.jpg",
    displayUrl:W+"thumb/6/67/Belarus_MTZ-82_1_tractor_%2802%29.jpg/960px-Belarus_MTZ-82_1_tractor_%2802%29.jpg",
    fullUrl:W+"6/67/Belarus_MTZ-82_1_tractor_%2802%29.jpg",
    width:2229,height:1824,photographer:"Homoatrox",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Belarus_MTZ-82_1_tractor_(02).jpg",
    licenseName:"CC BY-SA 3.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/",
    configurationExact:false},
  {
    brand:"New Holland",model:"T5.110",fileId:"new-holland-t5-110-pere-igor-2016",
    thumbUrl:W+"thumb/5/53/Lanouaille_New_Holland_T5.110.jpg/480px-Lanouaille_New_Holland_T5.110.jpg",
    displayUrl:W+"thumb/5/53/Lanouaille_New_Holland_T5.110.jpg/960px-Lanouaille_New_Holland_T5.110.jpg",
    fullUrl:W+"5/53/Lanouaille_New_Holland_T5.110.jpg",
    width:2649,height:1990,photographer:"Père Igor",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Lanouaille_New_Holland_T5.110.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {
    brand:"New Holland",model:"T6.180",fileId:"new-holland-t6-180-marcelx42-2025",
    thumbUrl:W+"thumb/3/34/New_Holland_T6.180_Agritechnica_2025_%28DSC00717%29.jpg/480px-New_Holland_T6.180_Agritechnica_2025_%28DSC00717%29.jpg",
    displayUrl:W+"thumb/3/34/New_Holland_T6.180_Agritechnica_2025_%28DSC00717%29.jpg/960px-New_Holland_T6.180_Agritechnica_2025_%28DSC00717%29.jpg",
    fullUrl:W+"3/34/New_Holland_T6.180_Agritechnica_2025_%28DSC00717%29.jpg",
    width:7008,height:3944,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:New_Holland_T6.180_Agritechnica_2025_(DSC00717).jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {
    brand:"Case IH",model:"Puma 150",fileId:"case-ih-puma-150-chris-woodrich-2025",
    thumbUrl:W+"thumb/f/fb/Case_IH_Puma_150_Tractor%2C_Harrow_Fair%2C_Harrow%2C_Ontario%2C_2025-08-31_01.jpg/480px-Case_IH_Puma_150_Tractor%2C_Harrow_Fair%2C_Harrow%2C_Ontario%2C_2025-08-31_01.jpg",
    displayUrl:W+"thumb/f/fb/Case_IH_Puma_150_Tractor%2C_Harrow_Fair%2C_Harrow%2C_Ontario%2C_2025-08-31_01.jpg/960px-Case_IH_Puma_150_Tractor%2C_Harrow_Fair%2C_Harrow%2C_Ontario%2C_2025-08-31_01.jpg",
    fullUrl:W+"f/fb/Case_IH_Puma_150_Tractor%2C_Harrow_Fair%2C_Harrow%2C_Ontario%2C_2025-08-31_01.jpg",
    width:4600,height:3680,photographer:"Chris Woodrich",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Case_IH_Puma_150_Tractor,_Harrow_Fair,_Harrow,_Ontario,_2025-08-31_01.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {
    brand:"McCormick",model:"X5.120 P3-Drive",fileId:"mccormick-x5-120-marcelx42-2023",
    // X5.120 EU record does not assert the photographed P3-Drive gearbox.
    illustrativeOn:[{tractorId:"a02c4df2-c719-5a26-abb2-6195cb8e23e5",model:"X5.120"}],
    thumbUrl:W+"thumb/6/66/McCormick_X5.120_P3-Drive_Agritechnica_2023_%28DSC03865%29.jpg/480px-McCormick_X5.120_P3-Drive_Agritechnica_2023_%28DSC03865%29.jpg",
    displayUrl:W+"thumb/6/66/McCormick_X5.120_P3-Drive_Agritechnica_2023_%28DSC03865%29.jpg/960px-McCormick_X5.120_P3-Drive_Agritechnica_2023_%28DSC03865%29.jpg",
    fullUrl:W+"6/66/McCormick_X5.120_P3-Drive_Agritechnica_2023_%28DSC03865%29.jpg",
    width:7008,height:3944,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:McCormick_X5.120_P3-Drive_Agritechnica_2023_(DSC03865).jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    resizedDerivative:true,configurationExact:false
  },
  {brand:"Belarus",model:"82.1",fileId:"belarus-82-1-homoatrox-open-day-2017-1",
    thumbUrl:W+"thumb/d/d9/Belarus_82.1_%28open_day_2017%29_1.jpg/480px-Belarus_82.1_%28open_day_2017%29_1.jpg",
    displayUrl:W+"thumb/d/d9/Belarus_82.1_%28open_day_2017%29_1.jpg/960px-Belarus_82.1_%28open_day_2017%29_1.jpg",
    fullUrl:W+"d/d9/Belarus_82.1_%28open_day_2017%29_1.jpg",
    width:3576,height:3156,photographer:"Homoatrox",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Belarus_82.1_(open_day_2017)_1.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {brand:"Belarus",model:"82.1",fileId:"belarus-82-1-homoatrox-open-day-2017-2",
    thumbUrl:W+"thumb/f/f1/Belarus_82.1_%28open_day_2017%29_2.jpg/480px-Belarus_82.1_%28open_day_2017%29_2.jpg",
    displayUrl:W+"thumb/f/f1/Belarus_82.1_%28open_day_2017%29_2.jpg/960px-Belarus_82.1_%28open_day_2017%29_2.jpg",
    fullUrl:W+"f/f1/Belarus_82.1_%28open_day_2017%29_2.jpg",
    width:2976,height:3240,photographer:"Homoatrox",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Belarus_82.1_(open_day_2017)_2.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {brand:"Belarus",model:"82.1",fileId:"belarus-82-1-eugene-zelenko-rakaw-1",
    thumbUrl:W+"thumb/3/34/Belarus-Rakaw-Belarus_82.1-1.jpg/480px-Belarus-Rakaw-Belarus_82.1-1.jpg",
    displayUrl:W+"thumb/3/34/Belarus-Rakaw-Belarus_82.1-1.jpg/960px-Belarus-Rakaw-Belarus_82.1-1.jpg",
    fullUrl:W+"3/34/Belarus-Rakaw-Belarus_82.1-1.jpg",
    width:6000,height:4000,photographer:"Eugene Zelenko",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Belarus-Rakaw-Belarus_82.1-1.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  // Exact EU published 5-110 model UUID; RoboShift is only the shown photo's
  // equipment. Do NOT infer the catalogued tractor has the RoboShift gearbox.
  {brand:"Landini",model:"5-110",tractorId:"264687c1-8dd2-5801-9e2e-11901f4acf6b",
    fileId:"landini-5-110-roboshift-marcelx42-2023",
    thumbUrl:W+"thumb/9/9b/Landini_5-110_RoboShift_Agritechnica_2023_%28DSC05711%29.jpg/480px-Landini_5-110_RoboShift_Agritechnica_2023_%28DSC05711%29.jpg",
    displayUrl:W+"thumb/9/9b/Landini_5-110_RoboShift_Agritechnica_2023_%28DSC05711%29.jpg/960px-Landini_5-110_RoboShift_Agritechnica_2023_%28DSC05711%29.jpg",
    fullUrl:W+"9/9b/Landini_5-110_RoboShift_Agritechnica_2023_%28DSC05711%29.jpg",
    width:6487,height:3651,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Landini_5-110_RoboShift_Agritechnica_2023_(DSC05711).jpg",
    copyrightOwner:"MarcelX42",
    copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:Landini_5-110_RoboShift_Agritechnica_2023_(DSC05711).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {brand:"McCormick",model:"X5.110 HC",fileId:"mccormick-x5-110-hc-marcelx42-2023",
    thumbUrl:W+"thumb/c/c2/McCormick_X5.110_HC_Agritechnica_2023_%28DSC06793%29.jpg/480px-McCormick_X5.110_HC_Agritechnica_2023_%28DSC06793%29.jpg",
    displayUrl:W+"thumb/c/c2/McCormick_X5.110_HC_Agritechnica_2023_%28DSC06793%29.jpg/960px-McCormick_X5.110_HC_Agritechnica_2023_%28DSC06793%29.jpg",
    fullUrl:W+"c/c2/McCormick_X5.110_HC_Agritechnica_2023_%28DSC06793%29.jpg",
    width:7008,height:3944,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:McCormick_X5.110_HC_Agritechnica_2023_(DSC06793).jpg",
    copyrightOwner:"MarcelX42",
    copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:McCormick_X5.110_HC_Agritechnica_2023_(DSC06793).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  {brand:"Belarus",model:"80.1",fileId:"belarus-80-1-nikolai-bulykin-kosmos-2026",
    thumbUrl:W+"thumb/7/72/%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg/480px-%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg",
    displayUrl:W+"thumb/7/72/%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg/960px-%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg",
    fullUrl:W+"7/72/%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg",
    width:4525,height:2545,photographer:"Nikolai Bulykin",
    sourcePage:"https://commons.wikimedia.org/wiki/File:%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D1%81%2C_%D0%9C%D0%A2%D0%97-80.1_%D0%BD%D0%B0_%D0%96%D0%B5%D0%BB%D1%82%D0%BE%D0%BA%D1%81%D0%B0%D0%BD%D0%B5.jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false
  },
  // Independently licensed Commons own-work 2023 show photos; exact UUIDs and explicitly scoped OEM-family illustrations only.
  {brand:"TYM",model:"T2026",tractorId:"1aa3a3d6-822b-4346-9d13-b6c0d99bdb1e",
    depictedModel:"2500L",
    illustrativeOn:[{tractorId:"37c62cc5-b235-41a6-a2f0-4a1260cf4884",model:"T2026"}],
    fileId:"tym-t2026-2500l-marcelx42-2023",
    thumbUrl:W+"thumb/8/88/TYM_2500L_Agritechnica_2023_%28DSC05265%29.jpg/480px-TYM_2500L_Agritechnica_2023_%28DSC05265%29.jpg",
    displayUrl:W+"thumb/8/88/TYM_2500L_Agritechnica_2023_%28DSC05265%29.jpg/960px-TYM_2500L_Agritechnica_2023_%28DSC05265%29.jpg",
    fullUrl:W+"8/88/TYM_2500L_Agritechnica_2023_%28DSC05265%29.jpg",
    width:7008,height:3944,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:TYM_2500L_Agritechnica_2023_(DSC05265).jpg",
    copyrightOwner:"MarcelX42",copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:TYM_2500L_Agritechnica_2023_(DSC05265).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false},
  {brand:"TYM",model:"T4058",tractorId:"840269b7-e7c3-4e57-80db-56a55e9fbf46",
    depictedModel:"6225C",
    illustrativeOn:[{tractorId:"82fbcc0b-d0b2-4fa2-940b-f8404c384840",model:"T4058"},{tractorId:"3e3c6766-5760-47d5-bcac-10a53bf8ccd2",model:"T4058"}],
    fileId:"tym-t4058-6225c-marcelx42-2023",
    thumbUrl:W+"thumb/e/ea/TYM_6225C_Agritechnica_2023_%28DSC03508%29.jpg/480px-TYM_6225C_Agritechnica_2023_%28DSC03508%29.jpg",
    displayUrl:W+"thumb/e/ea/TYM_6225C_Agritechnica_2023_%28DSC03508%29.jpg/960px-TYM_6225C_Agritechnica_2023_%28DSC03508%29.jpg",
    fullUrl:W+"e/ea/TYM_6225C_Agritechnica_2023_%28DSC03508%29.jpg",
    width:6545,height:3683,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:TYM_6225C_Agritechnica_2023_(DSC03508).jpg",
    copyrightOwner:"MarcelX42",copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:TYM_6225C_Agritechnica_2023_(DSC03508).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false},
  // 2026-09-12 Zwiadowca21 independent CC BY-SA 4.0 own-work photo.
  // Manual pixel inspection: hood X7.621 (model), cab decal P6 DRIVE
  // (transmission). Exact published P6-Drive UUID ONLY, never VT-Drive.
  {brand:"McCormick",model:"X7.621 P6-Drive",
    tractorId:"9c4cb31f-4fab-49ae-8ba1-3eee9f0059be",
    fileId:"mccormick-x7-621-barzkowice-zwiadowca21-2026",
    thumbUrl:W+"thumb/a/a8/Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg/480px-Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg",
    displayUrl:W+"thumb/a/a8/Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg/960px-Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg",
    fullUrl:W+"a/a8/Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg",
    width:3690,height:2809,
    photographer:"Radosław Drożdżewski (User:Zwiadowca21)",
    sourcePage:"https://commons.wikimedia.org/wiki/File:Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg",
    copyrightOwner:"Radosław Drożdżewski (User:Zwiadowca21)",
    copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:Barzkowice_-_McCormick_X7.621_-_12.09.2026_13-26-59.jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",
    licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false},
  {brand:"TYM",model:"T5075",tractorId:"d12085d4-5bdf-4017-85f5-7071a6d72e6f",
    fileId:"tym-t5075-t78-marcelx42-2023",
    thumbUrl:W+"thumb/5/5b/TYM_T78_Agritechnica_2023_%28DSC03605%29.jpg/480px-TYM_T78_Agritechnica_2023_%28DSC03605%29.jpg",
    displayUrl:W+"thumb/5/5b/TYM_T78_Agritechnica_2023_%28DSC03605%29.jpg/960px-TYM_T78_Agritechnica_2023_%28DSC03605%29.jpg",
    fullUrl:W+"5/5b/TYM_T78_Agritechnica_2023_%28DSC03605%29.jpg",
    width:7008,height:3944,photographer:"MarcelX42",
    sourcePage:"https://commons.wikimedia.org/wiki/File:TYM_T78_Agritechnica_2023_(DSC03605).jpg",
    copyrightOwner:"MarcelX42",copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:TYM_T78_Agritechnica_2023_(DSC03605).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false},

  // Wikimedia Commons own-work originals; CC BY-SA 4.0. The 932 DI photo
  // depicts a C404 front loader and an unspecified drivetrain, so it is
  // explicitly illustrative for both OEM-documented 932 DI variants.
  {brand:"VST",model:"932 DI",
    depictedModel:"932 DI with VST Fieldtrac C404 front loader",
    tractorId:"c5c3e58d-5f36-4631-a61e-c8c3a0307703",
    illustrativeOn:[{tractorId:"1dd2b867-cd62-48ef-8a1a-e597b130d8e7",model:"932 DI"}],
    fileId:"vst-932-di-marcelx42-agritechnica-2025",
    thumbUrl:W+"thumb/4/4b/VST_Fieldtrac_932DI_Agritechnica_2025_%28DSC04159%29.jpg/480px-VST_Fieldtrac_932DI_Agritechnica_2025_%28DSC04159%29.jpg",
    displayUrl:W+"thumb/4/4b/VST_Fieldtrac_932DI_Agritechnica_2025_%28DSC04159%29.jpg/960px-VST_Fieldtrac_932DI_Agritechnica_2025_%28DSC04159%29.jpg",
    fullUrl:W+"4/4b/VST_Fieldtrac_932DI_Agritechnica_2025_%28DSC04159%29.jpg",
    width:5973,height:4480,photographer:"MarcelX42",
    copyrightOwner:"MarcelX42",
    copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:VST_Fieldtrac_932DI_Agritechnica_2025_(DSC04159).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    sourcePage:"https://commons.wikimedia.org/wiki/File:VST_Fieldtrac_932DI_Agritechnica_2025_(DSC04159).jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false,resizedDerivative:true
  },
  // Exact depicted 939 DI 4WD; scoped to that UUID and to the same base-model
  // 2WD UUID only as an explicitly disclosed representative-family image.
  {brand:"VST",model:"939 DI",
    tractorId:"8f7851c3-ff69-4b5b-8619-904b413fa879",
    depictedModel:"939 DI 4WD",
    illustrativeOn:[{tractorId:"651a8b32-fb4b-4243-85f3-728734dc4883",model:"939 DI"}],
    fileId:"vst-939-di-4wd-marcelx42-agritechnica-2025",
    thumbUrl:W+"thumb/f/f9/VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_%28DSC07263%29.jpg/480px-VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_%28DSC07263%29.jpg",
    displayUrl:W+"thumb/f/f9/VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_%28DSC07263%29.jpg/960px-VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_%28DSC07263%29.jpg",
    fullUrl:W+"f/f9/VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_%28DSC07263%29.jpg",
    width:5985,height:4489,photographer:"MarcelX42",
    copyrightOwner:"MarcelX42",
    copyrightClaimUrl:"https://commons.wikimedia.org/wiki/File:VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_(DSC07263).jpg",
    copyrightEvidence:"commons-own-work-self-license",
    sourcePage:"https://commons.wikimedia.org/wiki/File:VST_Fieldtrac_939_DI_4WD_Agritechnica_2025_(DSC07263).jpg",
    licenseName:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
    configurationExact:false,resizedDerivative:true
  }
];
/** Curated historical archive candidates are staged in code; they reach public pages
 * ONLY if an exact brand/model is found in the published Supabase public catalogue.
 * Displayed model variant warning remains mandatory for each photo. */
const PHOTO_ORIGINS:readonly Omit<TractorPhoto,"originThumbUrl"|"originDisplayUrl"|"originFullUrl">[]=[
  ...ORIGINAL_PHOTO_ORIGINS,
  ...HISTORICAL_LICENSED_PHOTOS,
  // User-supplied, rights-verified 960px Commons previews. Actual 960px maximum; no upscaling.
  ...[
  {
    "brand": "Belarus",
    "model": "952.4",
    "tractorId": "55df9fc2-49f1-415f-b7e9-394a6c3919fb",
    "fileId": "belarus-952-4-homoatrox-2021-user-preview-3",
    "thumbUrl": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Belarus_952.4_tractor_3.jpg/500px-Belarus_952.4_tractor_3.jpg",
    "displayUrl": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Belarus_952.4_tractor_3.jpg/960px-Belarus_952.4_tractor_3.jpg",
    "fullUrl": "https://upload.wikimedia.org/wikipedia/commons/e/e6/Belarus_952.4_tractor_3.jpg",
    "width": 960,
    "height": 886,
    "sourcePage": "https://commons.wikimedia.org/wiki/File:Belarus_952.4_tractor_3.jpg",
    "photographer": "Homoatrox",
    "licenseName": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "configurationExact": false,
    "resizedDerivative": true
  },
  {
    "brand": "Belarus",
    "model": "952.3",
    "tractorId": "be29821d-b5dd-4ab8-9420-31c6c74277ec",
    "fileId": "belarus-952-3-gabinho-indagra-2010-user-preview",
    "thumbUrl": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG/500px-MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG",
    "displayUrl": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG/960px-MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG",
    "fullUrl": "https://upload.wikimedia.org/wikipedia/commons/8/85/MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG",
    "width": 960,
    "height": 720,
    "sourcePage": "https://commons.wikimedia.org/wiki/File:MTZ-952.3_Belarus_Tractor_at_IndAgra_Farm_Romexpo_2010.JPG",
    "photographer": "Gabinho",
    "licenseName": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "configurationExact": false,
    "resizedDerivative": true
  }
]
];
/** OEM-family scopes reviewed in the V1–V9 bulk preparation. No implicit family or trim matching. */
export const BULK_FAMILY_PHOTO_SCOPES: readonly {fileId:string;depictedModel:string;targets:readonly {tractorId:string;model:string}[]}[] = [
  {
    "fileId": "valtra-q265-65863feb",
    "depictedModel": "Q265",
    "targets": [
      {
        "model": "Q285",
        "tractorId": "227097c7-da69-470c-9f41-827a4cbade12"
      }
    ]
  },
  {
    "fileId": "steyr-6440-cervus-cvt-2025",
    "depictedModel": "6440 CERVUS CVT",
    "targets": [
      {
        "model": "6360 CERVUS CVT",
        "tractorId": "7aa14e10-4b60-428a-bb00-2abc7ee66b6d"
      },
      {
        "model": "6390 CERVUS CVT",
        "tractorId": "cd6e4a74-d72b-47c4-8881-3de834f235f3"
      }
    ]
  },
  {
    "fileId": "landini-5-110-roboshift-marcelx42-2023",
    "depictedModel": "5-110 RoboShift",
    "targets": [
      {
        "model": "5-100",
        "tractorId": "5a793f31-5597-5053-9aef-fd3ca259c588"
      },
      {
        "model": "5-120",
        "tractorId": "b2c71582-ef14-5234-9d75-0b6d39c9cf2e"
      }
    ]
  },
  {
    "fileId": "mccormick-x5-110-hc-marcelx42-2023",
    "depictedModel": "X5.110 HC",
    "targets": [
      {
        "model": "X5.100 HC",
        "tractorId": "fa33c3ba-ea20-4181-ba0d-6731cdc324fd"
      }
    ]
  },
  {
    "fileId": "steyr-4120-plus-marcelx42-2023",
    "depictedModel": "4120 PLUS",
    "targets": [
      {
        "model": "4080 PLUS",
        "tractorId": "5be20b21-90a6-43cc-9fd4-8c7bcc7b7e75"
      },
      {
        "model": "4090 PLUS",
        "tractorId": "58f2ea25-bad6-4cb1-8ae6-b93cbfa7aa21"
      },
      {
        "model": "4100 PLUS",
        "tractorId": "6fac2f01-9366-4300-9dff-1660be975110"
      },
      {
        "model": "4110 PLUS",
        "tractorId": "84b0dd01-e164-4c7d-9609-4b7be03997c0"
      }
    ]
  },
  {
    "fileId": "valtra-g135-archive-754edc5521b2",
    "depictedModel": "G135 (front-loader equipment)",
    "targets": [
      {
        "model": "G105",
        "tractorId": "1aba8ee6-6fef-4c5b-87bd-39a5ba949328"
      },
      {
        "model": "G115",
        "tractorId": "31947961-6e45-42bf-9212-11a03b92a911"
      },
      {
        "model": "G125e",
        "tractorId": "0b4c1965-1885-4749-b711-03d7a724be7f"
      }
    ]
  },
  {
    "fileId": "valtra-s416-4506a2eb",
    "depictedModel": "S416",
    "targets": [
      {
        "model": "S286",
        "tractorId": "53629b71-4020-4d94-9655-a4e66fe01021"
      },
      {
        "model": "S316",
        "tractorId": "af78c781-7466-446a-ad25-87f5a7f6eea8"
      },
      {
        "model": "S346",
        "tractorId": "e0f28c8e-f03c-4eee-8992-dff467e18cf5"
      },
      {
        "model": "S376",
        "tractorId": "fb13f249-7f0b-45f1-88bd-d07eff490587"
      },
      {
        "model": "S396",
        "tractorId": "1e65e800-7748-4f95-8fff-d9112990714a"
      }
    ]
  },
  {
    "fileId": "valtra-t255-archive-3abddbf9742f",
    "depictedModel": "T255 (fifth-generation T Series)",
    "targets": [
      {
        "model": "T145",
        "tractorId": "d8b22040-0860-40da-a05b-88e29def9359"
      },
      {
        "model": "T155",
        "tractorId": "257144e5-76f5-4a6e-a2b6-97d3406fd21a"
      },
      {
        "model": "T175e",
        "tractorId": "4907a525-edda-49b3-9705-fdf06a206306"
      },
      {
        "model": "T195",
        "tractorId": "ba5a9ad1-8621-4808-b820-1684b8013537"
      }
    ]
  },
  {
    "fileId": "bobcat-ct2540-marcelx42-2025",
    "depictedModel": "CT2540 (European cab configuration)",
    "targets": [
      {
        "model": "CT2025",
        "tractorId": "c4ac7d33-8757-4ac0-9ac5-fc17851741a8"
      },
      {
        "model": "CT2025",
        "tractorId": "f44b2ba6-fc9d-4e91-95d8-d7f6a9bf4e45"
      },
      {
        "model": "CT2035",
        "tractorId": "61f3bd6e-e60e-4be0-a58c-9911ccc8194d"
      },
      {
        "model": "CT2040",
        "tractorId": "2f4af82a-b6e8-43da-b899-329654d667ed"
      }
    ]
  },
  {
    "fileId": "bobcat-ct4058-marcelx42-2025",
    "depictedModel": "CT4058 (European open-station configuration)",
    "targets": [
      {
        "model": "CT4045",
        "tractorId": "8d6cd730-4ae7-47ea-b937-acc7a7e5fcc3"
      },
      {
        "model": "CT4050",
        "tractorId": "b0833369-0eb4-45a6-aab4-0ad8d284f50a"
      }
    ]
  },
  {
    "fileId": "steyr-4130-expert-cvt-marcel-2024",
    "depictedModel": "4130 EXPERT CVT",
    "targets": [
      {
        "model": "4110 EXPERT CVT",
        "tractorId": "50786f46-74e3-48e2-a361-76cabdb12354"
      },
      {
        "model": "4120 EXPERT CVT",
        "tractorId": "1f1fc617-c67d-4513-afbf-7a9a2d2082d7"
      }
    ]
  },
  {
    "fileId": "steyr-6280-absolut-cvt-marcel-2024",
    "depictedModel": "6280 ABSOLUT CVT (with implements)",
    "targets": [
      {
        "model": "6200 ABSOLUT CVT",
        "tractorId": "70cf1ba4-5508-4aeb-87fe-4366f4d53882"
      },
      {
        "model": "6220 ABSOLUT CVT",
        "tractorId": "0154ae65-1a2e-43d5-8ee9-995527ec13e0"
      },
      {
        "model": "6260 ABSOLUT CVT",
        "tractorId": "9c811f55-8f34-42e8-904a-a4896640eefd"
      }
    ]
  },
  {
    "fileId": "steyr-6340-terrus-marcel-2023",
    "depictedModel": "6340 TERRUS CVT",
    "targets": [
      {
        "model": "6290 TERRUS CVT",
        "tractorId": "cd705991-f0bf-4ac6-8085-e6e37aae0cea"
      },
      {
        "model": "6315 TERRUS CVT",
        "tractorId": "952cd87f-1eae-49d3-a1b4-07f674bc00dd"
      }
    ]
  },
  {
    "fileId": "steyr-6200-impuls-2025",
    "depictedModel": "6200 IMPULS",
    "targets": [
      {
        "model": "6170 IMPULS",
        "tractorId": "9f638dfa-335e-43a3-b11c-2bb914558c19"
      },
      {
        "model": "6180 IMPULS",
        "tractorId": "9660dc5e-dfab-49e3-8777-5bab71ad71ab"
      }
    ]
  },
  {
    "fileId": "mccormick-x6-414-p6-drive-marcelx42-2023",
    "depictedModel": "X6.414 P6-Drive",
    "targets": [
      {
        "model": "X6.413 P6-Drive",
        "tractorId": "ea286517-6970-420b-ad02-98e1728c082c"
      },
      {
        "model": "X6.415 P6-Drive",
        "tractorId": "5f2a733f-beea-4b7e-bb55-4fdd401ada41"
      }
    ]
  },
  {
    "fileId": "mccormick-x8-631-vt-drive-archive-f6ce4626fc85",
    "depictedModel": "X8.631 VT-Drive",
    "targets": [
      {
        "model": "X8.627 VT-Drive",
        "tractorId": "1ac6b86e-dfb6-4321-afc6-2b9204059eaa"
      }
    ]
  },
  {
    "fileId": "mccormick-x4-085-tm-marcelx42-2023",
    "depictedModel": "X4.085 TM (crawler)",
    "targets": [
      {
        "model": "X4.095 TM",
        "tractorId": "db73f651-6eb1-47f3-80b1-1bdb01636867"
      },
      {
        "model": "X4.105 TM",
        "tractorId": "cb7ee10c-ea77-41f1-8682-28ce78733446"
      },
      {
        "model": "X4.110 TM",
        "tractorId": "6889ee32-6e62-4b99-9c69-f9bedc45c5a8"
      },
      {
        "model": "X4.120 TM",
        "tractorId": "11749d20-ccb5-4ae0-a4e6-106ef8a0ea8b"
      }
    ]
  },
  {
    "fileId": "valtra-f105-archive-9759026bda66",
    "depictedModel": "F105 (cab)",
    "targets": [
      {
        "model": "F75",
        "tractorId": "157ca530-757c-48c1-8415-c1bf779bc11b"
      },
      {
        "model": "F95",
        "tractorId": "529520f1-0733-4e72-80b9-b8ed66a58829"
      }
    ]
  },
  {
    "fileId": "zetor-6170-marcel-agritechnica-2025",
    "depictedModel": "6170 (Series 6)",
    "targets": [
      {
        "model": "6130",
        "tractorId": "a2e441c8-086c-4491-bc3f-a9c02d88970f"
      },
      {
        "model": "6140",
        "tractorId": "ada83aa7-cf91-493a-a6cf-a36a14c59dc0"
      },
      {
        "model": "6150",
        "tractorId": "8cd1cfdf-040b-4080-8a95-69a0bfebadaf"
      }
    ]
  },
  {
    "fileId": "belarus-1220-4-dgolnik-2013",
    "depictedModel": "1220.4 (Stage IIIa variant)",
    "targets": [
      {
        "model": "1220.3",
        "tractorId": "6f804cfb-e338-40a4-9ed5-fc42494d1d42"
      }
    ]
  },
  {
    "fileId": "belarus-922-3-bulykin-almaty-2026",
    "depictedModel": "922.3 (Stage II variant)",
    "targets": [
      {
        "model": "922.4",
        "tractorId": "47cd64e0-c721-4012-96a6-80c8c149472f"
      }
    ]
  },
  {
    "fileId": "belarus-923-4-homoatrox-open-day-2017",
    "depictedModel": "923.4 (Stage IIIa variant)",
    "targets": [
      {
        "model": "923.3",
        "tractorId": "42bf3116-2ccf-4672-9282-52ed46115d86"
      }
    ]
  },
  {
    "fileId": "belarus-952-fraxinus-croat-2011",
    "depictedModel": "952 (bevel front axle; not planetary axle)",
    "targets": [
      {
        "model": "952.2",
        "tractorId": "c0c639e1-7cb8-4a6e-a8e6-da0e034605f5"
      }
    ]
  },
  {
    "fileId": "mccormick-x7-621-barzkowice-zwiadowca21-2026",
    "depictedModel": "X7.621 P6-Drive",
    "targets": [
      {
        "model": "X7.620 P6-Drive",
        "tractorId": "02992792-a1d3-4fd0-8871-58d0e6e228d5"
      },
      {
        "model": "X7.623 P6-Drive",
        "tractorId": "3470a6c5-7708-4f28-a797-1986c32b3439"
      }
    ]
  },
  {
    "fileId": "versatile-nemesis-255-archive-d863700e3a9b",
    "depictedModel": "Nemesis 255 CVT (front implement fitted)",
    "targets": [
      {
        "model": "Nemesis 235",
        "tractorId": "45fa2840-faef-42e5-99e0-e8d3e7e74eb3"
      }
    ]
  },
  {
    "fileId": "tafe-7515-cab-archive-d89c0b869b9b",
    "depictedModel": "7515 CAB (2023 exhibition configuration)",
    "targets": [
      {
        "model": "6515 CAB",
        "tractorId": "58b27e16-68b5-40b4-a38e-294c1e54ca6c"
      },
      {
        "model": "6515 CAB Advanced",
        "tractorId": "1cad70da-8aa5-4f44-8b98-31675c9c0e77"
      }
    ]
  },
  {
    "fileId": "tafe-7515-archive-241df3db2bad",
    "depictedModel": "7515 (4WD, open station, Agritechnica 2023)",
    "targets": [
      {
        "model": "5515",
        "tractorId": "babf411b-1520-46c7-9f8b-b4b383a6b4a3"
      },
      {
        "model": "6515",
        "tractorId": "01b0b5ac-22a9-4167-9b81-7f2b908830a3"
      }
    ]
  }
];
// Additional OEM-confirmed scopes; existing approved first-party JPEGs only.
// McCormick X4: 2023 brochure 6736280A1; Versatile official timeline Nemesis/DeltaTrack;
// TAFE Agritechnica 2023 press release explicitly groups 6020 M and 6028 M.
export const ADDITIONAL_FAMILY_PHOTO_SCOPES: typeof BULK_FAMILY_PHOTO_SCOPES = [
  {
    "fileId": "mccormick-x4-080-archive-7bb98e41006e",
    "depictedModel": "X4.080 (2023 exhibition, cab)",
    "targets": [
      {
        "model": "X4.060",
        "tractorId": "85f008e8-85c8-4b8d-9c62-7bc98c318ed8"
      },
      {
        "model": "X4.070",
        "tractorId": "ff83e2b9-239b-429c-9a31-15348c9c94e0"
      }
    ]
  },
  {
    "fileId": "versatile-nemesis-175-archive-0c48c04eb611",
    "depictedModel": "Nemesis 175 (front loader fitted)",
    "targets": [
      {
        "model": "Nemesis 195",
        "tractorId": "d08c8b2b-ee79-4e9c-82e5-8edbe2a5cc5e"
      },
      {
        "model": "Nemesis 210",
        "tractorId": "3bff2a8e-275a-4252-ba03-104b7a2ed0cc"
      }
    ]
  },
  {
    "fileId": "versatile-620dt-archive-9273fbc5b4da",
    "depictedModel": "620DT (DeltaTrack exhibition configuration)",
    "targets": [
      {
        "model": "530DT",
        "tractorId": "47837e65-4f8a-4478-83f1-ee8125d7375e"
      },
      {
        "model": "580DT",
        "tractorId": "636f2708-d1a5-44b3-ade9-febed45eda56"
      }
    ]
  },
  {
    "fileId": "tafe-6028-m-826b548b",
    "depictedModel": "6028 M (open station)",
    "targets": [
      {
        "model": "6020 M",
        "tractorId": "46f5fd77-7b3e-4954-868d-80e90a5b9e19"
      }
    ]
  }
];
// Later reviewed targets extend an existing source without discarding its earlier UUID scopes.
const bulkFamilyByPhoto = new Map<string,(typeof BULK_FAMILY_PHOTO_SCOPES)[number]>();
for(const group of [...BULK_FAMILY_PHOTO_SCOPES,...ADDITIONAL_FAMILY_PHOTO_SCOPES,...COMPLETION_FAMILY_PHOTO_SCOPES]){
  const previous=bulkFamilyByPhoto.get(group.fileId);
  const targets=new Map([...(previous?.targets??[]),...group.targets].map(target=>[target.tractorId+":"+target.model,target]));
  bulkFamilyByPhoto.set(group.fileId,{...group,targets:[...targets.values()]});
}
const restoredLocalPhotoIds=new Set<string>(RESTORED_LOCAL_PHOTO_IDS);
/** Stable, first-party indexable image URLs; a fixed Worker allowlist proxies only approved photos. */
export const APPROVED_TRACTOR_PHOTOS:readonly TractorPhoto[]=PHOTO_ORIGINS.map(source=>({
  ...source,
  ...(restoredLocalPhotoIds.has(source.fileId)?{resizedDerivative:true}:{}),
  ...(bulkFamilyByPhoto.has(source.fileId) ? {depictedModel:bulkFamilyByPhoto.get(source.fileId)!.depictedModel, configurationExact:false, illustrativeOn:[...(source.illustrativeOn??[]),...bulkFamilyByPhoto.get(source.fileId)!.targets]} : {}),
  originThumbUrl:source.thumbUrl.replace("/480px-", "/500px-"),
  originDisplayUrl:source.displayUrl,
  originFullUrl:source.width<=1920 ? source.fullUrl : source.displayUrl.replace("/960px-","/1920px-"),
  thumbUrl:"/images/tractors/"+source.fileId+"-480.jpg",
  displayUrl:"/images/tractors/"+source.fileId+(source.localOnly480?"-480.jpg":"-960.jpg"),
  fullUrl:"/images/tractors/"+source.fileId+(source.localOnly480?"-480.jpg":"-1920.jpg"),
  ...(source.localOnly480?{width:480,height:Math.round(source.height*480/source.width)}:{}),
}));
// Static, curated source inventory; preserve the first match and original order.
const approvedByFileId=new Map<string,TractorPhoto>();
const approvedByBrandModel=new Map<string,TractorPhoto[]>();
const photoLookupKey=(brand:string,model:string)=>JSON.stringify([brand,model]);
for(const photo of APPROVED_TRACTOR_PHOTOS){
  if(!approvedByFileId.has(photo.fileId))approvedByFileId.set(photo.fileId,photo);
  const brand=norm(photo.brand);
  // Index both the depicted model and explicitly documented representative
  // model targets. A Set avoids duplicating a photo that covers both.
  // The original identity/UUID gate is still applied at lookup time.
  const models=new Set([norm(photo.model),...(photo.illustrativeOn??[]).map(item=>norm(item.model))]);
  for(const model of models){
    const key=photoLookupKey(brand,model),group=approvedByBrandModel.get(key)??[];
    group.push(photo);approvedByBrandModel.set(key,group);
  }
}
export function resolveApprovedPhotoSource(pathname:string):string|null {
  const m=/^\/images\/tractors\/([a-z0-9-]+)-(480|960|1920)\.jpg$/.exec(pathname);
  if(!m)return null;
  const photo=approvedByFileId.get(m[1]);
  if(photo?.localOnly480&&m[2]!=="480")return null;
  const origin=photo ? m[2]==="480" ? photo.originThumbUrl
    : m[2]==="960" ? photo.originDisplayUrl : photo.originFullUrl : null;
  // Refuse unrecognized domains, invalid Commons paths and non-standard
  // Wikimedia thumbnail widths. Never fall back to another tractor image.
  return origin&&isSupportedCommonsPhotoOrigin(origin)?origin:null;
}
export function isLocalOnly480PhotoRoute(pathname:string):boolean{
  const m=/^\/images\/tractors\/([a-z0-9-]+)-480\.jpg$/.exec(pathname);
  return Boolean(m&&approvedByFileId.get(m[1])?.localOnly480);
}
function norm(value:string):string{
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"");
}
type TractorPhotoLookup=Pick<TractorRecord,"brand_name"|"model_name">&Partial<Pick<TractorRecord,"tractor_id">>;
/** A model-level photo may illustrate the named model, but a variant-scoped
 * photo must NEVER appear on other models with an identical display name. */
export function photoMatchesTractor(
  photo:Pick<TractorPhoto,"brand"|"model"|"tractorId"|"illustrativeOn">,
  tractor:TractorPhotoLookup
):boolean{
  if(norm(photo.brand)!==norm(tractor.brand_name))return false;
  // Even representative photos require BOTH the recorded public UUID and
  // unchanged base model identity. The equipment caption remains non-exact.
  if(photo.illustrativeOn?.some(item=>
    item.tractorId===tractor.tractor_id&&
    norm(item.model)===norm(tractor.model_name)))return true;
  if(norm(photo.model)!==norm(tractor.model_name))return false;
  if(photo.tractorId)return photo.tractorId===tractor.tractor_id;
  return true;
}
function photoCandidates(tractor:TractorPhotoLookup):readonly TractorPhoto[]{
  return approvedByBrandModel.get(photoLookupKey(norm(tractor.brand_name),norm(tractor.model_name)))??[];
}
export function tractorPhotos(tractor:TractorPhotoLookup):TractorPhoto[]{
  // Index only narrows candidates; every original UUID/model check remains.
  return photoCandidates(tractor).filter(photo=>photoMatchesTractor(photo,tractor));
}
export function primaryTractorPhoto(tractor:TractorPhotoLookup):TractorPhoto|null{
  // Most cards need only the first approved photo, not an allocated gallery.
  return photoCandidates(tractor).find(photo=>photoMatchesTractor(photo,tractor))??null;
}
/** Social and Google Discover preview only; the on-page image/LCP path stays untouched.
 * Only already approved first-party photos can be returned. A small original is not
 * misrepresented as meeting Google's >= 1,200px large-image recommendation.
 * The 1920 route may return a smaller original if the source is < 1920px.
 */
export function preferredTractorPreviewUrl(photo:TractorPhoto|null):string|null{
  if(!photo)return null;
  return Number.isFinite(photo.width)&&photo.width>=1200&&
    Number.isFinite(photo.height)&&photo.height>0
    ? photo.fullUrl : photo.displayUrl;
}

const LC=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"] as const;
const COPY={
  image:["Photograph:","Fotoğraf:","照片：","फ़ोटो:","Fotografia:","Photo :","Foto:","Фото:","写真：","Fotografía:"],
  open:["View photo full screen","Fotoğrafı tam ekran aç","全屏查看照片","फ़ोटो पूरी स्क्रीन में देखें","Ver foto em tela cheia","Voir la photo en plein écran","Foto im Vollbild öffnen","Открыть фото на весь экран","写真を全画面表示","Ver foto a pantalla completa"],
  close:["Close photo","Fotoğrafı kapat","关闭照片","फ़ोटो बंद करें","Fechar foto","Fermer la photo","Foto schließen","Закрыть фото","写真を閉じる","Cerrar foto"],
  pending:["Verified model photograph not available yet.","Bu modelin doğrulanmış fotoğrafı henüz yok.","此型号暂无已核实的照片。","इस मॉडल की सत्यापित फ़ोटो अभी उपलब्ध नहीं है।","Ainda não há foto verificada deste modelo.","Aucune photo vérifiée pour ce modèle.","Für dieses Modell liegt noch kein geprüftes Foto vor.","Проверенная фотография этой модели пока недоступна.","このモデルの確認済み写真はまだありません。","Aún no hay una foto verificada de este modelo."],
  credit:["Photo credit","Fotoğraf kaynağı","照片署名","फ़ोटो श्रेय","Crédito da foto","Crédit photo","Bildnachweis","Автор фото","写真提供","Crédito fotográfico"],
  resizedDerivative:[
    "A resized and re-encoded copy of the credited photograph may be displayed.",
    "Kaynağı belirtilen fotoğrafın boyutu değiştirilmiş ve yeniden kodlanmış sürümü gösterilebilir.",
    "显示的可能是已署名照片经过缩放和重新编码的版本。",
    "दिखाई गई तस्वीर श्रेयित मूल फ़ोटो का आकार बदला और पुनः एन्कोड किया गया रूप हो सकती है।",
    "A imagem pode ser uma versão redimensionada e recodificada da foto creditada.",
    "L’image peut être une version redimensionnée et réencodée de la photo créditée.",
    "Das Bild kann eine verkleinerte und neu kodierte Version des genannten Fotos sein.",
    "Изображение может быть уменьшенной и перекодированной версией указанной фотографии.",
    "表示画像は、クレジット表記された写真を縮小・再エンコードしたものの場合があります。",
    "La imagen puede ser una versión redimensionada y recodificada de la foto acreditada."
  ],
  representative:[
    "Photographed equipment may differ from this recorded configuration.",
    "Fotoğraftaki donanım, kayıtlı varyanttan farklı olabilir.",
    "照片中的配置可能与本页面记录的版本不同。",
    "तस्वीर का उपकरण दर्ज विन्यास से अलग हो सकता है।",
    "O equipamento fotografado pode diferir da configuração registrada.",
    "L'équipement photographié peut différer de la configuration enregistrée.",
    "Die abgebildete Ausstattung kann von der erfassten Variante abweichen.",
    "Комплектация на фото может отличаться от указанной.",
    "写真の装備は記載された仕様と異なる場合があります。",
    "El equipamiento fotografiado puede diferir de la variante registrada."
  ]
} as const;
export function photoText(locale:Locale,key:keyof typeof COPY):string{
  return COPY[key][LC.indexOf(locale)]||COPY[key][0];
}
export function tractorPhotoAlt(
  tractor:Pick<TractorRecord,"brand_name"|"model_name">,locale:Locale,
  photo?:Pick<TractorPhoto,"brand"|"model"|"depictedModel"|"configurationExact">
):string{
  const identity=photo?photo.brand+" "+(photo.depictedModel??photo.model):tractor.brand_name+" "+tractor.model_name;
  return photoText(locale,"image")+" "+identity+
    (photo&&!photo.configurationExact?" — "+photoText(locale,"representative"):"");
}
