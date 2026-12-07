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
    return d.toLocaleDateString(KT.locale(), { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' +
      d.toLocaleTimeString(KT.locale(), { hour: '2-digit', minute: '2-digit' });
  }
  // English: words. Japanese: kana/kanji characters (plus any Latin words).
  function countUnits(t, lang) {
    const latin = (String(t).match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
    if (lang !== 'ja') return latin;
    return (String(t).match(/[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]/g) || []).length + latin;
  }
  const T = (...a) => KT.t(...a);
  function unitLabel(lang) { return T('s_units', lang); }
  function roleById(id, lang) { return KT.roleById(id, lang); }
  function langAttr(lang) { return lang === 'ja' ? ' lang="ja"' : ''; }
  function initials(name) { return name.replace(/^Dr\.\s*/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2); }
  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return T('g_late');
    if (h < 12) return T('g_morning');
    if (h < 18) return T('g_afternoon');
    return T('g_evening');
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
    plan: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8.5 14.5l2 2 4-4"/></svg>',
    review: '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="13" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>'
  };

  /* ---------------- navigation ---------------- */
  let current = 'home', currentArg = null;
  function go(name, arg) {
    if (KT.call && KT.call.active && name !== 'call') {
      // Leaving a live call: ask, then the call ends and shows its summary.
      if (window.confirm(T('confirm_end'))) endCall('user');
      return;
    }
    current = name; currentArg = arg == null ? null : arg;
    document.body.dataset.view = name;
    applyUiLang();
    if (KT.sync) renderSyncChip();
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name ||
      (name === 'setup' && b.dataset.go === 'home') || (name === 'session' && b.dataset.go === 'journal') || (name === 'cards' && b.dataset.go === 'review')));
    const fn = VIEWS[name];
    view().innerHTML = '';
    view().scrollTop = 0;
    window.scrollTo(0, 0);
    fn(arg);
  }

  // Interface language follows the practice language
  function applyUiLang() {
    const ul = KT.uiLang();
    document.documentElement.lang = ul;
    document.querySelectorAll('.tabbar button').forEach(b => {
      b.innerHTML = ICON[b.dataset.icon] + '<span>' + T('tab_' + b.dataset.go) + '</span>';
    });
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
        <p class="eyebrow">${esc(new Date().toLocaleDateString(KT.locale(), { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1>${T('hello', greeting(), esc(s.userName || ''))}</h1>
        <p class="lede">${T('home_lede')}</p>
      </header>

      ${!s.apiKey ? `
      <button class="card notice fade" data-act="settings">
        <strong>${T('key_title')}</strong>
        <span>${T('key_body')}</span>
      </button>` : ''}

      <section class="card today fade">
        <div class="today-row">
          <div>
            <p class="label">${T('voice_today')}</p>
            <p class="value serif">${esc(voice)}</p>
          </div>
          <div>
            <p class="label">${T('this_week')}</p>
            <p class="value serif">${mins} <small>${T('min')}</small></p>
          </div>
          <div>
            <p class="label">${T('streak')}</p>
            <p class="value serif">${streak} <small>${T('days', streak)}</small></p>
          </div>
        </div>
        <p class="label">${T('practising')}</p>
        <div class="lang-switch">
          ${Object.values(KT.LANGS).map(L => `<button class="${s.lang === L.id ? 'on' : ''}" data-lang="${L.id}"${langAttr(L.id)}>${esc(L.native)}</button>`).join('')}
        </div>
        <button class="btn primary wide" data-act="start">${T('start')}</button>
      </section>

      <section class="fade">
        <div class="section-head"><h2>${T('recent')}</h2>${sessions.length ? `<button class="link" data-act="journal">${T('see_all')}</button>` : ''}</div>
        ${recent.length ? recent.map(sessionRow).join('') : `<p class="muted empty">${T('recent_empty')}</p>`}
      </section>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-act],[data-session],[data-lang]');
      if (!t) return;
      if (t.dataset.session) return go('session', t.dataset.session);
      if (t.dataset.lang) { setLang(t.dataset.lang); applyUiLang(); return VIEWS.home(); }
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
      <span class="row-main"><strong${langAttr(s.lang)}>${esc(r.name)} · ${esc(KT.roleTitle(r))}${s.topic ? ' · ' + esc(s.topic) : ''}</strong>
      <small><span class="tag ${L.id}">${esc(KT.uiLang() === 'ja' ? (L.id === 'ja' ? '日本語' : '英語') : L.label)}</span>${s.report && s.report.level && s.report.level.estimate ? `<span class="tag lvl">${esc(s.report.level.estimate)}</span>` : ''}${!s.report && s.reportStatus === 'pending' ? `<span class="tag wait">${T('r_tag_pending')}</span>` : ''}${!s.report && s.reportStatus === 'error' ? `<span class="tag wait err">${T('r_tag_error')}</span>` : ''} ${esc(fmtDate(s.startedAt))} · ${fmtTime(s.durationSec || 0)} · ${s.stats ? s.stats.words : 0} ${T('units_short', s.lang)}</small></span>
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
      <h1 class="page-title fade">${T('setup_title')}</h1>
      <div class="roles fade">
        ${L.roles.map(r => `
          <button class="role ${pick.roleId === r.id ? 'on' : ''}" data-role-pick="${r.id}"${langAttr(L.id)}>
            <span class="avatar" data-role="${r.id}">${esc(initials(r.name))}</span>
            <strong>${esc(r.name)}</strong>
            <small class="role-title">${esc(KT.roleTitle(r))}</small>
            <small>${esc(r.blurb)}</small>
          </button>`).join('')}
      </div>

      <h2 class="fade">${T('begin_how')}</h2>
      <div class="chips fade">
        <button class="chip ${pick.mode === 'ai' ? 'on' : ''}" data-mode="ai">${T('let_start')}</button>
        <button class="chip ${pick.mode === 'topic' ? 'on' : ''}" data-mode="topic">${T('pick_topic')}</button>
      </div>
      <div class="topics ${pick.mode === 'topic' ? '' : 'hidden'}"${langAttr(L.id)}>
        <div class="chips">
          ${L.topics.map(t => `<button class="chip soft ${pick.topic === t ? 'on' : ''}" data-topic="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
        <input class="input" id="customTopic" placeholder="${T('custom_topic')}" value="${L.topics.includes(pick.topic) ? '' : esc(pick.topic)}">
      </div>

      <h2 class="fade">${T('how_long')}</h2>
      <div class="chips fade">
        ${[[0, T('open')], [5, T('min_n', 5)], [10, T('min_n', 10)], [15, T('min_n', 15)]].map(([v, l]) =>
          `<button class="chip ${pick.duration === v ? 'on' : ''}" data-duration="${v}">${l}</button>`).join('')}
      </div>

      <h2 class="fade">${T('pace')}</h2>
      <div class="chips fade">
        ${[['auto', T('pace_auto')], ['slow', T('pace_slow')], ['natural', T('pace_natural')]].map(([v, l]) =>
          `<button class="chip ${pick.pace === v ? 'on' : ''}" data-pace="${v}">${l}</button>`).join('')}
      </div>

      <p class="muted small fade">${T('setup_tip')}</p>
      <button class="btn primary wide fade" data-act="begin">${T('begin')}</button>`;

    view().onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.act === 'back') return go('home');
      if (t.dataset.lang) { setLang(t.dataset.lang); applyUiLang(); }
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
          <div${langAttr(c.session.lang)}><strong>${esc(r.name)}</strong><small>${esc(KT.roleTitle(r))}${c.session.topic ? ' · ' + esc(c.session.topic) : ''}</small></div>
          <span class="timer serif" id="timer">0:00</span>
        </div>
        <div class="orb-wrap"><div class="orb" id="orb"><span></span></div></div>
        <p class="status" id="status">${T('connecting')}</p>
        <p class="assist muted small" id="assist">${T('stuck')} ${esc(KT.lang(c.session.lang).stuckPhrase)}</p>
        <div class="hints hidden" id="hints"${langAttr(c.session.lang)}></div>
        <div class="transcript" id="transcript"${langAttr(c.session.lang)}></div>
        <div class="controls">
          <button class="ctl" id="btnCC">${ICON.cc}<span>${T('subtitles')}</span></button>
          <button class="ctl" id="btnHint">${ICON.hint}<span>${T('hint')}</span></button>
          <button class="ctl" id="btnMute">${ICON.mic}<span>${T('mic_on')}</span></button>
          <button class="ctl end" id="btnEnd">${ICON.end}<span>${T('end')}</span></button>
        </div>
      </div>`;
    $('#btnEnd').onclick = () => endCall('user');
    $('#btnMute').onclick = () => {
      c.muted = !c.muted;
      c.audio && c.audio.setMuted(c.muted);
      $('#btnMute').innerHTML = (c.muted ? ICON.micOff : ICON.mic) + `<span>${c.muted ? T('muted') : T('mic_on')}</span>`;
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
        <h1 class="page-title">${justEnded ? T('nicely_done') : esc(KT.roleTitle(r))}</h1>
        <p class="lede"${langAttr(s.lang)}>${justEnded ? T('done_lede') : T('with_name', KT.lang(s.lang).label, esc(r.name)) + (s.topic ? ' · ' + esc(s.topic) : '')}</p>
      </header>
      <section class="card stats fade">
        <div><p class="label">${T('s_conv')}</p><p class="value serif">${fmtTime(s.durationSec)}</p></div>
        <div><p class="label">${T('s_spoke')}</p><p class="value serif">~${fmtTime(st.speakingSec || 0)}</p></div>
        <div><p class="label">${unitLabel(s.lang)}</p><p class="value serif">${st.words || 0}</p></div>
        <div><p class="label">${T('s_per_min', s.lang)}</p><p class="value serif">${st.wpm || '–'}</p></div>
        <div><p class="label">${T('s_turns')}</p><p class="value serif">${st.turns || 0}</p></div>
        <div><p class="label">${T('s_help')}</p><p class="value serif">${st.hints || 0}</p></div>
        <div><p class="label">${T('s_avg')}</p><p class="value serif">${st.turns ? Math.round(st.words / st.turns) : '–'}</p></div>
        <div><p class="label">${T('s_longest')}</p><p class="value serif">${st.longest || '–'}</p></div>
        <div><p class="label">${T('s_fillers')}</p><p class="value serif">${st.hesitations != null ? st.hesitations : (st.fillers != null ? st.fillers : '–')}</p></div>
      </section>
      <div id="report"${langAttr(s.lang)}>${reportArea(s, justEnded)}</div>
      <details class="fade transcript-box">
        <summary><h2>${T('transcript')}</h2></summary>
        <div class="transcript static"${langAttr(s.lang)}>
          ${(s.transcript || []).map(t => `<div class="line ${t.who}"><span class="who">${t.who === 'ai' ? esc(r.name) : T('you')}</span><p>${esc(t.text)}</p></div>`).join('') || `<p class="muted">${T('no_transcript')}</p>`}
        </div>
      </details>
      <div class="row-actions fade">
        ${justEnded ? `<button class="btn primary" data-act="again">${T('talk_again')}</button>` : ''}
        <button class="btn ghost" data-act="delete">${T('delete')}</button>
      </div>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-act]');
      if (!t) return;
      if (t.dataset.act === 'back') return go(justEnded ? 'home' : 'journal');
      if (t.dataset.act === 'again') return go('setup');
      if (t.dataset.act === 'report') return KT.reports ? KT.reports.ensure(s.id) : generateReport(s, justEnded);
      if (t.dataset.act === 'delete' && confirm(T('confirm_delete'))) { KT.store.deleteSession(s.id); go('journal'); }
    };
    if (justEnded && !s.report && !KT.reports && !s.reportTried) generateReport(s, true);
  }

  function reportArea(s, justEnded) {
    if (s.report) return reportHTML(s.report, s.lang);
    const busy = KT.reports && KT.reports.isRunning(s.id);
    if (busy || (s.reportStatus === 'pending' && justEnded)) return `<section class="card brewing"><div class="cup"></div>
      <p class="serif">${T('r_brewing')}</p><p class="muted small">${T('r_takes')} ${T('r_bg')}</p></section>`;
    if (s.reportStatus === 'error') return `<section class="card notice"><strong>${T('r_fail')}</strong>
      <span class="small">${esc(s.reportError || '')}</span><span class="small muted">${T('r_autoretry')}</span>
      <button class="btn ghost" data-act="report">${T('r_retry')}</button></section>`;
    if (s.reportStatus === 'pending') return `<section class="card brewing"><div class="cup"></div>
      <p class="serif">${T('r_brewing')}</p><p class="muted small">${T('r_bg')}</p>
      <button class="btn ghost" data-act="report">${T('r_retry')}</button></section>`;
    return reportPlaceholder(justEnded);
  }

  function reportPlaceholder(justEnded) {
    return `<section class="card soon fade"><strong>${T('r_title')}</strong>
      <span class="muted small">${T('r_desc', justEnded)}</span>
      <button class="btn ghost" data-act="report">${T('r_create')}</button></section>`;
  }

  async function generateReport(s, justEnded) {
    const box = $('#report');
    s.reportTried = true;
    if (box) box.innerHTML = `<section class="card brewing"><div class="cup"></div>
      <p class="serif">${T('r_brewing')}</p><p class="muted small">${T('r_takes')}</p></section>`;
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
      if (b) b.innerHTML = `<section class="card notice"><strong>${T('r_fail')}</strong>
        <span class="small">${esc(err.message)}</span>
        <button class="btn ghost" data-act="report">${T('r_retry')}</button></section>`;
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
          <div><p class="label">${T('r_feedback')}</p><p class="summary serif">${esc(rep.summary || '')}</p></div>
          ${lvl.estimate ? `<div class="level"><p class="label">${T('r_level')}</p><p class="value serif">${esc(lvl.estimate)}</p></div>` : ''}
        </div>
        ${lvl.note ? `<p class="muted small">${esc(lvl.note)}</p>` : ''}
        ${(rep.strengths || []).length ? `<ul class="strengths">${rep.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </section>
      ${rep.focus ? `<section class="card focus fade"><p class="label">${T('r_focus')}</p><p class="serif">${esc(rep.focus)}</p></section>` : ''}
      ${sec(T('r_grammar'), rep.grammar, g => `<div class="fix">
          <p class="orig">${esc(g.original)}</p><p class="better">${esc(g.corrected)}</p>
          <p class="why">${esc(g.explanation)}</p>${zhNote(g.zh)}</div>`, T('r_no_grammar'))}
      ${sec(T('r_natural'), rep.natural, g => `<div class="fix">
          <p class="orig">${esc(g.original)}</p><p class="better">${esc(g.better)}</p>
          <p class="why">${esc(g.explanation)}</p>${zhNote(g.zh)}</div>`, T('r_no_natural'))}
      ${sec(T('r_pron'), rep.pronunciation, g => `<div class="fix">
          <p class="better">${esc(g.word)}</p><p class="why">${esc(g.tip)}</p>${zhNote(g.zh)}</div>`,
          rep.usedAudio ? T('r_pron_ok') : T('r_pron_needs'))}
      ${sec(T('r_words') + (rep.wordsAdded ? ` <small class="saved">${T('r_saved', rep.wordsAdded)}</small>` : ''), rep.vocabulary, g => `<div class="vocab">
          <p class="term">${esc(g.term)}${g.reading ? ` <span class="reading">${esc(g.reading)}</span>` : ''}</p>
          <p class="why">${esc(g.meaning)}</p>${zhNote(g.zh)}
          ${g.example ? `<p class="example">${esc(g.example)}</p>` : ''}</div>`, '—')}
      <p class="center small muted">${T('r_by', esc(rep.model || 'Gemini'), rep.usedAudio)}</p>`;
  }

  /* --- journal --- */
  VIEWS.journal = function () {
    const sessions = KT.store.getSessions();
    const total = Math.round(sessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
    view().innerHTML = `
      <h1 class="page-title fade">${T('journal')}</h1>
      <p class="lede fade">${T('journal_sub', sessions.length, total)}</p>
      <section class="fade">${sessions.length ? sessions.map(sessionRow).join('') : `<p class="muted empty">${T('journal_empty')}</p>`}</section>`;
    view().onclick = (e) => {
      const t = e.target.closest('[data-session]');
      if (t) go('session', t.dataset.session);
    };
  };

  /* --- settings --- */
  VIEWS.settings = function () {
    const s = KT.store.getSettings();
    view().innerHTML = `
      <h1 class="page-title fade">${T('settings')}</h1>

      <section class="card form fade">
        <h2>${T('key_h')}</h2>
        <p class="muted small">${T('key_desc')}</p>
        <div class="key-row">
          <input class="input" id="apiKey" type="password" autocomplete="off" placeholder="${T('key_ph')}" value="${esc(s.apiKey)}">
          <button class="btn ghost" data-act="toggleKey">${T('show')}</button>
        </div>
        <details class="how">
          <summary>${T('how_key')}</summary>
          <ol>
            ${T('key_steps').map(x => `<li>${x}</li>`).join('')}
          </ol>
          <p class="muted small">注意：免費方案的對話內容可能會被 Google 用來改善產品。</p>
        </details>
        <button class="btn ghost" data-act="test">${T('test')}</button>
        <p class="small" id="testResult"></p>
      </section>

      <section class="card form fade">
        <h2>${T('about')}</h2>
        <label>${T('your_name')}<input class="input" id="userName" value="${esc(s.userName)}"></label>
        <label>${T('background')} <small class="muted">${T('bg_note')}</small>
          <textarea class="input" id="profile" rows="9" placeholder="${T('bg_ph')}">${esc(s.profile)}</textarea></label>
      </section>

      <section class="card form fade">
        <h2>${T('conversation')}</h2>
        <label>Partner voice
          <select class="input" id="voiceMode">
            <option value="daily" ${s.voiceMode === 'daily' ? 'selected' : ''}>${T('voice_daily')}</option>
            ${KT.VOICES.map(v => `<option value="${v}" ${s.voiceMode === v ? 'selected' : ''}>${T('voice_always', v)}</option>`).join('')}
          </select></label>
        <label>Default pace
          <select class="input" id="pace">
            <option value="auto" ${s.pace === 'auto' ? 'selected' : ''}>${T('pace_auto')}</option>
            <option value="slow" ${s.pace === 'slow' ? 'selected' : ''}>${T('pace_slow')}</option>
            <option value="natural" ${s.pace === 'natural' ? 'selected' : ''}>${T('pace_natural')}</option>
          </select></label>
        <label>${T('wait_label')} <small class="muted">${T('wait_note')}</small>
          <select class="input" id="waitTime">
            ${['normal', 'long', 'longer'].map(v => `<option value="${v}" ${(s.waitTime || 'long') === v ? 'selected' : ''}>${T('wait_' + v)}</option>`).join('')}
          </select></label>
        <label>Default length
          <select class="input" id="duration">
            ${[[0, T('open')], [5, T('minutes_n', 5)], [10, T('minutes_n', 10)], [15, T('minutes_n', 15)]].map(([v, l]) => `<option value="${v}" ${s.duration === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select></label>
      </section>

      <details class="card form fade">
        <summary><h2 style="display:inline">${T('advanced')}</h2></summary>
        <p class="muted small">${T('models_note')}</p>
        <label>${T('live_model')}<input class="input" id="liveModel" list="liveModels" value="${esc(s.liveModel)}"></label>
        <datalist id="liveModels"><option value="gemini-3.8-live"><option value="gemini-3.1-flash-live-preview"></datalist>
        <label>${T('hint_model')}<input class="input" id="hintModel" list="textModels" value="${esc(s.hintModel)}"></label>
        <label>${T('report_model')}<input class="input" id="reportModel" list="textModels" value="${esc(s.reportModel)}"></label>
        <datalist id="textModels"><option value="gemini-3.5-flash-lite"><option value="gemini-3.1-flash-lite"><option value="gemini-3.8-flash"><option value="gemini-3.6-flash"></datalist>
      </details>

      <section class="card form fade">
        <h2>${T('mem_h')}</h2>
        <p class="muted small">${T('mem_desc')}</p>
        <label class="check"><input type="checkbox" id="useMemory" ${s.useMemory === false ? '' : 'checked'}> ${T('mem_check')}</label>
        <div class="memories">${KT.store.getMemories().map(m => `<div class="mem"><span>${esc(m.text)}</span>
          <button class="icon-btn sm" data-del-mem="${esc(m.id)}" aria-label="Delete">${ICON.close}</button></div>`).join('') || `<p class="muted small">${T('nothing_yet')}</p>`}</div>
      </section>

      <details class="card form fade persona-card">
        <summary><h2 style="display:inline">${T('persona_h')}</h2></summary>
        <p class="muted small">${T('persona_note')}</p>
        ${['en', 'ja'].map(lg => `
          <h3 class="persona-lang">${KT.lang(lg).native}</h3>
          ${KT.lang(lg).roles.map(r => `
            <label${langAttr(lg)}>${esc(r.name)} <small class="muted">${esc(KT.roleTitle(r))}</small>
              <textarea class="input" rows="4" data-persona="${lg}:${r.id}" placeholder="${T('persona_ph')}">${esc((s.personas || {})[lg + ':' + r.id] || '')}</textarea></label>`).join('')}`).join('')}
        <div class="btn-row"><button class="btn ghost" data-act="importPersonas">${T('persona_import')}</button></div>
        <input type="file" id="personaFile" accept="application/json,.json" hidden>
        <p class="small" id="personaResult"></p>
      </details>

      <section class="card form fade">
        <h2>${T('coach_h')}</h2>
        <p class="muted small">${T('coach_desc')}</p>
        <label>${T('coach_token')}<input class="input" id="ghToken" type="password" autocomplete="off" placeholder="github_pat_…" value="${esc(s.ghToken || '')}"></label>
        <label>${T('coach_repo')}<input class="input" id="ghRepo" value="${esc(s.ghRepo || 'leo88359/study-coach')}"></label>
        <details class="how"><summary>${T('coach_how')}</summary><ol>${T('coach_steps').map(x => `<li>${x}</li>`).join('')}</ol></details>
        <button class="btn ghost" data-act="coachtest">${T('test')}</button>
        <p class="small" id="coachResult"></p>
      </section>

      <section class="card form fade" id="syncCard">${syncCardHTML()}</section>

      <section class="card form fade">
        <h2>${T('data_h')}</h2>
        <p class="muted small">${T('data_desc2')}</p>
        <div class="btn-row">
          <button class="btn ghost" data-act="export">${T('export')}</button>
          <button class="btn ghost" data-act="import">${T('import_btn')}</button>
        </div>
        <input type="file" id="importFile" accept="application/json,.json" hidden>
        <p class="small" id="importResult"></p>
      </section>

      <button class="btn primary wide fade" data-act="save">${T('save')}</button>
      <p class="center small muted" id="saved"></p>
      <p class="center small muted">Kissa Talk · Phase 3</p>`;

    function collectPersonas(base) {
      const out = Object.assign({}, base || {});
      document.querySelectorAll('[data-persona]').forEach(t => {
        const v = t.value.trim();
        if (v) out[t.dataset.persona] = v; else delete out[t.dataset.persona];
      });
      return out;
    }
    function collect() {
      const cur = KT.store.getSettings();
      return Object.assign(cur, {
        personas: collectPersonas(cur.personas),
        apiKey: $('#apiKey').value.trim(),
        userName: $('#userName').value.trim(),
        profile: $('#profile').value.trim(),
        voiceMode: $('#voiceMode').value,
        pace: $('#pace').value,
        duration: parseInt($('#duration').value, 10),
        waitTime: $('#waitTime').value,
        ghToken: $('#ghToken').value.trim(),
        ghRepo: $('#ghRepo').value.trim() || 'leo88359/study-coach',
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
        const i = $('#apiKey'); i.type = i.type === 'password' ? 'text' : 'password'; t.textContent = i.type === 'password' ? T('show') : T('hide');
      } else if (act === 'save') {
        KT.store.saveSettings(collect());
        $('#saved').textContent = T('saved');
        setTimeout(() => { const n = $('#saved'); if (n) n.textContent = ''; }, 2000);
      } else if (act === 'test') {
        const st = collect();
        KT.store.saveSettings(st);
        const out = $('#testResult');
        if (!st.apiKey) { out.textContent = T('paste_first'); return; }
        out.textContent = T('testing');
        const client = new KT.LiveClient({ apiKey: st.apiKey, model: st.liveModel, voice: KT.voiceOfToday(), systemPrompt: 'Say hello.' });
        try {
          await client.connect();
          client.close();
          out.textContent = '✓ Connected to ' + st.liveModel + '. You are ready to talk.';
        } catch (err) {
          out.textContent = '✗ ' + err.message;
        }
      } else if (act === 'signin') {
        try { await KT.sync.signIn(); } catch (err) { alert(err.message); }
      } else if (act === 'signout') {
        await KT.sync.signOut();
      } else if (act === 'syncnow') {
        KT.sync.syncNow();
      } else if (act === 'coachtest') {
        KT.store.saveSettings(collect());
        $('#coachResult').textContent = T('testing');
        $('#coachResult').textContent = KT.planTest ? await KT.planTest() : '';
      } else if (act === 'importPersonas') {
        const input = $('#personaFile');
        input.onchange = async () => {
          const f = input.files && input.files[0];
          if (!f) return;
          try {
            const data = JSON.parse(await f.text());
            const ps = data.personas || data;
            const st = collect();
            let n = 0;
            for (const [k, v] of Object.entries(ps)) {
              if (/^(en|ja):[a-z]+$/.test(k) && typeof v === 'string' && v.trim()) { st.personas[k] = v.trim(); n++; }
            }
            KT.store.saveSettings(st);
            document.querySelectorAll('[data-persona]').forEach(t => { t.value = st.personas[t.dataset.persona] || ''; });
            $('#personaResult').textContent = T('persona_imported', n);
          } catch (err) { $('#personaResult').textContent = T('import_fail') + err.message; }
          input.value = '';
        };
        input.click();
      } else if (act === 'import') {
        const input = $('#importFile');
        input.onchange = async () => {
          const f = input.files && input.files[0];
          if (!f) return;
          try {
            const r = KT.store.importAll(await f.text());
            $('#importResult').textContent = T('import_ok', r.sessions, r.words);
          } catch (err) { $('#importResult').textContent = T('import_fail') + err.message; }
          input.value = '';
        };
        input.click();
      } else if (act === 'export') {
        const blob = new Blob([KT.store.exportAll()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'kissa-talk-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
      }
    };
  };

  function syncCardHTML() {
    const st = KT.sync ? KT.sync.state() : { status: 'unconfigured' };
    let body = '';
    if (st.status === 'unconfigured') body = `<p class="muted small">${T('sync_unconfigured')}</p>`;
    else if (st.status === 'local-file') body = `<p class="muted small">${T('sync_local')}</p>`;
    else if (st.status === 'signed-out' || st.status === 'off') body = `<p class="muted small">${T('sync_signed_out')}</p>
        <button class="btn primary" data-act="signin">${T('sync_signin')}</button>`;
    else {
      const when = st.lastSync ? `<span data-ago="${esc(st.lastSync)}">${esc(agoText(st.lastSync))}</span>` : null;
      body = `<p class="small"><span class="dot ${st.status === 'error' ? 'err' : st.status === 'syncing' ? 'busy' : 'ok'}"></span>${esc(T('sync_as', st.email || ''))}</p>
        <p class="muted small">${st.status === 'syncing' ? T('sync_syncing') : when ? T('sync_last', when) : T('sync_never')}</p>
        ${st.error ? `<p class="small err-text">${esc(st.error)}</p>` : ''}
        <div class="btn-row"><button class="btn ghost" data-act="syncnow">${T('sync_now')}</button>
        <button class="btn ghost" data-act="signout">${T('sync_signout')}</button></div>`;
    }
    const apk = KT.native && KT.native.isAndroidBrowser()
      ? `<p class="small apk-tip">📱 ${T('apk_tip')} <a href="${KT.native.APK_URL}">${T('apk_dl')}</a></p>` : '';
    return `<h2>${T('sync_h')}</h2><p class="muted small">${T('sync_desc')}</p>${body}${apk}`;
  }

  function agoSec(iso) { return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000)); }
  function agoText(iso) { return T('ago', agoSec(iso)); }

  // Small always-visible sync status pill (top-right). Tap = sync now.
  const STALE_SEC = 10 * 60;
  function renderSyncChip() {
    let chip = document.getElementById('syncChip');
    if (!chip) {
      chip = document.createElement('button');
      chip.id = 'syncChip';
      chip.className = 'sync-chip';
      chip.onclick = () => {
        const st = KT.sync.state();
        if (st.status === 'signed-out') return go('settings');
        KT.sync.syncNow();
      };
      document.body.appendChild(chip);
    }
    const st = KT.sync ? KT.sync.state() : { status: 'unconfigured' };
    const hiddenView = ['call', 'cards'].includes(current);
    if (hiddenView || ['unconfigured', 'local-file', 'off'].includes(st.status)) { chip.hidden = true; return; }
    chip.hidden = false;
    let cls = 'ok', label = '', title = T('chip_tap');
    if (st.status === 'syncing') { cls = 'busy'; label = T('chip_syncing'); }
    else if (st.status === 'error') { cls = 'err'; label = T('chip_error'); title = st.error || ''; }
    else if (st.status === 'signed-out') { cls = 'off'; label = T('chip_signin'); }
    else if (st.lastSync) {
      const s = agoSec(st.lastSync);
      cls = s > STALE_SEC ? 'stale' : 'ok';
      label = T('chip_synced', T('ago', s));
      if (s > STALE_SEC) title = T('chip_stale');
    } else { cls = 'stale'; label = T('sync_never'); }
    chip.className = 'sync-chip ' + cls;
    chip.title = title;
    chip.innerHTML = `<span class="dot ${cls}"></span><span>${esc(label)}</span><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>`;
  }
  // Refresh every second: chip + any "x seconds ago" labels on screen
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (KT.sync) renderSyncChip();
    document.querySelectorAll('[data-ago]').forEach(n => { n.textContent = agoText(n.dataset.ago); });
  }, 1000);

  /* ---------------- the live call ---------------- */
  async function startCall(p) {
    const s = KT.store.getSettings();
    if (!s.apiKey) { alert(T('need_key_alert')); return go('settings'); }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert(T('no_mic'));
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
    setStatus(T('st_mic'));

    try {
      c.audio = new KT.AudioEngine();
      await c.audio.start();
    } catch (err) {
      KT.call.active = false;
      alert(T('mic_fail') + err.message);
      return go('setup');
    }

    const systemPrompt = KT.buildSystemPrompt({
      lang: p.lang, roleId: p.roleId, topic: p.topic, pace: p.pace, userName: s.userName, profile: s.profile,
      memory: s.useMemory === false ? '' : KT.store.memoryPrompt(12),
      personality: (s.personas || {})[(p.lang || 'en') + ':' + p.roleId] || '',
      voiceGender: KT.VOICE_GENDER[voice]
    });
    c.live = new KT.LiveClient({
      apiKey: s.apiKey, model: s.liveModel, voice, systemPrompt,
      languageCodes: p.lang === 'ja' ? ['ja-JP'] : ['en-US'],
      pauseMs: ({ normal: 0, long: 1600, longer: 2600 })[s.waitTime || 'long']
    });
    c.live.onAudio = (b64, rate) => { c.audio && c.audio.play(b64, rate); };
    c.live.onUserText = (t) => addText('user', t);
    c.live.onAiText = (t) => addText('ai', t);
    c.live.onTurnComplete = () => { checkGoodbye(c); c.cur = null; };
    c.live.onEndRequest = () => endRequested(c);
    c.live.onInterrupted = () => { c.audio && c.audio.flush(); c.cur = null; };
    c.live.onError = (m) => setStatus(m);
    c.live.onClose = (info) => { if (c.active) { alert(info.reason); endCall('dropped'); } };
    c.audio.onChunk = (b64) => c.live.sendAudio(b64);

    setStatus(T('st_connecting', roleById(p.roleId, p.lang).name));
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
    if (KT.native) KT.native.startBackground({ title: 'Kissa Talk', text: T('native_bg_text') });
    c.tick = setInterval(tick, 500);
    animateOrb();
  }

  const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]+/g;
  function addText(who, chunk) {
    const c = KT.call;
    if (!c || !c.active) return;
    // Speech recognition sometimes mishears the learner as Korean. This app never uses Korean -> drop it.
    chunk = String(chunk || '').replace(HANGUL, '');
    if (!chunk.trim() && !(c.cur && c.cur.who === who)) return;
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
      div.innerHTML = `<span class="who">${t.who === 'ai' ? esc(r.name) : T('you')}</span><p>${esc(t.text.trim())}</p>`;
      div.dataset.reveal = T('tap_reveal');
      if (t.who === 'ai') div.addEventListener('click', () => { t.revealed = true; });
      box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
  }

  // ---- Ending by goodbye (don't wait for the clock) ----
  const BYE = {
    en: /\b(good ?bye|bye(-| )?bye|bye|see you|see ya|take care|talk (to you )?(soon|later)|catch you later|have a (good|great|nice|lovely) (day|night|evening|weekend|one)|good ?night)\b/i,
    ja: /(またね|また明日|またあした|また今度|またお越し|また来て|さようなら|さよなら|じゃあね|バイバイ|ばいばい|おやすみ|それでは失礼|では失礼|お疲れ様でした|おつかれさまでした)/
  };
  function saysBye(text, lang) { return !!text && (BYE[lang] || BYE.en).test(text); }
  function lastText(c, who) {
    const t = c.session.transcript;
    for (let i = t.length - 1; i >= 0; i--) if (t[i].who === who) return t[i];
    return null;
  }
  // The learner's line right before the partner's current line.
  function prevUser(c, ai) {
    const t = c.session.transcript;
    for (let i = t.indexOf(ai) - 1; i >= 0; i--) if (t[i].who === 'user') return t[i];
    return null;
  }
  // A goodbye only counts near the END of a turn that isn't a question ("See you tomorrow at 7?" is a plan).
  function endsWithBye(text, lang) {
    const t = String(text || '').trim();
    if (!t || /[?？]\s*$/.test(t)) return false;
    return saysBye(t.slice(-40), lang);
  }
  // Called when the partner finishes a turn: end only when BOTH sides clearly said goodbye
  // (or time is almost up and the partner said goodbye).
  function checkGoodbye(c) {
    if (!c || !c.active || c.ending) return;
    const ai = c.cur && c.cur.who === 'ai' ? c.cur : null;
    if (!ai || !endsWithBye(ai.text, c.session.lang)) return;
    if ((Date.now() - c.startedMs) / 1000 < 60) return;
    const user = prevUser(c, ai);
    const userBye = user && saysBye(user.text, c.session.lang);
    if (userBye || c.wrapSent) finishSoon(c);
  }
  // The partner asked to end (end_conversation tool). Accept only if it makes sense.
  function endRequested(c) {
    if (!c || !c.active || c.ending) return false;
    const user = lastText(c, 'user');
    const userBye = user && (Date.now() - user.ts) < 45000 && saysBye(user.text, c.session.lang);
    const userStop = user && (Date.now() - user.ts) < 45000 && /\b(stop|end|finish|that's all)\b|終わり|やめ|結束|不聊了/i.test(user.text);
    if (userBye || userStop || c.wrapSent) { finishSoon(c); return true; }
    return false;
  }
  function finishSoon(c) {
    if (!c || !c.active || c.ending) return;
    if ((Date.now() - c.startedMs) / 1000 < 30) return; // never end right at the start
    c.ending = true;
    setStatus(T('st_goodbye'));
    showKeepTalking(c);
    const started = Date.now();
    let quietSince = 0;
    clearInterval(c.endTimer);
    c.endTimer = setInterval(() => {
      const playing = c.audio && c.audio.isPlaying();
      quietSince = playing ? 0 : (quietSince || Date.now());
      // wait until the last words have finished playing, plus a few seconds to tap "keep talking"
      if ((quietSince && Date.now() - quietSince > 3500) || Date.now() - started > 20000) {
        clearInterval(c.endTimer); endCall('goodbye');
      }
    }, 300);
  }
  // "Keep talking" button shown while an automatic ending is counting down.
  function showKeepTalking(c) {
    const st = $('#status');
    if (!st || $('#keepTalking')) return;
    const b = document.createElement('button');
    b.id = 'keepTalking'; b.className = 'btn ghost keep-talking';
    b.textContent = T('keep_talking');
    b.onclick = () => {
      clearInterval(c.endTimer); c.endTimer = null;
      c.ending = false; b.remove();
      const planned = (c.session.plannedMin || 0) * 60;
      if (planned && (Date.now() - c.startedMs) / 1000 >= planned - 45) { c.session.plannedMin = 0; c.wrapSent = false; } // continue open-ended
      c.live.sendNote('(App note, not spoken by the learner: the learner wants to keep talking. Do not say goodbye. Continue the conversation naturally with a new easy question.)');
    };
    st.after(b);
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
    if (!c.ending) setStatus(c.muted ? T('st_muted') : speaking ? T('st_speaking', name) : T('st_your_turn'));

    if (planned && !c.wrapSent && elapsed >= planned - 45) {
      c.wrapSent = true;
      c.live.sendNote('(App note, not spoken by the learner: less than a minute is left. Please wrap up naturally within your next turn and say goodbye.)');
    }
    if (planned && elapsed >= planned && !c.ending) {
      c.ending = true;
      setStatus(T('st_time_up'));
      showKeepTalking(c);
      const started = Date.now();
      let quietSince = 0;
      c.endTimer = setInterval(() => {
        quietSince = c.audio.isPlaying() ? 0 : (quietSince || Date.now());
        if ((quietSince && Date.now() - quietSince > 3500) || Date.now() - started > 25000) { clearInterval(c.endTimer); endCall('time'); }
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
    box.innerHTML = `<p class="muted small">${T('hint_thinking')}</p>`;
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
      s.reportStatus = 'pending';
      KT.store.saveSession(s);
      if (wav && KT.reports) await KT.reports.saveRecording(s.id, wav);
      go('summary', s.id);
      // Runs in the background: leaving this screen (or the app) doesn't stop it.
      if (KT.reports) KT.reports.ensure(s.id); else generateReport(s, true);
    } else {
      if (KT.native) KT.native.stopBackground();
      go('home');
    }
  }

  /* ---------------- boot ---------------- */
  // Re-render whatever is on screen when a background report changes.
  if (KT.reports) KT.reports.onChange(id => {
    if ((current === 'summary' || current === 'session') && currentArg === id) {
      const s = KT.store.getSession(id);
      const box = $('#report');
      if (s && box) { box.innerHTML = reportArea(s, current === 'summary'); }
    } else if (current === 'journal' || current === 'review') {
      if (!KT.reports.isRunning(id)) VIEWS[current]();
    }
  });

  function boot() {
    setTimeout(() => KT.reports && KT.reports.retryPending(), 4000);
    document.querySelectorAll('.tabbar button').forEach(b => {
      b.onclick = () => go(b.dataset.go);
    });
    go('home');
    if (KT.sync) {
      KT.sync.onChange(() => {
        const card = $('#syncCard');
        if (card) card.innerHTML = syncCardHTML();
        renderSyncChip();
      });
      // After a sync brings in new data, refresh screens that only display data
      KT.onSynced = () => {
        if (['home', 'journal', 'review', 'plan'].includes(current) && !(KT.call && KT.call.active)) {
          const y = window.scrollY; VIEWS[current](); window.scrollTo(0, y);
        }
      };
      KT.sync.init();
    }
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  window.addEventListener('beforeunload', (e) => { if (KT.call && KT.call.active) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('DOMContentLoaded', boot);
  KT.go = go;
  KT.VIEWS = VIEWS;
  KT.ui = { $, view, esc, fmtTime, fmtDate, ICON, langAttr, roleById, zhNote: (z) => zhNote(z), setLang: (id) => { setLang(id); applyUiLang(); }, current: () => current };
})();
