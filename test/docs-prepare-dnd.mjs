import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const helper = new URL("../scripts/prepare-dnd.mjs", import.meta.url).href;
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = { name: "vuetable-dnd", version: "1.0.0" };

function fixture (context) {
  const directory = mkdtempSync(join(tmpdir(), "docs-prepare-dnd-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const addonRoot = join(directory, "addon");
  const destination = join(directory, "archives");
  mkdirSync(addonRoot);
  mkdirSync(destination);
  writeFileSync(join(addonRoot, "package.json"), JSON.stringify(manifest));
  return { directory, addonRoot, destination };
}

function runHelper (options, { fake = false, defaults = false, archivePath, output } = {}) {
  const env = { ...process.env, npm_config_cache: join(options.directory, "cache") };
  delete env.VUETABLE_DND_ARCHIVE;
  delete env.VUETABLE_DND_ROOT;
  if (fake) {
    const bin = join(options.directory, "bin");
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "npm"), `#!${process.execPath}
import { writeFileSync } from "node:fs";
import process from "node:process";
writeFileSync(${JSON.stringify(join(options.directory, "invocation.json"))}, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));
process.stdout.write(${JSON.stringify(JSON.stringify(output ?? [{ ...manifest, filename: "addon.tgz" }]))});
`, { mode: 0o755 });
    env.PATH = `${bin}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
  }
  const parameters = defaults ? {} : { addonRoot: options.addonRoot, archivePath };
  return spawnSync(process.execPath, ["--input-type=module", "-e", `
import { prepareDndArchive } from ${JSON.stringify(helper)};
console.log(JSON.stringify(prepareDndArchive(${JSON.stringify(options.destination)}, ${JSON.stringify(parameters)})));
`], { env, encoding: "utf8", timeout: 30000 });
}

function writeArchive (options, packageManifest = manifest) {
  const packageRoot = join(options.directory, "package");
  mkdirSync(packageRoot, { recursive: true });
  writeFileSync(join(packageRoot, "package.json"), JSON.stringify(packageManifest));
  const archive = join(options.destination, "addon.tgz");
  execFileSync("tar", ["-czf", archive, "-C", options.directory, "package"]);
  return archive;
}

test("packs noisy prepack output while executing the actual build and including its artifact", context => {
  const options = fixture(context);
  writeFileSync(join(options.addonRoot, "package.json"), JSON.stringify({
    ...manifest,
    files: ["built.txt"],
    scripts: { prepack: "npm run build", build: "node build.cjs" }
  }));
  writeFileSync(join(options.addonRoot, "build.cjs"), 'console.log("vite fixture building for production..."); require("node:fs").writeFileSync("built.txt", "prepack/build executed");');
  const result = runHelper(options);
  assert.equal(result.status, 0, result.stderr);
  const archive = JSON.parse(result.stdout);
  assert.equal(dirname(archive), options.destination);
  assert.equal(readFileSync(join(options.addonRoot, "built.txt"), "utf8"), "prepack/build executed");
  assert.equal(execFileSync("tar", ["-xOf", archive, "package/built.txt"], { encoding: "utf8" }), "prepack/build executed");
});

test("default helper path uses quiet lifecycle output without building the actual sibling", context => {
  const options = fixture(context);
  const archive = writeArchive(options);
  const result = runHelper(options, { fake: true, defaults: true });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout), archive);
  const invocation = JSON.parse(readFileSync(join(options.directory, "invocation.json"), "utf8"));
  const sibling = resolve(root, "../vuetable-next-dnd");
  const local = existsSync(join(sibling, "package.json"));
  assert.equal(invocation.cwd, local ? sibling : options.destination);
  assert.deepEqual(invocation.args, ["pack", ...(local ? [] : ["vuetable-dnd@^1.0.0"]), "--pack-destination", options.destination, "--json", "--foreground-scripts=false"]);
});

for (const invalid of [{ name: "wrong-addon", version: "1.0.0" }, { name: "vuetable-dnd", version: "invalid" }]) {
  test(`rejects local manifest ${JSON.stringify(invalid)} before invoking npm`, context => {
    const options = fixture(context);
    writeFileSync(join(options.addonRoot, "package.json"), JSON.stringify(invalid));
    const result = runHelper(options, { fake: true });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unexpected addon package name|valid package version/);
    assert.equal(existsSync(join(options.directory, "invocation.json")), false);
  });

  test(`rejects packed metadata ${JSON.stringify(invalid)}`, context => {
    const options = fixture(context);
    writeArchive(options);
    const result = runHelper(options, { fake: true, output: [{ ...invalid, filename: "addon.tgz" }] });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unexpected addon package name|valid package version/);
  });

  test(`rejects supplied archive manifest ${JSON.stringify(invalid)}`, context => {
    const options = fixture(context);
    const archivePath = writeArchive(options, invalid);
    const result = runHelper(options, { fake: true, archivePath });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unexpected addon package name|valid package version/);
    assert.equal(existsSync(join(options.directory, "invocation.json")), false);
  });
}

test("rejects an incorrect manifest inside a freshly packed archive", context => {
  const options = fixture(context);
  writeArchive(options, { ...manifest, name: "wrong-addon" });
  const result = runHelper(options, { fake: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unexpected addon package name/);
});

for (const filename of ["../escape.tgz", "/tmp/escape.tgz", "nested/addon.tgz"]) {
  test(`rejects archive destination escape ${filename}`, context => {
    const options = fixture(context);
    const result = runHelper(options, { fake: true, output: [{ ...manifest, filename }] });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Addon archive must stay in the requested destination/);
  });
}

test("rejects multiple packed archives", context => {
  const options = fixture(context);
  const result = runHelper(options, { fake: true, output: [manifest, manifest] });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Expected one freshly packed addon archive/);
});

test("rejects missing packed archive", context => {
  const options = fixture(context);
  const result = runHelper(options, { fake: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /The requested addon archive does not exist/);
});
