import ts from 'typescript';
import { isPlaceholder, mask, SECRET_NAME } from './mask.js';
import type { Finding } from './types.js';

export const AST_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (/\.(?:m|c)?js$/.test(file)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function nameOf(node: ts.Node): string | undefined {
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)) {
    return node.argumentExpression.text;
  }
  return undefined;
}

function literalValue(node: ts.Expression | undefined): string | undefined {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return literalValue(node.expression);
  }
  return undefined;
}

/**
 * Finds string literals assigned to credential-looking names, e.g.
 *   const stripeSecret = "…";   config.apiKey = "…";   { clientSecret: "…" }
 * Regexes miss these when the value has no provider prefix; the AST does not care about the value format.
 */
export function findHardcodedCredentials(file: string, relative: string, source: string): Finding[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind(file));
  const findings: Finding[] = [];

  const report = (name: string, valueNode: ts.Node, value: string) => {
    if (!SECRET_NAME.test(name) || isPlaceholder(value)) return;
    const { line, character } = sf.getLineAndCharacterOfPosition(valueNode.getStart(sf));
    findings.push({
      rule: 'hardcoded-credential',
      severity: 'high',
      file: relative,
      line: line + 1,
      column: character + 1,
      message: `"${name}" is assigned a hard-coded string: load it from process.env on the server instead`,
      preview: `${name} = ${mask(value)}`,
    });
  };

  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const value = literalValue(node.initializer);
      if (value !== undefined && node.initializer) report(node.name.text, node.initializer, value);
    } else if (ts.isPropertyAssignment(node)) {
      const name = nameOf(node.name);
      const value = literalValue(node.initializer);
      if (name && value !== undefined) report(name, node.initializer, value);
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken
    ) {
      const name = nameOf(node.left);
      const value = literalValue(node.right);
      if (name && value !== undefined) report(name, node.right, value);
    } else if (ts.isPropertyDeclaration(node)) {
      const name = nameOf(node.name);
      const value = literalValue(node.initializer);
      if (name && value !== undefined && node.initializer) report(name, node.initializer, value);
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return findings;
}