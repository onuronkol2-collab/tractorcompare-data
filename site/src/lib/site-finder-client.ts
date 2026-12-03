import { findTractorSuggestions, normalizeTractorQuery, type TractorSuggestion } from "./search.ts";

import { cleanPublicSearchQuery, singleQueryValue, isPublicQueryText } from "./public-query-state.mjs";
import { isLocale, localizedPath } from "./locales.ts";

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
  const template = host.querySelector<HTMLTemplateElement>("[data-finder-models]")!;
  const resultRows = new Map<TractorSuggestion, HTMLLIElement>();
  for (const row of template.content.querySelectorAll<HTMLLIElement>("li[data-model]")) {
    const link = row.querySelector<HTMLAnchorElement>("a[href]")!;
    const model: TractorSuggestion = {...JSON.parse(row.dataset.model!), url: link.pathname};
    resultRows.set(model, row);
  }
  const models = [...resultRows.keys()];
  const number = new Intl.NumberFormat(locale);
  const groups = Array.from(host.querySelectorAll<HTMLElement>(".finder-group"), section => ({
    section,
    entries: Array.from(section.querySelectorAll<HTMLElement>("li"), element => ({
      element, text: normalizeTractorQuery([element.textContent,element.dataset.terms].join(" "))
    }))
  }));
  const sectionLinks = host.querySelector<HTMLElement>(".finder-sections")!;
  const unfiltered = new Map<HTMLDetailsElement, boolean>();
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
      const more = section.querySelector<HTMLDetailsElement>(".finder-more");
      if (more) {
        if (query) {
          if (!unfiltered.has(more)) unfiltered.set(more, more.open);
          more.open = true;
          more.hidden = !more.querySelector("li:not([hidden])");
        } else {
          more.hidden = false;
          if (unfiltered.has(more)) more.open = unfiltered.get(more)!;
          unfiltered.delete(more);
        }
      }
      section.hidden = matches === 0;
      shown += matches;
    }
    const matches = query ? findTractorSuggestions(models, query, 6) : [];
    list.replaceChildren(...matches.map(model => resultRows.get(model)!));
    hits.hidden = matches.length === 0;
    shown += matches.length;
    host.toggleAttribute("data-searching", Boolean(query));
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
  // Text entered before this module mounts is local until an explicit
  // post-mount input, submit or reset; do not expose it via the URL on load.
  let localInitialQuery = input.value !== "";
  input.addEventListener("compositionstart", () => { composing = true; });
  const refresh = () => { localInitialQuery = false; render(); rememberQuery(); };
  input.addEventListener("input", event => {
    // The composition may have started before this deferred module loaded.
    if ((event as InputEvent).isComposing) { composing = true; return; }
    if (!composing) refresh();
  });
  input.addEventListener("compositionend", () => { composing = false; refresh(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (composing) return;
    refresh();
    if (input.value.trim()) {
      (host.querySelector<HTMLAnchorElement>(".finder-hits:not([hidden]) a, .finder-group:not([hidden]) li:not([hidden]) a") || clear).focus();
    }
  });
  clear.addEventListener("click", () => { composing = false; input.value = ""; refresh(); input.focus(); });
  window.addEventListener("popstate", () => { composing = false; localInitialQuery = false; restore(); });
  window.addEventListener("pageshow", event => {
    // The initial pageshow follows module initialization. It must not erase
    // local input. On BFCache return, render the retained local input or
    // restore explicit URL state. No additional storage or URL write.
    if (event.persisted) {
      if (localInitialQuery) render();
      else restore();
    }
  });
  // A native search input is usable before the module has loaded. Preserve
  // text already entered during that interval rather than replacing it with
  // the previous URL query. Native GET submission remains available without JS.
  if (localInitialQuery) render();
  else restore();
  host.dataset.finderReady = "true";
}
