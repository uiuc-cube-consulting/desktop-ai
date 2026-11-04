# UI guidelines

A five-minute read before you build or change a screen. To see every component in every state, run `npm run dev` and open **http://localhost:1420/dev/ui** (the UI gallery; dev builds only).

**The short version:**
- Use the components in `src/components/` and the tokens in `src/styles/tokens.css`.
- Never use raw colors.
- Gold marks the one most important action. Purple marks links and citations.
- Keyboard focus is always visible.

## Feel

This is a work tool that consultants have open for hours, so it should feel like Linear or Notion with CUBE's colors:
- calm, warm and fairly dense
- white content, a cream sidebar
- hairline borders rather than shadows
- very little decoration

Two things should always be visible:
- **Privacy.** The status pill shows that the model runs on this laptop.
- **Scope.** Show which project a chat is filed in, the user's role there, and what the AI searches.

## Colors

All colors are tokens. `npm run lint` fails if `src/` contains a hex value, `rgb()`/`hsl()`, or a Tailwind default palette class (`bg-slate-100`, `text-red-600`, …) outside `src/styles/tokens.css`. The default palette is also switched off, so those classes wouldn't render anyway.

| Token | Tailwind | Use |
|---|---|---|
| `--bg` `#ffffff` | `bg-background` | Main content area |
| `--bg-subtle` `#f6efde` (cream) | `bg-subtle` | Sidebar, soft panels, user messages, table headers |
| `--bg-subtle-hover` | `bg-subtle-hover` | Hover/selected on cream |
| `--bg-hover` | `bg-hover` | Hover on white |
| `--surface` | `bg-surface` | Cards, popovers, dialogs, inputs |
| `--bg-dark` `#15110b` / `--bg-dark-2` `#1c1610` | `bg-dark` / `bg-dark-2` | Dark surfaces (avatars, logo mark, code) |
| `--fg` `#15110b` | `text-fg` | Body text |
| `--fg-on-dark` `#f4ecd9` | `text-fg-on-dark` | Text on dark surfaces |
| `--muted` `#6b6357` | `text-muted` | Secondary text, captions, icons |
| `--border` `#e7e2d3` | `border-border` | Dividers, card borders (the default border color) |
| `--border-strong` | `border-border-strong` | Inputs, dashed outlines |
| `--gold` `#dfae3e` | `bg-gold`, `ring-gold` | **Fills only.** Primary button, active-item bar, focus ring |
| `--gold-soft` `#ecc978` | `bg-gold-soft` | Hover on gold, text selection |
| `--gold-deep` `#a87c1c` | `text-gold-deep` | Gold **icons and large text** on light grounds (3.8:1) |
| `--gold-text` `#7d5b12` | `text-gold-text` | Small gold text (5.4:1 on cream) |
| `--gold-tint` | `bg-gold-tint` | Exec badge, "Current" chip, warnings |
| `--brand` `#5a1ca9` | `text-brand` | Links, citations, cross-project label |
| `--brand-deep` `#3e1370` | `text-brand-deep` | Deepest purple; stands in for black in accents |
| `--brand-tint` | `bg-brand-tint` | Citation markers, PM/SC badges, info notices |
| `--lavender` `#ad8ed4` | `text-lavender` | Purple accents on dark grounds |
| `--grey` `#b2b2b2` | `bg-grey` | Disabled / decorative only, **never text** |
| `--danger`, `--success` (+ `-tint`) | `text-danger`, `bg-success-tint`, … | Errors and success, kept muted |

