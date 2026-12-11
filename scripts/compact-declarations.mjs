import assert from "node:assert/strict";
import ts from "typescript";

const trivia = new Set([
  ts.SyntaxKind.WhitespaceTrivia, ts.SyntaxKind.NewLineTrivia, ts.SyntaxKind.SingleLineCommentTrivia,
  ts.SyntaxKind.MultiLineCommentTrivia, ts.SyntaxKind.ShebangTrivia
]);

function scan (source, filename = "declaration.d.ts") {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  assert.equal(file.parseDiagnostics.length, 0, `Invalid declaration ${filename}: ${file.parseDiagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")).join("; ")}`);
  const tokens = [];
  const structure = [];
  const visit = node => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    structure.push(node.kind);
    const children = node.getChildren(file);
    if (children.length) children.forEach(visit);
    else if (node.end > node.getStart(file)) tokens.push({ kind: node.kind, start: node.getStart(file), end: node.end });
  };
  visit(file);
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard);
  const pieces = [];
  let position = 0;
  for (const token of [...tokens, { kind: ts.SyntaxKind.EndOfFileToken, start: source.length, end: source.length }]) {
    assert.ok(token.start >= position, `Overlapping declaration tokens in ${filename}`);
    scanner.setText(source, position, token.start - position);
    for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
      assert.ok(trivia.has(kind), `Unexpected ${ts.SyntaxKind[kind]} between declaration tokens in ${filename}`);
      pieces.push({ kind, text: scanner.getTokenText() });
    }
    if (token.end > token.start) pieces.push({ kind: token.kind, text: source.slice(token.start, token.end), token: true });
    position = token.end;
  }
  return { pieces, structure };
}

export function declarationTokens (source, filename) {
  const { pieces, structure } = scan(source, filename);
  const comment = piece => !piece.token && piece.kind !== ts.SyntaxKind.WhitespaceTrivia && piece.kind !== ts.SyntaxKind.NewLineTrivia;
  const lines = [];
  let separated = false;
  for (const piece of pieces) {
    if (piece.kind === ts.SyntaxKind.NewLineTrivia && !piece.token) separated = true;
    else if (piece.token || comment(piece)) {
      lines.push(separated);
      separated = false;
    }
  }
  return {
    tokens: pieces.filter(piece => piece.token).map(piece => `${ts.SyntaxKind[piece.kind]}:${piece.text}`),
    comments: pieces.filter(comment).map(piece => piece.text),
    lines,
    structure
  };
}

export function assertSameDeclaration (original, compact, filename = "declaration.d.ts") {
  const before = declarationTokens(original, filename);
  const after = declarationTokens(compact, filename);
  for (const part of ["tokens", "comments", "lines", "structure"]) {
    assert.deepEqual(after[part], before[part], `Declaration ${part} changed in ${filename}`);
  }
}

export function compactDeclaration (source, filename) {
  const { pieces } = scan(source, filename);
  let output = "";
  let lineStart = true;
  let space = false;
  for (const piece of pieces) {
    if (!piece.token && piece.kind === ts.SyntaxKind.WhitespaceTrivia) {
      space = !lineStart;
    } else if (!piece.token && piece.kind === ts.SyntaxKind.NewLineTrivia) {
      if (!lineStart) output += "\n";
      lineStart = true;
      space = false;
    } else {
      output += `${space ? " " : ""}${piece.text}`;
      lineStart = false;
      space = false;
    }
  }
  if (output && !lineStart) output += "\n";
  assertSameDeclaration(source, output, filename);
  return output;
}
