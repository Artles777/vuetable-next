import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import semver from "semver";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function validateManifest (manifest) {
  assert.equal(manifest.name, "vuetable-dnd", "Unexpected addon package name");
  assert.ok(semver.valid(manifest.version), "Addon archive needs a valid package version");
}

export function prepareDndArchive (destination, {
  archivePath = process.env.VUETABLE_DND_ARCHIVE,
  addonRoot = process.env.VUETABLE_DND_ROOT
} = {}) {
  if (!archivePath) {
    const sibling = resolve(addonRoot || join(root, "../vuetable-next-dnd"));
    const local = existsSync(join(sibling, "package.json"));
    assert.ok(!addonRoot || local, "The requested addon root must contain vuetable-dnd/package.json");
    if (local) validateManifest(JSON.parse(readFileSync(join(sibling, "package.json"), "utf8")));
    const directory = resolve(destination);
    mkdirSync(directory, { recursive: true });
    let output;
    try {
      output = execFileSync("npm", ["pack", ...(local ? [] : ["vuetable-dnd@^1.0.0"]), "--pack-destination", directory, "--json", "--foreground-scripts=false"], {
        cwd: local ? sibling : directory, encoding: "utf8", stdio: "pipe", timeout: 180000
      });
    } catch (error) {
      throw new Error("DnD examples require a fresh vuetable-dnd archive. Set VUETABLE_DND_ARCHIVE or VUETABLE_DND_ROOT; registry fallback requires a published addon. npm pack failed.", { cause: error });
    }
    const archives = JSON.parse(output);
    assert.equal(archives.length, 1, "Expected one freshly packed addon archive");
    const archive = archives[0];
    validateManifest(archive);
    archivePath = resolve(directory, archive.filename);
    assert.equal(dirname(archivePath), directory, "Addon archive must stay in the requested destination");
  }
  archivePath = resolve(archivePath);
  assert.ok(existsSync(archivePath), "The requested addon archive does not exist");
  const manifest = JSON.parse(execFileSync("tar", ["-xOf", archivePath, "package/package.json"], { encoding: "utf8", stdio: "pipe" }));
  validateManifest(manifest);
  return archivePath;
}
