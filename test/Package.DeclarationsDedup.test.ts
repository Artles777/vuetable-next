import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { assertSameDeclaration, compactDeclaration, declarationTokens } from "../scripts/compact-declarations.mjs";
import {
  assertExpandsToDeclaration, createDeclarationProgram, declarationExports, deduplicateDeclaration, expandDeclaration
} from "../scripts/deduplicate-declarations.mjs";

vi.setConfig({ testTimeout: 60_000 });

const root = "/virtual/package";
const target = `${root}/component.d.ts`;
const files: Record<string, string> = {
  [`${root}/node_modules/vue-demi/index.d.ts`]: `export type PropType<T> = { (): T };
export type ExtractPropTypes<O> = {
  [K in keyof O]: O[K] extends { type: StringConstructor } ? string
    : O[K] extends { type: BooleanConstructor } ? boolean
      : O[K] extends { type: PropType<infer V> } ? V : unknown;
};
export type DefineComponent<Props = {}, Raw = {}, Resolved = {}> = { new (): { $props: Props; $raw: Raw; $resolved: Resolved } };
`,
  [`${root}/shared.d.ts`]: "export interface Shared {\nid: string;\n}\n"
};

const dedupe = (source: string, extra: Record<string, string> = {}, minimumSaving = 0) =>
  deduplicateDeclaration(source, target, { files: { ...files, ...extra }, minimumSaving });

const props = `{
title: {
type: StringConstructor;
required: false;
default: string;
};
fixedMode: {
type: PropType<Props["fixedMode"]>;
required: false;
default: string;
};
striped: {
type: BooleanConstructor;
required: false;
default: boolean;
};
}`;
const component = `import { DefineComponent, ExtractPropTypes, PropType } from 'vue-demi';
interface Props {
title?: string;
fixedMode?: "edges" | "in-place";
striped?: boolean;
}
export interface Field {
name: string;
}
/**
 * Table component.
 */
declare const _default: DefineComponent<ExtractPropTypes<${props}>, {
field: Field;
}, Readonly<ExtractPropTypes<${props}>>>;
export default _default;
`;
const deduplicated = `import { DefineComponent, ExtractPropTypes, PropType } from 'vue-demi';
interface Props {
title?: string;
fixedMode?: "edges" | "in-place";
striped?: boolean;
}
export interface Field {
name: string;
}
/**
 * Table component.
 */
declare const _default: DefineComponent<ExtractPropTypes<_T0>, {
field: Field;
}, Readonly<ExtractPropTypes<_T0>>>;
export default _default;
type _T0 = ${props};
`;

const shape = (member: string) => `{
label: string;
description: string;
required: false;
${member}
}`;
const pair = (member: string, prelude = "") => `import { PropType } from 'vue-demi';
${prelude}declare const first: ${shape(member)};
declare const second: ${shape(member)};
declare const _default: [typeof first, typeof second];
export default _default;
`;

