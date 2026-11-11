// Turn retrieved context + chat history into the messages we send to Ollama.
import { DEFAULT_NUM_CTX, type ChatMessage } from '@/lib/ollama';
import { SYSTEM_PROMPT } from '@/lib/prompts/system';
import type { RetrievedContext, Source } from '@/lib/types';
import { fitAttachments, formatAttachments, type PastedText } from '@/lib/pastedText';
import type { FittedFileText } from '@/features/31-chat-attachments/fileAttachments';

export interface PromptBudget {
  /** Rough character budget for all sources together (~4 chars per token). */
  maxSourceChars: number;
  /** Per-source cap so one long Drive doc can't crowd out everything else. */
  maxCharsPerSource: number;
  /** How many previous messages to keep. */
  maxHistoryMessages: number;
  /** Pasted text attached to the question, all attachments together. */
  maxAttachmentChars: number;
}

/** Rough characters per token, used for every budget here. */
const CHARS_PER_TOKEN = 4;
/** Room kept for recent history and for the answer itself (~1.5k tokens each). */
const HISTORY_RESERVE_CHARS = 6_000;
const ANSWER_RESERVE_CHARS = 6_000;
const MAX_SOURCE_CHARS = 14_000; // ~3.5k tokens of an 8k context window

export const DEFAULT_BUDGET: PromptBudget = {
  maxSourceChars: MAX_SOURCE_CHARS,
  maxCharsPerSource: 4_000,
  maxHistoryMessages: 10,
  // Whatever the context window has left once the full source budget is reserved, so pasted
  // text never pushes retrieved sources out (Ollama would silently drop the start instead).
  maxAttachmentChars:
    DEFAULT_NUM_CTX * CHARS_PER_TOKEN -
    SYSTEM_PROMPT.length -
    MAX_SOURCE_CHARS -
    HISTORY_RESERVE_CHARS -
    ANSWER_RESERVE_CHARS,
};

/**
 * How a source is introduced to the model. `projectName` is passed only in cross-project
 * chats, where sources come from several clients and the model must not mix them up.
 */
export function sourceLabel(s: Source, projectName?: string): string {
  const from = projectName ? ` from project "${projectName}"` : '';
  switch (s.kind) {
    case 'chat':
      return `Earlier project chat${from} (past AI answer, may be wrong): "${s.title}"`;
    case 'note':
      return `Project note${from}: "${s.title}"`;
    case 'drive':
      return `Google Drive file: "${s.title}"`;
    case 'file':
      return `Attached file: "${s.name}"`;
  }
}

