/**
 * Minimal markdown-lite renderer for editable content pages.
 * Supports: ## / ### headings, **bold**, *italic*, - lists,
 * 1. ordered lists, [text](url) links, blank-line paragraphs.
 * All output is React elements (no dangerouslySetInnerHTML).
 */
import Link from "next/link";
import * as React from "react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b${i}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      nodes.push(<em key={`${keyPrefix}-i${i}`}>{token.slice(1, -1)}</em>);
    } else {
      const m = token.match(/\[([^\]]+)\]\(([^)]+)\)/);
      if (m) {
        const href = m[2];
        if (href.startsWith("/")) {
          nodes.push(<Link key={`${keyPrefix}-l${i}`} href={href} className="text-brand-600 underline underline-offset-2 hover:text-brand-700">{m[1]}</Link>);
        } else {
          nodes.push(<a key={`${keyPrefix}-l${i}`} href={href} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline underline-offset-2 hover:text-brand-700">{m[1]}</a>);
        }
      }
    }
    last = match.index + token.length;
    i++;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function RichText({ content, className }: { content: string; className?: string }) {
  const lines = (content ?? "").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: React.ReactNode[] = [];
  let ordered = false;

  const flushList = () => {
    if (list.length) {
      blocks.push(
        ordered ? (
          <ol key={`ol-${blocks.length}`} className="my-4 list-decimal space-y-1.5 ps-6">{list}</ol>
        ) : (
          <ul key={`ul-${blocks.length}`} className="my-4 list-disc space-y-1.5 ps-6">{list}</ul>
        ),
      );
      list = [];
    }
  };

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    if (!line.trim()) { flushList(); return; }
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    const oli = line.match(/^\s*\d+\.\s+(.*)$/);
    if (li) { ordered = false; list.push(<li key={idx}>{renderInline(li[1], `li${idx}`)}</li>); return; }
    if (oli) { ordered = true; list.push(<li key={idx}>{renderInline(oli[1], `oli${idx}`)}</li>); return; }
    flushList();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      blocks.push(
        level <= 2
          ? <h2 key={idx} className="mt-8 mb-3 text-xl font-bold text-charcoal-900">{renderInline(h[2], `h${idx}`)}</h2>
          : <h3 key={idx} className="mt-6 mb-2 text-base font-bold text-charcoal-900">{renderInline(h[2], `h${idx}`)}</h3>,
      );
      return;
    }
    blocks.push(<p key={idx} className="my-3 leading-relaxed">{renderInline(line, `p${idx}`)}</p>);
  });
  flushList();

  return <div className={className}>{blocks}</div>;
}
