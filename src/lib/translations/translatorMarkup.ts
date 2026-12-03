/**
 * Listing text to and from the HTML that Azure Translator receives (docs/translations.md). The service is told
 * `textType=html` so that parts marked `class="notranslate"` come back untouched: inline code in backticks, URLs
 * and @usernames. Everything else is escaped, and line breaks travel as <br/>.
 */

/**
 * Kept as written: `code`, a URL (without the punctuation that ends a sentence), an @username, or a file name
 * (`brand-brief.md`, `Next.js`: two or more name characters, a dot, an extension of up to five).
 */
const PROTECTED_PATTERN =
  /`[^`\n]+`|https?:\/\/[^\s<>"`]*[^\s<>"`.,;:!?)]|(?<![\w.@])@[A-Za-z0-9_-]+|(?<![\w.@/-])[\w-]{2,}\.[A-Za-z][A-Za-z0-9]{0,4}\b(?![.\w])/g;

function escape_html(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** A field of a listing as the HTML sent to the translator. */
export function to_translator_html(text: string): string {
  let html = "";
  let last_index = 0;
  for (const match of text.matchAll(PROTECTED_PATTERN)) {
    html += escape_html(text.slice(last_index, match.index));
    html += `<span class="notranslate">${escape_html(match[0])}</span>`;
    last_index = match.index + match[0].length;
  }
  html += escape_html(text.slice(last_index));
  return html.replaceAll(/\r?\n/g, "<br/>");
}

const NAMED_ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", amp: "&" };

function decode_entities(text: string): string {
  return text.replaceAll(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    if (name[0] !== "#") return NAMED_ENTITIES[name.toLowerCase()] ?? entity;
    const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

/** The translator's HTML back as plain listing text: line breaks restored, tags dropped, entities decoded. */
export function from_translator_html(html: string): string {
  const text = html.replaceAll(/<br\s*\/?>/gi, "\n").replaceAll(/<[^>]*>/g, "");
  return decode_entities(text).trim();
}
