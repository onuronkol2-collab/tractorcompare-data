import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {parseProductionSitemapInventory} from './production-sitemap-inventory.mjs';
import {observeContextualPage,contextualDiscoveryReport} from './contextual-discovery-v87.mjs';
// Explicit TEST phase only; accepts already built dist, never builds or fetches.
const dist=process.argv[2];if(!dist||process.argv.length!==3)throw Error('Usage: node scripts/report-contextual-discovery-v87.mjs <dist>');
const origin='https://tractorvs.com';
const children=new Map(readdirSync(dist).filter(n=>/^(?:sitemap-\d+|forum-sitemap|image-sitemap)\.xml$/.test(n)).map(n=>[origin+'/'+n,readFileSync(join(dist,n),'utf8')]));
const {pages}=parseProductionSitemapInventory({indexXml:readFileSync(join(dist,'sitemap-index.xml'),'utf8'),children});
const observed=new Map();
for(const url of pages){const path=new URL(url).pathname;
 if(!/^\/(?:[a-zA-Z0-9._~-]+\/)*$/.test(path)||path.split('/').some(s=>s==='.'||s==='..'))throw Error('Unsupported canonical route');
 try{observed.set(url,observeContextualPage(readFileSync(join(dist,path.slice(1),'index.html'),'utf8'),url,pages));}
 catch(error){observed.set(url,{complete:false,allTargets:[],mainTargets:[],reason:String(error?.code??'read-or-parse-failed')});}
}
console.log(JSON.stringify(contextualDiscoveryReport(pages,observed),null,2));
