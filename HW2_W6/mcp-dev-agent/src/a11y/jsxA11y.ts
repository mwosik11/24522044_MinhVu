import ts from 'typescript';
import type { A11yViolation } from './types.js';

export interface SourceViolation extends A11yViolation {
  line: number;
  column: number;
  /** true when propose_a11y_patch rewrites it automatically */
  autoFixed: boolean;
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

const NON_INTERACTIVE = new Set(['div', 'span', 'li', 'p', 'section', 'article', 'td', 'tr', 'header', 'footer', 'label']);
const CONTROLS = new Set(['input', 'select', 'textarea']);

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function attr(node: Opening, name: string): ts.JsxAttribute | undefined {
  return node.attributes.properties.find(
    (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === name,
  );
}

const hasSpread = (node: Opening) => node.attributes.properties.some(ts.isJsxSpreadAttribute);

function staticText(init: ts.JsxAttribute['initializer']): string | undefined {
  if (!init) return 'true';
  if (ts.isStringLiteral(init)) return init.text;
  if (ts.isJsxExpression(init) && init.expression && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression))) {
    return init.expression.text;
  }
  if (ts.isJsxExpression(init) && init.expression && ts.isNumericLiteral(init.expression)) return init.expression.text;
  return undefined;
}

function hasTextContent(element: ts.JsxElement): boolean {
  return element.children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0;
    if (ts.isJsxExpression(child)) return child.expression !== undefined; // {label}
    if (ts.isJsxElement(child)) return hasTextContent(child);
    return false;
  });
}

function scriptKind(file: string) {
  return file.endsWith('.jsx') ? ts.ScriptKind.JSX : ts.ScriptKind.TSX;
}

/** Syntax errors only (no type checking): used to refuse broken inputs and to verify our own output. */
export function syntaxErrors(file: string, source: string): string[] {
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
  });
  return (result.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
}

export interface AnalysisResult {
  violations: SourceViolation[];
  fixed: string;
}

/**
 * Finds JSX accessibility defects and computes the fixed source in one pass.
 * Auto-fixes are limited to mechanical, behaviour-preserving rewrites; anything that needs
 * human wording (alt text, labels, button names) is reported but left untouched.
 */
