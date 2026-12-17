import { Fragment, type ReactNode } from 'react';

/** Renders the small, safe markup used by editable pages: "## heading", "- list item", paragraphs, and [[placeholders]]. No HTML is interpreted. */
export function inline(text: string): ReactNode[] {
  return text.split(/(\[\[[^\]]+\]\])/g).map((part, i) =>
    part.startsWith('[[') ? <span key={i} className="placeholder">{part.slice(2, -2)}</span> : <Fragment key={i}>{part}</Fragment>,
  );
}

export function RichText({ body }: { body: string }) {
  const blocks = body.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <div className="prose-gd">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines[0].startsWith('## ')) {
          return (
            <Fragment key={i}>
              <h2>{inline(lines[0].slice(3))}</h2>
              {lines.length > 1 && <p>{inline(lines.slice(1).join(' '))}</p>}
            </Fragment>
          );
        }
        if (lines.every((l) => l.startsWith('- '))) {
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>;
        }
        return <p key={i}>{inline(lines.join(' '))}</p>;
      })}
    </div>
  );
}
