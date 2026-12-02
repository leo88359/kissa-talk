/* Kissa Talk — local storage (Phase 4 will add Firebase sync behind the same functions) */
window.KT = window.KT || {};

(function () {
  const SETTINGS_KEY = 'kt.settings.v1';
  const SESSIONS_KEY = 'kt.sessions.v1';
  const WORDS_KEY = 'kt.words.v1';
  const MEMORY_KEY = 'kt.memory.v1';
  const WEEKLY_KEY = 'kt.weekly.v1';

  const DEFAULT_SETTINGS = {
    apiKey: '',
    lang: 'en',           // practice language: 'en' | 'ja'
    liveModel: 'gemini-3.8-live',
    hintModel: 'gemini-3.5-flash-lite',
    reportModel: 'gemini-3.8-flash',
    userName: '',         // personal default lives in js/profile.local.js (not uploaded)
    profile: '',          // filled with KT.DEFAULT_PROFILE on first load
    voiceMode: 'daily',   // 'daily' or a fixed voice name
    pace: 'auto',
    duration: 10,         // minutes, 0 = open-ended
    subtitlesDefault: 'hidden'
  };

  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  KT.store = {
    getSettings() {
      const s = Object.assign({}, DEFAULT_SETTINGS, read(SETTINGS_KEY, {}));
      if (!s.profile) s.profile = KT.DEFAULT_PROFILE;
      if (!s.userName && KT.DEFAULT_USER_NAME) s.userName = KT.DEFAULT_USER_NAME;
      return s;
    },
    saveSettings(s) { return write(SETTINGS_KEY, s); },

    getSessions() { return read(SESSIONS_KEY, []); },
    getSession(id) { return this.getSessions().find(s => s.id === id); },
    saveSession(session) {
      const all = this.getSessions().filter(s => s.id !== session.id);
      all.unshift(session);
      return write(SESSIONS_KEY, all);
    },
    deleteSession(id) { write(SESSIONS_KEY, this.getSessions().filter(s => s.id !== id)); },

    // Word & phrase book (filled by reports; flashcards come in Phase 3)
    getWords() { return read(WORDS_KEY, []); },
    addWords(items, sessionId, lang) {
      const all = this.getWords();
      const seen = new Set(all.map(w => (w.lang + '|' + w.term).toLowerCase()));
      let added = 0;
      (items || []).forEach(it => {
        if (!it || !it.term) return;
        const key = (lang + '|' + it.term).toLowerCase();
        if (seen.has(key)) return;
        seen.add(key); added++;
        all.unshift({
          id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), lang, term: it.term, reading: it.reading || '',
          meaning: it.meaning || '', zh: it.zh || '', example: it.example || '',
          sessionId, addedAt: new Date().toISOString(),
          srs: { box: 0, due: new Date().toISOString() }
        });
      });
      write(WORDS_KEY, all);
      return added;
    },

    deleteWord(id) { write(WORDS_KEY, this.getWords().filter(w => w.id !== id)); },
    dueWords(lang, now) {
      const t = (now || new Date()).getTime();
      return this.getWords().filter(w => w.lang === lang && new Date((w.srs || {}).due || 0).getTime() <= t);
    },
    // Leitner-style spaced repetition. grade: 'again' | 'good' | 'easy'
    reviewWord(id, grade) {
      const DAYS = [0, 1, 3, 7, 14, 30, 60];
      const all = this.getWords();
      const w = all.find(x => x.id === id);
      if (!w) return;
      const srs = w.srs || { box: 0 };
      const now = Date.now();
      if (grade === 'again') { srs.box = 0; srs.due = new Date(now + 10 * 60000).toISOString(); }
      else {
        srs.box = Math.min(DAYS.length - 1, (srs.box || 0) + (grade === 'easy' ? 2 : 1));
        srs.due = new Date(now + DAYS[srs.box] * 86400000).toISOString();
      }
      srs.reviews = (srs.reviews || 0) + 1;
      srs.last = new Date(now).toISOString();
      w.srs = srs;
      write(WORDS_KEY, all);
    },

    // Things the learner shared, so partners can remember them next time
    getMemories() { return read(MEMORY_KEY, []); },
    addMemories(items, sessionId, lang) {
      if (!items || !items.length) return;
      const all = this.getMemories();
      const seen = new Set(all.map(m => m.text.toLowerCase()));
      items.forEach((text, i) => {
        if (!text || seen.has(String(text).toLowerCase())) return;
        all.unshift({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), text: String(text), lang, sessionId, date: new Date().toISOString() });
      });
      write(MEMORY_KEY, all.slice(0, 60));
    },
    deleteMemory(id) { write(MEMORY_KEY, this.getMemories().filter(m => m.id !== id)); },
    memoryPrompt(limit) {
      return this.getMemories().slice(0, limit || 12).map(m =>
        '- (' + new Date(m.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ') ' + m.text).join('\n');
    },

    // Weekly summaries, cached per week + language
    weekStart(d) {
      const x = new Date(d || new Date()); x.setHours(0, 0, 0, 0);
      x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
      return x;
    },
    getWeekly(lang) {
      const key = this.weekStart().toISOString().slice(0, 10) + '|' + lang;
      return read(WEEKLY_KEY, {})[key] || null;
    },
    saveWeekly(lang, data) {
      const all = read(WEEKLY_KEY, {});
      all[this.weekStart().toISOString().slice(0, 10) + '|' + lang] = data;
      write(WEEKLY_KEY, all);
    },

    exportAll() {
      return JSON.stringify({ exportedAt: new Date().toISOString(), sessions: this.getSessions(), words: this.getWords(), memories: this.getMemories() }, null, 2);
    },

    // Consecutive days (ending today or yesterday) with at least one session
    streak() {
      const days = new Set(this.getSessions().map(s => new Date(s.startedAt).toDateString()));
      let n = 0;
      const d = new Date();
      if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
      while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    minutesThisWeek() {
      const now = new Date();
      const monday = new Date(now); monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      return Math.round(this.getSessions()
        .filter(s => new Date(s.startedAt) >= monday)
        .reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
    }
  };
})();
