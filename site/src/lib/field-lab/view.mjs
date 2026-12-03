import {passports} from "./evidence.mjs";
import {farmView} from "./farm.mjs";

export function passportCard(p,c){
  const aliases=p.names.map(n=>`<strong>${n}</strong>`).join('<span aria-hidden="true"> ↔ </span>');
  return `<article class="passport-card"><small>${p.fiatYears?"OECD "+p.number:c.distinct+" · "+p.number}</small>
    <h3>${aliases}</h3><p>${p.fiatYears?c.years+" · "+p.fiatYears:c.reportYear+" · "+p.reportYear}</p>
    <div>${p.source!==p.report?`<a href="${p.source}">${c.verify} ↗</a>`:""}
    <a href="${p.report}" data-report>${c.open} ↗</a></div></article>`;
}

export function labView(c,f,lang,toolsLabel,contentsLabel){
  return `<div id="discovery"><header class="lab-head"><div>TractorVS</div><h1>${c.title}</h1>
  <details class="lab-section-menu"><summary>${contentsLabel || c.title}</summary><nav><a href="#experiment">${c.challenge} ↓</a><a href="#farm">${f.make} ↓</a><a href="#passport">${c.passport} ↓</a>${toolsLabel?`<a href="#field-tools">${toolsLabel}</a>`:""}</nav></details></header>
  <section id="experiment" class="lab-section"><div class="lab-intro"><h2>${c.challenge}</h2><p>${c.intro}</p></div>
  <div class="lab-game"><div class="lab-prompt"><small data-week></small><h3 data-question></h3><p data-clues></p>
  <form data-guess><fieldset data-ready disabled><label>${c.enter} (L)<input required type="number" min="0" max="100000" step="any" inputmode="decimal" name="guess"></label><button>${c.lock}</button></fieldset></form>
  <div data-reveal hidden tabindex="-1"><h3 data-model></h3><p data-answer></p><p data-score></p><a data-source>${c.open} ↗</a></div>
  </div><div class="lab-controls"><button data-next type="button">${c.next} →</button><button data-share type="button" disabled>${c.invite}</button><label data-manual hidden>${c.copy}<input readonly></label><output data-status aria-live="polite"></output></div></div>
  <section data-work hidden><h3>${c.workload}</h3><div class="work-inputs"><label>${c.ha}<input type="number" name="area" value="100" min="0" max="10000000" step="any"></label><label>${c.haul}<input type="number" name="haul" value="1000" min="0" max="100000000" step="any"></label></div>
  <div data-totals aria-live="polite"></div><p>${c.scope}</p><a data-cost>${c.cost} →</a></section>
  <details><summary>${c.history}</summary><div data-history></div></details></section>
  ${farmView(c,f,lang)}
  <section id="passport" class="lab-section"><div class="lab-intro"><h2>${c.passport}</h2><p>${c.pIntro}</p></div>
  <label>${c.find}<input name="lookup" type="search" placeholder="Fiat G170 / Ford 8670 / S869" maxlength="80" autocomplete="off"></label>
  <div class="passport-grid" data-passports>${passports.map(p=>passportCard(p,c)).join("")}</div><p role="status" data-count></p></section></div>`;
}
