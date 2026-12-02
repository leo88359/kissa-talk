# Kissa Talk ☕ 喫茶トーク

[繁體中文](README.md) ｜ **English** ｜ [日本語](README.ja.md)

A free-talk speaking practice app that feels like chatting over coffee, for **English** and **Japanese**.
Talk with AI partners by voice in real time, get a feedback report after every conversation, then review with flashcards and mistake patterns.

- 🌐 Web / phone app: https://leo88359.github.io/kissa-talk/
- 📄 Full specification: [SPEC.md](SPEC.md)
- 👤 Personal, non-commercial project

---

## 🤖 Let your Claude walk you through setup

Don't want to read everything? Click the copy button at the top-right of the block below, paste it into your own Claude (or another AI assistant), and it will guide you from start to finish.

```text
Please be my setup assistant and walk me step by step through getting started with "Kissa Talk", a web app (PWA) for free-talk English / Japanese speaking practice with an AI voice partner.

[Project info]
- GitHub: https://github.com/leo88359/kissa-talk
- Live app: https://leo88359.github.io/kissa-talk/
- Docs: README.md and SPEC.md in the repo. If you can browse the web, read them first.
- Plain HTML / CSS / JS: no build step and nothing to install.
- The AI runs on the Google Gemini API (the free tier is enough). The API key is stored only on the user's own device.

[How to guide me]
1. First ask me 3 questions:
   (a) Will I use a computer (Windows / Mac), an Android phone, or both?
   (b) Do I want to use the live app as it is, or fork it to my own GitHub (so I can customise partners and the interface)?
   (c) Do I want to practise English, Japanese, or both?
2. Based on my answers, give me only 1–2 steps at a time. Wait until I say "done" or describe a problem before moving on.
3. Reply in the language I write in. Keep it simple and concrete: exactly what to click and what to type.

[Steps to cover]
- Get a free Gemini API key: go to https://aistudio.google.com/apikey and click Create API key. No credit card is needed. Remind me that on the free tier, Google may use the content to improve its products.
- Open the app → Settings → paste the key → click Test connection → click Save.
- In Settings, fill in my name and "background" (job, experience, goals) so the Interviewer, Coworker and Client partners fit my situation.
- Phone: open the https address in Chrome → tap ⋮ → Add to Home screen. On a phone the microphone only works from the https address.
- First conversation: choose a language → choose a partner, length and pace → tap Begin → allow the microphone. Headphones are recommended.
- Show me how to use the feedback report, the Review tab (flashcards, recurring mistakes, weekly summary, level trend) and the Journal.
- If I choose to fork: fork the repo → Settings → Pages → Deploy from a branch → main / (root) → get my own address. If I want to customise, tell me partners live in js/roles.js and interface text in js/i18n.js.
- If something goes wrong, use the Troubleshooting section of the README (can't connect, "limit reached", the AI interrupting itself, the app not updating, and so on).

Let's start: please ask me those 3 questions first.
```

---