describe("generated declaration deduplication", () => {
  it("hoists exact repeated closed type literals into trailing private aliases", () => {
    const output = dedupe(component);
    expect(output).toBe(deduplicated);
    expect(output.length).toBeLessThan(component.length);
    expect(compactDeclaration(output)).toBe(output);
  });

  it("hoists repeated type literals and leaves unprofitable ones inline", () => {
    const source = pair("value: PropType<string>;");
    expect(dedupe(source)).toBe(`import { PropType } from 'vue-demi';
declare const first: _T0;
declare const second: _T0;
declare const _default: [typeof first, typeof second];
export default _default;
type _T0 = ${shape("value: PropType<string>;")};
`);
    const tiny = "declare const first: {\na: 1;\n};\ndeclare const second: {\na: 1;\n};\ndeclare const third: [{}, {}, {}];\nexport default first;\n";
    expect(dedupe(tiny)).toBe(tiny);
    expect(dedupe(source, {}, source.length)).toBe(source);
    expect(deduplicateDeclaration(source, target, { files })).toBe(source);
    const large = pair(Array.from({ length: 12 }, (_item, index) => `value${index}: PropType<string>;`).join("\n"));
    expect(deduplicateDeclaration(large, target, { files })).toBe(dedupe(large));
    expect(dedupe(large)).not.toBe(large);
  });

  it("expands inserted aliases back to the exact original declaration", () => {
    const output = dedupe(component);
    const expanded = expandDeclaration(output, target);
    expect(expanded).toBe(component);
    expect(declarationTokens(expanded)).toEqual(declarationTokens(component));
    expect(() => assertSameDeclaration(component, expanded)).not.toThrow();
    expect(() => assertExpandsToDeclaration(component, output, target)).not.toThrow();
    expect(expandDeclaration(component, target)).toBe(component);
  });

  it("rejects every alias shape the expansion proof cannot account for", () => {
    const alias = `type _T0 = ${props};\n`;
    const body = deduplicated.slice(0, -alias.length);
    expect(body + alias).toBe(deduplicated);
    for (const [label, mutated] of [
      ["changed alias body", deduplicated.replace("type _T0 = {\ntitle:", "type _T0 = {\nheading:")],
      ["exported alias", `${body}export ${alias}`],
      ["generic alias", body + alias.replace("type _T0 =", "type _T0<T> =")],
      ["alias before the declarations", alias + body],
      ["commented alias", `${body}// note\n${alias}`],
      ["reference with arguments", deduplicated.replace("Readonly<ExtractPropTypes<_T0>>", "Readonly<ExtractPropTypes<_T0<string>>>")],
      ["undefined alias", deduplicated.replace("Readonly<ExtractPropTypes<_T0>>", "Readonly<ExtractPropTypes<_T1>>")],
      ["unreferenced alias", `${deduplicated}type _T1 = {\nlabel: string;\n};\n`],
      ["nested alias", `${deduplicated.replace("field: Field;", "field: _T1;\nother: _T1;")}type _T1 = {\nprops: _T0;\n};\n`],
      ["dropped reference", deduplicated.replace("Readonly<ExtractPropTypes<_T0>>", "Readonly<ExtractPropTypes<{}>>")]
    ] as const) {
      expect(mutated, label).not.toBe(deduplicated);
      expect(() => assertExpandsToDeclaration(component, mutated, target), label).toThrow();
    }
  });

  it("is deterministic and idempotent", () => {
    const output = dedupe(component);
    expect(dedupe(component)).toBe(output);
    expect(dedupe(output)).toBe(output);
  });

  it("never nests or overlaps aliases", () => {
    const inner = shape("value: PropType<string>;");
    const outer = `{\nfirst: ${inner};\nsecond: ${inner};\nthird: string;\n}`;
    const source = `import { PropType } from 'vue-demi';
declare const first: ${outer};
declare const second: ${outer};
declare const third: ${inner};
declare const fourth: ${inner};
export default first;
`;
    const output = dedupe(source);
    const aliases = output.slice(output.indexOf("export default first;\n"));
    expect(aliases).toMatch(/^type _T0 = /m);
    expect(aliases.replace(/^type _T\d+ = /gm, "")).not.toMatch(/_T\d/);
    expect(output.length).toBeLessThan(source.length);
    expect(expandDeclaration(output, target)).toBe(source);
    expect(dedupe(output)).toBe(output);
  });

  it("leaves literals with binders, captures or scoped constructs untouched", () => {
    expect(dedupe(pair("value: string;"))).not.toBe(pair("value: string;"));
    expect(dedupe(pair("value: (input: unknown) => input is string;"))).not.toBe(pair("value: (input: unknown) => input is string;"));
    for (const member of [
      "value: <T>(input: T) => T;",
      "value: {\n[Key in \"a\" | \"b\"]: string;\n};",
      "value: string extends infer Inner ? Inner : never;",
      "value: string extends string ? 1 : 2;",
      "[Symbol.iterator]: string;",
      "value: typeof globalThis;",
      "value: import('vue-demi').PropType<string>;",
      "value(): this is string;",
      "value: (input: unknown) => asserts input is string;",
      "readonly value: unique symbol;"
    ]) {
      const source = pair(member);
      expect(dedupe(source), member).toBe(source);
    }
  });

  it("leaves literals inside generic, mapped, conditional and this-typed scopes untouched", () => {
    const control = `export interface Chain {\nfirst: ${shape("owner: string;")};\nsecond: ${shape("owner: string;")};\n}\nexport {};\n`;
    expect(dedupe(control)).not.toBe(control);
    for (const source of [
      `export interface Chain {\nfirst: ${shape("owner: this;")};\nsecond: ${shape("owner: this;")};\n}\nexport {};\n`,
      `export declare function link<Row>(left: ${shape("value: Row;")}, right: ${shape("value: Row;")}): void;\nexport {};\n`,
      `export type Pair<T> = [T, ${shape("value: string;")}, ${shape("value: string;")}];\nexport {};\n`,
      `export interface Box<T> {\nvalue: T;\nfirst: ${shape("value: string;")};\nsecond: ${shape("value: string;")};\n}\nexport {};\n`,
      `export type Keys = {\n[Key in "a" | "b"]: [${shape("value: string;")}, ${shape("value: string;")}];\n};\nexport {};\n`,
      `export type Chosen = string extends infer Inner ? [Inner, ${shape("value: string;")}, ${shape("value: string;")}] : never;\nexport {};\n`
    ]) {
      expect(dedupe(source), source).toBe(source);
    }
  });

  it("only merges occurrences that resolve to the same top-level binding", () => {
    const literal = shape("value: PropType<string>;");
    const source = `import { PropType } from 'vue-demi';
declare const first: ${literal};
declare const second: ${literal};
declare namespace Scope {
type PropType<T> = T[];
const third: ${literal};
}
export default Scope;
`;
    const output = dedupe(source);
    expect(output).toContain(`const third: ${literal};`);
    expect(output).toContain("declare const first: _T0;\ndeclare const second: _T0;\n");
    expect(expandDeclaration(output, target)).toBe(source);

    const unresolved = pair("value: Missing<string>;", "import { Missing } from './missing';\n");
    expect(dedupe(unresolved)).toBe(unresolved);
    const resolved = pair("value: Shared;", "import { Shared } from './shared';\n");
    expect(dedupe(resolved)).not.toBe(resolved);
    const ambient = pair("value: HTMLElement;");
    expect(dedupe(ambient)).toBe(ambient);
  });

  it("accepts library constructors only when they are not shadowed or augmented", () => {
    const member = "type: StringConstructor;";
    expect(dedupe(pair(member))).not.toBe(pair(member));
    for (const prelude of [
      "interface StringConstructor {\ncustom: true;\n}\n",
      "import { StringConstructor } from './constructors';\n",
      "declare global {\ninterface StringConstructor {\ncustom: true;\n}\n}\n"
    ]) {
      const source = pair(member, prelude);
      expect(dedupe(source, { [`${root}/constructors.d.ts`]: "export interface StringConstructor {\ncustom: true;\n}\n" }), prelude).toBe(source);
    }
  });

  it("skips candidates that carry comments and keeps every original comment", () => {
    for (const member of ["// note\nvalue: string;", "/** Documented value. */\nvalue: string;", "value: string; /* trailing */"]) {
      const source = pair(member);
      expect(dedupe(source), member).toBe(source);
    }
    const output = dedupe(component);
    expect(declarationTokens(output).comments).toEqual(declarationTokens(component).comments);
    expect(output).toContain("/**\n * Table component.\n */\ndeclare const _default:");
    const directive = `/// <reference types="node" />\n${pair("value: string;")}// trailing note\n`;
    expect(dedupe(directive)).toBe(directive);
    const headed = `/// <reference types="node" />\n${pair("value: string;")}`;
    expect(dedupe(headed).startsWith('/// <reference types="node" />\nimport')).toBe(true);
    expect(expandDeclaration(dedupe(headed), target)).toBe(headed);
  });

  it("leaves a file alone when any identifier collides with the alias names", () => {
    for (const prelude of [
      "type _T0 = {\nlabel: string;\n};\ndeclare const taken: _T0;\n",
      "declare const taken: {\n_T7: string;\n};\n",
      "import { Shared as _T12 } from './shared';\n",
      "declare const _T3: unique symbol;\n"
    ]) {
      const source = pair("value: string;", prelude);
      expect(dedupe(source), prelude).toBe(source);
    }
    const similar = pair("value: string;", "declare const taken: {\n_T: string;\n_Tx0: string;\nT0: string;\n};\n");
    expect(dedupe(similar)).not.toBe(similar);
  });

  it("keeps the module's exports and never publishes an alias", () => {
    const output = dedupe(component);
    expect(declarationExports(component, target, { files })).toEqual(["Field", "default"]);
    expect(declarationExports(output, target, { files })).toEqual(["Field", "default"]);

    const implicit = `import { PropType } from 'vue-demi';
export declare const first: ${shape("value: PropType<string>;")};
export declare const second: ${shape("value: PropType<string>;")};
`;
    expect(declarationExports(`${implicit}type Leaked = string;\n`, target, { files })).toEqual(["Leaked", "first", "second"]);
    expect(dedupe(implicit)).toBe(implicit);
    const script = `declare const first: ${shape("value: string;")};\ndeclare const second: ${shape("value: string;")};\n`;
    expect(dedupe(script)).toBe(script);
    const marked = `${implicit}export {};\n`;
    expect(dedupe(marked)).not.toBe(marked);
    expect(dedupe(marked)).not.toContain("export {};\nexport {};");
    expect(declarationExports(dedupe(marked), target, { files })).toEqual(["first", "second"]);
  });

  it("preserves consumer inference, positively and negatively", () => {
    const output = dedupe(component);
    const consumer = (strict: boolean) => `import Before from "./before";
import After from "./after";
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
export const identical: Same<typeof Before, typeof After> = true;
const before = new Before();
const after = new After();
export const title: string = after.$props.title;
export const mode: "edges" | "in-place" | undefined = after.$resolved.fixedMode;
export const striped: boolean = after.$props.striped;
export const field: string = after.$raw.field.name;
export const assigned: typeof before = after;
${strict ? "// @ts-expect-error\n" : ""}export const wrongAfter: number = after.$props.title;
${strict ? "// @ts-expect-error\n" : ""}export const wrongBefore: number = before.$props.title;
${strict ? "// @ts-expect-error\n" : ""}export const modeAfter: "edges" = after.$props.fixedMode;
${strict ? "// @ts-expect-error\n" : ""}export const modeBefore: "edges" = before.$props.fixedMode;
${strict ? "// @ts-expect-error\n" : ""}after.$resolved.striped = false;
${strict ? "// @ts-expect-error\n" : ""}before.$resolved.striped = false;
`;
    const diagnostics = (strict: boolean) => {
      const entry = `${root}/consumer.ts`;
      const program = createDeclarationProgram([entry], {
        ...files, [`${root}/before.d.ts`]: component, [`${root}/after.d.ts`]: output, [entry]: consumer(strict)
      });
      return ts.getPreEmitDiagnostics(program).map(diagnostic => {
        const line = diagnostic.file!.getLineAndCharacterOfPosition(diagnostic.start!).line;
        return `${diagnostic.code}:${diagnostic.file!.text.split("\n")[line].match(/(\w+)(?=:| =)/)?.[1]}`;
      });
    };
    expect(diagnostics(true)).toEqual([]);
    expect(diagnostics(false)).toEqual([
      "2322:wrongAfter", "2322:wrongBefore", "2322:modeAfter", "2322:modeBefore", "2540:striped", "2540:striped"
    ]);
  });

  it("fails closed on declarations it cannot parse", () => {
    expect(() => dedupe("export interface Broken {")).toThrow(/invalid/i);
    expect(() => expandDeclaration("export interface Broken {", target)).toThrow(/invalid/i);
  });

  it("is wired into the build and the package gate for the Vuetable declaration only", () => {
    const build = readFileSync(resolve("scripts/build.mjs"), "utf8");
    const verify = readFileSync(resolve("scripts/verify-package.mjs"), "utf8");
    expect(build.match(/deduplicateDeclaration\(/g)).toHaveLength(1);
    expect(build).toContain("components/Vuetable.vue.d.ts");
    expect(verify).toContain("expandDeclaration(");
    expect(verify).toContain("deduplicateDeclaration(");
    expect(verify).toContain("declarationExports(");
  });
});
