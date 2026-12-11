import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import ts from "typescript";

export function verifyPackageArchive (root, packageJson, files) {
  const packed = new Set(files.map(path => resolve(root, path)));
  const directories = new Set();
  for (const path of packed) {
    let directory = dirname(path);
    while (!directories.has(directory)) {
      directories.add(directory);
      const parent = dirname(directory);
      if (parent === directory) break;
      directory = parent;
    }
  }
  const host = {
    fileExists: path => packed.has(resolve(path)),
    readFile: path => packed.has(resolve(path)) ? readFileSync(path, "utf8") : undefined,
    directoryExists: path => directories.has(resolve(path)),
    getCurrentDirectory: () => root,
    realpath: path => path
  };
  const declarations = new Set();
  const visitTarget = target => {
    if (typeof target === "string") {
      const path = resolve(root, target);
      assert.ok(packed.has(path), `Missing packed target: ${target}`);
      if (/\.d\.[cm]?ts$/.test(path)) declarations.add(path);
    } else if (target && typeof target === "object") {
      for (const value of Object.values(target)) visitTarget(value);
    }
  };
  for (const field of ["main", "module", "types", "exports", "typesVersions"]) visitTarget(packageJson[field]);
  if (typeof packageJson.browser === "object") {
    for (const [source, replacement] of Object.entries(packageJson.browser)) {
      if (source.startsWith(".")) visitTarget(source);
      if (typeof replacement === "string" && replacement.startsWith(".")) visitTarget(replacement);
    }
  } else {
    visitTarget(packageJson.browser);
  }
  for (const pattern of packageJson.files ?? []) {
    if (pattern.startsWith("!")) {
      assert.ok(!packed.has(resolve(root, pattern.slice(1))), `Excluded declaration is packed: ${pattern.slice(1)}`);
    } else if (!["*", "?", "[", "]", "{", "}"].some(token => pattern.includes(token))) {
      visitTarget(pattern);
    }
  }
  const checkRuntime = directory => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) checkRuntime(path);
      else if (/\.(?:js|cjs|css)$/.test(entry.name)) {
        assert.ok(packed.has(path), `Missing packed runtime artifact: ${relative(root, path)}`);
      }
    }
  };
  checkRuntime(resolve(root, "dist"));
  const reachable = new Set();
  const options = { moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true };
  const visit = filename => {
    if (reachable.has(filename)) return;
    reachable.add(filename);
    const source = ts.createSourceFile(filename, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest, true);
    assert.equal(source.parseDiagnostics.length, 0, `Invalid packed declaration: ${filename}`);
    for (const reference of source.referencedFiles) {
      const target = resolve(dirname(filename), reference.fileName);
      assert.ok(packed.has(target), `Unresolved packed declaration: ${relative(root, filename)} -> ${reference.fileName}`);
      visit(target);
    }
    const specifiers = source.typeReferenceDirectives.map(reference => reference.fileName);
    const scan = node => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        specifiers.push(node.moduleSpecifier.text);
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
        specifiers.push(node.argument.literal.text);
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) {
        specifiers.push(node.moduleReference.expression.text);
      }
      ts.forEachChild(node, scan);
    };
    scan(source);
    for (const specifier of specifiers) {
      if (!specifier.startsWith(".")) continue;
      const resolved = ts.resolveModuleName(specifier, filename, options, host).resolvedModule?.resolvedFileName;
      const vueDeclaration = resolve(dirname(filename), `${specifier}.d.ts`);
      const target = resolved ?? (specifier.endsWith(".vue") && packed.has(vueDeclaration) ? vueDeclaration : undefined);
      assert.ok(target && packed.has(resolve(target)), `Unresolved packed declaration: ${relative(root, filename)} -> ${specifier}`);
      visit(resolve(target));
    }
  };
  for (const declaration of declarations) visit(declaration);
  return new Set([...reachable].map(path => relative(root, path).split(sep).join("/")));
}
