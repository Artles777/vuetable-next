import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import packageJson from "../package.json";

describe("separated core package contract", () => {
  it("preserves every ordinary runtime and type entry", () => {
    for (const [entry, stem, declaration] of [
      [".", "index", "public"], ["./vue2", "vue2", "public"], ["./vue3", "vue3", "types/index"],
      ["./vue2/table", "vue2-table", "table"], ["./vue3/table", "vue3-table", "types/table"],
      ["./themes/tailwind", "themes/tailwind", "types/themes/tailwind"]
    ]) {
      expect(packageJson.exports[entry as keyof typeof packageJson.exports]).toEqual({
        types: "./dist/" + declaration + ".d.ts",
        import: "./dist/" + stem + ".js",
        require: "./dist/" + (entry === "." ? "selector" : stem) + ".cjs"
      });
    }
  });

  it("does not introduce addon imports through ordinary source or build entries", () => {
    for (const entry of ["src/index.ts", "src/table.ts", "vite.config.ts", "tsconfig.build.json", "scripts/build.mjs"]) {
      expect(readFileSync(entry, "utf8"), entry).not.toMatch(/src\/dnd|sortablejs|vuetable-dnd|dnd-selector|private\/dnd|dist\/dnd/);
    }
    expect(readFileSync("scripts/build.mjs", "utf8")).toContain("deduplicateDeclaration(await readFile(vuetableDeclaration");
    expect(readFileSync("vite.config.ts", "utf8")).toContain('emptyOutDir: target === "vue3"');
  });
});

describe("fresh addon archive preparation", () => {
  async function fixture (run: (root: string, prepare: (destination: string, options: object) => string) => void | Promise<void>) {
    const root = mkdtempSync(join(tmpdir(), "vuetable-addon-archive-"));
    try {
      const { prepareDndArchive } = await import(pathToFileURL(resolve("scripts/prepare-dnd.mjs")).href);
      await run(root, prepareDndArchive);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it("prefers an explicit archive and validates its identity and version", async () => {
    await fixture((root, prepare) => {
      const directory = join(root, "package");
      mkdirSync(directory);
      const archive = join(root, "addon.tgz");
      const pack = (manifest: object) => {
        writeFileSync(join(directory, "package.json"), JSON.stringify(manifest));
        execFileSync("tar", ["-czf", archive, "-C", root, "package"]);
      };
      pack({ name: "vuetable-dnd", version: "1.0.0" });
      expect(prepare(join(root, "output"), { archivePath: archive, addonRoot: join(root, "missing") })).toBe(archive);
      pack({ name: "not-the-addon", version: "1.0.0" });
      expect(() => prepare(join(root, "output"), { archivePath: archive })).toThrow(/package name/);
      pack({ name: "vuetable-dnd", version: "not-a-version" });
      expect(() => prepare(join(root, "output"), { archivePath: archive })).toThrow(/version/);
    });
  });

  it("runs local prepack freshly rather than reusing a stale archive", async () => {
    await fixture((root, prepare) => {
      const directory = join(root, "addon");
      mkdirSync(directory);
      writeFileSync(join(directory, "package.json"), JSON.stringify({
        name: "vuetable-dnd", version: "1.0.0", files: ["fresh.txt"],
        scripts: { prepack: "node -e \"require('fs').writeFileSync('fresh.txt', 'fresh-build')\"" }
      }));
      const archive = prepare(join(root, "output"), { addonRoot: directory });
      expect(execFileSync("tar", ["-xOf", archive, "package/fresh.txt"], { encoding: "utf8" })).toBe("fresh-build");
      expect(() => prepare(join(root, "output"), { addonRoot: join(root, "absent") })).toThrow(/addon root/);
    });
  });

  it("requires the real addon archive for DnD snapshots and validates its core peer", async () => {
    await fixture(root => {
      const pack = (name: string, manifest: object) => {
        const directory = join(root, name, "package");
        mkdirSync(join(directory, "dist"), { recursive: true });
        writeFileSync(join(directory, "package.json"), JSON.stringify({
          files: ["dist/index.js"], exports: "./dist/index.js", ...manifest
        }));
        writeFileSync(join(directory, "dist/index.js"), "export {};\n");
        const archive = join(root, name + ".tgz");
        execFileSync("tar", ["-czf", archive, "-C", join(root, name), "package"]);
        return archive;
      };
      const archivePath = pack("core", { name: "vuetable-next", version: packageJson.version });
      return import(pathToFileURL(resolve("scripts/export-stackblitz.mjs")).href).then(({ exportStackblitz }) => {
        const options = { archivePath, outDir: join(root, "snapshots"), expectedPackageVersion: packageJson.version };
        expect(() => exportStackblitz(options)).toThrow(/addonArchivePath/);
        for (const [name, manifest, error] of [
          ["wrong-name", { name: "not-the-addon", version: "1.0.0" }, /addon package name/],
          ["wrong-version", { name: "vuetable-dnd", version: "bad" }, /addon.*version/i],
          ["missing-peer", { name: "vuetable-dnd", version: "1.0.0" }, /core peer/],
          ["wrong-peer", { name: "vuetable-dnd", version: "1.0.0", peerDependencies: { "vuetable-next": "^9.0.0" } }, /core peer/]
        ] as const) {
          const addonArchivePath = pack(name, manifest);
          expect(() => exportStackblitz({ ...options, addonArchivePath })).toThrow(error);
        }
      });
    });
  });
});
