# 30 · CUBE slide generator

> Status: **Not started** · Issue #103 · Labels: `type: feature`, `area: desktop`, `area: rag`, `area: ui`, `difficulty: hard`
>
> **Blocked on:** the official CUBE slide template file (`docs/assets/cube-slide-template.pptx`). A maintainer adds it; see [Template](#template-in-the-repo).

## Problem
Most CUBE work ends in a deck. Today a consultant asks the app for content, then rebuilds it slide by slide in the CUBE template. That takes hours, and the citations to project notes and Drive files get lost on the way.

## What to build
A user describes a deck ("10-slide recommendation deck for the Acme pricing project") or picks an existing chat. The app then:

1. **Writes an outline** with the local model: slide titles, which layout each slide uses, and one line on what each slide says. It's grounded in the project's notes, chats and Drive files.
2. **Shows the outline** for review. The user can reorder, delete, add or retitle slides, or change a layout.
3. **Writes each slide**: title, bullets and speaker notes, with the sources cited in the notes.
4. **Previews the slides.** Any single slide can be edited or regenerated.
5. **Exports a `.pptx`** that uses the official CUBE template's real layouts, saved on the laptop.

Everything runs on the laptop: the model in Ollama, and the `.pptx` built in the app. **Nothing goes to an outside service.**

## User stories
- As a consultant, I want a first-draft recommendation deck in the CUBE design from our project notes, so I spend my time on the thinking, not the formatting.
- As a PM, I want to turn a long chat where we worked out the recommendation into a deck outline.
- As an SC reviewing a deck, I want each slide's speaker notes to say where its claims came from.

## Acceptance criteria
- [ ] **Start:** a "Create deck" action in a project chat. It takes a description and a slide count (3–20, default 10), or "From this chat".
- [ ] **Outline:** the model returns valid JSON (schema below) within 60 s with `qwen3:8b` on a 16 GB laptop. It's shown as an editable list: reorder, delete, add, retitle, change the layout.
- [ ] **Slides:** each slide is generated separately, with progress. **Regenerate** works on one slide without touching the others. Users can edit the title, bullets and notes inline.
- [ ] **Grounding:** content is retrieved with the same rules as chat (project notes, chats and the Drive folder, with the user's own permissions). Speaker notes end with `Sources:` and numbered titles. A citation number with no source is removed. A deck with no sources says so in the preview.
- [ ] **Export:** a `.pptx` filled from the CUBE template's layouts (not imitated), with speaker notes, saved where the user chooses. It opens without repair prompts in PowerPoint (Mac and Windows), Keynote and Google Slides.
- [ ] **Privacy:** the `.pptx` and the template never leave the laptop. The chat gets one assistant message, "Created deck: *title* (N slides)", with the outline in markdown. That is the only thing saved to Supabase. [docs/PRIVACY.md](../../../docs/PRIVACY.md) says so.
- [ ] **Small models:** with `qwen3:4b`, at least 95% of outline and slide generations in the eval set validate after one repair or retry. A slide that still fails falls back to a plain bullets slide with a visible "couldn't format this slide" note, never a crash.
- [ ] **Tests** as described in [Testing](#testing).

## Template in the repo
- **Location:** `docs/assets/cube-slide-template.pptx`, bundled into the app with Tauri `bundle.resources`, so it works offline and updates with the app.
- **Contents:** the official master, theme, fonts and layouts, plus **no example slides with client material**. Keep it under 5 MB.
- **Layout map:** `src/features/30-slide-generator/layouts.json` maps our layout names to the template's layout names and placeholder indexes:
  ```json
  { "title":      { "layout": "Title Slide",       "title": 0, "subtitle": 1 },
    "section":    { "layout": "Section Header",    "title": 0 },
    "bullets":    { "layout": "Title and Content", "title": 0, "body": 1 },
    "two_column": { "layout": "Two Content",       "title": 0, "left": 1, "right": 2 },
    "big_number": { "layout": "Title Only",        "title": 0 },
    "closing":    { "layout": "Title Slide",       "title": 0, "subtitle": 1 } }
  ```
  These names are examples. The real ones come from the template; `inspect_template` (below) lists them.
- **Changing the template:** replace the file, run `cargo test slides`, and update `layouts.json` if a test says a layout or placeholder is missing.

## Which library builds the .pptx (offline)

| Option | Uses CUBE's real layouts? | Offline in Tauri? | Cost | Verdict |
|---|---|---|---|---|
| **Our own OOXML filler in Rust**: `zip` + `quick-xml`, both already used by `src-tauri/src/extract.rs` | **Yes**: opens the template and adds slides that point at its layouts | Yes, in-process | About 600–1,000 lines plus tests; we own the OOXML details | **Recommended** |
| [PptxGenJS](https://github.com/gitbrent/PptxGenJS) (MIT, runs in the webview) | No: it can't open an existing .pptx. We'd recreate the design in code (`defineSlideMaster`), and it would drift from the official file. | Yes | Low | Fallback if template filling turns out too costly |
| [python-pptx](https://github.com/scanny/python-pptx) (MIT) | Yes, the best template support | Only with a bundled Python sidecar (tens of MB per OS, extra signing and notarization) | Medium, plus packaging pain | No |
| [pptx-automizer](https://github.com/singerla/pptx-automizer) (MIT) | Yes | Built for Node (`fs`); it needs a Node sidecar or shims | Medium | No |
| docxtemplater PPTX | Text tags yes; duplicating slides needs a paid module | Yes | Licence | No |
| LibreOffice headless, Aspose | Yes | Huge download or commercial | High | No |

**Recommendation: build the filler in Rust.** It's the only option that keeps the official template exactly as designed, adds no runtime, and runs fully offline. The work is well understood: python-pptx does exactly this, and its source is a good reference.

1. Unzip the template.
2. Read `ppt/slideLayouts/*.xml` for each layout's name and placeholders (`<p:ph type=… idx=…>`).
3. For each slide, write `ppt/slides/slideN.xml`, containing only `<p:sp>` shapes that reference the layout's placeholders by `idx`, with our text. Add its `_rels` pointing at the layout.
4. Write a `ppt/notesSlides/notesSlideN.xml` for the speaker notes.
5. Update `ppt/presentation.xml` (`sldIdLst`), `ppt/_rels/presentation.xml.rels` and `[Content_Types].xml`.
6. Delete the template's own example slides.

Body placeholders get `<a:normAutofit/>` so long text shrinks instead of overflowing.

Tauri commands, in `src-tauri/src/slides.rs`:
- `inspect_template() -> Layout[]`: the names and placeholders, for building `layouts.json` and for tests.
- `build_deck(deck: Deck) -> bytes`: the `.pptx`. The webview saves it with the dialog plugin (`tauri-plugin-dialog`, a new capability limited to save).

## Keeping small local models on valid JSON
1. **Ollama structured outputs.** Pass a JSON Schema as `format` on `/api/chat` (Ollama 0.5 or later). Add an optional `format` to `ollama().complete()` in `src/lib/ollama.ts`. Use `think: false` and temperature 0.2–0.3.
2. **Small schemas, many calls.** First the outline (an array of `{ title, layout, purpose }`), then **one call per slide** (`{ title, bullets[≤6], notes, citations[] }`). Short outputs fail less, and per-slide calls give us Regenerate for free.
3. **Layouts are an enum** in the schema, so the model can only pick layouts we can render.
4. **Validate, repair and retry.** Check every result with a hand-written validator (`deckSchema.ts`). Repair what's safe: trim the bullets to 6 and each to about 20 words, map an unknown layout to `bullets`, drop citation numbers with no source. If it's still invalid, retry once with the validator's error message appended. Then fall back to a plain bullets slide.
5. **Few-shot.** Put one short example of each layout in the system prompt (`src/lib/prompts/slides.ts`). Keep it CUBE-voiced: action titles ("Raise prices 8% in Q3"), not topic titles ("Pricing").
6. **Measure it.** A `slides:eval` script runs 5 fixed deck requests on the seed data with `qwen3:4b` and `qwen3:8b` and reports the valid-first-time and valid-after-repair rates. Run it before and after prompt changes.

Schema (TypeScript, mirrored in Rust with serde):
```ts
type LayoutName = 'title' | 'section' | 'bullets' | 'two_column' | 'big_number' | 'closing';
interface DeckOutline { title: string; slides: { title: string; layout: LayoutName; purpose: string }[] }
interface Slide { title: string; layout: LayoutName; subtitle?: string; bullets?: string[];
  left?: string[]; right?: string[]; number?: string; notes: string; citations: number[] }
interface Deck { title: string; slides: Slide[]; sources: { n: number; title: string; url?: string }[] }
```

## Grounding and citations
- Retrieve once for the whole deck (the description plus the chat, if "From this chat"), then again per slide with that slide's title and purpose. Use the same `retrieve.ts` and Drive search as chat, with the same scope rules.
- Sources get **deck-wide** numbers, so `[3]` means the same file on every slide.
- Speaker notes are the talking points, then `Sources: [1] Engagement overview (project note) · [3] Pricing model.xlsx (Drive)`. The slide body itself carries no `[n]` markers.
- `unknownFileMentions` (from `buildPrompt.ts`) runs on each slide. Invented file names get the same warning as in chat.

## Sub-issues
| Sub-issue | Difficulty | Area |
|---|---|---|
| Outline + slide content generation (structured JSON, validator, repair, eval script) | medium | rag |
| Template filling: `slides.rs`, `inspect_template` / `build_deck`, layout map, save dialog | hard | desktop |
| Preview + edit UI: outline editor, slide cards, per-slide regenerate, export | medium | ui |
| Grounding + citations in speaker notes | medium | rag |

The generation and UI sub-issues can start with a fake `build_deck`. The template filling can start with any `.pptx` that has standard layouts, before the CUBE file arrives.

## Files you'll likely touch
- `src/features/30-slide-generator/*`: `deckSchema.ts` (+ test), `generateDeck.ts`, `DeckBuilder.tsx`, `layouts.json`
- `src/lib/ollama.ts` (`format` option), `src/lib/prompts/slides.ts`
- `src-tauri/src/slides.rs` (+ tests), `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json` (resources), `src-tauri/capabilities/default.json` (dialog: save only), `Cargo.toml` (`tauri-plugin-dialog`)
- `docs/assets/cube-slide-template.pptx`, `docs/PRIVACY.md`

## Data model changes
None. The deck message is an ordinary assistant message.

## Access-rule implications
None new. Retrieval uses the existing scope rules, and the file stays on the laptop.

## Testing
- **Rust:** `build_deck` on a fixture deck produces a zip that reopens. Each slide points at the right layout, and placeholder `idx` values match. Notes exist. `[Content_Types].xml` lists every part. A test fails if a `layouts.json` layout or placeholder is missing from the template.
- **Manual compatibility check (in the PR):** open the exported fixture deck in PowerPoint (Mac and Windows), Keynote and Google Slides, with no repair prompt. Attach screenshots.
- **Vitest:** the validator and repair (too many bullets, unknown layout, bad citation, missing notes), and the deck-wide source numbering.
- **Eval:** the `slides:eval` numbers go in the PR.
- **UI:** screenshots at 1280×800 of the outline editor, the slide preview and the export, plus long-text checks.

## Gotchas
- Never write `[n]` in slide bodies; citations go in the notes only.
- Placeholder `idx` values differ between templates. Always go through `layouts.json`, never hard-code them.
- Keep slide XML minimal (shapes that reference placeholders) so the template's theme decides fonts, colours and positions.
- Saving uses the dialog plugin. Don't add general filesystem permissions.

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/PRIVACY.md](../../../docs/PRIVACY.md)
- `src/features/02-rag/` (retrieval and citations), `src-tauri/src/extract.rs` (how we already read OOXML)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
