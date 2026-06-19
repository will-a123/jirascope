// Extract plain text from a Jira description. REST v3 returns Atlassian
// Document Format (ADF, a nested node tree); REST v2 returns a plain string.
// Handles both. Returns null when there is no usable text.

interface AdfNode {
  type?: string;
  text?: string;
  content?: AdfNode[];
}

const BLOCK_TYPES = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "listItem",
  "codeBlock",
  "rule",
]);

function nodeText(node: AdfNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const kids = Array.isArray(node.content) ? node.content.map(nodeText).join("") : "";
  return node.type && BLOCK_TYPES.has(node.type) ? `${kids}\n` : kids;
}

export function descriptionText(desc: unknown): string | null {
  if (desc == null) return null;
  if (typeof desc === "string") return desc.trim() || null;
  if (typeof desc !== "object") return null;
  const text = nodeText(desc as AdfNode)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || null;
}
