import { describe, expect, it } from "vitest";
import { assertSameDeclaration, compactDeclaration, declarationTokens } from "../scripts/compact-declarations.mjs";

const declaration = `/// <reference types="node" />
import { DefineComponent, PropType } from 'vue-demi';

/**
 * Public field.
 *   Indented documentation stays verbatim.
 */
export interface Field {
    name: string;   // trailing  comment
    title?: string | (() => string);


    nested: {
        readonly  label: "two  spaces";
        template: \`prefix-\${"a" | "b"}  suffix
            continued\`;
    };
}
declare const _default: DefineComponent<import('vue').ExtractPropTypes<{
    fields: {
        type: PropType<Field[]>;
        required: true;
    };
}>, {}, {}, Record<string, Array<Map<string, number>>>>;
type Left = string
type Right = number
export default _default;
`;

describe("generated declaration compaction", () => {
  it("removes only indentation, trailing spaces and blank lines", () => {
    const compact = compactDeclaration(declaration);
    expect(compact).toBe(`/// <reference types="node" />
import { DefineComponent, PropType } from 'vue-demi';
/**
 * Public field.
 *   Indented documentation stays verbatim.
 */
export interface Field {
name: string; // trailing  comment
title?: string | (() => string);
nested: {
readonly label: "two  spaces";
template: \`prefix-\${"a" | "b"}  suffix
            continued\`;
};
}
declare const _default: DefineComponent<import('vue').ExtractPropTypes<{
fields: {
type: PropType<Field[]>;
required: true;
};
}>, {}, {}, Record<string, Array<Map<string, number>>>>;
type Left = string
type Right = number
export default _default;
`);
    expect(compact.length).toBeLessThan(declaration.length);
  });

  it("keeps every token, comment, directive and literal in order", () => {
    const compact = compactDeclaration(declaration);
    expect(declarationTokens(compact)).toEqual(declarationTokens(declaration));
    expect(declarationTokens(compact).comments).toEqual([
      '/// <reference types="node" />',
      "/**\n * Public field.\n *   Indented documentation stays verbatim.\n */",
      "// trailing  comment"
    ]);
    expect(() => assertSameDeclaration(declaration, compact)).not.toThrow();
  });

  it("is idempotent and normalizes line endings without joining statements", () => {
    const compact = compactDeclaration(declaration);
    expect(compactDeclaration(compact)).toBe(compact);
    const documentation = "/**\n * Public field.\n *   Indented documentation stays verbatim.\n */";
    expect(compactDeclaration(declaration.replace(/\n/g, "\r\n"))).toBe(
      compact.replace(documentation, documentation.replace(/\n/g, "\r\n")).replace("suffix\n", "suffix\r\n")
    );
    expect(compactDeclaration("type A = B\n\n\n    type C = D")).toBe("type A = B\ntype C = D\n");
    expect(compactDeclaration("")).toBe("");
  });

  it("never separates or merges adjacent tokens", () => {
    expect(compactDeclaration("declare const a: Array<Array<string>>;\ndeclare const b: A<B<C>> ;")).toBe(
      "declare const a: Array<Array<string>>;\ndeclare const b: A<B<C>> ;\n"
    );
    expect(compactDeclaration("declare   function   f(a:   string,\tb?:number):void;")).toBe(
      "declare function f(a: string, b?:number):void;\n"
    );
  });

  it("detects any change to a declaration's shape", () => {
    const compact = compactDeclaration(declaration);
    for (const [from, to] of [
      ["title?: string | (() => string);\n", ""],
      ["Record<string, Array<Map<string, number>>>", "Record<string, any>"],
      ['"two  spaces"', '"two spaces"'],
      ["// trailing  comment", "// trailing comment"],
      ["required: true", "required: boolean"],
      ["suffix\n            continued", "suffix\ncontinued"],
      ['/// <reference types="node" />\n', ""],
      ["type Left = string\ntype Right", "type Left = string | Right\ntype Right"]
    ]) {
      expect(compact).toContain(from);
      expect(() => assertSameDeclaration(declaration, compact.replace(from, to)), `${from} -> ${to}`).toThrow(/changed|invalid/i);
    }
  });

  it("rejects declarations that do not parse", () => {
    expect(() => compactDeclaration("export interface Broken {")).toThrow(/invalid/i);
  });
});
