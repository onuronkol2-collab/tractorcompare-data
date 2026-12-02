import content from "./project-content-copy.json";
import type { Locale } from "./locales.ts";
import { localizedPath } from "./locales.ts";
import { t } from "./ui.ts";
import { forumText } from "./forum-i18n.ts";
import { homeDiscoveryText as home } from "./home-discovery-ui.ts";
import { brandDirectoryText } from "./brand-directory-i18n.ts";
import { farmCostText } from "./farm-cost-i18n.ts";
import {farmDecisionText} from "./farm-decision-i18n.ts";
import {farmExtrasText} from "./farm-extras-i18n.ts";
import {editorialHubTranslation} from "./editorial-hub-i18n.ts";
import { discoveryText } from "./site-discovery-copy.ts";
import backup from "./farm-backup-copy.json";
import farmLab from "./field-lab/farm-copy.json";
import {investmentPlanningText} from "./farm-investment-planning-i18n.ts";
import overview from "./farm-overview-copy.json";
import accounts from "./farm-accounts-copy.json";
import machinery from "./machinery-copy.json";
import planner from "./farm-planner-copy.json";
import fieldLog from "./field-log-copy.json";
import lab from "./field-lab/copy.json";
import fuel from "./fuel-decision/copy.json";
import knowledge from "./knowledge-path-copy.json";
import atlas from "./catalog-atlas-copy.json";
import request from "./farm-request-copy.json";
import estimates from "./farm-estimates-copy.json";
import prices from "./price-observation-copy.json";
import ownership from "./ownership-alternatives-copy.json";
import budget from "./partial-budget-copy-v157.json";

import { ESTIMATE_TOOLS } from "./farm-estimates.mjs";
import { farmWorkedExample } from "./farm-worked-example.ts";
import equipment from "./equipment-reference-copy.json";
import purchase from "./decision-workbench-copy.json";
import quote from "./purchase-quote-copy.json";
import buyer from "./purchase-journey-copy.json";
import sourceNetwork from "./source-network-copy.json";
import references from "./test-reference-copy.json";
import citation from "./model-citation-copy.json";

export function siteDestinations(lang: Locale) {
  const copy = discoveryText(lang);
  const decisions = farmDecisionText(lang);
  const extras = farmExtrasText(lang);
  const editorial = editorialHubTranslation(lang);
  const field = "/field-lab/";
  const articles = "/articles/";
  const costs = "/guides/farm-cost-calculator/";
  const link = (path: string, label: string, terms = "") => ({href: localizedPath(lang, path), label, terms});
  const edition = lang === "tr" ? "tr" : "en";
  const document = (path: string, label: string) => ({
    href: localizedPath(edition, path), label: label + (edition === lang ? "" : " (EN)"), terms: ""
  });
  return [
    {id: "models", label: copy.models, links: [
      link("/tractors/", t(lang, "navCatalog"), home(lang,"catalogCardBody")),
      link("/brands/", brandDirectoryText(lang)[0]),
      link("/compare/", home(lang,"taskCompare"), home(lang,"compareCardBody")),
      link("/farm-advisor/", home(lang,"taskWork"), home(lang,"advisorCardBody")),
      link("/guides/choosing-a-tractor/", t(lang,"guideLink")),
      link("/guides/choosing-a-tractor/#guide-buyer-journey",buyer[lang].heading,buyer[lang].intro),
      link(articles+"#catalog-atlas", atlas[lang][0], atlas[lang][1]),
      link(articles+"#atlas-brands",content[lang].atlasBrandTitle,content[lang].atlasBrandNote),
      link(field+"#passport", lab[lang].passport, lab[lang].pIntro)
    ]},
    {id: "work", label: copy.work, links: [
      link(costs+"#farm-cost-form", farmCostText(lang).nav, copy.diesel),
      link("/fuel-decision/", fuel[lang].title, fuel[lang].intro),
      link(field, lab[lang].title),
      link(field+"#farm", farmLab[lang].make),
      link(field+"#farm-overview", overview[lang][0], overview[lang][1]),
      link(field+"#farm-calendar", overview[lang][11]),
      link(field+"#field-log", fieldLog[lang][0], fieldLog[lang][1]+" "+content[lang].monthlyFieldTitle),
      link(field+"#machinery", machinery[lang][0], copy.service),
      link(field+"#machine-context",content[lang].machineWorkTitle,content[lang].machineWorkNote),
      link(field+"#farm-planner", planner[lang][0], planner[lang][1]),
      link(field+"#farm-accounts", accounts[lang][0], accounts[lang][1]),
      link(field+"#farm-backup", backup[lang][0]),
      link(costs+"#farm-ownership-plan", investmentPlanningText(lang).ownership),
      link(costs+"#farm-field-plan", investmentPlanningText(lang).fleet),
      link(costs+"#farm-scenarios", extras.scenario),
      link(costs+"#farm-service", extras.service, copy.service),
      link(costs+"#farm-finance", decisions.finance),
      link(costs+"#farm-units", decisions.units),
      link(costs+"#farm-equipment", decisions.equipment),
      link(costs+"#equipment-reference", equipment[lang][0]),
      link(costs+"#field-capacity-reference", farmWorkedExample[lang][0]),
      link(costs+"#purchase-review", purchase[lang][0]),
      link(costs+"#purchase-quote-comparison",quote[lang].title,quote[lang].intro),
      link(costs+"#farm-used", decisions.used),
      link(costs+"#farm-journal", decisions.journal),
      link(costs+"#farm-estimates", estimates[lang][0]),
      ...Object.entries(ESTIMATE_TOOLS).map(([kind, tool]) =>
        link(costs+"#estimate-"+kind, estimates[lang][tool.title])),
      link(costs+"#price-observations", prices[lang][0]),
      link(costs+"#farm-partial-budget", budget[lang][0]),
      link(costs+"#farm-ownership-alternatives", ownership[lang][0]),
      link(articles+"#farm-request", request[lang].title)
    ]},
    {id: "learn", label: copy.learn, links: [
      link(articles, editorial?.heading ?? (lang==="tr"?"Makaleler ve teknik rehberler":"Articles and technical guides"), t(lang,"navResources")),
      link(articles+"#incelemeler", t(lang,"reviewedModelAnalysis")),
      link(articles+"#knowledge-path", knowledge[lang].title, knowledge[lang].intro+" "+content[lang].answerCountNote),
      link(articles+"#learning-path", knowledge[lang].learn),
      link(articles+"#technical-source-network", sourceNetwork[lang][0]),
      link(articles+"#service-notes", sourceNetwork[lang][10], copy.service),
      link(articles+"#test-references", references[lang].title),
      link(articles+"#model-citation-heading", citation[lang][0]),
      link("/forum/", forumText(lang,"name"), forumText(lang,"intro")),
      document("/guides/tractor-technical-terms/", t(lang,"navTechnicalTerms")),
      document("/methodology/", t(lang,"methodologyLink"))
    ]}
  ];
}
