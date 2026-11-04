# Install CUBE Desktop AI

About 20 minutes, most of it waiting for a download. You'll need:

- A Mac (2020 or newer) or a Windows 10/11 laptop. **16 GB of memory is best**; 8 GB works with a smaller model.
- About **8 GB of free disk space**.
- The **Google account an exec added you with** (usually your @illinois.edu account).

> **Help:** _<maintainers: put the help channel or person here before launch>_

## Why it's private

The AI runs **on your laptop**, so your questions and client files are never sent to an AI company. Your chats and project notes are shared with your project team through CUBE's database. Drive files are read on your laptop with your own Google permissions and are never uploaded. Start with [what's private and what's shared](WHATS_SHARED.md); technical details: [PRIVACY.md](PRIVACY.md).

---

## 1. Download

| Your laptop | Download |
|---|---|
| Mac with Apple chip (M1, M2, M3, M4…) | [CUBE-Desktop-AI-mac-apple-silicon.dmg](https://SUPABASE-PROJECT-REF.supabase.co/storage/v1/object/public/app-releases/download/CUBE-Desktop-AI-mac-apple-silicon.dmg) |
| Mac with Intel chip | [CUBE-Desktop-AI-mac-intel.dmg](https://SUPABASE-PROJECT-REF.supabase.co/storage/v1/object/public/app-releases/download/CUBE-Desktop-AI-mac-intel.dmg) |
| Windows 10 or 11 | [CUBE-Desktop-AI-windows-setup.exe](https://SUPABASE-PROJECT-REF.supabase.co/storage/v1/object/public/app-releases/download/CUBE-Desktop-AI-windows-setup.exe) |

Not sure which Mac you have? Apple menu → **About This Mac**. "Chip: Apple M…" means Apple chip; "Processor: Intel…" means Intel.

## 2. Install

### Mac

1. Open the `.dmg` you downloaded and drag **CUBE Desktop AI** into **Applications**.
2. Open **Applications** and double-click **CUBE Desktop AI**. macOS will say it can't check the app for malicious software. This is expected: the app isn't signed with a paid Apple certificate yet. Click **Done** (not "Move to Trash").
   <!-- screenshot: install/mac-blocked.png -->
3. Open **System Settings → Privacy & Security**, scroll down to **Security**, and click **Open Anyway** next to "CUBE Desktop AI was blocked". Enter your Mac password.
   <!-- screenshot: install/mac-open-anyway.png -->
4. Click **Open** in the last dialog. You only do this once; after that it opens normally.

If macOS says the app **"is damaged and can't be opened"**, see [Troubleshooting](#troubleshooting).

### Windows

1. If your browser warns that the file "isn't commonly downloaded", choose **…** → **Keep** → **Show more** → **Keep anyway**.
2. Open **CUBE-Desktop-AI-windows-setup.exe**. Windows shows a blue **"Windows protected your PC"** screen. This is expected: the installer isn't signed with a paid certificate yet. Click **More info**, then **Run anyway**.
   <!-- screenshot: install/windows-smartscreen.png -->
3. Click through the installer. It installs just for you and doesn't need an administrator.
4. The first time you sign in, Windows may ask whether to allow the app through the firewall. It only listens on your own computer for the Google sign-in, so **Allow** is safe. Cancelling also works.

## 3. Install Ollama (runs the AI model)

The app checks for Ollama on first launch and gives you a download button if it's missing. You can also install it first:

- **Mac:** download from https://ollama.com/download, drag **Ollama** into Applications and open it once. A small llama icon appears in the menu bar.
- **Windows:** download **OllamaSetup.exe** from https://ollama.com/download and run it. Ollama runs in the system tray.

Back in CUBE Desktop AI, click **Check again**.

## 4. First launch

The setup screen walks you through four steps:

1. **Check this computer.** It picks the AI model that fits your laptop's memory.
2. **Ollama.** Done if step 3 above worked.
3. **Sign in with Google.** Your browser opens:
   - Choose the Google account an exec added you with.
   - Google says **"Google hasn't verified this app"**. That's expected for CUBE's internal app: click **Continue**.
     <!-- screenshot: install/google-unverified.png -->
   - On the permissions screen, **tick "See and download all your Google Drive files"**. The app only ever **reads** Drive, as you, so it can find files in your project's folder. If you leave it unticked, answers can't use Drive.
     <!-- screenshot: install/google-permissions.png -->
   - When the browser says "Signed in to CUBE Desktop AI", go back to the app.
4. **Download the AI model.** About 5 GB on most laptops (less on 8 GB laptops). It takes 5–20 minutes, depending on your Wi-Fi. Leave the window open; you can use your laptop meanwhile.

Then click **Start using CUBE AI**. Your projects are in the sidebar.

## Every week: "Reconnect Google"

While CUBE's Google sign-in is in Google's testing mode, Google asks you to reconnect about **once a week**. When it's time, an answer will say your Google Drive connection expired. Go to **Settings → Reconnect Google** and sign in again. Chat keeps working in the meantime, but without Drive files.

## Updates

Updates install themselves. When a new version is ready you'll see "Version … is available": open **Settings** and click **Install … and restart**. You can also check anytime with **Settings → Check for updates**.

New AI models download in the background when the execs switch to them, with a progress banner at the top.

## Troubleshooting

| What you see | What to do |
|---|---|
| Google says **"Access blocked: CUBE Desktop AI has not completed the Google verification process"** | Your Google account isn't on CUBE's tester list yet. Ask an exec to add it, then click **Cancel** in the app and sign in again. |
| **"Your account doesn't have access yet"** | You signed in with a different Google account than the one an exec added, or you haven't been added. Sign out and use the right account, or ask an exec. |
| The status pill in the sidebar is red: **"Local AI not running"** | Open the Ollama app (Mac: Applications → Ollama; Windows: Start menu → Ollama), then click **Check again** in Settings. |
| Mac: **"CUBE Desktop AI is damaged and can't be opened"** | This is macOS refusing an unsigned download, not real damage. Open **Terminal** and paste `xattr -cr "/Applications/CUBE Desktop AI.app"`, press Return, then open the app again. |
| Answers are very slow | Close other heavy apps (browser tabs, video calls). Laptops under 16 GB already use a smaller model; you can also pick a faster one in **Settings → Local AI → Chat model**. |
| You don't see your project | Ask an exec to add you to the project team. It shows up the next time you open the app. |

More: [member FAQ](FAQ.md) · [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
