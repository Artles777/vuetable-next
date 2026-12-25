import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { test } from "node:test";

const runtimes = process.env.VUETABLE_VUE2_RUNTIMES?.split(delimiter).filter(Boolean) || [];
const toolingRoot = fileURLToPath(new URL("../", import.meta.url));
const scenarios = process.env.VUETABLE_FILTER_SCENARIOS?.split(",").filter(Boolean) || ["all", "sequence", "component", "ambiguous", "invalid-param", "invalid-options", "introduced-predicate", "same-tick-predicate", "composition-slots"];
if (!runtimes.length) test("Vue 2 packed inline filters", { skip: "Set VUETABLE_VUE2_RUNTIMES to Vue 2.6/2.7 consumer directories" }, () => {});
for (const runtime of runtimes) {
  for (const scenario of scenarios) test(`Vue 2 inline filters settle and retain predicate updates (${scenario}): ${runtime}`, () => {
    const argumentsList = [fileURLToPath(new URL("./consumers/filters-vue2-inline.cjs", import.meta.url)), toolingRoot, runtime];
    if (scenario !== "all") argumentsList.push(scenario);
    const result = spawnSync(process.execPath, argumentsList, {
      timeout: 6000, encoding: "utf8", env: { ...process.env, NODE_ENV: scenario === "composition-slots" ? "development" : "production" }
    });
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, scenario === "all" ? /inline predicate and reactive updates passed/ : /regenerated predicate .* passed/);
  });
}
