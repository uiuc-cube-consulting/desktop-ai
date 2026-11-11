// Shared domain types. Database row types come from ./database.types (generated).

/** A citation attached to an assistant message (stored in messages.sources). */
export type Source =
  | {
      kind: 'chat';
      chatId: string;
      projectId: string | null;
      title: string;
      snippet: string;
    }
  | {
      kind: 'note';
      noteId: string;
      projectId: string;
      title: string;
      snippet: string;
    }
  | {
      kind: 'drive';
      fileId: string;
      title: string;
      url: string;
      mimeType: string;
      snippet: string;
      /** Set when we found the file but can't read its type yet (PDF/DOCX/PPTX). */
      unsupported?: boolean;
    }
  | {
      /** A file the user attached from their laptop (#108). No snippet: text is never stored. */
      kind: 'file';
      name: string;
      mime: string;
      size: number;
    };

/** A source plus the full text we put in the prompt (text is not stored with the message). */
export interface RetrievedContext {
  source: Source;
  text: string;
  score: number;
}

export type ProjectRole = 'pm' | 'sc' | 'consultant';