## Contents
1. [Features](#features)
2. [Partners](#partners)
3. [Getting started](#getting-started)
4. [How to use](#how-to-use)
5. [Data & privacy](#data--privacy)
6. [Troubleshooting](#troubleshooting)
7. [Architecture](#architecture)
8. [File structure](#file-structure)
9. [Roadmap](#roadmap)
10. [Credits](#credits)

---

## Features

### 🗣️ Real-time voice conversation
- Talk by voice, like a phone call. You can interrupt the AI at any time.
- Six partners per language, each with its own persona.
- Let the partner start, pick one of 12 topics, or write your own topic.
- Length: open, 5, 10 or 15 minutes. The partner wraps up naturally near the end.
- Pace: *Adapt to me*, *Slow & simple* or *Natural*. By default the AI speaks at about 80% of native speed.
- Short turns (1–2 sentences each), so you do most of the talking.
- Speech recognition is locked to the practice language: English sessions only recognise English, Japanese sessions only recognise Japanese.

### 🆘 Help when you're stuck
- **Hint button:** three things you could say next, with Chinese meanings (plus a hiragana reading in Japanese).
- **Ask in Chinese:** say "how do I say this in English / Japanese?" in Chinese. The partner teaches you one natural phrase and asks you to try it.

### 👀 Subtitles
- The partner's lines are blurred by default to train your listening. Tap a line to reveal it.
- You can also show all subtitles at once.

### 📝 Feedback report (after every conversation)
- Summary, estimated level (CEFR for English, JLPT-style N-level for Japanese), strengths, and one focus for next time
- Grammar mistakes and corrections
- More natural, native-like phrasing
- Pronunciation notes (based on a recording of your voice only; approximate)
- New words and phrases, saved to your word book automatically
- Fluency stats: duration, speaking time, words or characters, words per minute, turns, longest turn, fillers
- Full transcript
- **Feedback language:** simple English for English sessions, simple Japanese for Japanese sessions, with short Chinese notes for hard points.

### 🔁 Review tab
- **Flashcards** with spaced repetition. *Again* brings a card back in 10 minutes; *Good* moves it through 1 → 3 → 7 → 14 → 30 → 60 days; *Easy* skips ahead. Each card is read aloud when you flip it.
- **Recurring mistakes:** similar errors are grouped (tense, articles, particles, politeness…) and ranked, with the latest example.
- **Weekly summary:** an AI-written look at your week covering what went well, patterns to fix, and goals for next week.
- **Level trend:** a chart of the estimated level from each report, with a table view.
- **Word book:** every saved word with its memory strength. You can delete any of them.

### 🧠 Conversation memory
- After each report, small things you shared (e.g. "went hiking last weekend") are noted so partners can bring them up next time.
- Sensitive topics such as health or money are never kept.
- View, delete or turn off memories in Settings.

### 🌏 Interface language
- When you practise Japanese, the whole interface switches to Japanese. When you practise English, it is in English.

### 🎨 Design
- A cozy café look: paper-white background, moss and terracotta accents, serif headings, slow, gentle motion.
- During a call, a breathing orb reacts to sound: green when you speak, terracotta when the partner speaks.
- The partner's voice rotates daily among 8 voices. Some partners have a fixed gender (e.g. まみさん always uses a female voice).

---

## Partners

| | English mode | Japanese mode |
|---|---|---|
| Friend | **Sam**: relaxed chat about life and plans | **ひなた**: casual タメ口 chat |
| Coworker / Manager | **Jordan**: international health-tech company | **佐藤さん**: Japanese IT / health-tech company |
| Interviewer | **Alex Morgan**: PM / product role interview | **田中さん**: PM interview at a Japanese company (interview keigo) |
| Café staff | **Riley**: ordering and small talk | **まみさん**: café staff in Osaka (female voice) |
| Traveler / Local | **Casey**: a traveler visiting Japan | **中村さん**: a local in an onsen town or at a shrine |
| Girlfriend | **Mia**: sweet everyday couple chat (female voice) | **ゆい**: casual chat about your day and dates (female voice) |
| Client | **Dr. Taylor**: physician adopting medical AI | **山本先生**: hospital physician (business keigo) |

The Coworker, Interviewer and Client partners use the **background** you enter in Settings, so the conversation fits your real experience.

---

## Getting started

### 1. Get a free Gemini API key
1. Open https://aistudio.google.com/apikey and sign in with a Google account.
2. Accept the terms, click **Create API key**, and copy the key.
3. No credit card is needed.

> ⚠️ On the free tier, Google may use your conversation content to improve its products.

### 2-A. Computer
1. In **Chrome**, open https://leo88359.github.io/kissa-talk/ or the local `index.html`.
2. Go to **Settings**, paste your key, click **Test connection**, and when you see ✓, click **Save**.
3. Back on the home page, click **Start a conversation**, choose a partner, click **Begin**, and allow the microphone.

### 2-B. Android phone
1. Open https://leo88359.github.io/kissa-talk/ in Chrome on your phone.
2. Paste your API key and background in Settings, then tap Save.
3. Tap **⋮** → **Add to Home screen**. A coffee-cup icon appears, and the app works like a normal app.

> On a phone, the microphone only works from the https address. Opening `index.html` directly on the phone cannot record.

### 2-C. Android app (APK, recommended)
In the web version, **the mic stops when the screen turns off or you switch apps** (a Chrome limitation). The app shows a "conversation in progress" notification during calls so the mic keeps working in the background.

1. On your phone, download [KissaTalk.apk](https://github.com/leo88359/kissa-talk/releases/latest/download/KissaTalk.apk) (about 4 MB, free).
2. Open the downloaded file. The first time, Android asks you to allow installing unknown apps — allow it for Chrome (or your file manager).
3. Open the app → allow microphone and notifications → in Settings, **sign in with Google** to sync with your computer.
4. To update, download the same link again and install over the old one (your data stays).

> The APK is built automatically by GitHub Actions. The app is a thin shell that loads the web version, so web updates reach the app too.

### 3. Tips
- Use headphones, so the AI doesn't hear itself and think it was interrupted.
- Keep the screen on while practising. The app keeps it awake during a call.

---

## How to use

1. **Home:** choose today's language (English / 日本語) and tap *Start a conversation*.
2. **Setup:** choose a partner, how to begin, the length and the pace.
3. **Call:** just speak. The buttons are *Subtitles*, *Hint*, *Mic on/off* and *End*.
4. **After the call:** a report appears in about 10–30 seconds, and new words go into your word book.
5. **Review:** do your due flashcards each day, and check your mistake patterns and level trend. Create a weekly summary once a week.
6. **Journal:** see every conversation. You can create a report for older ones too (without pronunciation notes).

---

## Data & privacy

| Data | Where it lives |
|---|---|
| API key | Only on your device (browser localStorage). Never in the code or on GitHub. |
| Conversations, reports, word book, memories | Only on your device. You can export them as JSON in Settings. |
| Recording of your voice | Kept in memory only for pronunciation feedback. **Never saved.** |
| Personal background | Entered in Settings on each device. The PC pre-fill file `js/profile.local.js` is excluded from Git. |
| Conversation content (while processing) | Sent to the Google Gemini API (free-tier content may be used by Google to improve its products). |

> After signing in with Google, data syncs to a Firebase database (Tokyo) that only you can read and write. It syncs automatically when the app opens, when you return to it, and after each change. A pill in the top-right shows when it last synced; tap it to sync now.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Can't connect / model error | Settings → Advanced → change the Live model to `gemini-3.1-flash-live-preview` |
| "limit reached" | The free quota is used up. Daily quotas reset around 16:00–17:00 Japan time |
| The AI keeps interrupting itself | The microphone is picking up the speaker. Use headphones |
| The voice briefly changes to someone else | A known issue in Google's model. The app reduces it with fixed-gender voices and short turns |
| Subtitles show the wrong language | Recognition is locked to the practice language. If the model rejects the lock, the app falls back automatically and keeps the conversation going |
| Phone version didn't update | Close the app completely and open it again |
| PC version didn't update | Press Ctrl + F5 in Chrome |
| Report failed | Tap *Try again*. The app also falls back to a backup model automatically |

---

## Architecture

- **Front end:** plain HTML / CSS / JavaScript, no build step and no dependencies.
- **Form:** PWA (installable web app), with a network-first Service Worker cache.
- **Live voice:** Gemini Live API over WebSocket:
  - Mic audio at 16 kHz PCM; partner audio at 24 kHz PCM
  - Built-in voice activity detection and input/output transcription
  - Session resumption and context window compression
- **Audio capture:** AudioWorklet, falling back to ScriptProcessor when opened from `file://`.
- **Text AI** (hints, reports, weekly summary): Gemini `generateContent` with JSON output, falling back to a backup model if one fails.
- **Default models** (changeable in Settings)

  | Use | Model |
  |---|---|
  | Live voice | `gemini-3.8-live` (backup `gemini-3.1-flash-live-preview`) |
  | Hints | `gemini-3.5-flash-lite` |
  | Reports, weekly summary | `gemini-3.8-flash` |

- **Flashcard audio:** the browser's built-in speech synthesis (Web Speech API).
- **Hosting:** GitHub Pages (`main` branch, root).

---

## File structure

```
kissa-talk/
├── index.html              App entry
├── manifest.webmanifest    PWA settings (name, icons, colours)
├── sw.js                   Service Worker (offline cache)
├── css/style.css           Styles
├── icons/                  App icons (192 / 512 / maskable)
├── js/
│   ├── roles.js            Languages, partners, topics, voices, AI system prompts
│   ├── i18n.js             Interface text (English / Japanese)
│   ├── store.js            Local data: settings, conversations, words, memories, weekly summaries
│   ├── audio.js            Mic capture, partner audio playback, WAV recording
│   ├── live.js             Gemini Live WebSocket client
│   ├── gemini.js           Hints, reports, weekly summary (text AI)
│   ├── app.js              Home, setup, call, report, journal, settings
│   ├── review.js           Review tab: flashcards, mistakes, weekly summary, level trend
│   └── profile.local.js    ※ Personal background (local only, never uploaded)
├── SPEC.md                 Full specification
└── README*.md              Documentation (Chinese / English / Japanese)
```

---

## Roadmap

- [x] Phase 0: project structure and spec
- [x] Phase 1: core conversation (partners, topics, live voice, subtitles, hints, help in Chinese, timer, transcript)
- [x] Phase 2: feedback report (feedback in the practice language, pronunciation analysis)
- [x] Phase 3: Review tab (flashcards, mistake patterns, weekly summary, level trend, word book) and conversation memory
- [x] Japanese practice mode with a Japanese interface
- [x] Phase 4: Firebase cloud sync (Google sign-in; shared history, word book and settings across phone and PC; sync status pill)
- [x] Phase 5: live on GitHub Pages, installable on Android
- [x] Phase 6: Android APK (mic keeps working with the screen off or in other apps; native Google sign-in)

---

## Credits

- [Google Gemini Live API](https://ai.google.dev/): real-time voice conversation
- [google-gemini/live-api-web-console](https://github.com/google-gemini/live-api-web-console): official Live API starter, used as the reference for the connection protocol
- [fluencypal](https://github.com/dmowski/fluencypal), [speakmint](https://github.com/sowven/speakmint): references for features and UX
- Fonts: [Fraunces](https://fonts.google.com/specimen/Fraunces), [Work Sans](https://fonts.google.com/specimen/Work+Sans)
