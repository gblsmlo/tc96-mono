// Plate JSON: a list of block elements, each with a `type` and children that are elements or text leaves.

export type RichTextLeaf = { text: string; [mark: string]: unknown }
export type RichTextElement = { type: string; children: RichTextNode[]; [attribute: string]: unknown }
export type RichTextNode = RichTextElement | RichTextLeaf
export type RichTextValue = RichTextElement[]

const isElement = (node: RichTextNode): node is RichTextElement => 'children' in node

export const isBlankRichText = (value: RichTextValue | null | undefined): boolean => {
  const pending: RichTextNode[] = [...(value ?? [])]
  while (pending.length > 0) {
    const node = pending.pop() as RichTextNode
    if (isElement(node)) pending.push(...node.children)
    else if (node.text.trim().length > 0) return false
  }
  return true
}

// A body with no text is stored as null, so "has content" is a column check, not a walk.
export const normalizeRichText = (value: RichTextValue | null | undefined): RichTextValue | null =>
  isBlankRichText(value) ? null : (value as RichTextValue)

export const richTextFromPlain = (text: string): RichTextValue => [{ type: 'p', children: [{ text }] }]

// Iterative, so a hostile nesting is refused before a recursive walk reaches it.
export const nestsWithin = (value: unknown, maxDepth: number): boolean => {
  const pending: Array<{ depth: number; node: unknown }> = [{ depth: 0, node: value }]
  while (pending.length > 0) {
    const { depth, node } = pending.pop() as { depth: number; node: unknown }
    if (Array.isArray(node)) {
      for (const child of node) pending.push({ depth, node: child })
      continue
    }
    if (typeof node !== 'object' || node === null || !('children' in node)) continue
    if (depth + 1 > maxDepth) return false
    pending.push({ depth: depth + 1, node: node.children })
  }
  return true
}
