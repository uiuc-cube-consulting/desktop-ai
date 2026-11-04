# Member FAQ

## Is it safe to use with client material?

The AI runs on your laptop; no questions or files are sent to an AI company.
Chats, pasted text, answers and short source snippets are saved in CUBE's shared
database, so check your client's agreement and treat chats like shared project
documents. See [what's private and what's shared](WHATS_SHARED.md), and
[exactly what leaves the laptop](PRIVACY.md).

## Why does Google say the app isn't verified?

CUBE's Google sign-in is in Testing mode. Use the Google account an exec added
to the tester list; “Access blocked” means you should ask an exec to check that
list. Follow the [sign-in instructions](INSTALL.md#4-first-launch) for the expected
warning rather than trying a different account.

## Why do I have to reconnect Google each week?

Google's Testing mode makes the Drive connection expire after about seven days.
Use **Settings → Reconnect Google**; chat can still work without Drive while it
is disconnected. See [reconnecting](INSTALL.md#every-week-reconnect-google).

## Why can't I see my project—or someone else's?

Ask an exec to check your project membership and the email you used to sign in,
then reopen the app. Consultants see only projects they belong to; PMs and SCs
leading a project this semester can browse other projects, and execs can read
everything. See the [access rules](ACCESS_MODEL.md).

## Who can read my chats? Can I make one private?

Everyone allowed to read the project can read its chats, including teammates,
current-semester PMs/SCs and execs. Only you can change or delete your own chats,
but there are **no private draft chats yet**. See [who can read what](ACCESS_MODEL.md#the-rules).

## Why is an answer slow? Which model am I using?

The model uses your laptop's memory and processor; close heavy browser tabs and
video calls if answers are slow. By default the app picks `qwen3:8b`, or `qwen3:4b`
below the memory cut-off (normally 16 GB). To change it, open **Settings → Local
AI → Chat model** and pick another model execs have approved: a smaller one
answers faster. **Recent speed** there shows how fast your last answers were. A
model that isn't on your laptop yet asks before downloading.

## The answer is wrong or made up. What should I do?

Open the cited sources and verify the claim before using it in client work.
A local model can misunderstand or invent things; try a more specific question
and make sure the correct project and Drive folder are linked. Sources help
you check an answer; they do not guarantee it is right.

## Which Drive files can it read?

Google Docs, every tab in a Google Sheet, Slides, text PDFs, Word (`.docx`),
PowerPoint (`.pptx`) and Excel (`.xlsx`), using your own Drive permissions.
Scanned PDFs without text and old `.doc`/`.ppt` formats are not supported;
files over 20 MB are skipped. Relevant passages of long files may be used,
not the whole file in each answer.

## How do I update it?

When an update is available, open **Settings** and choose **Install … and
restart**. You can also use **Check for updates**; model changes download in the
background separately. See [updates](INSTALL.md#updates).

## How do I uninstall it?

On Mac, move CUBE Desktop AI from Applications to Trash; on Windows, use
**Settings → Apps** to uninstall it. Ollama and its downloaded models are
separate, so removing CUBE does not remove them or delete your shared chats.

## Who can help?

Start with your PM or an exec for membership, Google tester access or the right
project folder. For an app problem, share the app version, operating system and
error message with CUBE's tech team—never client text or private screenshots.
See [Troubleshooting](TROUBLESHOOTING.md) for common fixes.
