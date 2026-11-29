import fs from "node:fs";
import path from "node:path";

const read = (p) => fs.readFileSync(p, "utf8");
const write = (p, s) => fs.writeFileSync(p, s);
const writeJson = (p, value) => write(p, JSON.stringify(value, null, 2) + "\n");

for (const p of ["package.json", "site/package.json"]) {
  const pkg = JSON.parse(read(p));
  pkg.engines = { ...(pkg.engines || {}), node: ">=26.13.1", npm: ">=12.2.3" };
  pkg.packageManager = "npm@12.2.3";
  if (p === "site/package.json") {
    pkg.dependencies = { ...(pkg.dependencies || {}), "@astrojs/sitemap": "3.7.6", astro: "7.4.13" };
    pkg.devDependencies = { ...(pkg.devDependencies || {}), wrangler: "4.169.1" };
  }
  writeJson(p, pkg);
}

for (const p of [".node-version", "site/.node-version"]) write(p, "26.13.1\n");

const contractPath = "site/scripts/verify-cloudflare-build-contract.mjs";
let contract = read(contractPath);
if (!contract.includes('import {execFileSync}')) {
  contract = contract.replace(
    'import {resolve} from "node:path";',
    'import {resolve} from "node:path";\nimport {execFileSync} from "node:child_process";'
  );
}
contract = contract
  .replaceAll("npm@10.9.2", "npm@12.2.3")
  .replaceAll("22.23.4", "26.13.1")
  .replace('["astro","7.4.12"],["wrangler","4.162.0"]',
    '["astro","7.4.13"],["wrangler","4.169.1"],["vite","8.4.0"],["@astrojs/sitemap","3.7.6"]')
  .replace("Pinned npm v10", "Pinned npm v12");
const failMarker = 'const fail=(msg)=>{throw new Error("[TractorVS BUILD CONTRACT] "+msg);};';
if (!contract.includes("const actualNode = process.versions.node;")) {
  contract = contract.replace(failMarker, failMarker +
    '\nconst actualNode = process.versions.node;\n' +
    'const actualNpm = execFileSync("npm", ["--version"], {encoding:"utf8"}).trim();\n' +
    'if (actualNode !== "26.13.1") fail("Node.js runtime version drift: " + actualNode);\n' +
    'if (actualNpm !== "12.2.3") fail("npm runtime version drift: " + actualNpm);');
}
contract = contract.replace(
  'if(pkg.packageManager!=="npm@12.2.3")fail(label+" package manager is not pinned");',
  'if(pkg.packageManager!=="npm@12.2.3")fail(label+" package manager is not pinned");\n' +
  ' if(pkg.engines?.node!==">=26.13.1"||pkg.engines?.npm!==">=12.2.3")fail(label+" runtime engines are not pinned");'
);
if (!contract.includes('["astro","7.4.13"]') ||
    !contract.includes('["wrangler","4.169.1"]') ||
    !contract.includes('["vite","8.4.0"]') ||
    !contract.includes('["@astrojs/sitemap","3.7.6"]')) {
  throw new Error("Cloudflare build contract direct dependency pins were not updated");
}
write(contractPath, contract);

const testPath = "site/tests/ci-lockfile-contract.test.mjs";
write(testPath, read(testPath)
  .replaceAll("7.4.12", "7.4.13")
  .replaceAll("4.162.0", "4.169.1")
  .replace("version='7.4.13'", "version='7.4.14'")
  .replace("dependencies.astro='7.4.13'", "dependencies.astro='7.4.14'"));

for (const p of ["wrangler.jsonc", "site/wrangler.jsonc"]) {
  write(p, read(p).replaceAll('"compatibility_date": "2026-11-15"', '"compatibility_date": "2026-11-29"'));
}

write(".github/dependabot.yml", [
  "# Daily stable dependency updates; every PR remains review- and CI-gated.",
  "version: 2",
  "updates:",
  "  - package-ecosystem: npm",
  "    directory: \"/\"",
  "    schedule:",
  "      interval: daily",
  "      time: \"09:20\"",
  "      timezone: Europe/Istanbul",
  "    open-pull-requests-limit: 5",
  "    groups:",
  "      npm-stable-updates:",
  "        applies-to: version-updates",
  "        update-types: [major, minor, patch]",
  "  - package-ecosystem: github-actions",
  "    directory: \"/\"",
  "    schedule:",
  "      interval: daily",
  "      time: \"09:40\"",
  "      timezone: Europe/Istanbul",
  "    open-pull-requests-limit: 5",
  "    groups:",
  "      actions-stable-updates:",
  "        applies-to: version-updates",
  "        update-types: [major, minor, patch]"
].join("\n") + "\n");

