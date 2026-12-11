import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { exportDemos } from "./export-docs-demos.mjs";
import { exportStackblitz } from "./export-stackblitz.mjs";
import { prepareDndArchive } from "./prepare-dnd.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function run (command, args, environment = process.env) {
  const result = spawnSync(command, args, { cwd: root, env: environment, stdio: "inherit" });
  assert.equal(result.status, 0, `${command} failed (${result.signal || result.status})`);
}

export function buildDocumentation ({ manifestPath, dev = false, base = "/vuetable-next/" } = {}) {
  assert.match(base, /^\/(?:[A-Za-z0-9_-]+\/)*$/, "Use an absolute trailing-slash documentation base");
  assert.ok(existsSync(join(root, "website/node_modules/vitepress/package.json")), "Install site tooling first: npm --prefix website install --package-lock=false");
  const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
  let temporary;
  try {
    temporary = realpathSync(mkdtempSync(join(tmpdir(), "vuetable-docs-build-")));
    run("npm", ["pack", "--pack-destination", temporary]);
    const archives = readdirSync(temporary).filter(filename => filename.endsWith(".tgz"));
    assert.equal(archives.length, 1, "Expected one freshly packed library");
    const archivePath = join(temporary, archives[0]);
    const addonArchivePath = prepareDndArchive(temporary);
    if (!manifestPath) {
      manifestPath = join(temporary, "consumers.json");
      run(process.execPath, ["scripts/verify-consumers.mjs", archivePath, addonArchivePath], {
        ...process.env,
        VUETABLE_DEMO_MANIFEST: manifestPath,
        VUETABLE_ROOT_ONLY: "0"
      });
    } else {
      console.log("Reusing an explicit consumer manifest for local documentation work; this does not prove release-source freshness.");
    }
    const exported = exportDemos({
      manifestPath: resolve(manifestPath),
      outDir: join(root, "website/.generated/public/examples"),
      base,
      expectedPackageVersion: version
    });
    console.log(`Prepared ${exported.pages.length} packed-library example pages.`);
    const sandboxes = exportStackblitz({ archivePath, addonArchivePath, expectedPackageVersion: version });
    console.log(`Prepared standalone StackBlitz snapshots for vuetable-next ${sandboxes.packageVersion}.`);
  } finally {
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
  const environment = { ...process.env, DOCS_BASE_PATH: base };
  run("npm", ["--prefix", "website", "run", dev ? "dev" : "build", ...(dev ? ["--", "--port", "8000", "--strictPort"] : [])], environment);
  if (!dev) {
    writeFileSync(join(root, "website/.vitepress/dist/.nojekyll"), "");
    run(process.execPath, ["scripts/verify-docs-site.mjs"], environment);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.ok(process.argv.slice(2).every(argument => argument === "--dev"), "Supported option: --dev");
  buildDocumentation({ manifestPath: process.env.VUETABLE_DOCS_MANIFEST, dev: process.argv.includes("--dev"), base: process.env.DOCS_BASE_PATH || "/vuetable-next/" });
}
