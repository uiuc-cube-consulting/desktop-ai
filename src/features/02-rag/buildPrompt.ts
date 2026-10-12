// Turn retrieved context + chat history into the messages we send to Ollama.
import type { ChatMessage } from '@/lib/ollama';
import { SYSTEM_PROMPT } from '@/lib/prompts/system';
import type { RetrievedContext, Source } from '@/lib/types';

export interface PromptBudget {
  /** Rough character budget for all sources together (~4 chars per token). */
  maxSourceChars: number;
  /** Per-source cap so one long Drive doc can't crowd out everything else. */
  maxCharsPerSource: number;
  /** How many previous messages to keep. */
  maxHistoryMessages: number;
}

export const DEFAULT_BUDGET: PromptBudget = {
  maxSourceChars: 14_000, // ~3.5k tokens of an 8k context window
  maxCharsPerSource: 4_000,
  maxHistoryMessages: 10,
};

export function sourceLabel(s: Source): string {
  switch (s.kind) {
    case 'chat':
      return `Earlier project chat (past AI answer, may be wrong): "${s.title}"`;
    case 'note':
      return `Project note: "${s.title}"`;
    case 'drive':
      return `Google Drive file: "${s.title}"`;
  }
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastBreak = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. '));
  return `${lastBreak > max * 0.6 ? cut.slice(0, lastBreak + 1) : cut}\n[…truncated]`;
}

/**
 * Pick which contexts fit the budget, in score order. Returns them numbered from 1;
 * the index in the returned array + 1 is the citation number.
 */
export function selectContexts(contexts: RetrievedContext[], budget = DEFAULT_BUDGET) {
  const sorted = [...contexts].sort((a, b) => b.score - a.score);
  const chosen: RetrievedContext[] = [];
  let used = 0;
  for (const c of sorted) {
    if (c.source.kind === 'drive' && c.source.unsupported) {
      chosen.push({ ...c, text: '' }); // still shown as a card, adds no text
      continue;
    }
    const text = truncate(c.text, budget.maxCharsPerSource);
    if (used + text.length > budget.maxSourceChars) continue;
    used += text.length;
    chosen.push({ ...c, text });
  }
  return chosen;
}

/** Neutralise anything in source text that looks like our delimiters. */
function escapeSourceText(text: string): string {
  return text.replace(/<\/?(sources|source)[^>]*>/gi, '');
}

export function formatSources(contexts: RetrievedContext[]): string {
  if (contexts.length === 0) {
    return "<sources>\n(no project sources found)\n</sources>\nThere are NO sources for this question. Do not write any [n] citations. If the answer depends on project facts, say you don't know.";
  }
  const body = contexts
    .map((c, i) => {
      const text = c.text
        ? escapeSourceText(c.text)
        : '(file found but its type is not supported yet; mention it by name only)';
      return `<source id="${i + 1}" label="${sourceLabel(c.source).replace(/"/g, "'")}">\n${text}\n</source>`;
    })
    .join('\n\n');
  return `<sources>\n${body}\n</sources>`;
}

export function buildMessages(opts: {
  history: ChatMessage[];
  question: string;
  contexts: RetrievedContext[];
  projectName?: string | null;
  budget?: PromptBudget;
}): ChatMessage[] {
  const budget = opts.budget ?? DEFAULT_BUDGET;
  const history = opts.history.filter((m) => m.role !== 'system').slice(-budget.maxHistoryMessages);
  const scopeLine = opts.projectName
    ? `This chat belongs to the project "${opts.projectName}".`
    : 'This is a cross-project chat; sources may come from several projects.';
  return [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\n${scopeLine}` },
    ...history,
    {
      role: 'user',
      content: `${formatSources(opts.contexts)}\n\nQuestion: ${opts.question}`,
    },
  ];
}

/**
 * Remove citation markers that don't point at a real source (small models sometimes invent
 * [3] when there are only 2 sources, or cite when there are none). Shown text never claims a
 * source that doesn't exist.
 */
export function stripInvalidCitations(answer: string, sourceCount: number): string {
  return answer.replace(/\[(\d{1,3})\](?![(:])/g, (whole, n: string) => {
    const i = Number(n);
    return i >= 1 && i <= sourceCount ? whole : '';
  });
}

/** Which citation numbers does the answer actually use? (For highlighting cards.) */
export function citedNumbers(answer: string, sourceCount: number): number[] {
  const found = new Set<number>();
  for (const m of answer.matchAll(/\[(\d+)\]/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= sourceCount) found.add(n);
  }
  return [...found].sort((a, b) => a - b);
}
