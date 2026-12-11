import assert from "node:assert/strict";
import ts from "typescript";
import { assertSameDeclaration } from "./compact-declarations.mjs";

const K = ts.SyntaxKind;
const aliasName = /^_T\d+$/;
const profitableSaving = 256;
const compilerOptions = {
  target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true, noEmit: true, skipLibCheck: true, types: []
};
const libraryConstructors = new Set([
  "ArrayConstructor", "BooleanConstructor", "DateConstructor", "FunctionConstructor",
  "NumberConstructor", "ObjectConstructor", "StringConstructor", "SymbolConstructor"
]);
const closedKinds = new Set([
  K.TypeLiteral, K.PropertySignature, K.MethodSignature, K.CallSignature, K.IndexSignature, K.Parameter,
  K.TypeReference, K.QualifiedName, K.Identifier, K.TypePredicate, K.ArrayType, K.TupleType, K.UnionType, K.IntersectionType,
  K.ParenthesizedType, K.FunctionType, K.LiteralType, K.IndexedAccessType, K.StringLiteral, K.NumericLiteral,
  K.TrueKeyword, K.FalseKeyword, K.NullKeyword, K.AnyKeyword, K.UnknownKeyword, K.StringKeyword, K.NumberKeyword,
  K.BooleanKeyword, K.VoidKeyword, K.UndefinedKeyword, K.NeverKeyword, K.ObjectKeyword, K.QuestionToken,
  K.DotDotDotToken, K.ReadonlyKeyword
]);
const scopedAncestors = new Set([K.MappedType, K.ConditionalType, K.InferType, K.ModuleDeclaration, K.ClassDeclaration]);
const libraryFiles = new Map();

export function createDeclarationProgram (rootNames, files = {}) {
  const host = ts.createCompilerHost(compilerOptions, true);
  const virtual = name => Object.hasOwn(files, name);
  const directories = new Set(Object.keys(files).flatMap(name => name.split("/").map((_part, index, parts) => parts.slice(0, index).join("/"))));
  const library = host.getDefaultLibLocation();
  return ts.createProgram(rootNames, compilerOptions, {
    ...host,
    fileExists: name => virtual(name) || host.fileExists(name),
    readFile: name => virtual(name) ? files[name] : host.readFile(name),
    directoryExists: name => directories.has(name) || host.directoryExists(name),
    realpath: name => virtual(name) || directories.has(name) ? name : host.realpath(name),
    getSourceFile (name, languageVersion, onError) {
      if (virtual(name)) return ts.createSourceFile(name, files[name], languageVersion, true);
      if (!name.startsWith(library)) return host.getSourceFile(name, languageVersion, onError);
      if (!libraryFiles.has(name)) libraryFiles.set(name, host.getSourceFile(name, languageVersion, onError));
      return libraryFiles.get(name);
    }
  });
}

function parse (source, filename = "declaration.d.ts") {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  assert.equal(file.parseDiagnostics.length, 0, `Invalid declaration ${filename}`);
  return file;
}

function walk (node, visit) {
  visit(node);
  ts.forEachChild(node, child => walk(child, visit));
}

function moduleExports (program, filename) {
  const checker = program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(program.getSourceFile(filename));
  return symbol ? checker.getExportsOfModule(symbol).map(item => item.name).sort() : [];
}

export function declarationExports (source, filename, { files = {} } = {}) {
  return moduleExports(createDeclarationProgram([filename], { ...files, [filename]: source }), filename);
}

function hasComments (node, file) {
  const start = node.getStart(file);
  const visit = child => (child.kind >= K.FirstJSDocNode && child.kind <= K.LastJSDocNode) ||
    (child.getStart(file) > start && /\S/.test(file.text.slice(child.getFullStart(), child.getStart(file)))) ||
    child.getChildren(file).some(visit);
  return visit(node);
}

function freeReferences (literal) {
  const references = [];
  let closed = true;
  walk(literal, node => {
    if (!closedKinds.has(node.kind)) closed = false;
    else if (node.kind === K.Identifier) {
      const parent = node.parent;
      if (ts.isTypeReferenceNode(parent) || (ts.isQualifiedName(parent) && parent.left === node)) references.push(node);
      else if (!(ts.isQualifiedName(parent) || parent.name === node || parent.parameterName === node)) closed = false;
    }
  });
  return closed ? references : undefined;
}

function candidates (file) {
  const groups = new Map();
  walk(file, node => {
    if (!ts.isTypeLiteralNode(node) || !freeReferences(node) || hasComments(node, file)) return;
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (parent.typeParameters?.length || scopedAncestors.has(parent.kind)) return;
    }
    const start = node.getStart(file);
    if (/[\w$]/.test(file.text[start - 1] ?? "") || /[\w$]/.test(file.text[node.end] ?? "")) return;
    const text = file.text.slice(start, node.end);
    groups.set(text, [...groups.get(text) ?? [], node]);
  });
  return [...groups].filter(([, nodes]) => nodes.length > 1);
}

