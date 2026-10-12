# Access model (plain English)

This page explains who can see and do what in CUBE Desktop AI. It's written for execs. Engineers: the rules are enforced by the database (Row-Level Security in `supabase/migrations/20261011000003_rls.sql`) and tested in `supabase/tests/`.

## How work is organized

Work is organized as **semester → project**. Each project has **1 PM**, **1–2 SCs** (Senior Consultants), and several **consultants**.

Your role is **per project**. You can be a consultant on one project and an SC on another, or a consultant one semester and an SC the next. **Exec** is different: it's a setting on your account and covers everything.

## The rules

| Role | Can read | Where their chats are filed | Can write project notes |
|---|---|---|---|
| **Exec** | Everything: all semesters, all projects (current and past), all chats, all notes | Any project, **or** a cross-project chat. Only execs can have cross-project chats. | Any project |
| **PM / SC** | All projects, chats and notes, in all semesters. Outside their own projects this is **browse only**. | Always one of **their own** projects. Never cross-project. | Their own projects |
| **Consultant** | Only the projects they're on, and those projects' chats and notes | Always one of their own projects | No (read only) |

### What these mean in practice

- **Chats are shared with the project.** Everyone who can see a project can read its chats. This is how knowledge builds up across a team and across semesters.
- **Only you can change your chats.** Nobody else can rename, edit or delete your chats or messages. That includes execs, who can read them but not change them.
- **PM/SC browse access depends on the current semester.** You get it while you're a PM or SC on a project **this semester**. If you were a PM last semester and are a consultant (or not on a project) now, you're back to seeing only your own projects.
- **Past projects stay readable** to the people who were on them.
- **Google Drive works differently.** The app searches Drive as *you*, with your own Google account. It can only ever find files you can already open in Drive. Drive files are never copied into CUBE's database.
- **Only execs** manage semesters, projects, who's on which project, who is an exec, the sign-up allowlist, and app settings such as which AI model everyone uses.
- **Sign-up is allowlisted.** Only emails an exec has added can create an account. Anyone else is turned away, and even if they got through they'd see nothing.
- **Deactivated accounts** (an exec sets them inactive) see nothing.

## What the assistant searches when you ask a question

This is a product choice, separate from security. It's easy to change ([DECISIONS](DECISIONS.md#2026-10-11-retrieval-scope)).

| Chat type | Assistant searches |
|---|---|
| A chat in a project | That project's notes, its earlier chats, and its Drive folder. This applies even to PMs, SCs and execs who could read more. |
| An exec's cross-project chat | Notes and chats from every project. No Drive search, because there's no single folder. |

## How we know it works

Every row of the table above has automated tests, including the "can't" cases. For example: a consultant asking for another project's data gets nothing, even if they ask the database directly with that project's ID. These tests run on every change to the code.
