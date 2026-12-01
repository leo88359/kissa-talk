/* Kissa Talk — local storage (Phase 4 will add Firebase sync behind the same functions) */
window.KT = window.KT || {};

(function () {
  const SETTINGS_KEY = 'kt.settings.v1';
  const SESSIONS_KEY = 'kt.sessions.v1';
  const WORDS_KEY = 'kt.words.v1';

  const DEFAULT_SETTINGS = {
    apiKey: '',
    lang: 'en',           // practice language: 'en' | 'ja'
    liveModel: 'gemini-3.8-live',
    hintModel: 'gemini-3.5-flash-lite',
    reportModel: 'gemini-3.8-flash',
    userName: 'Tsung-Tse',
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
          id: 'w' + Date.now() + '_' + added, lang, term: it.term, reading: it.reading || '',
          meaning: it.meaning || '', zh: it.zh || '', example: it.example || '',
          sessionId, addedAt: new Date().toISOString(),
          srs: { box: 0, due: new Date().toISOString() }
        });
      });
      write(WORDS_KEY, all);
      return added;
    },

    exportAll() {
      return JSON.stringify({ exportedAt: new Date().toISOString(), sessions: this.getSessions(), words: this.getWords() }, null, 2);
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