The dark theme redefines the same tokens and follows the OS. A manual toggle is part of [#17](https://github.com/uiuc-cube-consulting/desktop-ai/issues/17). If you only use tokens, dark mode works for free; you don't need `dark:` classes.

### Gold vs purple

- **Gold = "do this" and "you are here".** Each screen has at most one gold (`variant="primary"`) button: Send, "Start using CUBE AI", "Add note". Gold is also the active sidebar item's bar, active tabs and the keyboard focus ring. If two things on a screen are gold, one of them is wrong.
- **Purple = "go there".** Links, citation markers `[1]`, highlighted source cards, the cross-project label.
- Never put text in `--gold` on a light background (2.05:1). Use `text-gold-text`, or gold as a fill with `text-on-gold`.

## Type

One family, **Archivo**, bundled locally (no Google Fonts at runtime). Hierarchy comes from size, weight and tracking.

| Size | Class | For |
|---|---|---|
| 24 | `text-2xl font-bold tracking-tight` | Page titles (setup, home) |
| 20 | `text-xl font-bold tracking-tight` | `PageHeader` titles |
| 16 | `text-base font-semibold` | Section headings |
| 14 | `text-sm` | Reading text: chat answers, notes, dialogs |
| 13 | `text-ui` | **Default UI text:** sidebar, buttons, menus, form fields |
| 12 | `text-xs text-muted` | Meta and captions |
| 11 | `text-[11px] font-semibold tracking-[0.08em] uppercase text-muted` | Eyebrows and section labels |

Use `font-mono` (system monospace) for model names, IDs and code.

## Spacing, radius and elevation

- **Spacing:** 4px grid (Tailwind's default scale). Typical values:
  - page padding `px-6`
  - card padding `p-4`
  - gap between related controls `gap-2`
  - gap between sections `space-y-6`
- **Reading width:** chat and notes are capped at about 720px (`max-w-[768px] px-6`).
- **Radius:** 6px for controls (`rounded-md`), 8px for cards and dialogs (`rounded-lg`), 12px for the composer (`rounded-xl`).
- **Elevation:** hairline borders. `shadow-pop` is only for things that float (menus, dialogs, toasts).

## Components

Import primitives from `@/components/ui/*` and app pieces from `@/components/*`. Before building something new, check the gallery.

| Component | Use it for |
|---|---|
| `Button` | Every clickable action. `primary` (gold) is for the single main action. `secondary` (default), `ghost` for toolbars and icon buttons, `destructive` for delete confirmations, `link` inline. Sizes `sm`/`md`/`lg`/`icon*`. |
| `Input`, `Textarea`, `Select` | Form fields. Wrap them in a `<label>` with a `text-ui font-semibold` caption. `Textarea` grows to 5 lines, then scrolls; `autoGrow={false}` + a height class for a fixed editor. |
| `Dialog`, `ConfirmDialog` | Modal tasks. Use `ConfirmDialog` for anything destructive, never `window.confirm()`. Put anything that can be long in `DialogBody` (see [Long content](#long-content)). |
| `MessageBubble`, `CollapsibleText` | A user's message in history (collapses after 10 lines), and the "Show more" block behind it for any long read-only text. |
| `DropdownMenu` | Overflow actions (`…`) such as Rename/Delete. |
| `Tooltip` | Extra explanation on hover/focus. Never put the only copy of important info in a tooltip. |
| `Tabs` | Switching views inside a page. Use `variant="line"` under a `PageHeader`. |
| `Badge`, `RoleBadge` | Short labels. `RoleBadge` for Exec / PM / SC / Consultant / Read only. |
| `Card` | Grouped content with a hairline border. |
| `ScrollArea`, `Separator`, `Skeleton`, `Spinner`, `Progress`, `Avatar` | What they say. Use `Skeleton` for content-shaped loading, `Spinner` for "working…" text, `Progress` for downloads. |
| `toast()` (from `ui/sonner`) | Short confirmations ("Note saved") and non-blocking errors. |
| `Command` | Searchable lists, such as the `/` template picker. |
| `StatusPill` | Local-model status (green/amber/red) with the privacy explanation on hover. It lives in the sidebar footer; don't add a second one. |
| `ProjectScopeHeader` | Top of a chat: filed-in project, role, and what the AI searches. |
| `PageHeader` | Top of any other page: eyebrow, title, badges, actions, tabs. |
| `ReadOnlyBanner` | Under a header whenever the user can see but not change something. |
| `SourceCard`, `CitationMarker`, `Markdown` | Answers and their sources. `Markdown` already renders citations, tables and code blocks with a copy button. |
| `PastedTextChip` | Long pasted text, collapsed to "Pasted text · N lines". Click to preview; pass `onRemove` for the × in the composer. |
| `EmptyState` | "Nothing here yet". Say what goes here and offer the next step. |
| `ErrorState` / `Notice` | Problems. `ErrorState` has a title, an explanation and **a next action**. `Notice` is the one-line form. Tones: info, warning, error, success, offline. Run raw errors through `describeError()` (`src/lib/format.ts`). |
| `Logo`, `LogoMark`, `CubeMark` | The CUBE logo: wordmark, square avatar mark, bare gold mark. Never redraw it; the same paths live in `public/favicon.svg` and `src-tauri/app-icon.svg`. |

Icons come from **lucide-react** only, at `size-4` (16px) inline or `size-3.5` in dense rows.

## Long content

People paste whole meeting transcripts, and Drive links have no spaces. Any text a user or the model writes can be thousands of lines long or one unbroken word, so nothing may grow past the window. The shared components already handle this. Use them and you get it for free:

| Where | What happens | How |
|---|---|---|
| Dialogs | At most 80% of the window tall. Header and footer stay put; the middle scrolls. | `DialogContent` caps the height. Wrap long content in `DialogBody`. A `<form>` around header, fields and footer is fine: it takes no box, so the footer still sticks. |
| Text inputs | Grow to 5 lines, then scroll. | `Textarea` (default). The notes editor is a fixed, larger area: `autoGrow={false}` + `h-80`. |
| User messages, quotes in answers, notes | Collapse after ~10 lines (notes: 16) behind "Show more". | `MessageBubble`; `Markdown` does quotes; `CollapsibleText` for anything else. |
| Pasted text | Stays a chip; opens in a scrolling dialog. | `PastedTextChip`. |
| Code and tables in answers | Code scrolls inside a 60vh block; wide tables scroll sideways. | `Markdown`. |
| Headers | One line each; a `PageHeader` description clamps to 2 lines. | `PageHeader`, `ProjectScopeHeader`. |
| Errors and toasts | Long messages scroll inside a capped box. | `ErrorState`, `toast()`. |
| URLs, file names, emails | Wrap instead of widening the column. | Global `overflow-wrap: anywhere` on `body`. |
| One-line labels (list rows, titles) | Truncate with `…`; the full text shows on hover. | Add `truncate` (or `line-clamp-N`) and `min-w-0` on its flex parent. The hover title is added automatically. |

Rules for new screens:
- Never put a fixed or `h-full` box around user text without `overflow-y-auto`, and never `overflow-hidden` it unless it truncates or collapses.
- In a flex row, give the text's container `min-w-0` (and `flex-1`) so it can shrink.
- The window itself never scrolls. Each pane (`min-h-0 flex-1 overflow-y-auto`) does.
- Add new components that hold user text to the gallery's **Long content** section (`src/dev/LongContent.tsx`). `npm run test:e2e` loads it at 1280×800 in WebKit and Chromium and fails if anything widens the page, hides text with no way to reach it, or if a dialog, text area or toast doesn't fit and scroll.

## States checklist

Every screen that loads data needs all four states:
1. **Loading:** a `Skeleton` shaped like the content, or a `Spinner` with words ("Loading notes…").
2. **Empty:** an `EmptyState` with an icon, what goes here, and the next action if the user can take one.
3. **Error:** an `ErrorState` with a plain-words title and a next action (Try again, Reconnect Google, Open Settings).
4. **Read only:** if the user can't edit, show a `ReadOnlyBanner` or a lock note, not just missing buttons.

## Accessibility

- Text contrast meets **WCAG AA** (4.5:1 body, 3:1 for large text and icons). The token table above notes the risky pairs.
- Keyboard focus shows a gold outline or ring on **every** interactive element. Don't remove `outline` without replacing it.
- Icon-only buttons need an `aria-label`. Decorative icons get `aria-hidden`.
- Use real `<button>`s and `<a>`s, not clickable `<div>`s.
- Don't rely on color alone. The status pill pairs its dot with words, and badges have text.
- Respect `prefers-reduced-motion` (handled globally in `index.css`).

## Do / don't

| Do | Don't |
|---|---|
| `<Button variant="primary">Send</Button>`, once per screen | Three gold buttons in one header |
| `className="text-muted"` | `className="text-gray-500"` or `style={{ color: '#666' }}` |
| `<ErrorState title="Can't reach CUBE's database" action={<Button>Try again</Button>} />` | `<p className="text-danger">{String(e)}</p>` |
| `<ConfirmDialog …/>` before deleting | `if (confirm('Sure?'))` |
| `<EmptyState icon={NotebookPen} title="No notes yet" … />` | A blank panel |
| Add a new shared component to `src/components/` **and** the gallery | Copy-paste a one-off styled `<div>` into your feature |
| Use `text-gold-text` for small gold labels | `text-gold` text on white |

## PRs that change UI

Include **before/after screenshots** in the PR (the template has a section). Fake data only. Check a small window (1280×800) and dark mode, and paste a long transcript into anything that takes text.
