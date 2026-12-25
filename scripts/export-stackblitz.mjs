import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import semver from "semver";
import { catalog } from "../website/.vitepress/theme/example-catalog.mjs";
import { designSystemCss } from "./design-system.mjs";
import { verifyPackageArchive } from "./package-archive.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const versions = { "vue-2.6": "2.6.14", "vue-2.7": "2.7.16", "vue-3": "3.5.46" };
const examples = Object.fromEntries(catalog.map(example => [example.slug, {
  title: example.title.en,
  vue3Only: Boolean(example.vue3Only)
}]));

export function selectExample (runtime, query, choices = examples) {
  if (!["vue-2.6", "vue-2.7", "vue-3"].includes(runtime)) throw new RangeError("Unknown runtime");
  const slug = query.get("example") || "basic";
  if (!Object.hasOwn(choices, slug)) throw new RangeError("Unknown example");
  const example = choices[slug];
  if (example.vue3Only && runtime !== "vue-3") throw new RangeError("Example not available for this runtime");
  const params = new URLSearchParams({ embed: "docs", example: slug, theme: query.get("theme") === "dark" ? "dark" : "light", lang: query.get("lang") === "ru" ? "ru" : "en" });
  if (slug === "sorting" && query.get("sort-reset") === "1") params.set("sort-reset", "1");
  return { slug, openFile: "App.vue", url: `example.html?${params}` };
}

function safePath (path) {
  assert.ok(typeof path === "string" && path.length && !path.includes("\0") && !path.split(/[\\/]/).includes(".."), "Invalid path");
  const absolute = resolve(path);
  for (let current = absolute; ; current = dirname(current)) {
    if (existsSync(current) && !["/tmp", "/var"].includes(current)) assert.ok(!lstatSync(current).isSymbolicLink(), "Symlink paths are not supported");
    if (dirname(current) === current) break;
  }
  return absolute;
}

function archiveFiles (archivePath) {
  const archive = readFileSync(safePath(archivePath));
  const tar = gunzipSync(archive, { maxOutputLength: 64 * 1024 * 1024 });
  const files = Object.create(null);
  const text = buffer => buffer.toString("utf8").split("\0")[0];
  let pendingPath;
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(value => value === 0)) break;
    const expected = Number.parseInt(text(header.subarray(148, 156)).trim(), 8);
    const checksum = header.reduce((sum, value, index) => sum + (index >= 148 && index < 156 ? 32 : value), 0);
    assert.equal(checksum, expected, "Invalid tar checksum");
    const size = Number.parseInt(text(header.subarray(124, 136)).trim(), 8);
    assert.ok(Number.isSafeInteger(size) && size >= 0 && offset + 512 + size <= tar.length, "Invalid tar size");
    const content = tar.subarray(offset + 512, offset + 512 + size);
    const prefix = text(header.subarray(345, 500));
    const path = pendingPath || `${prefix ? `${prefix}/` : ""}${text(header.subarray(0, 100))}`;
    const type = text(header.subarray(156, 157));
    offset += 512 + Math.ceil(size / 512) * 512;
    pendingPath = undefined;
    if (type === "x") {
      const extended = text(content);
      pendingPath = /(?:^|\n)\d+ path=([^\n]+)\n/.exec(extended)?.[1];
      continue;
    }
    assert.ok(path.startsWith("package/") && !path.includes("\\") && !path.split("/").includes(".."), "Unsafe archive path");
    if (type === "5") continue;
    assert.ok(type === "0" || type === "", "Archive must contain only regular text files");
    const filename = path.slice("package/".length);
    assert.ok(/^(?:package\.json|README(?:\.md)?|LICENSE(?:\.md)?|CHANGELOG\.md|(?:style\.css|vue2\.js|vue3\.js|dnd\.js)|vue[23]\/table\.js|dist\/[A-Za-z0-9_./-]+\.(?:js|cjs|ts|css))$/i.test(filename), `Unowned archive file: ${filename}`);
    assert.ok(!Object.hasOwn(files, filename), `Duplicate archive file: ${filename}`);
    const body = new TextDecoder("utf-8", { fatal: true }).decode(content);
    assert.ok(!body.includes("\0"), "Archive contains a binary file");
    files[filename] = body;
  }
  return files;
}

