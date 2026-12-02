import { findTractorSuggestions, normalizeTractorQuery, type TractorSuggestion } from "./search.ts";

import { cleanPublicSearchQuery, singleQueryValue, isPublicQueryText } from "./public-query-state.mjs";
import { isLocale, localizedPath } from "./locales.ts";
import { marketDisplayName } from "./market-display.ts";

export function mountSiteFinder(host: HTMLElement) {
  const form = host.querySelector<HTMLFormElement>(".finder-form")!;
  const input = form.querySelector<HTMLInputElement>("input")!;
  const hits = host.querySelector<HTMLElement>("[data-model-hits]")!;
  const list = hits.querySelector("ul")!;
  const actions = host.querySelector<HTMLElement>(".finder-actions")!;
  const clear = host.querySelector<HTMLButtonElement>("[data-finder-reset]")!;
  const status = host.querySelector<HTMLElement>("[data-finder-status]")!;
  const empty = host.querySelector<HTMLElement>("[data-finder-empty]")!;
  const catalog = host.querySelector<HTMLAnchorElement>("[data-finder-catalog]")!;
  const code = host.dataset.locale || "en";
  const locale = isLocale(code) ? code : "en";
  const catalogPath = localizedPath(locale, "/tractors/");
  type FinderRecord = Omit<TractorSuggestion, "url"> & {slug: string};
  const records: FinderRecord[] = JSON.parse(host.querySelector("[data-finder-models]")!.textContent || "[]");
  const models: TractorSuggestion[] = records
    .filter(record => typeof record.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug))
    .map(record => ({...record, url: catalogPath + encodeURIComponent(record.slug) + "/"}));
  const number = new Intl.NumberFormat(locale);
  const groups = Array.from(host.querySelectorAll<HTMLElement>(".finder-group"), section => ({
    section,
    entries: Array.from(section.querySelectorAll<HTMLElement>("li"), element => ({
      element, text: normalizeTractorQuery([element.textContent,element.dataset.terms].join(" "))
    }))
  }));
  const sectionLinks = host.querySelector<HTMLElement>(".finder-sections")!;
  const render = () => {
    const query = cleanPublicSearchQuery(input.value);
    const words = normalizeTractorQuery(query).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const {section, entries} of groups) {
      let matches = 0;
      for (const {element, text} of entries) {
        element.hidden = !words.every(word => text.includes(word));
        if (!element.hidden) matches++;
      }
      section.hidden = matches === 0;
      shown += matches;
    }
    list.replaceChildren();
    const matches = query ? findTractorSuggestions(models, query, 6) : [];
    for (const model of matches) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = model.url;
      const name = document.createElement("strong");
      name.textContent = model.brand + " " + model.model;
      link.append(name);
      const context = [model.variant, marketDisplayName(model.market ?? null,locale), model.year].filter(Boolean).join(" · ");
      if (context) {
        const detail = document.createElement("small");
        detail.textContent = context;
        link.append(detail);
      }
      item.append(link);
      list.append(item);
    }
    hits.hidden = matches.length === 0;
    shown += matches.length;
    clear.hidden = !input.value;
    sectionLinks.hidden = Boolean(query);
    empty.hidden = !query || shown > 0;
    status.textContent = !query ? "" : shown ? host.dataset.shown + " · " + number.format(shown) : empty.textContent;
    catalog.href = query ? catalogPath + "?" + new URLSearchParams({q:query}) : catalogPath;
    catalog.rel = query ? "nofollow" : "";
  };
  const restore = () => {
    input.value = singleQueryValue(new URLSearchParams(location.search), "q", isPublicQueryText);
    render();
  };
  const rememberQuery = () => {
    const url = new URL(location.href);
    const query = cleanPublicSearchQuery(input.value);
    if (query) url.searchParams.set("q",query);
    else url.searchParams.delete("q");
    if (url.href !== location.href && /^https?:$/.test(url.protocol)) {
      history.replaceState(history.state, "", url);
      window.dispatchEvent(new Event("tractorvs:route-state-changed"));
    }
  };
  actions.hidden = false;
  let composing = false;
  input.addEventListener("compositionstart", () => { composing = true; });
  const refresh = () => { render(); rememberQuery(); };
  input.addEventListener("input", () => { if (!composing) refresh(); });
  input.addEventListener("compositionend", () => { composing = false; refresh(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (composing) return;
    refresh();
    if (input.value.trim()) {
      (host.querySelector<HTMLAnchorElement>(".finder-hits:not([hidden]) a, .finder-group:not([hidden]) li:not([hidden]) a") || clear).focus();
    }
  });
  clear.addEventListener("click", () => { input.value = ""; refresh(); input.focus(); });
  window.addEventListener("popstate", restore);
  window.addEventListener("pageshow", restore);
  restore();
}
