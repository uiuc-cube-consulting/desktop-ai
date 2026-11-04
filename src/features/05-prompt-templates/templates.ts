// {{placeholder}} handling for prompt templates.

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_ -]+?)\s*\}\}/g;

/** Unique placeholder names, in order of first appearance. */
export function extractPlaceholders(body: string): string[] {
  const seen: string[] = [];
  for (const m of body.matchAll(PLACEHOLDER)) {
    const name = m[1]!;
    if (!seen.includes(name)) seen.push(name);
  }
  return seen;
}

/** What a field left blank becomes, so raw {{braces}} never reach the message or the model. */
export const BLANK_FIELD = '(not specified)';

/** Replace every {{name}} with its value; blank or missing values become BLANK_FIELD. */
export function fillTemplate(body: string, values: Record<string, string>): string {
  return body.replace(PLACEHOLDER, (_whole, name: string) => {
    const v = values[name]?.trim();
    return v ? v : BLANK_FIELD;
  });
}

/** "client_name" -> "Client name" for form labels. */
export function placeholderLabel(name: string): string {
  const s = name.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Placeholders that look like they want a paragraph get a textarea. */
export function isLongField(name: string): boolean {
  return /notes|points|context|details|text|body|content|transcript/i.test(name);
}

/** Composer "/" command: filter templates by what the user typed after the slash. */
export function matchTemplates<T extends { title: string; description: string | null }>(
  templates: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return templates;
  return templates.filter(
    (t) => t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q),
  );
}
