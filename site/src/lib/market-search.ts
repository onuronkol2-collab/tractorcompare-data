import {LOCALES} from "./locales.ts";
import {marketDisplayName} from "./market-display.ts";

// Search-only aliases derived from the existing exact-market presentation.
// Never infer a market from the locale or rewrite the recorded market itself.
const aliases = new Map<string,string>();
export function marketSearchText(market: string | null | undefined): string {
  if (typeof market !== "string" || !market.trim()) return "";
  const raw=market.trim();
  const cached=aliases.get(raw);
  if(cached!==undefined)return cached;
  const values=new Set([raw]);
  for(const locale of LOCALES){
    const label=marketDisplayName(raw,locale);
    if(label?.trim())values.add(label.trim());
  }
  const result=[...values].join(" ");
  // Bounded cache for published data only; no query text stored here.
  if(aliases.size>=512)aliases.clear();
  aliases.set(raw,result);
  return result;
}
