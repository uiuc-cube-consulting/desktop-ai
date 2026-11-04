// One chat's live state: load messages, send (RAG + stream + save + index), stop, regenerate.
import { useCallback, useEffect, useRef, useState } from 'react';
import { driveTokens } from '@/lib/auth/google';
import { appFetch, isTauri } from '@/lib/http';
import { extractDocument, textCache } from '@/lib/native';
import { ollama, type ChatMessage } from '@/lib/ollama';
import { useSession, type Project } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import type { Source } from '@/lib/types';
import { gatherContext } from '../02-rag/answer';
import {
  buildMessages,
  DEFAULT_BUDGET,
  stripInvalidCitations,
  unknownFileMentions,
} from '../02-rag/buildPrompt';
import { inBackground, indexExchange } from '../02-rag/indexer';
import { DriveClient } from '../03-drive-search/driveClient';
import type { DriveSearchDeps } from '../03-drive-search/driveSearch';
import { recordTokensPerSecond } from '../26-model-picker/perfStats';
import {
  addMessage,
  createChat,
  deleteMessage,
  listMessages,
  renameChat,
  titleFromQuestion,
  type Chat,
  type Message,
} from './chatApi';
import { fitAttachments, fitWarnings, type PastedText } from '@/lib/pastedText';

export type Phase = 'idle' | 'searching' | 'answering';

let driveClient: DriveClient | null = null;
/** One Drive client per app session; the models come from the current config each time. */
function getDriveDeps(chatModel: string, embedModel: string): DriveSearchDeps {
  driveClient ??= new DriveClient(
    () => driveTokens.getAccessToken(),
    appFetch(),
    isTauri() ? extractDocument : undefined,
  );
  return {
    drive: driveClient,
    cache: textCache,
    complete: (messages) => ollama().complete(chatModel, messages),
    embedder: ollama(),
    embedModel,
  };
}

