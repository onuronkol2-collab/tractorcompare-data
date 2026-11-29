/** Shared stable catalogue route identity. SEO metadata aliases are not page paths.
 * @param {string} brand
 * @param {string} model
 * @param {string} tractorId
 * @returns {string}
 */
export function catalogModelSlug(brand,model,tractorId) {
  const stem=(brand+"-"+model).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ş/g, "s")
    .replace(/ç/g, "c").replace(/ö/g, "o").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (stem || "tractor") + "-" + tractorId.slice(0,8);
}
