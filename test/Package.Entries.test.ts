import { describe, expect, it } from "vitest";
import packageJson from "../package.json";

describe("lean package contract", () => {
  it("exports lean runtime components, structure and isolated presets", () => {
    for (const entry of ["./vue2/table", "./vue3/table", "./themes/tailwind"]) {
      expect(packageJson.exports).toHaveProperty(entry);
    }
    expect(packageJson.exports).toHaveProperty("./structure.css");
    expect(packageJson.exports).toHaveProperty("./themes/semantic.css");
  });

  it("excludes published source maps and obsolete demo dependencies", () => {
    expect(packageJson.files).not.toContain("dist");
    expect(packageJson.files).not.toContain("dist/**");
    expect(packageJson.files).not.toContain("dist/**/*.map");
    expect(packageJson.dependencies).not.toHaveProperty("sweetalert");
    expect(packageJson.dependencies.axios).toBeDefined();
  });
});
