import assert from "node:assert/strict";
import * as Vue from "vue";
import { describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import verifyNested from "./consumers/nested.cjs";

describe("nested API tables in detail rows (upstream #714)", () => {
  it.each([false, true])("keeps nested loading and state isolated with loadOnStart=%s", async loadOnStart => {
    const result = await verifyNested(Vue, { Vuetable }, assert, loadOnStart);
    expect(result.isolated).toBe(true);
  });
});
