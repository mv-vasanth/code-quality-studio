import { theme } from "../../shared/theme.js";

/**
 * A small, safe markdown renderer for skill bodies.
 *
 * Builds React elements rather than injecting HTML, so a skill uploaded by a
 * user cannot smuggle markup into the studio. Covers what skills use:
 * headings, paragraphs, lists, fenced code, quotes, rules, and inline
 * code / bold / italic / http(s) links.
 */
const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\(https?:\/\/[^)\s]+\))|(\*[^*\s][^*]*\*)/g;

function inline(text, keyBase) {
  const out = [];
  let last = 0, n = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0], key = `${keyBase}-${n++}`;
    if (m[1]) out.push(<code key={key} style={{ fontFamily: theme.fontMono, fontSize: "0.88em", background: "#f1f5f9", padding: "1px 5px", borderRadius: 4 }}>{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={key}>{t.slice(2, -2)}</strong>);
    else if (m[3]) {
      const [, label, href] = t.match(/\[([^\]]+)\]\(([^)]+)\)/);
      out.push(<a key={key} href={href} target="_blank" rel="noreferrer noopener" style={{ color: theme.color.primary }}>{label}</a>);
    } else out.push(<em key={key}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ source }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  const k = () => blocks.length;

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={k()} style={{ background: "#0f172a", color: "#e2e8f0", borderRadius: 8, padding: "12px 14px", overflow: "auto", fontSize: 12.5, fontFamily: theme.fontMono, margin: "10px 0" }}>
          <code>{buf.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const size = [0, 26, 20, 16, 14][level];
      blocks.push(<div key={k()} role="heading" aria-level={level} style={{ fontSize: size, fontWeight: 700, color: theme.color.text, margin: level === 1 ? "6px 0 12px" : "20px 0 8px" }}>{inline(h[2], `h${k()}`)}</div>);
      i++; continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ""));
        i++;
      }
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={k()} style={{ margin: "6px 0 10px", paddingLeft: 22, color: theme.color.textSecondary, fontSize: 13.5, lineHeight: 1.65 }}>
          {items.map((it, j) => <li key={j}>{inline(it, `l${k()}-${j}`)}</li>)}
        </Tag>,
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(<blockquote key={k()} style={{ margin: "10px 0", padding: "4px 12px", borderLeft: `3px solid ${theme.color.primaryBorder}`, color: theme.color.textSecondary, fontSize: 13.5 }}>{inline(buf.join(" "), `q${k()}`)}</blockquote>);
      continue;
    }

    if (/^---+\s*$/.test(line)) { blocks.push(<hr key={k()} style={{ border: 0, borderTop: `1px solid ${theme.color.border}`, margin: "16px 0" }} />); i++; continue; }
    if (!line.trim()) { i++; continue; }

    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>\s?|\s*([-*]|\d+\.)\s+|---+\s*$)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push(<p key={k()} style={{ margin: "6px 0 10px", color: theme.color.textSecondary, fontSize: 13.5, lineHeight: 1.7 }}>{inline(buf.join(" "), `p${k()}`)}</p>);
  }
  return <div>{blocks}</div>;
}