function materialize (directory, files) {
  for (const [filename, body] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, filename)), { recursive: true });
    writeFileSync(join(directory, filename), body, { flag: "wx" });
  }
}

function redirectPage (url) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Vuetable example</title><script>location.replace(${JSON.stringify(url).replaceAll("<", "\\u003c")});</script></html>`;
}

function baseFiles (runtime, packedFiles, temporary, addonFiles) {
  const dependencies = { "vuetable-next": "file:./vuetable-next", vue: versions[runtime], "vue-demi": "0.14.10", "esbuild-wasm": "0.21.5", "@vue/compiler-sfc": "3.5.46" };
  if (addonFiles) Object.assign(dependencies, { "vuetable-dnd": "file:./vuetable-dnd", sortablejs: "1.15.7" });
  if (runtime !== "vue-3") Object.assign(dependencies, { "@vue/component-compiler-utils": "3.3.0", "vue-template-compiler": versions[runtime] });
  if (runtime === "vue-2.6") dependencies["@vue/composition-api"] = "1.7.2";
  const files = {
    "package.json": JSON.stringify({ name: `vuetable-snapshot-${runtime}`, version: "1.0.0", private: true, type: "module", scripts: { start: "node build.mjs --watch", build: "node build.mjs" }, dependencies }, null, 2),
    ".npmrc": "legacy-peer-deps=true\ninstall-links=true\n",
    ".stackblitzrc": JSON.stringify({ startCommand: "npm start" }),
    "build.mjs": readFileSync(join(root, "scripts/stackblitz/build.mjs"), "utf8"),
    "sfc-plugin.mjs": readFileSync(join(root, "scripts/stackblitz/sfc-plugin.mjs"), "utf8"),
    "demo.css": `${designSystemCss()}\n\n${readFileSync(join(root, "scripts/stackblitz/demo.css"), "utf8")}`,
    "server.mjs": readFileSync(join(root, "scripts/stackblitz/server.mjs"), "utf8"),
    "README.md": readFileSync(join(root, "scripts/stackblitz/README.md"), "utf8")
  };
  for (const [filename, body] of Object.entries(packedFiles)) files[`vuetable-next/${filename}`] = body;
  for (const [filename, body] of Object.entries(addonFiles || {})) files[`vuetable-dnd/${filename}`] = body;
  const directory = join(temporary, runtime);
  materialize(directory, files);
  execFileSync("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"], { cwd: directory, stdio: "pipe", timeout: 180000 });
  files["package-lock.json"] = readFileSync(join(directory, "package-lock.json"), "utf8");
  const lock = JSON.parse(files["package-lock.json"]);
  assert.equal(lock.packages["node_modules/vuetable-next"].version, JSON.parse(packedFiles["package.json"]).version, "Lockfile must contain the packed version");
  assert.equal(lock.packages["node_modules/vuetable-next"].resolved, "file:vuetable-next", "Lockfile must use the included library");
  if (addonFiles) {
    assert.equal(lock.packages["node_modules/vuetable-dnd"].version, JSON.parse(addonFiles["package.json"]).version, "Lockfile must contain the packed addon version");
    assert.equal(lock.packages["node_modules/vuetable-dnd"].resolved, "file:vuetable-dnd", "Lockfile must use the included addon");
  }
  return files;
}

function projectFiles (runtime, slug, example) {
  const directory = join(root, "scripts/stackblitz/examples", runtime === "vue-3" ? "vue3" : "vue2", slug);
  const files = {};
  function copySources (folder, prefix = "") {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      assert.ok(!entry.isSymbolicLink(), "Example symlinks are not supported");
      const filename = prefix + entry.name;
      if (entry.isDirectory()) copySources(join(folder, entry.name), filename + "/");
      else if (/\.(vue|js|css)$/.test(entry.name)) {
        const source = readFileSync(join(folder, entry.name), "utf8");
        files[filename] = runtime === "vue-2.7"
          ? source.replaceAll('from "@vue/composition-api"', 'from "vue"').replaceAll("from '@vue/composition-api'", "from 'vue'")
          : source;
      }
    }
  }
  copySources(directory);
  assert.ok(files["App.vue"], "Example must contain App.vue: " + slug);
  assert.ok(!Object.keys(files).some(filename => ["main.js", "demo.css"].includes(filename)), "Reserved example filename");
  let main = readFileSync(join(root, "scripts/stackblitz", runtime === "vue-3" ? "main-vue3.js" : "main-vue2.js"), "utf8");
  if (runtime === "vue-2.7") main = main.replace('import CompositionApi from "@vue/composition-api";\n', "").replace("Vue.use(CompositionApi);\n", "");
  return {
    ...files,
    "main.js": main,
    "index.html": redirectPage(selectExample(runtime, new URLSearchParams({ example: slug })).url),
    "example.html": readFileSync(join(root, "scripts/stackblitz/index.html"), "utf8").replace("{{TITLE}}", example.title)
  };
}

function launchProject (runtime, slug, choices, select) {
  async function launch () {
    const status = document.getElementById("status");
    try {
      const query = new URLSearchParams(location.search);
      query.set("example", slug);
      const selected = select(runtime, query, choices);
      const responses = await Promise.all([fetch("../base.json"), fetch("./project.json")]);
      if (responses.some(response => !response.ok)) throw new Error("Unable to load the saved project");
      const [base, project] = await Promise.all(responses.map(response => response.json()));
      const files = { ...base, ...project };
      files["index.html"] = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Vuetable example</title><script>location.replace(${JSON.stringify(selected.url).replaceAll("<", "\\u003c")});</` + "script></html>";
      const form = document.createElement("form");
      form.method = "post";
      form.action = `https://stackblitz.com/run?file=${encodeURIComponent(selected.openFile)}`;
      const title = slug === "sorting" ? `Sorting (${query.get("sort-reset") === "1" ? "asc/desc/reset" : "asc/desc"})` : choices[slug].title;
      const fields = { "project[template]": "node", "project[title]": `Vuetable Next · ${runtime} · ${title}`, "project[description]": "Independent saved copy containing one example and the packed library", ...Object.fromEntries(Object.entries(files).map(([path, body]) => [`project[files][${path}]`, body])) };
      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.append(input);
      }
      document.body.append(form);
      status.textContent = "Opening the editable snapshot in StackBlitz…";
      form.submit();
    } catch (error) {
      status.textContent = error.message;
    }
  }
  launch();
}

