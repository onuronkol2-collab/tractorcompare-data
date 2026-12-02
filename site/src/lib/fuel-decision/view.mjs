import { pairs, reportBase } from "./pairs.mjs";

export function fuelDecisionView(c, lang) {
  const input = (name, label, min, max, value) =>
    `<label>${label}<input name="${name}" type="number" step="any" required min="${min}" max="${max}" value="${value}"></label>`;
  const fmt = new Intl.NumberFormat(lang);
  const tr = lang === "tr";
  const initial=pairs.t7;
  const modelOptions=Object.entries(pairs).map(([id,p])=>`<option value="${id}">${p.label}</option>`).join("");
  const machines=Object.entries(pairs).flatMap(([id,p])=>["a","b"].map(side=>`<option value="${id}/${side}">${p.label} · ${p[side].name}</option>`)).join("");
  return `<article id="fuel-lab" lang="${lang}" data-clarity-mask="true">
    <header class="fuel-heading"><span>TractorVS  /  DLG PowerMix</span>
      <h1>${c.title}</h1><p>${c.intro}</p></header>
    <nav class="task-jumps" aria-label="${c.title}"><a href="#fuel-inputs">${c.inputs}</a><a href="#fuel-result">${c.result}</a><a href="#fuel-log">${c.log}</a></nav>
    <section class="fuel-bench"><h2>${c.bench}</h2>
      <div class="fuel-pair">
        ${["a","b"].map(side=>{const v=initial[side];return `<a data-report="${side}" href="${reportBase+v.pdf}"><span>${side.toUpperCase()} · ${v.name}</span><strong>${fmt.format(v.rate)} L/ha</strong><small>DLG ${v.report} ↗</small></a>`}).join("")}
      </div></section>
    <p data-notice role="status" hidden></p>
    <div class="fuel-layout">
    <form><h2 id="fuel-inputs" tabindex="-1">${c.inputs}</h2><label>${c.model}<select name="pair">${modelOptions}</select></label><p>${c.example}</p>
      <div class="fuel-grid">
        <label>${c.unit}<select name="unit">${["ha","da","acre","亩","反"].map(u=>`<option${u===(tr?"da":"ha")?" selected":""}>${u}</option>`).join("")}</select></label>
        <label>${c.currencyName}<select name="currency">${["TRY","USD","EUR","GBP","INR","BRL","CNY","JPY","RUB"].map(u=>`<option${u===(tr?"TRY":"USD")?" selected":""}>${u}</option>`).join("")}</select></label>
        ${input("area",c.area,0.0001,1e8,tr?2000:200)}
        ${input("years",c.years,0.1,80,5)}
        ${input("premium",c.premium,-1e12,1e12,tr?30000:600)}
        ${input("diesel",c.diesel,0.0001,1e6,tr?50:1)}
      </div>
      <label class="fuel-slide">${c.area}<input aria-label="${c.area}" name="slider" type="range" min="1" max="${tr?8000:800}" value="${tr?2000:200}" step="any"></label>
      <label class="fuel-check"><input type="checkbox" name="custom"> ${c.rates}</label>
      <fieldset hidden disabled><legend>${c.own}</legend><div class="fuel-grid">${input("a","A · Auto Command · L/ha",0.01,300,5.7)}${input("b","B · Dynamic Command · L/ha",0.01,300,5.4)}</div></fieldset>
      <button type="submit">${c.decide}</button>
    </form>
    <section class="fuel-result"><small>${c.result}</small><h2 id="fuel-result" tabindex="-1">${c.threshold}</h2>
      <output data-threshold>—</output><div class="fuel-scale" aria-hidden="true"><i></i></div>
      <p data-peer hidden></p><div data-totals aria-live="polite"></div><p data-basis></p><p>${c.scope}</p>
      <p class="fuel-next">${c.next}</p>
      <div class="fuel-actions"><button type="button" data-share>${c.share}</button><button type="button" data-card>${c.png}</button><button type="button" data-save>${c.save}</button></div>
      <output data-status aria-live="polite"></output><input data-manual readonly hidden aria-label="URL">
    </section></div>
    <section class="fuel-bench"><h2 id="fuel-log" tabindex="-1">${c.log}</h2><p>${c.logHint}</p>
      <form data-log><div class="fuel-grid">
        <label>${c.model}<select name="machine"><option value="">${c.other}</option>${machines}</select></label>
        <label>${c.job}<input name="job" maxlength="80" required></label>
        <label>${c.unit}<select name="areaUnit">${["ha","da","acre","亩","反"].map(u=>`<option${u===(tr?"da":"ha")?" selected":""}>${u}</option>`).join("")}</select></label>
        <label>${c.jobArea}<input name="plot" type="number" min="0.0001" max="10000000" step="any" required></label>
        <label>${c.litres}<input name="litres" type="number" min="0.001" max="10000000" step="any" required></label>
      </div><button type="submit">${c.logSave}</button></form>
      <div data-log-output aria-live="polite"></div>
    </section></article>`;
}