function resolvesAtTopLevel (literal, file, program, scope) {
  const checker = program.getTypeChecker();
  return freeReferences(literal).every(reference => {
    const symbol = checker.getSymbolAtLocation(reference);
    const visible = scope.get(reference.text);
    if (!symbol?.declarations?.length || !visible || checker.getExportSymbolOfSymbol(visible) !== checker.getExportSymbolOfSymbol(symbol)) return false;
    if (symbol.flags & ts.SymbolFlags.TypeParameter) return false;
    if (symbol.flags & ts.SymbolFlags.Alias && !checker.getAliasedSymbol(symbol).declarations?.length) return false;
    const owners = symbol.declarations.map(declaration => declaration.getSourceFile());
    return libraryConstructors.has(reference.text)
      ? owners.every(owner => program.isSourceFileDefaultLibrary(owner))
      : owners.every(owner => owner === file);
  });
}

export function expandDeclaration (source, filename) {
  const file = parse(source, filename);
  const reserved = [];
  walk(file, node => { if (ts.isIdentifier(node) && aliasName.test(node.text)) reserved.push(node); });
  if (!reserved.length) return source;
  const aliases = [];
  for (const statement of [...file.statements].reverse()) {
    if (!ts.isTypeAliasDeclaration(statement) || !aliasName.test(statement.name.text)) break;
    aliases.unshift(statement);
  }
  const last = file.statements[file.statements.length - aliases.length - 1];
  assert.ok(aliases.length && last, `Invalid declaration aliases in ${filename}`);
  const bodies = new Map(aliases.map((alias, index) => {
    assert.ok(alias.name.text === `_T${index}` && ts.isTypeLiteralNode(alias.type), `Invalid declaration alias ${alias.name.text} in ${filename}`);
    return [alias.name.text, source.slice(alias.type.getStart(file), alias.type.end)];
  }));
  assert.equal(source.slice(last.end), `\n${[...bodies].map(([name, body]) => `type ${name} = ${body};\n`).join("")}`,
    `Invalid declaration alias block in ${filename}`);
  const uses = new Map([...bodies.keys()].map(name => [name, 0]));
  let expanded = source.slice(0, last.end + 1);
  for (const node of reserved.reverse()) {
    if (aliases.some(alias => alias.name === node)) continue;
    assert.ok(node.end <= last.end && bodies.has(node.text) && ts.isTypeReferenceNode(node.parent) && !node.parent.typeArguments,
      `Invalid declaration alias reference ${node.text} in ${filename}`);
    uses.set(node.text, uses.get(node.text) + 1);
    expanded = expanded.slice(0, node.getStart(file)) + bodies.get(node.text) + expanded.slice(node.end);
  }
  for (const [name, count] of uses) assert.ok(count > 1, `Declaration alias ${name} is not shared in ${filename}`);
  return expanded;
}

export function assertExpandsToDeclaration (original, deduplicated, filename) {
  const expanded = expandDeclaration(deduplicated, filename);
  assert.equal(expanded, original, `Declaration aliases changed ${filename}`);
  assertSameDeclaration(original, expanded, filename);
}

export function deduplicateDeclaration (source, filename, { files = {}, minimumSaving = profitableSaving } = {}) {
  const parsed = parse(source, filename);
  let reserved = false;
  walk(parsed, node => { reserved ||= ts.isIdentifier(node) && aliasName.test(node.text); });
  const last = parsed.statements[parsed.statements.length - 1];
  if (reserved || !last || source.includes("\r") || source.slice(last.end) !== "\n" || !candidates(parsed).length ||
    !parsed.statements.some(statement => ts.isExportDeclaration(statement) || ts.isExportAssignment(statement))) return source;

  const program = createDeclarationProgram([filename], { ...files, [filename]: source });
  const file = program.getSourceFile(filename);
  const checker = program.getTypeChecker();
  const scope = new Map();
  for (const symbol of checker.getSymbolsInScope(file, ts.SymbolFlags.Type | ts.SymbolFlags.Namespace | ts.SymbolFlags.Alias)) {
    if (!scope.has(symbol.name)) scope.set(symbol.name, symbol);
  }
  const groups = candidates(file)
    .map(([text, nodes]) => ({ text, nodes: nodes.filter(node => resolvesAtTopLevel(node, file, program, scope)) }))
    .sort((left, right) => right.text.length * right.nodes.length - left.text.length * left.nodes.length || left.nodes[0]?.pos - right.nodes[0]?.pos);
  const width = `_T${groups.length}`.length;
  const taken = [];
  const selected = [];
  for (const { text, nodes } of groups) {
    const free = nodes.filter(node => taken.every(other => node.end <= other.pos || other.end <= node.pos));
    if (free.length < 2 || free.length * (text.length - width) - (text.length + width + 10) <= minimumSaving) continue;
    taken.push(...free);
    selected.push({ text, nodes: free });
  }
  if (!selected.length) return source;
  selected.sort((left, right) => left.nodes[0].pos - right.nodes[0].pos);
  const edits = selected.flatMap(({ nodes }, index) => nodes.map(node => ({ node, name: `_T${index}` })))
    .sort((left, right) => right.node.pos - left.node.pos);
  let output = source;
  for (const { node, name } of edits) output = output.slice(0, node.getStart(file)) + name + output.slice(node.end);
  output += selected.map(({ text }, index) => `type _T${index} = ${text};\n`).join("");

  assert.ok(output.length < source.length, `Declaration aliases did not shrink ${filename}`);
  assertExpandsToDeclaration(source, output, filename);
  const exported = declarationExports(output, filename, { files });
  assert.deepEqual(exported, moduleExports(program, filename), `Declaration aliases changed the exports of ${filename}`);
  assert.ok(!exported.some(name => aliasName.test(name)), `Declaration aliases are exported from ${filename}`);
  return output;
}