const actionPins = [
  ["actions/checkout", "3d3c42e5aac5ba805825da76410c181273ba90b1", "v7.0.1"],
  ["actions/setup-node", "949feb2413d6458794dcd2491c4babbbce0c15c1", "v7.1.0"],
  ["actions/setup-python", "6d4fd22b20465ccc0f7354476588e8df7c9ca0e0", "v7.1.0"],
  ["actions/cache/restore", "55cc8345863c7cc4c66a329aec7e433d2d1c52a9", "v6.1.0"],
  ["actions/cache/save", "55cc8345863c7cc4c66a329aec7e433d2d1c52a9", "v6.1.0"],
  ["actions/cache", "55cc8345863c7cc4c66a329aec7e433d2d1c52a9", "v6.1.0"],
  ["actions/upload-artifact", "cf430e030ddbb5b0abf93d22962f4752f3646cd9", "v7.0.2"],
  ["actions/download-artifact", "9000827ccba6bdab643e8b6fd33ac0654aef8333", "v8.0.2"],
  ["denoland/setup-deno", "22d081ff2d3a40755e97629de92e3bcbfa7cf2ed", "v2.0.5"]
];

function replacePinnedRefs(line) {
  const m = line.match(/^(\s*(?:-\s*)?uses:\s*)(\S+)(.*)$/);
  if (!m) return line;
  for (const [action, sha, version] of actionPins) {
    if (m[2].startsWith(action + "@")) return m[1] + action + "@" + sha + " # " + version;
  }
  return line;
}

