# 04 · Project notes: integration

| File outside this folder | How it's used |
|---|---|
| `src/App.tsx` | `ProjectPage` renders `<ProjectInfo key={project.id}>` in the "Project info" tab |
| `src/features/02-rag/indexer.ts` | `reindexNote`, `backfillNoteIndex`, `inBackground` |
| `src/features/02-rag/SourceCards.tsx` | note cards open this tab via `nav.openProjectInfo` |
| `src/lib/session.tsx` | `access.canWriteNotes`, `config.embedModel` |

**Database:** `project_notes`, `chunks`.
