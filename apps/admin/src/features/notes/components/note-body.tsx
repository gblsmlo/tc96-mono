import { Fragment, type ReactNode } from 'react'
import type { NoteNode } from '../api/note-record'

type Node = NoteNode

const isText = (node: Node): node is Node & { text: string } => typeof node.text === 'string'

// A mark wraps the text in its own element, outermost last, so a bold italic run nests both.
const MARKS: ReadonlyArray<readonly [string, (children: ReactNode) => ReactNode]> = [
  ['bold', (children) => <strong>{children}</strong>],
  ['italic', (children) => <em>{children}</em>],
  ['underline', (children) => <u>{children}</u>],
  ['strikethrough', (children) => <s>{children}</s>],
  ['code', (children) => <code className="rounded bg-muted px-1">{children}</code>],
  ['highlight', (children) => <mark>{children}</mark>],
]

const isSafeUrl = (url: unknown): url is string => typeof url === 'string' && /^(https?:|mailto:|\/)/.test(url)

function renderNode(node: Node, key: number): ReactNode {
  if (isText(node)) {
    const marked = MARKS.reduce<ReactNode>(
      (children, [mark, wrap]) => (node[mark] ? wrap(children) : children),
      node.text,
    )
    return <Fragment key={key}>{marked}</Fragment>
  }
  const children = Array.isArray(node.children)
    ? (node.children as Node[]).map((child, index) => renderNode(child, index))
    : null
  switch (node.type) {
    case 'p':
      return (
        <p className="my-2 first:mt-0 last:mb-0" key={key}>
          {children}
        </p>
      )
    case 'h2':
      return (
        <h2 className="mt-4 mb-2 font-semibold text-lg first:mt-0" key={key}>
          {children}
        </h2>
      )
    case 'h3':
      return (
        <h3 className="mt-3 mb-1 font-semibold first:mt-0" key={key}>
          {children}
        </h3>
      )
    case 'blockquote':
      return (
        <blockquote className="my-2 border-border border-s-2 ps-4 italic" key={key}>
          {children}
        </blockquote>
      )
    case 'ul':
      return (
        <ul className="my-2 list-disc ps-6" key={key}>
          {children}
        </ul>
      )
    case 'ol':
      return (
        <ol className="my-2 list-decimal ps-6" key={key}>
          {children}
        </ol>
      )
    case 'li':
      return <li key={key}>{children}</li>
    case 'a':
      return isSafeUrl(node.url) ? (
        <a
          className="text-primary underline underline-offset-2"
          href={node.url}
          key={key}
          rel="noopener noreferrer"
          target="_blank"
        >
          {children}
        </a>
      ) : (
        <span key={key}>{children}</span>
      )
    case 'lic':
      return <span key={key}>{children}</span>
    default:
      return <div key={key}>{children}</div>
  }
}

/**
 * A note's body for a reader who may not change it: the same rich text the editor shows, with no editor around it.
 * The editor has no read-only mode, so the common blocks and marks are drawn here; a block this does not know shows
 * its text without its style.
 */
export function NoteBody({ body }: { body: Node[] }) {
  return <div data-slot="note-body">{body.map((node, index) => renderNode(node, index))}</div>
}