export function useChat(opts: {
  chat: Chat | null;
  /** For a new (not yet created) chat: the project it will be filed into. */
  draftProjectId?: string | null;
  project: Project | null;
  chatModel: string;
  onChatCreated: (chat: Chat) => void;
  onChatChanged: () => void;
}) {
  const { session, config, projects } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  // ChatView is keyed per chat/draft, so this hook mounts fresh for each one.
  const [loading, setLoading] = useState(Boolean(opts.chat));
  const [phase, setPhase] = useState<Phase>('idle');
  const [streamText, setStreamText] = useState('');
  const [streamSources, setStreamSources] = useState<Source[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [driveAuthExpired, setDriveAuthExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokensPerSecond, setTokensPerSecond] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chatRef = useRef<Chat | null>(opts.chat);
  useEffect(() => {
    if (opts.chat) chatRef.current = opts.chat;
  }, [opts.chat]);

  // Load history once, for the chat this view was opened with. (A draft that becomes a
  // chat keeps its in-memory messages instead of reloading.)
  const initialChatId = useRef(opts.chat?.id ?? null);
  useEffect(() => {
    const id = initialChatId.current;
    if (!id) return;
    let cancelled = false;
    void listMessages(id)
      .then((m) => !cancelled && setMessages(m))
      .catch((e) => !cancelled && setError(String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  /** Generate (or re-generate) an answer to `question` given prior `history`. */
  const answer = useCallback(
    async (chat: Chat, question: string, history: ChatMessage[], attachments: PastedText[]) => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setPhase('searching');
      setStreamText('');
      setStreamSources([]);
      setWarnings([]);
      setDriveAuthExpired(false);

      const gathered = await gatherContext({
        supabase,
        embedder: ollama(),
        config,
        chat,
        project: opts.project
          ? { id: opts.project.id, drive_folder_id: opts.project.drive_folder_id }
          : null,
        // With only pasted text and no typed question, search with the start of the paste.
        question:
          question ||
          attachments
            .map((a) => a.text)
            .join('\n')
            .slice(0, 1_000),
        drive: getDriveDeps(opts.chatModel, config.embedModel),
        signal: ctrl.signal,
      });
      const sources = gathered.contexts.map((c) => c.source);
      setStreamSources(sources);
      const pasteWarnings = fitWarnings(
        fitAttachments(attachments, DEFAULT_BUDGET.maxAttachmentChars),
      );
      setWarnings(
        sources.length === 0
          ? [
              ...pasteWarnings,
              ...gathered.warnings,
              'No project notes, chats or Drive files matched this question, so the answer uses general knowledge only.',
            ]
          : [...pasteWarnings, ...gathered.warnings],
      );
      setDriveAuthExpired(gathered.driveAuthExpired);

      setPhase('answering');
      let text = '';
      let stopped = false;
      try {
        const res = await ollama().chatStream({
          model: opts.chatModel,
          messages: buildMessages({
            history,
            question,
            attachments,
            contexts: gathered.contexts,
            projectName: opts.project?.name ?? null,
            projectNames: new Map(projects.map((p) => [p.id, p.name])),
          }),
          signal: ctrl.signal,
          onToken: (t) => {
            text += t;
            setStreamText((s) => s + t);
          },
        });
        text = res.text;
        setTokensPerSecond(res.stats.tokensPerSecond);
        // Feeds the "Recent speed" average in Settings (#16).
        recordTokensPerSecond(opts.chatModel, res.stats.tokensPerSecond);
      } catch (e) {
        if (ctrl.signal.aborted) stopped = true;
        else throw e;
      }
      text = stripInvalidCitations(text, sources.length);
      const invented = unknownFileMentions(text, [
        question,
        ...attachments.map((a) => a.text),
        ...gathered.contexts.map((c) => `${c.source.title}\n${c.text}`),
      ]);
      if (invented.length) {
        const names = invented.map((n) => `“${n}”`).join(', ');
        setWarnings((w) => [
          ...w,
          `This answer names files that weren’t in its sources, so they may not exist: ${names}.`,
        ]);
      }
      if (stopped) text = `${text.trim()}\n\n_(stopped)_`;
      if (text.trim()) {
        const saved = await addMessage(chat.id, 'assistant', text, {
          sources,
          model: opts.chatModel,
        });
        setMessages((m) => [...m, saved]);
        if (!stopped) {
          inBackground('chat exchange', () =>
            indexExchange(
              { supabase, embedder: ollama(), embedModel: config.embedModel },
              chat,
              question,
              text,
            ),
          );
        }
      }
      setStreamText('');
      setStreamSources([]);
    },
    [config, opts.chatModel, opts.project, projects],
  );

  const run = useCallback(
    async (work: () => Promise<void>) => {
      setError(null);
      try {
        await work();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setPhase('idle');
        abortRef.current = null;
        opts.onChatChanged();
      }
    },
    [opts],
  );

  const send = useCallback(
    (question: string, attachments: PastedText[] = []) =>
      run(async () => {
        if (!session) throw new Error('Not signed in');
        const title = titleFromQuestion(question || 'Pasted text');
        let chat = chatRef.current;
        if (!chat) {
          chat = await createChat(session.user.id, opts.draftProjectId ?? null, title);
          chatRef.current = chat;
          opts.onChatCreated(chat);
        } else if (chat.title === 'New chat') {
          await renameChat(chat.id, title);
        }
        const history: ChatMessage[] = messages.map((m) => ({ role: m.role, content: m.content }));
        const userMsg = await addMessage(chat.id, 'user', question, { attachments });
        setMessages((m) => [...m, userMsg]);
        await answer(chat, question, history, attachments);
      }),
    [answer, messages, opts, run, session],
  );

  const regenerate = useCallback(
    () =>
      run(async () => {
        const chat = chatRef.current;
        if (!chat) return;
        const lastUserIdx = messages.map((m) => m.role).lastIndexOf('user');
        if (lastUserIdx < 0) return;
        const after = messages.slice(lastUserIdx + 1);
        for (const m of after) await deleteMessage(m.id);
        const kept = messages.slice(0, lastUserIdx + 1);
        setMessages(kept);
        const history = kept.slice(0, -1).map((m) => ({ role: m.role, content: m.content }));
        const last = kept[lastUserIdx]!;
        await answer(chat, last.content, history, last.attachments);
      }),
    [answer, messages, run],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return {
    messages,
    loading,
    phase,
    streamText,
    streamSources,
    warnings,
    driveAuthExpired,
    error,
    tokensPerSecond,
    send,
    stop,
    regenerate,
  };
}
