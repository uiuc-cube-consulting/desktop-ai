// Ask the local model to turn a question into 2–3 Drive keyword queries, and parse its reply.
// Small models don't always follow format instructions, so the parser is forgiving.
import type { ChatMessage } from '@/lib/ollama';
import { QUERY_REWRITE_PROMPT } from '@/lib/prompts/system';

export const MAX_QUERIES = 3;

const STOPWORDS = new Set(
  'a an and are as at be but by can could did do does for from had has have how i if in into is it its me my of on or our should so than that the their them then there these they this to us was we were what when where which who why will with would you your'.split(
    ' ',
  ),
);

export function rewriteMessages(question: string): ChatMessage[] {
  return [
    { role: 'system', content: QUERY_REWRITE_PROMPT },
    { role: 'user', content: question },
  ];
}

function cleanQuery(q: string): string {
  return q
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '') // bullets / numbering
    .replace(/^["'`]+|["'`,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fallback: keywords straight from the question. */
export function keywordsFromQuestion(question: string): string[] {
  const words = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return words.length ? [words.slice(0, 4).join(' ')] : [];
}

/** Parse the model's reply into at most 3 distinct, non-empty queries. */
export function parseQueries(reply: string, question: string): string[] {
  let candidates: string[] = [];
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

  // 1) A JSON array anywhere in the reply (possibly inside ```json fences).
  const arrayMatch = text.match(/\[[\s\S]*?\]/);
  if (arrayMatch) {
    try {
      const parsed: unknown = JSON.parse(arrayMatch[0]);
      if (Array.isArray(parsed))
        candidates = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      /* fall through */
    }
  }
  // 2) One query per line.
  if (candidates.length === 0) {
    candidates = text.split('\n').filter((l) => !/^```/.test(l.trim()) && !/:\s*$/.test(l.trim()));
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of candidates) {
    const q = cleanQuery(raw);
    if (!q || q.length > 80 || q.split(' ').length > 6) continue;
    const key = q.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
    if (out.length === MAX_QUERIES) break;
  }
  return out.length ? out : keywordsFromQuestion(question);
}
