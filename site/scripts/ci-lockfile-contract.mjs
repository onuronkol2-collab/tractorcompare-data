// Pure preflight: no package install, network or credential access.
const fail = message => { throw new Error('[TractorVS BUILD CONTRACT] '+message); };
const own = (obj, name) => Object.hasOwn(obj || {}, name);
const sameKeys = (a,b) => Object.keys(a||{}).sort().join('\n') === Object.keys(b||{}).sort().join('\n');
export function verifyDependencyContract({sitePkg,repoLock,siteLock}) {
  for (const [label,lock,entry] of [['root',repoLock,'site'],['site',siteLock,'']]) {
    const manifest=lock?.packages?.[entry];
    if (!manifest || manifest.name !== sitePkg.name) fail(label+' workspace manifest missing');
    for (const group of ['dependencies','devDependencies']) {
      const declared=sitePkg[group]||{}, locked=manifest[group]||{};
      if (!sameKeys(declared,locked)) fail(label+' '+group+' inventory drift');
      for (const [name,version] of Object.entries(declared)) {
        if (locked[name] !== version) fail(label+' manifest/lock mismatch: '+name);
        if (!/^\d+\.\d+\.\d+$/.test(version)) fail('unreviewed direct dependency pin: '+name);
        const resolved=lock.packages['node_modules/'+name];
        if (entry && own(lock.packages,'site/node_modules/'+name)) fail('nested workspace resolution: '+name);
        if (resolved?.version !== version || typeof resolved.integrity !== 'string' || !resolved.integrity.startsWith('sha512-')) fail(label+' resolution/integrity drift: '+name);
      }
    }
  }
}
export function verifyWorkerRouteContract(root,site) {
  const a=root?.assets?.run_worker_first,b=site?.assets?.run_worker_first;
  for (const [label,routes] of [['root',a],['site',b]]) {
    if (!Array.isArray(routes) || routes.some(x=>typeof x!=='string') || new Set(routes).size!==routes.length) fail(label+' invalid/duplicate Worker route');
    for (const route of ['/language/*','/api/visitor-country','/sitemap.xml','/images/tractors/*']) if(!routes.includes(route)) fail(label+' Worker misses '+route);
    if(routes.some(x=>['/','/*','*'].includes(x))) fail(label+' canonical root must remain static');
  }
  if (JSON.stringify(a)!==JSON.stringify(b)) fail('root/site Worker route parity drift');
}

// Validate registry-origin package records, including platform binaries and nested
// dependencies. This is a structural check, not a substitute for npm ci, which
// verifies actual downloaded tarballs against the recorded SRI.
export function verifyRegistryIntegrity(lock,label="lock"){
 const entries=lock?.packages;
 if(!entries||typeof entries!=="object")fail(label+" missing lock entries");
 for(const [key,pkg] of Object.entries(entries)){
  if(!/(^|\/)node_modules\//.test(key)||pkg.link)continue;
  if(typeof pkg.resolved!=="string"||!pkg.resolved.startsWith("https://registry.npmjs.org/"))fail(label+" unreviewed registry origin: "+key);
  const url=new URL(pkg.resolved);
  if(url.origin!=="https://registry.npmjs.org"||url.username||url.password||url.search||url.hash||!url.pathname.endsWith(".tgz"))fail(label+" invalid tarball URL: "+key);
  const sri=pkg.integrity;
  if(typeof sri!=="string"||!/^sha512-[A-Za-z0-9+/]{85}[AQgw]==$/.test(sri))fail(label+" invalid SHA-512 integrity: "+key);
 }
}
export function verifyWranglerChain(lock,label="lock"){
 const p=lock?.packages||{},get=n=>p["node_modules/"+n];
 const wr=get("wrangler"),mini=get("miniflare"),runtime=get("workerd"),utils=get("@cloudflare/workers-utils");
 if(!wr||!mini||!runtime||!utils)fail(label+" incomplete Wrangler runtime chain");
 if(wr.dependencies?.miniflare!==mini.version||wr.dependencies?.workerd!==runtime.version||wr.dependencies?.["@cloudflare/workers-utils"]!==utils.version||mini.dependencies?.workerd!==runtime.version)fail(label+" Wrangler runtime chain drift");
 const platforms=["darwin-64","darwin-arm64","linux-64","linux-arm64","windows-64"];
 for(const platform of platforms){
  const n="@cloudflare/workerd-"+platform,binary=get(n);
  if(!binary||runtime.optionalDependencies?.[n]!==runtime.version||binary.version!==runtime.version||!binary.optional)fail(label+" Worker platform binary drift: "+n);
 }
}
