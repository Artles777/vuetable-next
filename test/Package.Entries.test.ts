import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import packageJson from "../package.json";

describe("lean package contract", () => {
  it.each(["vue2", "vue3"])("resolves the lean %s entry without package exports support", runtime => {
    const packageRequire = createRequire(resolve("package.json"));
    const filename = packageRequire.resolve(`./${runtime}/table`);
    expect(filename).toBe(resolve(runtime, "table.js"));
    expect(readFileSync(filename, "utf8")).toBe(
      `export * from "../dist/${runtime}-table.js";\nexport { default } from "../dist/${runtime}-table.js";\n`
    );
    expect(packageJson.files).toContain(`${runtime}/table.js`);
    expect(packageJson.exports[`./${runtime}/table` as "./vue2/table" | "./vue3/table"].import).toBe(`./dist/${runtime}-table.js`);
  });

  it("keeps the 1.6.0 core version and ordinary entry contract unchanged", () => {
    expect(packageJson.version).toBe("1.6.0");
    expect(Object.keys(packageJson.exports)).toEqual([
      ".", "./vue2", "./vue3", "./vue2/table", "./vue3/table", "./themes/tailwind",
      "./structure.css", "./themes/semantic.css", "./style.css", "./package.json"
    ]);
    expect(packageJson.main).toBe("./dist/selector.cjs");
    expect(packageJson.module).toBe("./dist/index.js");
    expect(packageJson.types).toBe("./dist/public.d.ts");
    expect(JSON.stringify(packageJson.typesVersions)).not.toMatch(/dnd/i);
  });

  it("publishes the changelog with the packaged version as its latest release", () => {
    expect(packageJson.files).toContain("CHANGELOG.md");
    for (const filename of ["CHANGELOG.md", "website/translations/ru/CHANGELOG.md"]) {
      expect(readFileSync(resolve(filename), "utf8").match(/^## \[([^\]]+)\] - \d{4}-\d{2}-\d{2}$/m)?.[1], filename).toBe(packageJson.version);
    }
  });

  it("has no addon or Sortable dependencies, shims or archive exclusions", () => {
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "peerDependenciesMeta", "optionalDependencies"]) {
      expect(JSON.stringify(packageJson[field as keyof typeof packageJson] ?? {})).not.toMatch(/sortablejs|vuetable-dnd/);
    }
    expect(packageJson.files.join(" ")).not.toMatch(/dnd/i);
    expect(packageJson.scripts.lint).not.toContain("dnd.js");
    expect(packageJson.scripts["lint:fix"]).not.toContain("dnd.js");
  });

  it("exports lean runtime components, structure and isolated presets", () => {
    for (const entry of ["./vue2/table", "./vue3/table", "./themes/tailwind"]) {
      expect(packageJson.exports).toHaveProperty(entry);
    }
    expect(packageJson.exports).toHaveProperty("./structure.css");
    expect(packageJson.exports).toHaveProperty("./themes/semantic.css");
  });

  it("keeps the lean table declaration entrypoint aligned with the public type exports", () => {
    const declaration = readFileSync(resolve("types/table.d.ts"), "utf8");
    expect(declaration).toContain("VuetableClassValue");
    expect(declaration).toContain("VuetableCellClass");
    expect(declaration).toContain("VuetableSortIconScope");
  });

  it("excludes published source maps and obsolete demo dependencies", () => {
    expect(packageJson.files).not.toContain("dist");
    expect(packageJson.files).not.toContain("dist/**");
    expect(packageJson.files).not.toContain("dist/**/*.map");
    expect(packageJson.dependencies).not.toHaveProperty("sweetalert");
    expect(packageJson.dependencies.axios).toBeDefined();
  });
});
