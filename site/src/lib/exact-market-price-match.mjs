/** Strict identity gate for dated model-specific price records.
 * It deliberately does not authorize source content, current availability, or a sale offer.
 * Unknown variant, market or model year is not a wildcard. Retain held evidence
 * in the source registry for later review; do not display it on an uncertain model.
 */
const norm = value => typeof value === 'string' ? value.normalize('NFKC').trim().toLocaleLowerCase('en') : '';
const concrete = value => Boolean(value && !/^(?:unknown|unspecified|global|international|worldwide|export|standard|catalog listing - review|n\/a|-)$/i.test(value));
const year = n => Number.isInteger(n) && n >= 1900 && n <= 2100;
function sourceOk(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.hash && Boolean(u.hostname); }
  catch { return false; }
}
function dateOk(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const n = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(n) && new Date(n).toISOString().slice(0,10) === value;
}
export function exactMarketPriceMatch(tractor, country, records, currencies) {
  if (!tractor || !Array.isArray(records) || !currencies || typeof country !== 'string' || !Object.hasOwn(currencies,country)) return null;
  const brand = norm(tractor.brand_name), model = norm(tractor.model_name);
  const variant = norm(tractor.variant), market = norm(tractor.market);
  if (!brand || !model || !concrete(variant) || !concrete(market) || !year(tractor.model_year)) return null;
  const matches = records.filter(item => item && item.country === country && item.currency === currencies[country]
    && norm(item.brand) === brand && norm(item.model) === model
    && concrete(norm(item.variantExact)) && norm(item.variantExact) === variant
    && concrete(norm(item.recordedMarket)) && norm(item.recordedMarket) === market
    && year(item.modelYear) && item.modelYear === tractor.model_year);
  // Even two matching observations require explicit review and selection,
  // never silently select the first or combine unrelated prices.
  if (matches.length !== 1) return null;
  const item = matches[0];
  if (!Number.isFinite(item.min) || !Number.isFinite(item.max) || item.min <= 0 || item.max < item.min
    || !dateOk(item.observedOn) || !sourceOk(item.sourceUrl) || !norm(item.configuration) || !norm(item.sourceName)
    || !['new','used'].includes(item.condition)
    || !['manufacturer_msrp','dealer_listing','aggregator_range'].includes(item.quoteKind)
    || !['included','excluded','unspecified'].includes(item.taxBasis)) return null;
  return item;
}
