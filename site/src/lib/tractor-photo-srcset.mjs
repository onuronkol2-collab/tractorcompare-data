// These first-party -480.jpg routes retain 500px thumbnail derivatives.
const thumbsAt500 = new Set([
  "belarus-112n-01-homoatrox-belagro-2021",
  "belarus-1220-4-dgolnik-2013",
  "belarus-1221-3-homoatrox-2019",
  "belarus-451-homoatrox-open-day-2017",
  "belarus-510-homoatrox-open-day-2017",
  "belarus-572-bronzedrache-2022",
  "belarus-622-homoatrox-2021",
  "belarus-892-2-globetrotter19-2025",
  "belarus-892-ivan2010-2013",
  "belarus-920-2-homoatrox-2021",
  "belarus-922-3-bulykin-almaty-2026",
  "belarus-923-4-homoatrox-open-day-2017",
  "belarus-952-3-gabinho-bucharest-2011",
  "belarus-952-4-homoatrox-2021",
  "belarus-952-fraxinus-croat-2011",
  "mccormick-x4-080-mbone-agritechnica-2023",
  "mccormick-x4-085-tm-marcelx42-2023",
  "mccormick-x6-414-p6-drive-marcelx42-2023",
  "mccormick-x7-618-vt-drive-marcelx42-2023",
  "mccormick-x7-624-vt-drive-marcelx42-2023",
  "mccormick-x8-631-vt-drive-marcel-2023",
  "steyr-4075-kompakt-joachim-2018",
  "steyr-4085-kompakt-ecotech-commons",
  "steyr-4095-kompakt-joachim-2019",
  "steyr-4105-kompakt-gt1976-2018",
  "steyr-4115-kompakt-joachim-2019",
  "steyr-4120-plus-marcelx42-2023",
  "steyr-4130-expert-cvt-marcel-2024",
  "steyr-4140-expert-cvt-marcel-2023",
  "steyr-6280-absolut-cvt-marcel-2024",
  "steyr-6340-terrus-marcel-2023",
  "vst-932-di-marcelx42-agritechnica-2025",
  "vst-939-di-4wd-marcelx42-agritechnica-2025",
  "zetor-6170-marcel-agritechnica-2025",
]);

/** @param {string} fileId */
export function tractorThumbnailWidth(fileId) {
  return thumbsAt500.has(fileId) ? 500 : 480;
}

/**
 * @param {{fileId: string, thumbUrl: string, displayUrl: string, localOnly480?: boolean}} photo
 * @param {{jpegUrl: string} | null} [mobile]
 */
export function tractorPhotoSrcset(photo, mobile = null) {
  const candidates = [photo.thumbUrl + " " + tractorThumbnailWidth(photo.fileId) + "w"];
  if (!photo.localOnly480) {
    if (mobile) candidates.push(mobile.jpegUrl + " 720w");
    candidates.push(photo.displayUrl + " 960w");
  }
  return candidates.join(", ");
}
