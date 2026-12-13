import ts from 'typescript'

/** A JSX opening tag, whether it belongs to `<x>...</x>` or a self-closing `<x />`. */
export type JsxTag = {
  name: string
  opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement
  element: ts.JsxElement | ts.JsxSelfClosingElement
  attributes: Set<string>
  line: number
  column: number
}

export function parseJsx(fileName: string, source: string): ts.SourceFile {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.JSX
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind)
}

/** Walks the AST and returns every JSX tag with its attribute names and 1-based position. */
export function collectJsxTags(sourceFile: ts.SourceFile): JsxTag[] {
  const tags: JsxTag[] = []

  const visit = (node: ts.Node): void => {
    let opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement | undefined
    if (ts.isJsxElement(node)) opening = node.openingElement
    else if (ts.isJsxSelfClosingElement(node)) opening = node

    if (opening && (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node))) {
      const attributes = new Set<string>()
      for (const attr of opening.attributes.properties) {
        if (ts.isJsxAttribute(attr)) attributes.add(attr.name.getText(sourceFile))
      }
      const position = sourceFile.getLineAndCharacterOfPosition(opening.getStart(sourceFile))
      tags.push({
        name: opening.tagName.getText(sourceFile),
        opening,
        element: node,
        attributes,
        line: position.line + 1,
        column: position.character + 1,
      })
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return tags
}

/** Native elements that already support keyboard focus and activation. */
export const INTERACTIVE_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary', 'option', 'label'])

/** Lowercase intrinsic element (div, span, …) that is not natively interactive but handles clicks. */
export function isClickableNonInteractive(tag: JsxTag): boolean {
  const intrinsic = /^[a-z]/.test(tag.name)
  return intrinsic && !INTERACTIVE_TAGS.has(tag.name) && tag.attributes.has('onClick')
}