function checkOutput (directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    assert.ok(entry.isDirectory() && Object.hasOwn(versions, entry.name), `Unowned output: ${entry.name}`);
    for (const file of readdirSync(join(directory, entry.name), { withFileTypes: true })) {
      if (file.isFile() && ["base.json", "index.html", "project.json"].includes(file.name)) continue;
      assert.ok(file.isDirectory() && Object.hasOwn(examples, file.name) && (!examples[file.name].vue3Only || entry.name === "vue-3"), `Unowned output: ${entry.name}/${file.name}`);
      for (const child of readdirSync(join(directory, entry.name, file.name), { withFileTypes: true })) {
        assert.ok(child.isFile() && ["index.html", "project.json"].includes(child.name), `Unowned output: ${entry.name}/${file.name}/${child.name}`);
      }
    }
  }
}

export function exportStackblitz ({ archivePath, addonArchivePath, outDir = join(root, "website/.generated/public/sandboxes"), expectedPackageVersion } = {}) {
  assert.ok(typeof archivePath === "string" && archivePath.length, "archivePath is mandatory; supply a fresh npm pack archive explicitly");
  assert.ok(typeof expectedPackageVersion === "string" && expectedPackageVersion.length, "expectedPackageVersion is mandatory");
  assert.equal(expectedPackageVersion, JSON.parse(readFileSync(join(root, "package.json"))).version, "Expected version must match the root package version");
  const destination = safePath(outDir);
  const relativeRoot = relative(destination, root);
  assert.ok(relativeRoot.startsWith(`..${sep}`) || relativeRoot === "..", "Output must not replace the repository or its ancestors");
  checkOutput(destination);
  const packedFiles = archiveFiles(archivePath);
  const manifest = JSON.parse(packedFiles["package.json"]);
  assert.equal(manifest.name, "vuetable-next", "Unexpected package name");
  assert.equal(manifest.version, expectedPackageVersion, "Packed library version does not match expected version");
  assert.ok(addonArchivePath || !examples["drag-and-drop"], "addonArchivePath is required for DnD examples; supply a fresh vuetable-dnd archive");
  const addonFiles = addonArchivePath ? archiveFiles(addonArchivePath) : undefined;
  const addonManifest = addonFiles && JSON.parse(addonFiles["package.json"]);
  if (addonManifest) {
    assert.equal(addonManifest.name, "vuetable-dnd", "Unexpected addon package name");
    assert.ok(semver.valid(addonManifest.version), "Invalid addon package version");
    const corePeer = addonManifest.peerDependencies?.["vuetable-next"];
    assert.ok(typeof corePeer === "string" && semver.validRange(corePeer) && semver.satisfies(manifest.version, corePeer), "Addon core peer must accept the packed core version");
    for (const entry of [".", "./vue2", "./vue3"]) {
      assert.ok(addonManifest.exports?.[entry], `Missing addon ${entry} export`);
      for (const condition of ["types", "import", "require"]) {
        assert.equal(typeof addonManifest.exports[entry][condition], "string", `Addon ${entry} needs ${condition}`);
      }
    }
  }
  const temporary = mkdtempSync(join(tmpdir(), "vuetable-stackblitz-"));
  let staging;
  let backup;
  let installed = false;
  try {
    const packed = join(temporary, "packed");
    materialize(packed, packedFiles);
    verifyPackageArchive(packed, manifest, Object.keys(packedFiles));
    if (addonFiles) {
      const addon = join(temporary, "addon");
      materialize(addon, addonFiles);
      verifyPackageArchive(addon, addonManifest, Object.keys(addonFiles));
    }
    const output = {};
    for (const runtime of Object.keys(versions)) {
      output[`${runtime}/base.json`] = JSON.stringify(baseFiles(runtime, packedFiles, temporary, addonFiles));
      for (const [slug, example] of Object.entries(examples)) {
        if (example.vue3Only && runtime !== "vue-3") continue;
        output[`${runtime}/${slug}/project.json`] = JSON.stringify(projectFiles(runtime, slug, example));
        output[`${runtime}/${slug}/index.html`] = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Open Vuetable in StackBlitz</title><body><p id="status" role="status">Preparing the saved example…</p><script>(${launchProject.toString()})(${JSON.stringify(runtime)},${JSON.stringify(slug)},${JSON.stringify({ [slug]: example })},${selectExample.toString()});</script></body></html>`;
      }
    }
    mkdirSync(dirname(destination), { recursive: true });
    staging = mkdtempSync(join(dirname(destination), ".sandboxes-stage-"));
    materialize(staging, output);
    checkOutput(destination);
    if (existsSync(destination)) {
      backup = mkdtempSync(join(dirname(destination), ".sandboxes-backup-"));
      renameSync(destination, join(backup, "previous"));
    }
    try { renameSync(staging, destination); } catch (error) {
      if (backup) renameSync(join(backup, "previous"), destination);
      throw error;
    }
    installed = true;
    return { packageVersion: manifest.version, files: Object.keys(output) };
  } finally {
    rmSync(temporary, { recursive: true, force: true });
    if (staging && existsSync(staging)) rmSync(staging, { recursive: true, force: true });
    if (backup && (installed || !readdirSync(backup).length)) rmSync(backup, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = {};
    const flags = { "--archive": "archivePath", "--addon-archive": "addonArchivePath", "--out-dir": "outDir", "--expected-package-version": "expectedPackageVersion" };
    const args = process.argv.slice(2);
    for (let index = 0; index < args.length; index += 2) {
      const key = flags[args[index]];
      assert.ok(key && !(key in options) && args[index + 1] && !args[index + 1].startsWith("--"), "Use --archive <path>, --addon-archive <path>, --out-dir <path>, --expected-package-version <version>");
      options[key] = args[index + 1];
    }
    console.log(JSON.stringify(exportStackblitz(options)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
