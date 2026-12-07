/* Kissa Talk — Phase 3: Review tab (flashcards, mistakes, weekly summary, level trend, word book) */
window.KT = window.KT || {};

(function () {
  const U = () => KT.ui;
  const T = (...a) => KT.t(...a);
  const CHART_COLOR = { en: '#2E7D55', ja: '#B5573A' }; // validated: lightness, chroma, contrast

  /* ---------- level scales ---------- */
  const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const JLPT = ['N5', 'N4', 'N3', 'N2', 'N1'];
  function levelValue(est, lang) {
    if (!est) return null;
    const t = String(est).toUpperCase().replace(/\s/g, '');
    const scale = lang === 'ja' ? JLPT : CEFR;
    const m = lang === 'ja' ? /N([1-5])/.exec(t) : /([ABC][12])/.exec(t);
    if (!m) return null;
    let v = scale.indexOf(lang === 'ja' ? 'N' + m[1] : m[1]);
    if (v < 0) return null;
    if (/\+/.test(t)) v += 0.5;
    else if (/-|−/.test(t)) v -= 0.3;
    return v;
  }
  function levelLabel(v, lang) {
    const scale = lang === 'ja' ? JLPT : CEFR;
    const base = scale[Math.floor(v)] || '';
    return base + (v % 1 >= 0.5 ? '+' : '');
  }

  /* ---------- mistakes ---------- */
  function mistakePatterns(sessions) {
    const map = new Map();
    sessions.forEach(s => {
      const rep = s.report;
      if (!rep) return;
      [...(rep.grammar || []).map(g => ({ ...g, fix: g.corrected })), ...(rep.natural || []).map(g => ({ ...g, fix: g.better }))]
        .forEach(item => {
          const cat = (item.category || (s.lang === 'ja' ? 'その他' : 'Other')).trim();
          if (!map.has(cat)) map.set(cat, { cat, count: 0, sessions: new Set(), latest: null });
          const e = map.get(cat);
          e.count++; e.sessions.add(s.id);
          if (!e.latest || s.startedAt > e.latest.at) e.latest = { at: s.startedAt, original: item.original, fix: item.fix, zh: item.zh };
        });
    });
    return [...map.values()].sort((a, b) => b.count - a.count || b.sessions.size - a.sessions.size);
  }

  /* ---------- level chart (single series, inline SVG) ---------- */
  function levelChart(points, lang) {
    const { esc } = U();
    if (points.length < 2) {
      return `<p class="muted small">${points.length ? T('chart_one') : T('chart_none')}</p>`;
    }
    const W = 320, H = 150, P = { l: 34, r: 14, t: 14, b: 24 };
    const vals = points.map(p => p.v);
    let lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
    lo = Math.max(0, lo); hi = Math.min(lang === 'ja' ? 4.5 : 5.5, Math.max(hi, lo + 1));
    const x = i => P.l + (i * (W - P.l - P.r)) / (points.length - 1);
    const y = v => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    const ticks = [];
    for (let v = Math.ceil(lo); v <= hi; v++) ticks.push(v);
    const color = CHART_COLOR[lang] || CHART_COLOR.en;
    const path = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(' ');
    const area = path + ` L${x(points.length - 1).toFixed(1)},${(H - P.b)} L${x(0).toFixed(1)},${(H - P.b)} Z`;
    const last = points[points.length - 1];
    return `<div class="chart-wrap">
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated speaking level over time">
        ${ticks.map(v => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/>
          <text x="${P.l - 8}" y="${y(v) + 4}" class="tick" text-anchor="end">${levelLabel(v, lang)}</text>`).join('')}
        <path d="${area}" fill="${color}" opacity=".1"/>
        <path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        ${points.map((p, i) => `<g class="pt" data-i="${i}">
            <circle cx="${x(i)}" cy="${y(p.v)}" r="12" fill="transparent"/>
            <circle cx="${x(i)}" cy="${y(p.v)}" r="4.5" fill="${color}" stroke="var(--card)" stroke-width="2"/></g>`).join('')}
        <text x="${x(points.length - 1)}" y="${y(last.v) - 12}" class="end-label" text-anchor="end">${esc(last.label)}</text>
        <text x="${P.l}" y="${H - 6}" class="tick">${esc(points[0].date)}</text>
        <text x="${W - P.r}" y="${H - 6}" class="tick" text-anchor="end">${esc(last.date)}</text>
      </svg>
      <div class="chart-tip hidden"></div>
    </div>
    <details class="table-view"><summary class="small muted">${T('show_table')}</summary>
      <table>${points.map(p => `<tr><td>${esc(p.date)}</td><td>${esc(p.label)}</td><td class="muted">${esc(p.role)}</td></tr>`).join('')}</table>
    </details>`;
  }

  function bindChart(points) {
    const wrap = document.querySelector('.chart-wrap');
    if (!wrap) return;
    const tip = wrap.querySelector('.chart-tip');
    wrap.querySelectorAll('.pt').forEach(g => {
      const show = () => {
        const p = points[+g.dataset.i];
        const c = g.querySelector('circle').getBoundingClientRect();
        const w = wrap.getBoundingClientRect();
        tip.innerHTML = `<strong>${U().esc(p.label)}</strong><span>${U().esc(p.date)} · ${U().esc(p.role)}</span>`;
        tip.classList.remove('hidden');
        tip.style.left = Math.min(Math.max(c.left - w.left + c.width / 2, 50), w.width - 50) + 'px';
        tip.style.top = (c.top - w.top - 8) + 'px';
      };
      g.addEventListener('mouseenter', show);
      g.addEventListener('click', show);
      g.addEventListener('mouseleave', () => tip.classList.add('hidden'));
    });
  }

  /* ---------- Review view ---------- */
  KT.VIEWS.review = function () {
    const { view, esc, langAttr, roleById, zhNote } = U();
    const s = KT.store.getSettings();
    const lang = s.lang || 'en';
    const L = KT.lang(lang);
    const sessions = KT.store.getSessions().filter(x => (x.lang || 'en') === lang);
    const words = KT.store.getWords().filter(w => w.lang === lang);
    const due = KT.store.dueWords(lang);
    const weekStart = KT.store.weekStart();
    const week = sessions.filter(x => new Date(x.startedAt) >= weekStart);
    const weekMin = Math.round(week.reduce((a, x) => a + (x.durationSec || 0), 0) / 60);
    const weekly = KT.store.getWeekly(lang);
    const patterns = mistakePatterns(sessions).slice(0, 6);
    const maxCount = patterns.length ? patterns[0].count : 1;
    // Every pronunciation note ever given, newest first (kept as text in each session's report).
    const pron = [];
    sessions.slice().sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt)).forEach(x => {
      ((x.report && x.report.pronunciation) || []).forEach(p => pron.push(Object.assign({ sid: x.id, at: x.startedAt }, p)));
    });
    const points = sessions.slice().reverse()
      .filter(x => x.report && x.report.level && levelValue(x.report.level.estimate, lang) != null)
      .map(x => ({
        v: levelValue(x.report.level.estimate, lang), label: x.report.level.estimate,
        date: new Date(x.startedAt).toLocaleDateString(KT.locale(), { day: 'numeric', month: 'short' }),
        role: roleById(x.roleId, lang).name
      }));

    view().innerHTML = `
      <h1 class="page-title fade">${T('review')}</h1>
      <div class="lang-switch fade">
        ${Object.values(KT.LANGS).map(x => `<button class="${lang === x.id ? 'on' : ''}" data-lang="${x.id}"${langAttr(x.id)}>${esc(x.native)}</button>`).join('')}
      </div>

      <section class="card flash-card-intro fade">
        <div class="row-between">
          <div><p class="label">${T('flashcards')}</p>
            <p class="value serif">${due.length} <small>${T('due')}</small></p>
            <p class="muted small">${T('words_in_book', words.length, KT.uiLang() === 'ja' ? (lang === 'ja' ? '日本語' : '英語') : esc(L.label))}</p></div>
          <div class="deck"><span></span><span></span><span></span></div>
        </div>
        <button class="btn primary wide" data-act="cards" ${due.length ? '' : 'disabled'}>${due.length ? T('start_review') : (words.length ? T('caught_up') : T('words_after'))}</button>
      </section>

      <section class="card fade">
        <p class="label">${T('this_week')}</p>
        <div class="today-row">
          <div><p class="value serif">${weekMin} <small>${T('min')}</small></p></div>
          <div><p class="value serif">${week.length} <small>${T('talks', week.length)}</small></p></div>
          <div><p class="value serif">${week.filter(x => x.report).length} <small>${T('reports')}</small></p></div>
        </div>
        <div id="weekly"${langAttr(lang)}>${weekly ? weeklyHTML(weekly) : ''}</div>
        <button class="btn ghost wide" data-act="weekly" ${week.some(x => x.report) ? '' : 'disabled'}>${weekly ? T('weekly_update') : T('weekly_write')}</button>
        ${week.some(x => x.report) ? '' : `<p class="muted small center">${T('weekly_need')}</p>`}
      </section>

      <section class="card fade">
        <p class="label">${T('level_h')}</p>
        <h2 class="chart-title">${T('chart_title', KT.uiLang() === 'ja' ? (lang === 'ja' ? '日本語' : '英語') : esc(L.label), lang === 'ja')}</h2>
        ${levelChart(points, lang)}
      </section>

      <section class="card fade"${langAttr(lang)}>
        <p class="label">${T('mistakes_h')}</p>
        ${patterns.length ? patterns.map(p => `
          <div class="pattern">
            <div class="pattern-head"><strong>${esc(p.cat)}</strong><span class="muted small">${T('pattern_count', p.count, p.sessions.size)}</span></div>
            <div class="bar"><span style="width:${Math.max(6, Math.round(p.count / maxCount * 100))}%; background:${CHART_COLOR[lang]}"></span></div>
            ${p.latest ? `<p class="orig small">${esc(p.latest.original || '')}</p><p class="better small">${esc(p.latest.fix || '')}</p>${zhNote(p.latest.zh)}` : ''}
          </div>`).join('') : `<p class="muted small">${T('patterns_empty')}</p>`}
      </section>

      <details class="card fade wordbook pronbook"${langAttr(lang)} ${pron.length && pron.length <= 6 ? 'open' : ''}>
        <summary><span class="label">${T('pron_h')}</span> <span class="muted small">· ${T('pron_sub', pron.length)}</span></summary>
        ${pron.map(p => `<div class="fix pron-note" data-open-session="${esc(p.sid)}">
            <p class="better">${esc(p.word || '')}</p><p class="why">${esc(p.tip || '')}</p>${zhNote(p.zh)}
            <p class="small muted">${esc(new Date(p.at).toLocaleDateString(KT.locale(), { day: 'numeric', month: 'short' }))}</p>
          </div>`).join('') || `<p class="muted small">${T('pron_empty')}</p>`}
      </details>

      <details class="card fade wordbook"${langAttr(lang)}>
        <summary><span class="label">${T('wordbook')}</span> <span class="muted small">· ${words.length}</span></summary>
        ${words.map(w => `<div class="word">
            <div><p class="term">${esc(w.term)}${w.reading ? ` <span class="reading">${esc(w.reading)}</span>` : ''}</p>
              <p class="small muted">${esc(w.meaning)}${w.zh ? ' · <span lang="zh-Hant">' + esc(w.zh) + '</span>' : ''}</p></div>
            <span class="boxes" title="${T('strength')}">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${(w.srs && w.srs.box > i) ? 'on' : ''}"></i>`).join('')}</span>
            <button class="icon-btn sm" data-del-word="${esc(w.id)}" aria-label="Delete">${U().ICON.close}</button>
          </div>`).join('') || `<p class="muted small">${T('empty')}</p>`}
      </details>`;

    bindChart(points);
    view().onclick = async (e) => {
      const os = e.target.closest('[data-open-session]');
      if (os) return KT.go('session', os.dataset.openSession);
      const dw = e.target.closest('[data-del-word]');
      if (dw) { KT.store.deleteWord(dw.dataset.delWord); dw.closest('.word').remove(); return; }
      const t = e.target.closest('[data-lang],[data-act]');
      if (!t) return;
      if (t.dataset.lang) { U().setLang(t.dataset.lang); return KT.VIEWS.review(); }
      if (t.dataset.act === 'cards') return KT.go('cards', lang);
      if (t.dataset.act === 'weekly') return makeWeekly(lang, week, t);
    };
  };

  function weeklyHTML(w) {
    const { esc, zhNote } = U();
    return `<div class="weekly">
      <p class="serif headline">${esc(w.headline || '')}</p>
      ${(w.improved || []).length ? `<p class="label">${T('went_well')}</p><ul class="strengths">${w.improved.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${(w.patterns || []).length ? `<p class="label">${T('to_fix')}</p>${w.patterns.map(x => `<p class="small">${esc(x.text)}</p>${zhNote(x.zh)}`).join('')}` : ''}
      ${(w.nextWeek || []).length ? `<p class="label">${T('next_week')}</p>${w.nextWeek.map(x => `<p class="small">→ ${esc(x.text)}</p>${zhNote(x.zh)}`).join('')}` : ''}
    </div>`;
  }

  async function makeWeekly(lang, week, btn) {
    const box = document.getElementById('weekly');
    btn.disabled = true;
    box.innerHTML = `<div class="brewing small-brew"><div class="cup"></div><p class="muted small">${T('looking_back')}</p></div>`;
    const data = {
      language: KT.lang(lang).label,
      minutes: Math.round(week.reduce((a, x) => a + (x.durationSec || 0), 0) / 60),
      conversations: week.map(x => ({
        date: x.startedAt.slice(0, 10), partner: KT.ui.roleById(x.roleId, lang).title, topic: x.topic,
        minutes: Math.round((x.durationSec || 0) / 60), stats: x.stats,
        level: x.report && x.report.level, focus: x.report && x.report.focus,
        mistakes: x.report ? [...(x.report.grammar || []), ...(x.report.natural || [])].map(g => ({ category: g.category, original: g.original, fix: g.corrected || g.better })) : []
      }))
    };
    try {
      const w = await KT.makeWeekly(KT.store.getSettings(), lang, data);
      KT.store.saveWeekly(lang, w);
      if (document.getElementById('weekly')) box.innerHTML = weeklyHTML(w);
    } catch (err) {
      box.innerHTML = `<p class="small">${KT.ui.esc(err.message)}</p>`;
    }
    btn.disabled = false;
    btn.textContent = T('weekly_update');
  }

  /* ---------- Flashcards ---------- */
  KT.VIEWS.cards = function (lang) {
    const { view, esc, langAttr, ICON } = U();
    lang = lang || KT.store.getSettings().lang || 'en';
    const queue = KT.store.dueWords(lang).sort(() => Math.random() - 0.5).slice(0, 20);
    const total = queue.length;
    let done = 0, flipped = false;

    let speakErr = '';
    function speak(text) {
      if (!KT.speak) return;
      KT.speak(text, lang, 0.9).then(() => {
        if (speakErr) { speakErr = ''; const el = document.getElementById('speakErr'); if (el) el.remove(); }
      }).catch(err => {
        speakErr = String(err && err.message || err) === 'lang_missing' ? T('tts_lang_missing', lang) : T('tts_none');
        const el = document.getElementById('speakErr');
        if (el) el.textContent = speakErr;
        else { const p = document.createElement('p'); p.id = 'speakErr'; p.className = 'small muted tts-err'; p.textContent = speakErr; const f = view().querySelector('.flash'); if (f) f.after(p); }
      });
    }

    function render() {
      const w = queue[0];
      if (!w) {
        view().innerHTML = `
          <div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button></div>
          <section class="card done-card fade"><div class="cup"></div>
            <h1 class="page-title">${T('all_done')}</h1>
            <p class="lede">${done ? T('reviewed', done) : T('none_due')}</p>
            <button class="btn primary wide" data-act="back">${T('back_review')}</button></section>`;
        return;
      }
      view().innerHTML = `
        <div class="topbar row-between"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button>
          <span class="muted small">${done + 1} / ${total}</span></div>
        <div class="progress"><span style="width:${Math.round(done / total * 100)}%"></span></div>
        <section class="flash ${flipped ? 'flipped' : ''}" data-act="flip"${langAttr(lang)}>
          <button class="icon-btn speak" data-act="speak" aria-label="Listen">${ICON.speaker}</button>
          <p class="term-big">${esc(w.term)}</p>
          ${flipped ? `
            ${w.reading ? `<p class="reading">${esc(w.reading)}</p>` : ''}
            <p class="meaning">${esc(w.meaning)}</p>
            ${w.zh ? `<p class="zh" lang="zh-Hant">${esc(w.zh)}</p>` : ''}
            ${w.example ? `<p class="example">${esc(w.example)}</p>` : ''}` :
            `<p class="muted small hint-text">${T('say_meaning')}</p>`}
        </section>
        ${flipped ? `<div class="grades">
            <button class="btn ghost" data-grade="again">${T('again')}<small>${T('soon')}</small></button>
            <button class="btn primary" data-grade="good">${T('good')}<small>${nextLabel(w, 'good')}</small></button>
            <button class="btn ghost" data-grade="easy">${T('easy')}<small>${nextLabel(w, 'easy')}</small></button>
          </div>` : `<button class="btn primary wide" data-act="flip">${T('show_answer')}</button>`}`;
    }

    function nextLabel(w, g) {
      const DAYS = [0, 1, 3, 7, 14, 30, 60];
      const box = Math.min(6, ((w.srs && w.srs.box) || 0) + (g === 'easy' ? 2 : 1));
      const d = DAYS[box];
      return T('in_days', d);
    }

    view().onclick = (e) => {
      const t = e.target.closest('[data-act],[data-grade]');
      if (!t) return;
      if (t.dataset.act === 'back') return KT.go('review');
      if (t.dataset.act === 'speak') { e.stopPropagation(); return speak(queue[0].term); }
      if (t.dataset.act === 'flip' && !flipped) { flipped = true; speak(queue[0].term); return render(); }
      if (t.dataset.grade) {
        const w = queue.shift();
        KT.store.reviewWord(w.id, t.dataset.grade);
        if (t.dataset.grade === 'again') queue.push(w); else done++;
        flipped = false;
        render();
      }
    };
    render();
  };

  KT.review = { levelValue, mistakePatterns };
})();
