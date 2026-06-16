export interface Segment {
  type: "text" | "link";
  text: string;
  href?: string;
}

// Markdown link [label](url)  OR  a bare http(s) URL.
const PATTERN = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)/g;
const TRAILING = /[.,;:)\]]+$/;

// Split a comment body into plain-text and link segments. Recognizes
// markdown-style links and autolinks bare URLs; trailing punctuation on a bare
// URL is kept as text so "see https://x.com." doesn't swallow the period.
export function linkify(input: string): Segment[] {
  const segs: Segment[] = [];
  let last = 0;

  for (const m of input.matchAll(PATTERN)) {
    const idx = m.index ?? 0;
    if (idx > last) segs.push({ type: "text", text: input.slice(last, idx) });

    if (m[1] && m[2]) {
      segs.push({ type: "link", text: m[1], href: m[2] });
    } else {
      let href = m[3];
      const trail = href.match(TRAILING)?.[0] ?? "";
      if (trail) href = href.slice(0, href.length - trail.length);
      segs.push({ type: "link", text: href, href });
      if (trail) segs.push({ type: "text", text: trail });
    }
    last = idx + m[0].length;
  }

  if (last < input.length) segs.push({ type: "text", text: input.slice(last) });
  if (segs.length === 0) segs.push({ type: "text", text: input });
  return segs;
}