/** The project a chat/note source belongs to, if names were given (cross-project chats). */
function projectOf(s: Source, projectNames?: ReadonlyMap<string, string>): string | undefined {
  if (!projectNames || s.kind === 'drive' || s.kind === 'file' || !s.projectId) return undefined;
  return projectNames.get(s.projectId);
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

export function formatSources(
  contexts: RetrievedContext[],
  projectNames?: ReadonlyMap<string, string>,
): string {
  if (contexts.length === 0) {
    return "<sources>\n(no project sources found)\n</sources>\nThere are NO sources for this question. Do not write any [n] citations, and do not name any file, document or folder: you haven't seen any. If the answer depends on project facts, say you don't know.";
  }
  const body = contexts
    .map((c, i) => {
      const text = c.text
        ? escapeSourceText(c.text)
        : '(file found but its type is not supported yet; mention it by name only)';
      const label = sourceLabel(c.source, projectOf(c.source, projectNames));
      return `<source id="${i + 1}" label="${label.replace(/"/g, "'")}">\n${text}\n</source>`;
    })
    .join('\n\n');
  return `<sources>\n${body}\n</sources>`;
}

export function buildMessages(opts: {
  history: ChatMessage[];
  question: string;
  contexts: RetrievedContext[];
  projectName?: string | null;
  /** projectId → name. Used only in cross-project chats (no `projectName`). */
  projectNames?: ReadonlyMap<string, string>;
  /** Pasted text sent with this question (#90). */
  attachments?: PastedText[];
  /**
   * Pre-fitted file contexts attached from the laptop (issue 108). They appear as numbered
   * sources after RAG sources so the model can cite them with [n].
   */
  fileContexts?: FittedFileText[];
  budget?: PromptBudget;
}): ChatMessage[] {
  const budget = opts.budget ?? DEFAULT_BUDGET;
  const history = opts.history.filter((m) => m.role !== 'system').slice(-budget.maxHistoryMessages);
  const scopeLine = opts.projectName
    ? `This chat belongs to the project "${opts.projectName}".`
    : "This is a cross-project chat; sources come from several different client projects, and each source label says which project it is from. When you use a source, name its project. Never attribute one project's facts, numbers or recommendations to another project.";
  const projectNames = opts.projectName ? undefined : opts.projectNames;
  const pasted = opts.attachments?.length
    ? `${formatAttachments(fitAttachments(opts.attachments, budget.maxAttachmentChars))}\n\n`
    : '';
  const question =
    opts.question ||
    (opts.attachments?.length ? 'Use the pasted text above.' : 'Use the attached file above.');

  // File contexts are appended as numbered sources after RAG sources.
  const fileContexts = opts.fileContexts ?? [];
  let sourcesBlock = formatSources(opts.contexts, projectNames);
  if (fileContexts.length > 0) {
    const startN = opts.contexts.length + 1;
    const fileParts = fileContexts
      .map((f, i) => {
        const n = startN + i;
        const label = `Attached file: '${f.name.replace(/'/g, "\\'")}'`;
        const text = f.text
          ? escapeSourceText(f.text)
          : '(no text extracted from this file; it may be a scanned image)';
        return `<source id="${n}" label="${label}">\n${text}\n</source>`;
      })
      .join('\n\n');

    if (opts.contexts.length === 0) {
      sourcesBlock = `<sources>\n${fileParts}\n</sources>`;
    } else {
      sourcesBlock = sourcesBlock.replace('</sources>', `\n\n${fileParts}\n</sources>`);
    }
  }

  return [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\n${scopeLine}` },
    ...history,
    {
      role: 'user',
      content: `${sourcesBlock}\n\n${pasted}Question: ${question}`,
    },
  ];
}

/**
 * Remove citation markers that don't point at a real source (small models sometimes invent
 * [3] when there are only 2 sources, or cite when there are none). Shown text never claims a
 * source that doesn't exist. Grouped citations ([1, 9]) are split into single markers ([1]) so
 * the saved message, its search index and copied text match what Markdown's linkCitations shows.
 */
export function stripInvalidCitations(answer: string, sourceCount: number): string {
  return answer.replace(/\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\](?![(:])/g, (_whole, numbers: string) => {
    return numbers
      .split(',')
      .map((n) => Number(n.trim()))
      .filter((i) => i >= 1 && i <= sourceCount)
      .map((i) => `[${i}]`)
      .join('');
  });
}

// A file name with an extension ("shortlist.xlsx"; the last word is enough, since known names
// are matched as substrings), or a quoted name followed by a word for a document
// ("the "Expansion Plan" document").
const FILE_WITH_EXTENSION =
  /\b[\w()&-][\w()&.-]*\.(?:pdf|docx?|xlsx?|csv|pptx?|txt|key|numbers|pages)\b/gi;
const QUOTED_DOCUMENT =
  /["“]([^"”\n]{2,80})["”]\s+(?:document|doc|file|spreadsheet|sheet|deck|slides?|presentation|report|folder|memo|template)\b/gi;

/**
 * File and document names the answer mentions that appear nowhere it could have learned them
 * (the sources, the question, pasted text). Small models still invent these ("check the
 * 'Client Requirements' file"), so the chat warns that they may not exist.
 */
export function unknownFileMentions(answer: string, known: string[]): string[] {
  const haystack = known.join('\n').toLowerCase();
  const found = new Set<string>();
  for (const m of answer.matchAll(FILE_WITH_EXTENSION)) found.add(m[0].trim());
  for (const m of answer.matchAll(QUOTED_DOCUMENT)) found.add(m[1]!.trim());
  return [...found].filter((name) => !haystack.includes(name.toLowerCase()));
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
