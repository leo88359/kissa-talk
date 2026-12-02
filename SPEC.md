# Kissa Talk — Specification

A free-talk English speaking practice app for personal use.
「喫茶」— practise English the way you'd chat over coffee.

Last confirmed: 2026-12-01

## 1. Purpose
- Personal app for daily conversation and job / workplace English.
- Learner level: "can think it but can't say it" → "can say it but not naturally" (TOEIC ~600 starting point).
- UI in English. Feedback in simple English, with short Chinese notes for hard points.

## 2. Platform & tech
| Item | Decision |
|---|---|
| Form | PWA (web app). PC browser + Android "Add to Home screen". Native APK later (Phase 6). |
| Phone use | Phase 1 assumes screen on, app in foreground (screen wake lock is requested during a call). |
| Live conversation engine | Gemini Live API, free tier. Default `gemini-3.8-live`, fallback `gemini-3.1-flash-live-preview` (switchable in Settings). |
| Text engine (hints, reports) | Gemini Flash / Flash-Lite, free tier (switchable in Settings). |
| Backup engine (future) | Browser speech recognition + kokoro-js TTS + Silero VAD (@ricky0123/vad-web). |
| Code style | Plain HTML / CSS / JS, no build step, no dependencies. Opens by double-clicking `index.html`. |
| Sync | Firebase free plan (Google sign-in + Firestore) — Phase 4. |
| Hosting | GitHub Pages (main) + private preview link. |
| API key | Stored only on the user's own devices (localStorage). Never in the code. |

## 2b. Languages (added 2026-12-02)
- Practice language chosen on the home page / setup page: **English** or **日本語** (remembered).
- Japanese mode: 6 Japan-context partners (ひなた 友達 / 佐藤さん 同僚 / 田中さん 面接官 / まみさん カフェ店員 / 中村さん 旅先の人 / 山本先生 病院の先生), Japanese topics,
  level assumed JLPT N2, natural simple spoken Japanese, politeness level fitted to each partner.
- Hints in Japanese include hiragana reading + Chinese meaning. Chinese help: 「…日文怎麼說？」.
- Stats count characters (not words) for Japanese. UI stays in English.

## 3. Conversation
- Opening: AI starts, or pick a topic / scenario first.
- Six partners: Friend, Coworker / Manager, Interviewer, Café Staff, Fellow Traveler, Healthtech Client.
- Background profile (editable in Settings) is used by Coworker, Interviewer and Client roles.
- AI remembers past conversations (Phase 3).
- Full-voice, phone-call style; user can interrupt the AI.
- Subtitles hidden by default, tap to reveal. Any accent.
- Help: Hint button (2–3 lines you could say next) + speak Chinese to ask "how do I say…", AI teaches and asks you to repeat in English.
- End: any time, or set 5 / 10 / 15 minutes.
- Pace & vocabulary: Auto-adjust, or fixed (Slow / Natural).
- No corrections during the conversation.
- AI voice rotates daily.

## 4. After-session report (Phase 2)
Feedback language follows the practice language: English sessions → simple English, Japanese sessions → simple Japanese; Traditional Chinese notes only for hard points. Corrections/examples in the practice language.
Speech recognition is locked to the practice language (en-US / ja-JP) when the model accepts it. AI speaks ~80% of native speed by default.
1. Grammar mistakes + corrections
2. More natural / native expressions
3. Pronunciation notes (approximate, not precise scoring)
4. New words & phrases (auto-added to word book)
5. Fluency stats: speaking time, words, words per minute, pauses
6. Full transcript

## 5. Smart organising (Phase 3) — done 2026-12-02
Review tab per language. Reports tag each mistake with a fixed category so similar mistakes merge. Flashcards use Leitner boxes (1/3/7/14/30/60 days; Again = 10 min) with browser text-to-speech. Weekly summary is AI-written on request and cached per week. Reports also extract up to 4 small life facts (no sensitive topics) that partners mention later; viewable/deletable in Settings.
- Recurring-mistake ranking (similar errors merged, e.g. "tense", "articles a/the")
- Word & phrase book + flashcard quiz (spaced repetition)
- Weekly summary: time practised, what improved, focus for next week
- Estimated CEFR speaking-level trend

## 6. Design
Cozy, literary café feel: off-white paper background, muted moss green & terracotta accents,
serif headings + clean sans body, generous whitespace, slow soft motion,
a breathing orb while talking, gentle (non-gamified) streaks.

## 7. Phases
| Phase | Content | User action |
|---|---|---|
| 0 Prep | Project structure, SPEC.md, README | Grant folder, get Gemini API key |
| 1 Core talk | Partner/topic choice, live voice call, subtitles, hint, Chinese help, timer, transcript | Test on PC & phone |
| 2 Report | Section 4 | Test |
| 3 Organise & memory | Section 5 + conversation memory | Test |
| 4 Sync | Firebase sign-in & sync | Create Firebase project |
| 5 Launch | GitHub Pages, install PWA on phone | Create GitHub repo |
| 6 Later | APK, lock-screen / background practice | As needed |
