// Shared inert-browser catalogue fixture. Never change generated files or
// call Supabase to manufacture published records. Existing real catalogue
// markup, when present, is retained. The actual built client script runs.
const fixture=`<section class="catalog-section"><div class="container"><label for="tractor-search">Find tractor</label><input id="tractor-search" type="search" maxlength="100"><span id="catalog-visible-count" data-count-template="{visible}/{total}" role="status"></span><button id="catalog-search-clear" hidden>Clear</button><div id="catalog-facet-panel" hidden><button id="catalog-reset-facets">Reset</button><select id="catalog-facet-brand"><option value="">All</option><option>QA Brand</option></select><select id="catalog-facet-power"><option value="">All</option><option value="up50">50</option></select><select id="catalog-facet-year"><option value="">All</option><option value="recent">2020</option></select><select id="catalog-facet-market"><option value="">All</option><option value="TR">TR</option></select><select id="catalog-facet-sort"><option value="brand">Default</option><option value="powerAsc">Power</option></select></div><div id="tractor-card-grid"><article class="tractor-card" data-search="qa brand alpha" data-brand="QA Brand" data-power="40" data-year="2020" data-name="QA Alpha"><a class="tractor-card-main" href="/tr/tractors/">QA Alpha</a></article><article class="tractor-card" data-search="qa brand beta" data-brand="QA Brand" data-power="70" data-year="2019" data-name="QA Beta"><a class="tractor-card-main" href="/tr/tractors/">QA Beta</a></article></div><p id="catalog-no-results" role="status" hidden>No results</p><button type="button" class="catalog-empty-reset" id="catalog-empty-reset" hidden>Reset filters</button></div></section>`;

export async function installCatalogueFixture(page){
 await page.route(url=>url.origin==="http://127.0.0.1:4173"&&url.pathname==="/tr/tractors/",async route=>{
  const response=await route.fetch();
  if(!response.ok())throw Error("Catalogue fixture requires a successful local HTML response");
  let html=await response.text();
  if(!html.includes('id="tractor-search"')){
   if(!html.includes("</body>"))throw Error("Missing catalogue HTML body");
   html=html.replace("</body>",fixture+"</body>");
  }
  await route.fulfill({response,body:html});
 });
}