function replaceRuntimeAndToolPins(line) {
  return line
    .replace(/(node-version:\s*)(["']?)(?:22\.23\.4|22)\2/, '$1"26.13.1"')
    .replace(/(python-version:\s*)(["']?)(?:3\.11|3\.12)(?:\.\d+)?\2/, '$1"3.15.2"')
    .replace(/(deno-version:\s*)v2\.x\b/, '$1"2.9.8"')
    .replace(/Pillow==(?:11\.3\.0|12\.3\.0)/g, "Pillow==13.0.0")
    .replace(/torch==2\.8\.0/g, "torch==2.15.0")
    .replace(/transformers==4\.56\.1/g, "transformers==5.24.1")
    .replace(/sentencepiece==0\.2\.1/g, "sentencepiece==0.2.3")
    .replace(/@axe-core\/playwright@4\.14\.0/g, "@axe-core/playwright@4.14.1")
    .replace(/lighthouse@12\.8\.2/g, "lighthouse@13.6.0");
}

function stepIndent(line) {
  const n = (line.match(/^\s*/) || [""])[0].length;
  return line.trimStart().startsWith("- ") ? n : Math.max(0, n - 2);
}

function blockEnd(lines, start, indent) {
  let end = start + 1;
  for (; end < lines.length; end++) {
    const line = lines[end];
    if (!line.trim()) continue;
    const n = (line.match(/^\s*/) || [""])[0].length;
    if (n === indent && line.trimStart().startsWith("- ")) break;
    if (n < indent) break;
  }
  return end;
}

function injectAfterAction(lines, matcher, extraFactory, cacheFalse) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!matcher.test(lines[i])) {
      out.push(lines[i]);
      continue;
    }
    const indent = stepIndent(lines[i]);
    const end = blockEnd(lines, i, indent);
    const block = lines.slice(i, end);
    const already = block.some(x => x.includes("Install pinned npm 12.2.3")) ||
      (lines[end] || "").includes("Install pinned npm 12.2.3");
    if (cacheFalse && !block.some(x => /package-manager-cache:/.test(x))) {
      const at = block.findIndex(x => /^\s*node-version:/.test(x));
      if (at >= 0) block.splice(at + 1, 0, (block[at].match(/^\s*/) || [""])[0] + "package-manager-cache: false");
    }
    out.push(...block);
    if (!already) out.push(...extraFactory(indent));
    i = end - 1;
  }
  return out;
}

const workflowDir = ".github/workflows";
for (const name of fs.readdirSync(workflowDir).filter(x => /\.ya?ml$/i.test(x))) {
  if (name === "dependency-refresh-bootstrap.yml") continue;
  const p = path.join(workflowDir, name);
  let lines = read(p).split(/\r?\n/).map(x => replaceRuntimeAndToolPins(replacePinnedRefs(x)));
  const text = lines.join("\n");
  const hasNpm = /\b(?:npm\s+(?:ci|install|run|exec)|npx\s)/.test(text);
  if (hasNpm) {
    if (lines.some(x => /uses:\s*actions\/setup-node@/.test(x))) {
      lines = injectAfterAction(
        lines,
        /uses:\s*actions\/setup-node@/,
        indent => {
          const pad = " ".repeat(indent);
          return [pad + "- name: Install pinned npm 12.2.3", pad + "  run: npm install --global npm@12.2.3"];
        },
        true
      );
    } else {
      lines = injectAfterAction(
        lines,
        /uses:\s*actions\/checkout@/,
        indent => {
          const pad = " ".repeat(indent);
          return [
            pad + "- name: Set up Node.js 26.13.1",
            pad + "  uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0",
            pad + "  with:",
            pad + "    node-version: \"26.13.1\"",
            pad + "    package-manager-cache: false",
            pad + "- name: Install pinned npm 12.2.3",
            pad + "  run: npm install --global npm@12.2.3"
          ];
        },
        false
      );
    }
  }
  write(p, lines.join("\n"));
}

const m2mPath = ".github/workflows/tractorvs-local-m2m100.yml";
let m2m = read(m2mPath);
if (!m2m.includes("  dependency-smoke:")) {
  m2m += [
    "",
    "  dependency-smoke:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 25",
    "    steps:",
    "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1",
    "      - uses: actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0",
    "        with:",
    "          python-version: \"3.15.2\"",
    "      - name: Install current CPU M2M100 dependencies",
    "        run: |",
    "          python -m pip install --disable-pip-version-check torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu",
    "          python -m pip install --disable-pip-version-check transformers==5.24.1 sentencepiece==0.2.3",
    "      - name: Verify current M2M100 API compatibility",
    "        run: |",
    "          python - <<'PY'",
    "          import torch, transformers, sentencepiece",
    "          from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer",
    "          assert torch.__version__.startswith(\"2.15.0\"), torch.__version__",
    "          assert transformers.__version__ == \"5.24.1\", transformers.__version__",
    "          assert sentencepiece.__version__ == \"0.2.3\", sentencepiece.__version__",
    "          assert M2M100ForConditionalGeneration and M2M100Tokenizer",
    "          print(\"Latest compatible CPU M2M100 stack:\", torch.__version__, transformers.__version__, sentencepiece.__version__)",
    "          PY"
  ].join("\n") + "\n";
}
write(m2mPath, m2m);

const edgeWorkflow = [
  "name: Supabase Edge Functions typecheck",
  "",
  "on:",
  "  pull_request:",
  "    paths:",
  "      - \"supabase/functions/tractor-ai-research/**\"",
  "      - \"supabase/functions/tractor-oem-free-collector/**\"",
  "      - \".github/workflows/supabase-edge-functions-typecheck.yml\"",
  "  push:",
  "    branches: [main]",
  "    paths:",
  "      - \"supabase/functions/tractor-ai-research/**\"",
  "      - \"supabase/functions/tractor-oem-free-collector/**\"",
  "      - \".github/workflows/supabase-edge-functions-typecheck.yml\"",
  "permissions:",
  "  contents: read",
  "jobs:",
  "  typecheck:",
  "    runs-on: ubuntu-24.04",
  "    timeout-minutes: 20",
  "    steps:",
  "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1",
  "      - uses: denoland/setup-deno@22d081ff2d3a40755e97629de92e3bcbfa7cf2ed # v2.0.5",
  "        with:",
  "          deno-version: \"2.9.8\"",
  "      - name: Type-check tractor AI research function",
  "        run: deno check --no-config supabase/functions/tractor-ai-research/index.ts",
  "      - name: Type-check official OEM collector function",
  "        run: deno check --no-config supabase/functions/tractor-oem-free-collector/index.ts",
  ""
].join("\n");
write(".github/workflows/supabase-edge-functions-typecheck.yml", edgeWorkflow);

for (const p of [
  "supabase/functions/tractor-oem-free-collector/index.ts",
  "supabase/functions/tractor-ai-research/index.ts"
]) {
  write(p, read(p).replace(/npm:@supabase\/supabase-js@2(?![.\\d])/g, "npm:@supabase/supabase-js@2.119.2"));
}

const siteBuildPath = ".github/workflows/site-build.yml";
let siteBuild = read(siteBuildPath);
const siteBuildLines = siteBuild.split(/\r?\n/);
const refreshJobStart = siteBuildLines.findIndex(line => /^  refresh-dependencies:\s*$/.test(line));
if (refreshJobStart >= 0) {
  let refreshJobEnd = refreshJobStart + 1;
  while (refreshJobEnd < siteBuildLines.length &&
         !/^  [A-Za-z0-9_-]+:\s*$/.test(siteBuildLines[refreshJobEnd])) {
    refreshJobEnd++;
  }
  siteBuildLines.splice(refreshJobStart, refreshJobEnd - refreshJobStart);
  write(siteBuildPath, siteBuildLines.join("\n").replace(/\n+$/, "") + "\n");
}
fs.rmSync(".github/workflows/dependency-refresh-bootstrap.yml", {force:true});
fs.rmSync("scripts/refresh-dependencies.mjs", {force:true});
