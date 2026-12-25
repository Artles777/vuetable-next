import ts from "typescript";

const declarationLocations = new Map([
  ["@/components/VuetablePublicTypes.js", "./types/components/VuetablePublicTypes.js"],
  ...[
    "useVuetableField", "useVuetableFieldCheckbox", "useVuetableFilter",
    "useVuetablePagination", "useVuetablePaginationInfo"
  ].map(name => [`@/components/${name}.js`, `./portable/components/${name}.js`])
]);

export function relocatePublicDeclaration (source) {
  const file = ts.createSourceFile("public.d.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let output = source;
  for (const statement of [...file.statements].reverse()) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const specifier = statement.moduleSpecifier;
    if (!specifier || !ts.isStringLiteral(specifier)) continue;
    const destination = declarationLocations.get(specifier.text);
    if (destination) {
      output = output.slice(0, specifier.getStart(file) + 1) + destination + output.slice(specifier.end - 1);
    }
  }
  return output;
}