export function analyzeJsx(file: string, source: string): AnalysisResult {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind(file));
  const violations: SourceViolation[] = [];
  const edits: Edit[] = [];

  const at = (node: ts.Node) => {
    const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    return { line: line + 1, column: character + 1 };
  };
  const removeAttr = (a: ts.JsxAttribute) => edits.push({ start: a.getFullStart(), end: a.getEnd(), text: '' });

  const visitOpening = (opening: Opening, element: ts.JsxElement | undefined) => {
    if (!ts.isIdentifier(opening.tagName)) return;
    const tag = opening.tagName.text;
    if (tag[0] !== tag[0]?.toLowerCase()) return; // components are checked where they render HTML
    const pos = at(opening);
    const where = `<${tag}> line ${pos.line}`;
    const onClick = attr(opening, 'onClick');

    // 1. Clickable <div>/<span>/<a> without href → real <button type="button">
    const anchorWithoutHref = tag === 'a' && !attr(opening, 'href');
    if (onClick && (NON_INTERACTIVE.has(tag) || anchorWithoutHref) && !hasSpread(opening)) {
      const role = attr(opening, 'role');
      const roleValue = role ? staticText(role.initializer) : undefined;
      if (!roleValue || roleValue === 'button') {
        edits.push({ start: opening.tagName.getStart(sf), end: opening.tagName.getEnd(), text: 'button' });
        if (!attr(opening, 'type')) edits.push({ start: opening.tagName.getEnd(), end: opening.tagName.getEnd(), text: ' type="button"' });
        if (role) removeAttr(role);
        const tabIndex = attr(opening, 'tabIndex');
        if (tabIndex) removeAttr(tabIndex);
        if (element) edits.push({ start: element.closingElement.tagName.getStart(sf), end: element.closingElement.tagName.getEnd(), text: 'button' });
        violations.push({
          ...pos,
          rule: 'clickable-non-interactive',
          wcag: '2.1.1',
          impact: 'serious',
          target: where,
          message: `<${tag} onClick> is not keyboard-operable: rewritten as <button type="button">`,
          autoFixed: true,
        });
        return;
      }
    }

    // 2. <button onClick> without type → defaults to type="submit" inside forms
    if (tag === 'button' && onClick && !attr(opening, 'type') && !hasSpread(opening)) {
      edits.push({ start: opening.tagName.getEnd(), end: opening.tagName.getEnd(), text: ' type="button"' });
      violations.push({
        ...pos,
        rule: 'button-type',
        wcag: 'best-practice',
        impact: 'minor',
        target: where,
        message: 'Action button without type submits enclosing forms: added type="button"',
        autoFixed: true,
      });
    }

    // 3. Icon-only button without accessible name → needs human wording
    if (tag === 'button' && element && !hasTextContent(element) && !attr(opening, 'aria-label') && !attr(opening, 'aria-labelledby') && !attr(opening, 'title')) {
      violations.push({
        ...pos,
        rule: 'button-name',
        wcag: '4.1.2',
        impact: 'critical',
        target: where,
        message: 'Button has no text content or aria-label: add a visible label or aria-label',
        autoFixed: false,
      });
    }

    // 4. <img> without alt → alt="" (decorative) proposed, flagged for review
    if (tag === 'img' && !attr(opening, 'alt') && !hasSpread(opening)) {
      edits.push({ start: opening.tagName.getEnd(), end: opening.tagName.getEnd(), text: ' alt=""' });
      violations.push({
        ...pos,
        rule: 'image-alt',
        wcag: '1.1.1',
        impact: 'critical',
        target: where,
        message: 'Image had no alt: added alt="" (decorative). REVIEW: write a description if the image carries meaning',
        autoFixed: true,
      });
    }

    // 5. Positive tabIndex breaks the natural focus order
    const tabIndex = attr(opening, 'tabIndex');
    const tabValue = tabIndex ? Number(staticText(tabIndex.initializer)) : NaN;
    if (tabIndex && tabValue > 0) {
      edits.push({ start: tabIndex.getStart(sf), end: tabIndex.getEnd(), text: 'tabIndex={0}' });
      violations.push({
        ...pos,
        rule: 'tabindex-positive',
        wcag: '2.4.3',
        impact: 'serious',
        target: where,
        message: `tabIndex=${tabValue} overrides the natural focus order: set to 0`,
        autoFixed: true,
      });
    }

    // 6. Form control without id/aria-label → cannot be associated with a label
    if (CONTROLS.has(tag) && staticText(attr(opening, 'type')?.initializer) !== 'hidden' && !attr(opening, 'id') && !attr(opening, 'aria-label') && !attr(opening, 'aria-labelledby') && !hasSpread(opening)) {
      violations.push({
        ...pos,
        rule: 'label',
        wcag: '1.3.1',
        impact: 'critical',
        target: where,
        message: 'Form control has no id/aria-label: pair it with <label htmlFor={useId()}>',
        autoFixed: false,
      });
    }
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node)) visitOpening(node.openingElement, node);
    else if (ts.isJsxSelfClosingElement(node)) visitOpening(node, undefined);
    ts.forEachChild(node, visit);
  };
  visit(sf);

  // Apply from the end of the file backwards so earlier offsets stay valid
  const ordered = edits.toSorted((a, b) => b.start - a.start || b.end - a.end);
  let fixed = source;
  for (const edit of ordered) fixed = fixed.slice(0, edit.start) + edit.text + fixed.slice(edit.end);

  violations.sort((a, b) => a.line - b.line || a.column - b.column);
  return { violations, fixed };
}