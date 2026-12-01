/* Kissa Talk — app shell, views and the live call */
window.KT = window.KT || {};

(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const view = () => $('#view');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  // English: words. Japanese: kana/kanji characters (plus any Latin words).
  function countUnits(t, lang) {
    const latin = (String(t).match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
    if (lang !== 'ja') return latin;
    return (String(t).match(/[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]/g) || []).length + latin;
  }
  function unitLabel(lang) { return lang === 'ja' ? 'Characters' : 'Words'; }
  function roleById(id, lang) { return KT.roleById(id, lang); }
  function langAttr(lang) { return lang === 'ja' ? ' lang="ja"' : ''; }
  function initials(name) { return name.replace(/^Dr\.\s*/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2); }
  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'Still up';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  const ICON = {
    talk: '<svg viewBox="0 0 24 24"><path d="M4 5h16v10H9l-5 4z"/></svg>',
    journal: '<svg viewBox="0 0 24 24"><path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M10 8h5M10 12h5"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
    hint: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
    cc: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M16 10.5a2 2 0 1 0 0 3"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    micOff: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18"/></svg>',
    end: '<svg viewBox="0 0 24 24"><path d="M3 14c5-4 13-4 18 0l-2 3-4-1v-2a10 10 0 0 0-6 0v2l-4 1z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    review: '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="13" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>'
  };

  /* ---------------- navigation ---------------- */
  let current = 'home';
  function go(name, arg) {
    if (KT.call && KT.call.active && name !== 'call') {
      // Leaving a live call: ask, then the call ends and shows its summary.
      if (window.confirm('End this conversation?')) endCall('user');
      return;
    }
    current = name;
    document.body.dataset.view = name;
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name ||
      (name === 'setup' && b.dataset.go === 'home') || (name === 'session' && b.dataset.go === 'journal') || (name === 'cards' && b.dataset.go === 'review')));
    const fn = VIEWS[name];
    view().innerHTML = '';
    view().scrollTop = 0;
    window.scrollTo(0, 0);
    fn(arg);
  }

  /* ---------------- views ---------------- */
  const VIEWS = {};

  VIEWS.home = function () {
    const s = KT.store.getSettings();
    const sessions = KT.store.getSessions();
    const streak = KT.store.streak();
    const mins = KT.store.minutesThisWeek();
    const voice = s.voiceMode === 'daily' ? KT.voiceOfToday() : s.voiceMode;
    const recent = sessions.slice(0, 3);
    view().innerHTML = `
      <header class="hero fade">
        <p class="eyebrow">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1>${greeting()}, <em>${esc(s.userName || 'friend')}</em>.</h1>
        <p class="lede">Pour a cup, take a breath, and just talk. Mistakes are welcome here.</p>
      </header>

      ${!s.apiKey ? `
      <button class="card notice fade" data-act="settings">
        <strong>One small step first</strong>
        <span>Add your free Gemini API key in Settings to start talking →</span>
      </button>` : ''}

      <section class="card today fade">
        <div class="today-row">
          <div>
            <p class="label">Voice today</p>
            <p class="value serif">${esc(voice)}</p>
          </div>
          <div>
            <p class="label">This week</p>
            <p class="value serif">${mins} <small>min</small></p>
          </div>
          <div>
            <p class="label">Streak</p>
            <p class="value serif">${streak} <small>${streak === 1 ? 'day' : 'days'}</small></p>
          </div>
        </div>
        <p class="label">Today I'm practising</p>
        <div class="lang-switch">
          ${Object.values(KT.LANGS).map(L => `<button class="${s.lang === L.id ? 'on' : ''}" data-lang="${L.id}"${langAttr(L.id)}>${esc(L.native)}</button>`).join('')}
        </div>
        <button class="btn primary wide" data-act="start">Start a conversation</button>
      </section>

      <section class="fade">
        <div class="section-head"><h2>Recent conversations</h2>${sessions.length ? '<button class="link" data-act="journal">See all</button>' : ''}</div>
        ${recent.length ? recent.map(sessionRow).join('') : '<p class="muted empty">Your conversations will gather here, like pages in a notebook.</p>'}
      </section>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-act],[data-session],[data-lang]');
      if (!t) return;
      if (t.dataset.session) return go('session', t.dataset.session);
      if (t.dataset.lang) { setLang(t.dataset.lang); return VIEWS.home(); }
      ({ start: () => go('setup'), settings: () => go('settings'), journal: () => go('journal') })[t.dataset.act]();
    };
  };

  function setLang(id) {
    const st = KT.store.getSettings();
    st.lang = id;
    KT.store.saveSettings(st);
    pick.topic = '';
  }

  function sessionRow(s) {
    const r = roleById(s.roleId, s.lang);
    const L = KT.lang(s.lang);
    return `<button class="row" data-session="${esc(s.id)}">
      <span class="avatar sm" data-role="${esc(r.id)}"${langAttr(s.lang)}>${esc(initials(r.name))}</span>
      <span class="row-main"><strong${langAttr(s.lang)}>${esc(r.name)} · ${esc(r.title)}${s.topic ? ' · ' + esc(s.topic) : ''}</strong>
      <small><span class="tag ${L.id}">${esc(L.label)}</span>${s.report && s.report.level && s.report.level.estimate ? `<span class="tag lvl">${esc(s.report.level.estimate)}</span>` : ''} ${esc(fmtDate(s.startedAt))} · ${fmtTime(s.durationSec || 0)} · ${s.stats ? s.stats.words : 0} ${s.lang === 'ja' ? 'chars' : 'words'}</small></span>
    </button>`;
  }

  /* --- setup --- */
  const pick = { roleId: 'friend', topic: '', mode: 'ai', duration: null, pace: null };
  VIEWS.setup = function () {
    const s = KT.store.getSettings();
    const L = KT.lang(s.lang);
    pick.lang = L.id;
    if (pick.duration == null) pick.duration = s.duration;
    if (pick.pace == null) pick.pace = s.pace;
    view().innerHTML = `
      <div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button></div>
      <div class="lang-switch fade">
        ${Object.values(KT.LANGS).map(x => `<button class="${L.id === x.id ? 'on' : ''}" data-lang="${x.id}"${langAttr(x.id)}>${esc(x.native)}</button>`).join('')}
      </div>
      <h1 class="page-title fade">Who would you like<br>to talk with?</h1>
      <div class="roles fade">
        ${L.roles.map(r => `
          <button class="role ${pick.roleId === r.id ? 'on' : ''}" data-role-pick="${r.id}"${langAttr(L.id)}>
            <span class="avatar" data-role="${r.id}">${esc(initials(r.name))}</span>
            <strong>${esc(r.name)}</strong>
            <small class="role-title">${esc(r.title)}</small>
            <small>${esc(r.blurb)}</small>
          </button>`).join('')}
      </div>

      <h2 class="fade">How should it begin?</h2>
      <div class="chips fade">
        <button class="chip ${pick.mode === 'ai' ? 'on' : ''}" data-mode="ai">Let them start</button>
        <button class="chip ${pick.mode === 'topic' ? 'on' : ''}" data-mode="topic">Pick a topic</button>
      </div>
      <div class="topics ${pick.mode === 'topic' ? '' : 'hidden'}"${langAttr(L.id)}>
        <div class="chips">
          ${L.topics.map(t => `<button class="chip soft ${pick.topic === t ? 'on' : ''}" data-topic="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
        <input class="input" id="customTopic" placeholder="…or write your own topic" value="${L.topics.includes(pick.topic) ? '' : esc(pick.topic)}">
      </div>

      <h2 class="fade">How long?</h2>
      <div class="chips fade">
        ${[[0, 'Open'], [5, '5 min'], [10, '10 min'], [15, '15 min']].map(([v, l]) =>
          `<button class="chip ${pick.duration === v ? 'on' : ''}" data-duration="${v}">${l}</button>`).join('')}
      </div>

      <h2 class="fade">Pace</h2>
      <div class="chips fade">
        ${[['auto', 'Adapt to me'], ['slow', 'Slow & simple'], ['natural', 'Natural']].map(([v, l]) =>
          `<button class="chip ${pick.pace === v ? 'on' : ''}" data-pace="${v}">${l}</button>`).join('')}
      </div>

      <p class="muted small fade">Tip: headphones make the conversation smoother. If you get stuck, tap <em>Hint</em> or just ask in Chinese.</p>
      <button class="btn primary wide fade" data-act="begin">Begin</button>`;

    view().onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.act === 'back') return go('home');
      if (t.dataset.lang) setLang(t.dataset.lang);
      if (t.dataset.rolePick) pick.roleId = t.dataset.rolePick;
      if (t.dataset.mode) { pick.mode = t.dataset.mode; if (pick.mode === 'ai') pick.topic = ''; }
      if (t.dataset.topic) { pick.topic = pick.topic === t.dataset.topic ? '' : t.dataset.topic; }
      if (t.dataset.duration) pick.duration = parseInt(t.dataset.duration, 10);
      if (t.dataset.pace) pick.pace = t.dataset.pace;
      if (t.dataset.act === 'begin') {
        const custom = $('#customTopic').value.trim();
        if (pick.mode === 'topic' && custom) pick.topic = custom;
        if (pick.mode === 'ai') pick.topic = '';
        return startCall(Object.assign({}, pick));
      }
      const y = window.scrollY;
      VIEWS.setup();
      window.scrollTo(0, y);
      view().querySelectorAll('.fade').forEach(n => n.classList.remove('fade'));
    };
  };

  /* --- call --- */
  VIEWS.call = function () {
    const c = KT.call;
    const r = roleById(c.session.roleId, c.session.lang);
    view().innerHTML = `
      <div class="call">
        <div class="call-head">
          <span class="avatar sm" data-role="${r.id}">${esc(initials(r.name))}</span>
          <div${langAttr(c.session.lang)}><strong>${esc(r.name)}</strong><small>${esc(r.title)}${c.session.topic ? ' · ' + esc(c.session.topic) : ''}</small></div>
          <span class="timer serif" id="timer">0:00</span>
        </div>
        <div class="orb-wrap"><div class="orb" id="orb"><span></span></div></div>
        <p class="status" id="status">Connecting…</p>
        <p class="assist muted small" id="assist">Stuck? Tap Hint, or just ask in Chinese: ${esc(KT.lang(c.session.lang).stuckPhrase)}</p>
        <div class="hints hidden" id="hints"${langAttr(c.session.lang)}></div>
        <div class="transcript" id="transcript"${langAttr(c.session.lang)}></div>
        <div class="controls">
          <button class="ctl" id="btnCC">${ICON.cc}<span>Subtitles</span></button>
          <button class="ctl" id="btnHint">${ICON.hint}<span>Hint</span></button>
          <button class="ctl" id="btnMute">${ICON.mic}<span>Mic on</span></button>
          <button class="ctl end" id="btnEnd">${ICON.end}<span>End</span></button>
        </div>
      </div>`;
    $('#btnEnd').onclick = () => endCall('user');
    $('#btnMute').onclick = () => {
      c.muted = !c.muted;
      c.audio && c.audio.setMuted(c.muted);
      $('#btnMute').innerHTML = (c.muted ? ICON.micOff : ICON.mic) + `<span>${c.muted ? 'Muted' : 'Mic on'}</span>`;
      $('#btnMute').classList.toggle('on', c.muted);
    };
    $('#btnCC').onclick = () => {
      c.showSubs = !c.showSubs;
      $('#btnCC').classList.toggle('on', c.showSubs);
      renderTranscript(true);
    };
    $('#btnHint').onclick = askHint;
    $('#transcript').onclick = (e) => {
      const line = e.target.closest('.line.ai.veiled');
      if (line) line.classList.remove('veiled');
    };
    $('#btnCC').classList.toggle('on', c.showSubs);
    renderTranscript(true);
  };

  /* --- summary (end of session) --- */
  VIEWS.summary = function (id) {
    const s = KT.store.getSession(id);
    if (!s) return go('home');
    renderSessionDetail(s, true);
  };
  VIEWS.session = function (id) {
    const s = KT.store.getSession(id);
    if (!s) return go('journal');
    renderSessionDetail(s, false);
  };

  function renderSessionDetail(s, justEnded) {
    const r = roleById(s.roleId, s.lang);
    const st = s.stats || {};
    view().innerHTML = `
      <div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button></div>
      <header class="fade">
        <p class="eyebrow">${esc(fmtDate(s.startedAt))}</p>
        <h1 class="page-title">${justEnded ? 'Nicely done.' : esc(r.title)}</h1>
        <p class="lede"${langAttr(s.lang)}>${justEnded ? 'Every conversation counts. Here is what you just did.' : KT.lang(s.lang).label + ' · with ' + esc(r.name) + (s.topic ? ' · ' + esc(s.topic) : '')}</p>
      </header>
      <section class="card stats fade">
        <div><p class="label">Conversation</p><p class="value serif">${fmtTime(s.durationSec)}</p></div>
        <div><p class="label">You spoke</p><p class="value serif">~${fmtTime(st.speakingSec || 0)}</p></div>
        <div><p class="label">${unitLabel(s.lang)}</p><p class="value serif">${st.words || 0}</p></div>
        <div><p class="label">${s.lang === 'ja' ? 'Chars' : 'Words'} / min</p><p class="value serif">${st.wpm || '–'}</p></div>
        <div><p class="label">Your turns</p><p class="value serif">${st.turns || 0}</p></div>
        <div><p class="label">Help asked</p><p class="value serif">${st.hints || 0}</p></div>
        <div><p class="label">Avg / turn</p><p class="value serif">${st.turns ? Math.round(st.words / st.turns) : '–'}</p></div>
        <div><p class="label">Longest</p><p class="value serif">${st.longest || '–'}</p></div>
        <div><p class="label">Fillers</p><p class="value serif">${st.hesitations != null ? st.hesitations : (st.fillers != null ? st.fillers : '–')}</p></div>
      </section>
      <div id="report"${langAttr(s.lang)}>${s.report ? reportHTML(s.report, s.lang) : reportPlaceholder(justEnded)}</div>
      <details class="fade transcript-box">
        <summary><h2>Transcript</h2></summary>
        <div class="transcript static"${langAttr(s.lang)}>
          ${(s.transcript || []).map(t => `<div class="line ${t.who}"><span class="who">${t.who === 'ai' ? esc(r.name) : 'You'}</span><p>${esc(t.text)}</p></div>`).join('') || '<p class="muted">No transcript.</p>'}
        </div>
      </details>
      <div class="row-actions fade">
        ${justEnded ? '<button class="btn primary" data-act="again">Talk again</button>' : ''}
        <button class="btn ghost" data-act="delete">Delete</button>
      </div>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-act]');
      if (!t) return;
      if (t.dataset.act === 'back') return go(justEnded ? 'home' : 'journal');
      if (t.dataset.act === 'again') return go('setup');
      if (t.dataset.act === 'report') return generateReport(s, justEnded);
      if (t.dataset.act === 'delete' && confirm('Delete this conversation?')) { KT.store.deleteSession(s.id); go('journal'); }
    };
    if (justEnded && !s.report && !s.reportTried) generateReport(s, true);
  }

  function reportPlaceholder(justEnded) {
    return `<section class="card soon fade"><strong>Feedback report</strong>
      <span class="muted small">Get grammar fixes, more natural phrasing${justEnded ? ', pronunciation notes' : ''} and new words from this conversation.</span>
      <button class="btn ghost" data-act="report">Create report</button></section>`;
  }

  async function generateReport(s, justEnded) {
    const box = $('#report');
    s.reportTried = true;
    if (box) box.innerHTML = `<section class="card brewing"><div class="cup"></div>
      <p class="serif">Brewing your feedback…</p><p class="muted small">This usually takes 10–30 seconds.</p></section>`;
    const settings = KT.store.getSettings();
    const wav = KT.pendingAudio && KT.pendingAudio.id === s.id ? KT.pendingAudio.wav : null;
    const role = roleById(s.roleId, s.lang);
    try {
      const rep = await KT.makeReport(settings, s, role.title + ' (' + role.name + ')', wav);
      const fresh = KT.store.getSession(s.id) || s;
      fresh.report = rep;
      fresh.stats = Object.assign({}, fresh.stats, { hesitations: typeof rep.hesitations === 'number' ? rep.hesitations : (fresh.stats || {}).hesitations });
      KT.store.saveSession(fresh);
      const added = KT.store.addWords(rep.vocabulary, s.id, s.lang);
      KT.store.addMemories(rep.memories, s.id, s.lang);
      rep.wordsAdded = added;
      if (KT.pendingAudio && KT.pendingAudio.id === s.id) KT.pendingAudio = null;
      if (current === (justEnded ? 'summary' : 'session') && $('#report')) {
        Object.assign(s, fresh);
        renderSessionDetail(s, justEnded);
      }
    } catch (err) {
      const b = $('#report');
      if (b) b.innerHTML = `<section class="card notice"><strong>The report could not be created</strong>
        <span class="small">${esc(err.message)}</span>
        <button class="btn ghost" data-act="report">Try again</button></section>`;
    }
  }

  function zhNote(z) { return z ? `<span class="zh" lang="zh-Hant">${esc(z)}</span>` : ''; }

  function reportHTML(rep, lang) {
    const ja = lang === 'ja';
    const sec = (title, items, fn, empty) => `<section class="card report-sec fade"><h2>${title}</h2>` +
      ((items && items.length) ? items.map(fn).join('') : `<p class="muted small">${empty}</p>`) + `</section>`;
    const lvl = rep.level || {};
    return `
      <section class="card overview fade">
        <div class="overview-top">
          <div><p class="label">Feedback</p><p class="summary serif">${esc(rep.summary || '')}</p></div>
          ${lvl.estimate ? `<div class="level"><p class="label">${ja ? 'Level (est.)' : 'Level (est.)'}</p><p class="value serif">${esc(lvl.estimate)}</p></div>` : ''}
        </div>
        ${lvl.note ? `<p class="muted small">${esc(lvl.note)}</p>` : ''}
        ${(rep.strengths || []).length ? `<ul class="strengths">${rep.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </section>
      ${rep.focus ? `<section class="card focus fade"><p class="label">Next time, focus on</p><p class="serif">${esc(rep.focus)}</p></section>` : ''}
      ${sec('Grammar', rep.grammar, g => `<div class="fix">
          <p class="orig">${esc(g.original)}</p><p class="better">${esc(g.corrected)}</p>
          <p class="why">${esc(g.explanation)}</p>${zhNote(g.zh)}</div>`, ja ? '文法のミスはほとんどありませんでした。' : 'No grammar problems worth mentioning. Nice!')}
      ${sec('Sound more natural', rep.natural, g => `<div class="fix">
          <p class="orig">${esc(g.original)}</p><p class="better">${esc(g.better)}</p>
          <p class="why">${esc(g.explanation)}</p>${zhNote(g.zh)}</div>`, ja ? 'とても自然でした。' : 'Your phrasing sounded natural.')}
      ${sec('Pronunciation', rep.pronunciation, g => `<div class="fix">
          <p class="better">${esc(g.word)}</p><p class="why">${esc(g.tip)}</p>${zhNote(g.zh)}</div>`,
          rep.usedAudio ? (ja ? '発音は聞き取りやすかったです。' : 'Your pronunciation was easy to understand.') : 'Pronunciation feedback needs the recording, which is only available right after a conversation.')}
      ${sec('New words &amp; phrases' + (rep.wordsAdded ? ` <small class="saved">✓ ${rep.wordsAdded} saved to your word book</small>` : ''), rep.vocabulary, g => `<div class="vocab">
          <p class="term">${esc(g.term)}${g.reading ? ` <span class="reading">${esc(g.reading)}</span>` : ''}</p>
          <p class="why">${esc(g.meaning)}</p>${zhNote(g.zh)}
          ${g.example ? `<p class="example">${esc(g.example)}</p>` : ''}</div>`, '—')}
      <p class="center small muted">Report by ${esc(rep.model || 'Gemini')}${rep.usedAudio ? ' · with your recording' : ''}</p>`;
  }

  /* --- journal --- */
  VIEWS.journal = function () {
    const sessions = KT.store.getSessions();
    const total = Math.round(sessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
    view().innerHTML = `
      <h1 class="page-title fade">Journal</h1>
      <p class="lede fade">${sessions.length} conversations · ${total} minutes in total</p>
      <section class="fade">${sessions.length ? sessions.map(sessionRow).join('') : '<p class="muted empty">Nothing here yet. Your first conversation is waiting.</p>'}</section>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-session]');
      if (t) go('session', t.dataset.session);
    };
  };

  /* --- settings --- */
  VIEWS.settings = function () {
    const s = KT.store.getSettings();
    view().innerHTML = `
      <h1 class="page-title fade">Settings</h1>

      <section class="card form fade">
        <h2>Gemini API key</h2>
        <p class="muted small">Free key from Google AI Studio. It is stored only on this device.</p>
        <div class="key-row">
          <input class="input" id="apiKey" type="password" autocomplete="off" placeholder="Paste your key (AIza…)" value="${esc(s.apiKey)}">
          <button class="btn ghost" data-act="toggleKey">Show</button>
        </div>
        <details class="how">
          <summary>How to get a free key (免費申請步驟)</summary>
          <ol>
            <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> and sign in with your Google account.</li>
            <li>Accept the terms, then click <b>Create API key</b>.</li>
            <li>Copy the key and paste it above. No credit card is needed for the free tier.</li>
          </ol>
          <p class="muted small">注意：免費方案的對話內容可能會被 Google 用來改善產品。</p>
        </details>
        <button class="btn ghost" data-act="test">Test connection</button>
        <p class="small" id="testResult"></p>
      </section>

      <section class="card form fade">
        <h2>About you</h2>
        <label>Your name<input class="input" id="userName" value="${esc(s.userName)}"></label>
        <label>Background <small class="muted">— used by Coworker, Interviewer and Client</small>
          <textarea class="input" id="profile" rows="9" placeholder="Paste your background here (copy it from my-profile.txt in the app folder on your PC).">${esc(s.profile)}</textarea></label>
      </section>

      <section class="card form fade">
        <h2>Conversation</h2>
        <label>Partner voice
          <select class="input" id="voiceMode">
            <option value="daily" ${s.voiceMode === 'daily' ? 'selected' : ''}>A different voice every day</option>
            ${KT.VOICES.map(v => `<option value="${v}" ${s.voiceMode === v ? 'selected' : ''}>Always ${v}</option>`).join('')}
          </select></label>
        <label>Default pace
          <select class="input" id="pace">
            <option value="auto" ${s.pace === 'auto' ? 'selected' : ''}>Adapt to me</option>
            <option value="slow" ${s.pace === 'slow' ? 'selected' : ''}>Slow & simple</option>
            <option value="natural" ${s.pace === 'natural' ? 'selected' : ''}>Natural</option>
          </select></label>
        <label>Default length
          <select class="input" id="duration">
            ${[[0, 'Open'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes']].map(([v, l]) => `<option value="${v}" ${s.duration === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select></label>
      </section>

      <details class="card form fade">
        <summary><h2 style="display:inline">Advanced · AI models</h2></summary>
        <p class="muted small">Google renames models often. If a model stops working, change the name here.</p>
        <label>Live (voice) model<input class="input" id="liveModel" list="liveModels" value="${esc(s.liveModel)}"></label>
        <datalist id="liveModels"><option value="gemini-3.8-live"><option value="gemini-3.1-flash-live-preview"></datalist>
        <label>Hint model<input class="input" id="hintModel" list="textModels" value="${esc(s.hintModel)}"></label>
        <label>Report model<input class="input" id="reportModel" list="textModels" value="${esc(s.reportModel)}"></label>
        <datalist id="textModels"><option value="gemini-3.5-flash-lite"><option value="gemini-3.1-flash-lite"><option value="gemini-3.8-flash"><option value="gemini-3.6-flash"></datalist>
      </details>

      <section class="card form fade">
        <h2>What partners remember</h2>
        <p class="muted small">After each report, small things you shared (plans, trips…) are noted so partners can bring them up next time. Delete anything you like.</p>
        <label class="check"><input type="checkbox" id="useMemory" ${s.useMemory === false ? '' : 'checked'}> Let partners remember past conversations</label>
        <div class="memories">${KT.store.getMemories().map(m => `<div class="mem"><span>${esc(m.text)}</span>
          <button class="icon-btn sm" data-del-mem="${esc(m.id)}" aria-label="Delete">${ICON.close}</button></div>`).join('') || '<p class="muted small">Nothing yet.</p>'}</div>
      </section>

      <section class="card form fade">
        <h2>Your data</h2>
        <p class="muted small">Saved on this device for now. Cloud sync arrives in Phase 4.</p>
        <button class="btn ghost" data-act="export">Export as JSON</button>
      </section>

      <button class="btn primary wide fade" data-act="save">Save</button>
      <p class="center small muted" id="saved"></p>
      <p class="center small muted">Kissa Talk · Phase 3</p>`;

    function collect() {
      return Object.assign(KT.store.getSettings(), {
        apiKey: $('#apiKey').value.trim(),
        userName: $('#userName').value.trim(),
        profile: $('#profile').value.trim(),
        voiceMode: $('#voiceMode').value,
        pace: $('#pace').value,
        duration: parseInt($('#duration').value, 10),
        useMemory: $('#useMemory').checked,
        liveModel: $('#liveModel').value.trim() || 'gemini-3.8-live',
        hintModel: $('#hintModel').value.trim() || 'gemini-3.5-flash-lite',
        reportModel: $('#reportModel').value.trim() || 'gemini-3.8-flash'
      });
    }

    view().onclick = async (e) => {
      const dm = e.target.closest('[data-del-mem]');
      if (dm) { KT.store.deleteMemory(dm.dataset.delMem); dm.closest('.mem').remove(); return; }
      const t = e.target.closest('[data-act]');
      if (!t) return;
      const act = t.dataset.act;
      if (act === 'toggleKey') {
        const i = $('#apiKey'); i.type = i.type === 'password' ? 'text' : 'password'; t.textContent = i.type === 'password' ? 'Show' : 'Hide';
      } else if (act === 'save') {
        KT.store.saveSettings(collect());
        $('#saved').textContent = 'Saved.';
        setTimeout(() => { const n = $('#saved'); if (n) n.textContent = ''; }, 2000);
      } else if (act === 'test') {
        const st = collect();
        KT.store.saveSettings(st);
        const out = $('#testResult');
        if (!st.apiKey) { out.textContent = 'Please paste your key first.'; return; }
        out.textContent = 'Testing…';
        const client = new KT.LiveClient({ apiKey: st.apiKey, model: st.liveModel, voice: KT.voiceOfToday(), systemPrompt: 'Say hello.' });
        try {
          await client.connect();
          client.close();
          out.textContent = '✓ Connected to ' + st.liveModel + '. You are ready to talk.';
        } catch (err) {
          out.textContent = '✗ ' + err.message;
        }
      } else if (act === 'export') {
        const blob = new Blob([KT.store.exportAll()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'kissa-talk-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
      }
    };
  };

  /* ---------------- the live call ---------------- */
  async function startCall(p) {
    const s = KT.store.getSettings();
    if (!s.apiKey) { alert('Please add your Gemini API key in Settings first.'); return go('settings'); }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('This browser cannot use the microphone here. Please use Chrome, and open the app from https:// or by double-clicking index.html.');
      return;
    }
    const voice = KT.voiceFor(roleById(p.roleId, p.lang), s.voiceMode);
    const session = {
      id: 's' + Date.now(),
      startedAt: new Date().toISOString(),
      lang: p.lang || 'en',
      roleId: p.roleId, topic: p.topic || '', voice, model: s.liveModel,
      pace: p.pace, plannedMin: p.duration,
      transcript: [], durationSec: 0, stats: null
    };
    const c = KT.call = {
      active: true, session, settings: s, audio: null, live: null,
      showSubs: s.subtitlesDefault === 'shown', muted: false, cur: null,
      startedMs: 0, hints: 0, wrapSent: false, opened: false, endTimer: null, ending: false
    };
    go('call');
    setStatus('Opening the microphone…');

    try {
      c.audio = new KT.AudioEngine();
      await c.audio.start();
    } catch (err) {
      KT.call.active = false;
      alert('Microphone could not start: ' + err.message);
      return go('setup');
    }

    const systemPrompt = KT.buildSystemPrompt({
      lang: p.lang, roleId: p.roleId, topic: p.topic, pace: p.pace, userName: s.userName, profile: s.profile,
      memory: s.useMemory === false ? '' : KT.store.memoryPrompt(12),
      voiceGender: KT.VOICE_GENDER[voice]
    });
    c.live = new KT.LiveClient({
      apiKey: s.apiKey, model: s.liveModel, voice, systemPrompt,
      languageCodes: p.lang === 'ja' ? ['ja-JP'] : ['en-US']
    });
    c.live.onAudio = (b64, rate) => { c.audio && c.audio.play(b64, rate); };
    c.live.onUserText = (t) => addText('user', t);
    c.live.onAiText = (t) => addText('ai', t);
    c.live.onTurnComplete = () => { c.cur = null; };
    c.live.onInterrupted = () => { c.audio && c.audio.flush(); c.cur = null; };
    c.live.onError = (m) => setStatus(m);
    c.live.onClose = (info) => { if (c.active) { alert(info.reason); endCall('dropped'); } };
    c.audio.onChunk = (b64) => c.live.sendAudio(b64);

    setStatus('Connecting to ' + roleById(p.roleId, p.lang).name + '…');
    try {
      await c.live.connectSafe();
    } catch (err) {
      await c.audio.stop();
      KT.call.active = false;
      alert(err.message);
      return go(/key|Settings/i.test(err.message) ? 'settings' : 'setup');
    }

    c.startedMs = Date.now();
    if (!c.opened) {
      c.opened = true;
      c.live.sendNote('(App note, not spoken by the learner: the session has started. Please greet the learner and begin.)');
    }
    requestWakeLock();
    c.tick = setInterval(tick, 500);
    animateOrb();
  }

  function addText(who, chunk) {
    const c = KT.call;
    if (!c || !c.active) return;
    // Transcription order isn't guaranteed: a late chunk of the learner's turn can arrive
    // just after the partner started replying. Attach it to the learner's line instead.
    if (who === 'user' && c.cur && c.cur.who === 'ai') {
      const lines = c.session.transcript;
      const prev = lines[lines.indexOf(c.cur) - 1];
      if (prev && prev.who === 'user' && Date.now() - prev.ts < 3000) {
        prev.text += chunk; prev.ts = Date.now();
        renderTranscript(true);
        return;
      }
    }
    if (!c.cur || c.cur.who !== who) {
      // AI started talking -> learner's line is finished (and vice versa)
      const last = c.session.transcript[c.session.transcript.length - 1];
      if (last && last.who === who && who === 'user' && c.cur === null && Date.now() - (last.ts || 0) < 1500) {
        c.cur = last; // late transcription chunk of the same user turn
      } else {
        c.cur = { who, text: '', at: Math.round((Date.now() - c.startedMs) / 1000), ts: Date.now() };
        c.session.transcript.push(c.cur);
      }
    }
    c.cur.text += chunk;
    c.cur.ts = Date.now();
    renderTranscript(false);
  }

  function renderTranscript(full) {
    const c = KT.call;
    const box = $('#transcript');
    if (!c || !box) return;
    const r = roleById(c.session.roleId, c.session.lang);
    const lines = c.session.transcript;
    if (full) box.innerHTML = '';
    // incremental: rebuild only the last 2 lines, append new ones
    const existing = box.children.length;
    const from = Math.max(0, Math.min(existing, lines.length) - 2);
    while (box.children.length > from) box.removeChild(box.lastChild);
    for (let i = from; i < lines.length; i++) {
      const t = lines[i];
      const div = document.createElement('div');
      div.className = 'line ' + t.who + (t.who === 'ai' && !c.showSubs && !t.revealed ? ' veiled' : '');
      div.innerHTML = `<span class="who">${t.who === 'ai' ? esc(r.name) : 'You'}</span><p>${esc(t.text.trim())}</p>`;
      if (t.who === 'ai') div.addEventListener('click', () => { t.revealed = true; });
      box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
  }

  function setStatus(text) { const n = $('#status'); if (n) n.textContent = text; }

  function tick() {
    const c = KT.call;
    if (!c || !c.active) return;
    const elapsed = (Date.now() - c.startedMs) / 1000;
    const planned = (c.session.plannedMin || 0) * 60;
    const timer = $('#timer');
    if (timer) timer.textContent = planned ? fmtTime(planned - elapsed) : fmtTime(elapsed);

    const speaking = c.audio && c.audio.isPlaying();
    const name = roleById(c.session.roleId, c.session.lang).name;
    if (!c.ending) setStatus(c.muted ? 'Mic is muted' : speaking ? name + ' is speaking…' : 'Your turn — just speak');

    if (planned && !c.wrapSent && elapsed >= planned - 45) {
      c.wrapSent = true;
      c.live.sendNote('(App note, not spoken by the learner: less than a minute is left. Please wrap up naturally within your next turn and say goodbye.)');
    }
    if (planned && elapsed >= planned && !c.ending) {
      c.ending = true;
      setStatus('Time is up — finishing gently…');
      const started = Date.now();
      c.endTimer = setInterval(() => {
        if (!c.audio.isPlaying() || Date.now() - started > 25000) { clearInterval(c.endTimer); endCall('time'); }
      }, 700);
    }
  }

  let orbRaf = 0;
  function animateOrb() {
    cancelAnimationFrame(orbRaf);
    let smooth = 0;
    let micLevel = 0;
    const c = KT.call;
    if (c && c.audio) c.audio.onMicLevel = (l) => { micLevel = l; };
    const step = () => {
      const cc = KT.call;
      const orb = $('#orb');
      if (!cc || !cc.active || !orb) return;
      const out = cc.audio ? cc.audio.outputLevel() : 0;
      const lvl = Math.max(out * 2.2, micLevel * 3);
      smooth += (Math.min(1, lvl) - smooth) * 0.15;
      orb.style.setProperty('--lvl', smooth.toFixed(3));
      orb.classList.toggle('ai', out > 0.01);
      orbRaf = requestAnimationFrame(step);
    };
    orbRaf = requestAnimationFrame(step);
  }

  async function askHint() {
    const c = KT.call;
    if (!c || !c.active) return;
    const box = $('#hints');
    box.classList.remove('hidden');
    box.innerHTML = '<p class="muted small">Thinking of something you could say…</p>';
    c.hints++;
    try {
      const hints = await KT.getHints(c.settings, c.session.transcript, roleById(c.session.roleId, c.session.lang).title, c.session.lang);
      if (!$('#hints')) return;
      box.innerHTML = `<button class="icon-btn close" aria-label="Close">${ICON.close}</button>` +
        hints.slice(0, 3).map(h => `<div class="hint"><p>${esc(h.text || h.en || '')}</p>` +
          (h.reading ? `<span class="reading">${esc(h.reading)}</span>` : '') +
          `<small lang="zh-Hant">${esc(h.zh || '')}</small></div>`).join('');
    } catch (err) {
      box.innerHTML = `<button class="icon-btn close" aria-label="Close">${ICON.close}</button><p class="small">${esc(err.message)}</p>`;
    }
    const cl = box.querySelector('.close');
    if (cl) cl.onclick = () => box.classList.add('hidden');
  }

  let wakeLock = null;
  async function requestWakeLock() {
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && KT.call && KT.call.active) requestWakeLock();
  });

  async function endCall(reason) {
    const c = KT.call;
    if (!c || !c.active) return;
    c.active = false;
    clearInterval(c.tick); clearInterval(c.endTimer);
    cancelAnimationFrame(orbRaf);
    try { c.live && c.live.close(); } catch (e) {}
    const speakingSec = c.audio ? c.audio.speakingSeconds : 0;
    let wav = null;
    try { wav = c.audio ? c.audio.recordingWavBase64() : null; } catch (e) {}
    try { c.audio && await c.audio.stop(); } catch (e) {}
    try { wakeLock && wakeLock.release(); } catch (e) {}
    wakeLock = null;

    const s = c.session;
    s.transcript = s.transcript.filter(t => t.text.trim()).map(t => ({ who: t.who, text: t.text.trim(), at: t.at }));
    s.durationSec = c.startedMs ? Math.round((Date.now() - c.startedMs) / 1000) : 0;
    const userLines = s.transcript.filter(t => t.who === 'user');
    const words = userLines.reduce((a, t) => a + countUnits(t.text, s.lang), 0);
    const fillerRe = s.lang === 'ja' ? /えっと|ええと|あの[ー〜]?(?=[、。\s]|$)|うーん|えー/g : /\b(um+|uh+|erm|hmm+)\b/gi;
    const fillers = userLines.reduce((a, t) => a + ((t.text.match(fillerRe) || []).length), 0);
    const longest = userLines.reduce((m, t) => Math.max(m, countUnits(t.text, s.lang)), 0);
    s.stats = {
      words, turns: userLines.length, hints: c.hints, fillers, longest,
      speakingSec: Math.round(speakingSec),
      wpm: speakingSec > 10 ? Math.round(words / (speakingSec / 60)) : null
    };
    s.endReason = reason;
    if (s.transcript.length) {
      KT.pendingAudio = wav ? { id: s.id, wav } : null;
      KT.store.saveSession(s);
      go('summary', s.id);
    } else {
      go('home');
    }
  }

  /* ---------------- boot ---------------- */
  function boot() {
    document.querySelectorAll('.tabbar button').forEach(b => {
      b.innerHTML = ICON[b.dataset.icon] + '<span>' + b.dataset.label + '</span>';
      b.onclick = () => go(b.dataset.go);
    });
    go('home');
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  window.addEventListener('beforeunload', (e) => { if (KT.call && KT.call.active) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('DOMContentLoaded', boot);
  KT.go = go;
  KT.VIEWS = VIEWS;
  KT.ui = { $, view, esc, fmtTime, fmtDate, ICON, langAttr, roleById, zhNote: (z) => zhNote(z), setLang: (id) => setLang(id), current: () => current };
})();
