/* Kissa Talk — Plan tab: today's tasks from the study coach (private GitHub repo), one-tap check-in, streak, 5-week grid */
window.KT = window.KT || {};

(function () {
  const U = () => KT.ui;
  const T = (...a) => KT.t(...a);
  const CACHE = 'kt.plan.cache.v1';
  const TCACHE = 'kt.plan.tasks.v1';             // past days' tasks/<date>.json (they don't change)
  const TZ = 'Asia/Taipei';
  const EXAMS = [['TOEIC', '2027-02-21'], ['JLPT N1', '2027-07-04']];

  /* ---------- dates (Taiwan time, same as the coach) ---------- */
  function ymd(d) {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d || new Date());
    const g = t => p.find(x => x.type === t).value;
    return g('year') + '-' + g('month') + '-' + g('day');
  }
  function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); }
  function daysBetween(a, b) { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); }

  /* ---------- GitHub contents API ---------- */
  function cfg() { const s = KT.store.getSettings(); return { token: (s.ghToken || '').trim(), repo: (s.ghRepo || 'leo88359/study-coach').trim() }; }
  const b64enc = (str) => { const b = new TextEncoder().encode(str); let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s); };
  const b64dec = (b64) => { const s = atob(b64.replace(/\n/g, '')); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new TextDecoder().decode(a); };
  async function gh(path, opts) {
    const { token, repo } = cfg();
    const r = await fetch('https://api.github.com/repos/' + repo + '/contents/' + path, Object.assign({
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      cache: 'no-store'
    }, opts || {}));
    return r;
  }
  async function readJSON(path) {
    const r = await gh(path);
    if (r.status === 404) return { data: null, sha: null };
    if (!r.ok) throw new Error(r.status === 401 ? T('plan_err_token') : 'GitHub ' + r.status);
    const j = await r.json();
    return { data: JSON.parse(b64dec(j.content)), sha: j.sha };
  }
  async function writeJSON(path, data, sha, message) {
    const body = { message, content: b64enc(JSON.stringify(data, null, 2) + '\n') };
    if (sha) body.sha = sha;
    const { token } = cfg();
    const r = await gh(path, { method: 'PUT', body: JSON.stringify(body), headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } });
    if (r.status === 409 || r.status === 422) return { conflict: true };
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const j = await r.json();
    return { sha: j.content.sha };
  }

  /* ---------- data ---------- */
  function cache() { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch (e) { return {}; } }
  function saveCache(c) { try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch (e) {} }

  async function load() {
    const today = ymd();
    const month = today.slice(0, 7);
    const prevMonth = addDays(month + '-01', -1).slice(0, 7);
    const [tasks, ci, ciPrev, state, todo] = await Promise.all([
      readJSON('tasks/' + today + '.json'), readJSON('checkins/' + month + '.json'), readJSON('checkins/' + prevMonth + '.json'),
      readJSON('state.json'), readJSON('checkins/todo.json')
    ]);
    const c = { at: new Date().toISOString(), today, tasks: tasks.data, checkins: Object.assign({}, ciPrev.data || {}, ci.data || {}),
      state: state.data, todoDone: todo.data || {} };
    saveCache(c);
    return c;
  }

  // Streak: consecutive days (ending today or yesterday) with at least one task done or partly done.
  function streak(checkins, today) {
    const ok = d => { const c = checkins[d]; return c && ((c.extra && c.extra.length) || Object.values(c.tasks || {}).some(v => v === 'done' || v === 'part')); };
    let d = ok(today) ? today : addDays(today, -1), n = 0;
    while (ok(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  function dayScore(c) {
    if (!c) return null;
    const v = Object.values(c.tasks || {});
    const ex = (c.extra || []).length;
    if (!v.length) return ex ? 1 : null;
    const sc = v.reduce((a, x) => a + (x === 'done' ? 1 : x === 'part' ? .5 : 0), 0) / v.length;
    return ex ? Math.max(sc, .5) : sc;
  }

  function kissaMinutesToday(today) {
    return (KT.store.getSessions() || []).filter(s => ymd(new Date(s.startedAt)) === today)
      .reduce((a, s) => a + Math.round((s.durationSec || 0) / 60), 0);
  }

  /* ---------- progress report for the coach (progress/kissa.json) ---------- */
  function kissaReport() {
    const all = (KT.store.getSessions() || []).slice().sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
    const since = Date.now() - 30 * 864e5;
    const recent = all.filter(s => new Date(s.startedAt).getTime() >= since);
    const out = { updatedAt: new Date().toISOString(), note: 'Written by Kissa Talk. Speaking levels are AI estimates from free-talk sessions.', langs: {} };
    ['en', 'ja'].forEach(lang => {
      const ss = all.filter(s => s.lang === lang);
      const rs = recent.filter(s => s.lang === lang);
      const cats = {};
      rs.forEach(s => {
        const r = s.report || {};
        [...(r.grammar || []), ...(r.natural || [])].forEach(g => { const k = (g.category || 'Other').trim(); cats[k] = (cats[k] || 0) + 1; });
      });
      out.langs[lang] = {
        sessionsTotal: ss.length,
        last30: { sessions: rs.length, minutes: Math.round(rs.reduce((a, s) => a + (s.durationSec || 0), 0) / 60) },
        levels: ss.filter(s => s.report && s.report.level && s.report.level.estimate).slice(-10)
          .map(s => ({ date: ymd(new Date(s.startedAt)), level: s.report.level.estimate, note: s.report.level.note || '' })),
        topMistakes: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([category, count]) => ({ category, count })),
        fluency: rs.filter(s => s.stats).slice(-5).map(s => ({ date: ymd(new Date(s.startedAt)), wpm: s.stats.wpm || null, fillers: s.stats.fillers || 0, longestTurn: s.stats.longest || null }))
      };
    });
    return out;
  }
  async function pushProgress(force) {
    const key = 'kt.plan.progressPushed';
    const day = ymd();
    try { if (!force && localStorage.getItem(key) === day) return; } catch (e) {}
    const rep = kissaReport();
    for (let attempt = 0; attempt < 2; attempt++) {
      const cur = await readJSON('progress/kissa.json');
      const w = await writeJSON('progress/kissa.json', rep, cur.sha, 'Kissa Talk progress ' + day);
      if (!w.conflict) { try { localStorage.setItem(key, day); } catch (e) {} return; }
    }
  }
  KT.planPushProgress = pushProgress;

  /* ---------- view ---------- */
  KT.VIEWS.plan = function () {
    const { view, esc } = U();
    const { token } = cfg();
    let c = cache();
    let pick = {}, feel = null, busy = false, msg = '';
    let adding = false, exLang = 'en', exMin = 20, exText = '', exScore = '';
    const today = ymd();                          // real today (Taiwan time)
    const hourTW = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date()) % 24;
    // Just after midnight you are usually logging the day that just ended.
    let day = hourTW < 5 ? addDays(today, -1) : today;
    const dayTasks = loadTaskCache();             // tasks/<date>.json for days other than today
    let editing = false;                          // re-opening a saved check-in to change it
    let histN = 14, histBusy = false;
    const verified = {};                          // day -> ISO time when the saved check-in was read back from GitHub

    function loadTaskCache() { try { return JSON.parse(localStorage.getItem(TCACHE) || '{}'); } catch (e) { return {}; } }
    function saveTaskCache() {
      const keep = {};
      Object.keys(dayTasks).filter(d => dayTasks[d] && d < today).sort().slice(-60).forEach(d => keep[d] = dayTasks[d]);
      try { localStorage.setItem(TCACHE, JSON.stringify(keep)); } catch (e) {}
    }
    function fmtTime(iso) {
      try { return new Date(iso).toLocaleString(KT.locale(), { timeZone: TZ, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; }
    }
    function wd(d) {
      const [y, m, dd] = d.split('-').map(Number);
      return new Intl.DateTimeFormat(KT.locale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, dd)));
    }
    const ICON = { done: '✓', part: '△', skip: '✗' };
    function stBadge(v, short) {
      if (!v) return `<span class="st none">${short ? '—' : T('plan_st_none')}</span>`;
      return `<span class="st ${v}">${ICON[v] || '?'}${short ? '' : ' ' + T('plan_' + v)}</span>`;
    }

    function scrollDays() {
      const on = view().querySelector('.dchip.on');
      if (on && on.parentElement) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth + on.offsetWidth + 24;
    }
    function tasksFor(d) {
      if (d === today) return (c && c.today === today && c.tasks) || null;
      return dayTasks[d] === undefined ? null : dayTasks[d];
    }
    function dayLabel(d) {
      if (d === today) return T('plan_d_today');
      if (d === addDays(today, -1)) return T('plan_d_yday');
      return d.slice(5).replace('-', '/');
    }
    function daysHTML() {
      const ds = [];
      for (let i = 6; i >= 0; i--) ds.push(addDays(today, -i));
      if (!ds.includes(day)) ds.unshift(day);    // an older day opened from the history list
      const ck = c.checkins || {};
      return `<div class="days" role="tablist">${ds.map(d => {
        const has = ck[d] && ((ck[d].tasks && Object.keys(ck[d].tasks).length) || (ck[d].extra && ck[d].extra.length));
        return `<button class="dchip ${d === day ? 'on' : ''}" data-day="${d}" role="tab" aria-selected="${d === day}">${dayLabel(d)}${has ? '<i>✓</i>' : ''}</button>`;
      }).join('')}</div>`;
    }

    let render = function () {
      const fresh = c && c.today === today;
      const td = tasksFor(day);
      const tasks = (td && td.tasks) || [];
      const saved = c.checkins && c.checkins[day] && c.checkins[day].tasks && Object.keys(c.checkins[day].tasks).length ? c.checkins[day] : null;
      const done = editing ? null : saved;
      const unsaved = !done && tasks.some(t => pick[t.id]);
      const st = c.checkins ? streak(c.checkins, today) : 0;
      const todo = (c.state && c.state.todo) || [];
      view().innerHTML = `
        <h1 class="page-title fade">${T('plan_h')}</h1>
        <p class="lede fade">${esc(day === today && fresh && c.tasks && c.tasks.note || T('plan_sub'))}</p>
        ${!token ? `<section class="card fade"><h2>${T('plan_connect_h')}</h2><p class="small muted">${T('plan_connect_p')}</p>
          <button class="btn primary" data-act="settings">${T('plan_connect_btn')}</button></section>` : ''}
        <section class="stats plan-stats fade">
          <div class="stat"><b class="serif">${st}</b><span>${T('plan_streak')}</span></div>
          ${EXAMS.map(([n, d]) => `<div class="stat"><b class="serif">${Math.max(0, daysBetween(today, d))}</b><span>${T('plan_days_to', n)}</span></div>`).join('')}
        </section>
        ${token ? daysHTML() : ''}
        ${day !== today ? `<p class="small backlog">${T('plan_backlog', dayLabel(day))} <a href="#" data-day="${today}">${T('plan_back_today')}</a></p>` : ''}
        <section class="card fade">
          <div class="row-between"><h2>${day === today ? T('plan_today') : T('plan_tasks_of', dayLabel(day))}</h2>${td && td.mode ? `<span class="pill">${esc(td.mode === 'light' ? T('plan_light') : T('plan_normal'))}</span>` : ''}</div>
          ${done ? receiptHTML(done, tasks) : ''}
          ${tasks.length ? `<ul class="tasks">${tasks.map(t => {
            const v = (done && done.tasks && done.tasks[t.id]) || pick[t.id];
            return `<li class="task ${t.must ? 'must' : ''}">
              <div class="tt"><span class="lg ${esc(t.lang || '')}">${t.lang === 'en' ? 'EN' : t.lang === 'ja' ? 'JA' : '★'}</span>${esc(t.text)}${t.min ? `<small> · ${esc(t.min)}′</small>` : ''}</div>
              ${done ? `<div class="st-row">${stBadge(done.tasks && done.tasks[t.id])}</div>`
                : `<div class="tri">${['done', 'part', 'skip'].map(k => `<button class="tb ${v === k ? 'on ' + k : ''}" data-task="${esc(t.id)}" data-v="${k}">${T('plan_' + k)}</button>`).join('')}</div>`}
            </li>`;
          }).join('')}</ul>
          ${done ? `<button class="btn ghost wide" data-act="edit" style="margin-top:12px">${T('plan_edit')}</button>` : `
            <p class="small muted" style="margin:14px 0 6px">${T('plan_feel')}</p>
            <div class="chips">${['good', 'ok', 'tired'].map(k => `<button class="chip ${feel === k ? 'on' : ''}" data-feel="${k}">${T('plan_feel_' + k)}</button>`).join('')}</div>
            ${unsaved && !busy ? `<p class="unsaved small">● ${T('plan_unsaved', tasks.filter(t => pick[t.id]).length, tasks.length)}</p>` : ''}
            <button class="btn primary wide" data-act="submit" ${busy ? 'disabled' : ''} style="margin-top:10px">${busy ? T('plan_sending') : editing ? T('plan_save_changes') : T('plan_submit')}</button>
            ${editing ? `<button class="btn ghost wide" data-act="editcancel" style="margin-top:8px">${T('plan_extra_cancel')}</button>` : ''}`}`
          : `<p class="muted small">${!token ? T('plan_no_token_tasks') : day !== today ? (dayTasks[day] === undefined ? T('plan_loading') : T('plan_no_tasks_day')) : T('plan_no_tasks')}</p>
             <ul class="tasks"><li class="task must"><div class="tt"><span class="lg">★</span>${T('plan_fallback')}</div></li></ul>`}
          ${msg ? `<p class="small" style="margin-top:8px">${esc(msg)}</p>` : ''}
        </section>
        ${token ? extraHTML() : ''}
        ${todo.length ? `<section class="card fade"><h2>${T('plan_todo')}</h2><ul class="chk">${todo.map((x, i) => {
          const on = !!(c.todoDone && c.todoDone[x]);
          return `<li><label><input type="checkbox" data-todo="${i}" ${on ? 'checked' : ''}><span>${esc(x)}</span></label></li>`;
        }).join('')}</ul></section>` : ''}
        ${token ? historyHTML() : ''}
        <section class="card fade"><h2>${T('plan_grid')}</h2>${gridHTML()}
          <p class="small muted" style="margin-top:8px">${c.at ? T('plan_updated', new Date(c.at).toLocaleString(KT.locale())) : ''}
          ${token ? ` · <a href="#" data-act="refresh">${T('plan_refresh')}</a>` : ''}</p></section>`;
    }

    // A clear "this is what was saved" box shown once a day is checked in.
    function receiptHTML(e, tasks) {
      const n = k => tasks.filter(t => e.tasks && e.tasks[t.id] === k).length;
      const ex = e.extra || [];
      const v = verified[day];
      return `<div class="receipt" role="status">
        <p class="rc-h">✓ ${day === today ? T('plan_saved_h') : T('plan_saved_h_day', dayLabel(day))}</p>
        <p class="rc-l">${e.at ? T('plan_saved_at', fmtTime(e.at)) : ''}${e.src === 'chat' ? ' · ' + T('plan_src_chat') : ''}${e.late ? ' · ' + T('plan_late') : ''}</p>
        <p class="rc-l">${ICON.done} ${n('done')} · ${ICON.part} ${n('part')} · ${ICON.skip} ${n('skip')}
          ${e.feel ? ' · ' + T('plan_feel_short') + ' ' + esc(T('plan_feel_' + e.feel)) : ''}${e.kissaMin ? ' · Kissa ' + esc(e.kissaMin) + '′' : ''}${ex.length ? ' · ' + T('plan_extra_n', ex.length) : ''}</p>
        <p class="rc-v small">${v ? '☁︎ ' + T('plan_verified', fmtTime(v)) : v === false ? '⚠ ' + T('plan_verify_fail') : '☁︎ ' + T('plan_on_github')}</p>
      </div>`;
    }

    // Past days, newest first: every task with what was picked, the feeling and extra study.
    function historyHTML() {
      const ck = c.checkins || {};
      const rows = [];
      for (let i = 0; i < histN; i++) {
        const d = addDays(today, -i);
        const td = d === today ? (c.today === today ? c.tasks : null) : dayTasks[d];
        const e = ck[d];
        if (!td && !e && d !== today) continue;
        rows.push({ d, td, e });
      }
      const loading = histBusy ? `<p class="small muted">${T('plan_loading')}</p>` : '';
      return `<section class="card fade"><h2>${T('plan_hist_h')}</h2>
        <p class="small muted" style="margin:0 0 6px">${T('plan_hist_p')}</p>${loading}
        <ul class="hist">${rows.map(({ d, td, e }) => {
          const ts = (td && td.tasks) || [];
          const got = e && e.tasks && Object.keys(e.tasks).length;
          const ex = (e && e.extra) || [];
          const s = dayScore(e);
          const pct = s == null ? '' : Math.round(s * 100) + '%';
          return `<li class="hday ${d === day ? 'on' : ''}" data-day="${d}">
            <div class="hhead"><b>${d.slice(5).replace('-', '/')} <small>${esc(wd(d))}</small></b>
              <span class="hsum ${got || ex.length ? 'ok' : 'no'}">${got ? '✓ ' + T('plan_logged') + (pct ? ' · ' + pct : '') : ex.length ? '＋ ' + T('plan_extra_only', ex.reduce((a, x) => a + (+x.min || 0), 0)) : T('plan_not_logged')}</span></div>
            ${ts.length ? `<ul class="htasks">${ts.map(t => `<li>${stBadge(e && e.tasks && e.tasks[t.id], true)}<span>${esc(t.text)}</span></li>`).join('')}</ul>`
              : got ? `<ul class="htasks">${Object.entries(e.tasks).map(([id, v]) => `<li>${stBadge(v, true)}<span>${esc(id)}</span></li>`).join('')}</ul>` : ''}
            ${ex.length ? `<ul class="htasks">${ex.map(x => `<li><span class="st extra">＋</span><span>${esc(x.text)} · ${esc(x.min)}′${x.score ? ' · ' + esc(x.score) : ''}</span></li>`).join('')}</ul>` : ''}
            ${e && e.feel ? `<p class="hfeel small muted">${T('plan_feel_short')} ${esc(T('plan_feel_' + e.feel))}${e.late ? ' · ' + T('plan_late') : ''}</p>` : ''}
          </li>`;
        }).join('')}</ul>
        ${histN < 35 ? `<button class="btn ghost wide" data-act="more" style="margin-top:10px">${T('plan_hist_more')}</button>` : ''}
      </section>`;
    }

    async function loadHistory() {
      if (!cfg().token || histBusy) return;
      const need = [];
      for (let i = 1; i < histN; i++) { const d = addDays(today, -i); if (dayTasks[d] === undefined) need.push(d); }
      const months = [...new Set(need.map(d => d.slice(0, 7)))].filter(m => !Object.keys(c.checkins || {}).some(k => k.startsWith(m)));
      if (!need.length && !months.length) return;
      histBusy = true; render();
      try {
        const res = await Promise.all(need.map(d => readJSON('tasks/' + d + '.json').then(r => r.data).catch(() => undefined)));
        need.forEach((d, i) => { if (res[i] !== undefined) dayTasks[d] = res[i]; });
        for (const m of months) {
          const r = await readJSON('checkins/' + m + '.json').catch(() => ({ data: null }));
          c.checkins = Object.assign({}, r.data || {}, c.checkins);
        }
        saveTaskCache();
      } catch (e) {}
      histBusy = false; render();
    }

    function extraHTML() {
      const ex = (c.checkins && c.checkins[day] && c.checkins[day].extra) || [];
      const total = ex.reduce((a, x) => a + (+x.min || 0), 0);
      return `<section class="card fade">
        <div class="row-between"><h2>${day === today ? T('plan_extra_h') : T('plan_extra_h_day', dayLabel(day))}</h2>${total ? `<span class="pill">${T('plan_extra_total', total)}</span>` : ''}</div>
        <p class="small muted" style="margin:0 0 6px">${T('plan_extra_p')}</p>
        ${ex.length ? `<ul class="tasks">${ex.map((x, i) => `<li class="task"><div class="tt"><span class="lg ${esc(x.lang || '')}">${x.lang === 'ja' ? 'JA' : 'EN'}</span>${esc(x.text)}<small> · ${esc(x.min)}′${x.score ? ' · ' + esc(x.score) : ''}</small>
          <button class="x-del" data-delx="${i}" aria-label="${T('plan_extra_del')}">×</button></div></li>`).join('')}</ul>` : ''}
        ${adding ? `<div class="exform">
            <input class="input" id="exText" maxlength="80" placeholder="${T('plan_extra_ph')}" value="${esc(exText)}">
            <input class="input" id="exScore" maxlength="30" placeholder="${T('plan_extra_score_ph')}" value="${esc(exScore)}">
            <div class="chips">${['en', 'ja'].map(l => `<button class="chip ${exLang === l ? 'on' : ''}" data-exlang="${l}">${l === 'en' ? T('plan_extra_en') : T('plan_extra_ja')}</button>`).join('')}</div>
            <div class="chips">${[10, 15, 20, 30, 45, 60, 90].map(m => `<button class="chip soft ${exMin === m ? 'on' : ''}" data-exmin="${m}">${m}′</button>`).join('')}</div>
            <div class="btn-row"><button class="btn primary" data-act="exsave" ${busy ? 'disabled' : ''}>${T('plan_extra_save')}</button><button class="btn ghost" data-act="excancel">${T('plan_extra_cancel')}</button></div>
          </div>` : `<button class="btn ghost wide" data-act="exadd" style="margin-top:8px">＋ ${T('plan_extra_add')}</button>`}
      </section>`;
    }

    // Read-modify-write today's entry in checkins/YYYY-MM.json (keeps anything already there).
    async function updateToday(fn, message) {
      const month = day.slice(0, 7);
      for (let attempt = 0; attempt < 3; attempt++) {
        const cur = await readJSON('checkins/' + month + '.json');
        const data = cur.data || {};
        data[day] = fn(Object.assign({}, data[day] || {}));
        const w = await writeJSON('checkins/' + month + '.json', data, cur.sha, message);
        if (!w.conflict) { c.checkins = Object.assign({}, c.checkins, data); saveCache(c); return true; }
      }
      throw new Error('GitHub conflict');
    }

    async function saveExtra() {
      const el = document.getElementById('exText');
      exText = (el ? el.value : exText).trim();
      const sc = document.getElementById('exScore'); exScore = (sc ? sc.value : exScore).trim();
      if (!exText) { msg = T('plan_extra_need'); return render(); }
      busy = true; render();
      try {
        await updateToday(e => { e.extra = (e.extra || []).concat([Object.assign({ text: exText, min: exMin, lang: exLang, at: new Date().toISOString() }, exScore ? { score: exScore } : {})]); e.src = e.src || 'app'; return e; },
          'Extra study ' + day + ': ' + exText);
        adding = false; exText = ''; exScore = ''; msg = T('plan_extra_saved');
      } catch (err) { msg = '✗ ' + err.message; }
      busy = false; render();
    }
    async function delExtra(i) {
      busy = true; render();
      try { await updateToday(e => { e.extra = (e.extra || []).filter((_, k) => k !== i); return e; }, 'Remove extra study ' + day); }
      catch (err) { msg = '✗ ' + err.message; }
      busy = false; render();
    }

    function gridHTML() {
      const ck = c.checkins || {};
      const days = [];
      for (let i = 34; i >= 0; i--) days.push(addDays(today, -i));
      return `<div class="hm">${days.map(d => {
        const s = dayScore(ck[d]);
        const lvl = s == null ? 0 : s >= .99 ? 4 : s >= .6 ? 3 : s > 0 ? 2 : 1;
        return `<i class="l${lvl}${d === today ? ' today' : ''}${d === day ? ' sel' : ''}" title="${d}" data-day="${d}" role="button"></i>`;
      }).join('')}</div><div class="hm-key small muted"><i class="l1"></i>${T('plan_k0')}<i class="l2"></i>${T('plan_k1')}<i class="l4"></i>${T('plan_k2')}</div>`;
    }

    const _render = render;
    render = function () { _render(); scrollDays(); };

    async function refresh() {
      if (!cfg().token) return render();
      msg = T('plan_loading'); render();
      try { c = await load(); msg = ''; pushProgress(false).catch(() => {}); } catch (e) { msg = '✗ ' + e.message; }
      render();
      loadHistory();
    }

    async function submit() {
      const td = tasksFor(day);
      const tasks = (td && td.tasks) || [];
      if (!tasks.every(t => pick[t.id])) { msg = T('plan_pick_all'); return render(); }
      busy = true; msg = ''; render();
      const mins = kissaMinutesToday(day);
      try {
        const wasEdit = editing;
        await updateToday(e => Object.assign(e, { tasks: Object.assign({}, pick), feel: feel || 'ok', kissaMin: mins, at: new Date().toISOString(), src: 'app' }, day !== today ? { late: true } : {}),
          (wasEdit ? 'Edit check-in ' : 'Check-in ') + day + (day !== today ? ' (logged ' + today + ')' : '') + ' (Kissa Talk)');
        editing = false;
        msg = wasEdit ? T('plan_changed') : T('plan_thanks');
        pushProgress(true).catch(() => {});
        // Read it back from GitHub so "saved" really means saved.
        const d = day;
        try {
          const r = await readJSON('checkins/' + d.slice(0, 7) + '.json');
          const e = r.data && r.data[d];
          verified[d] = !!(e && tasks.every(t => e.tasks && e.tasks[t.id] === pick[t.id])) && new Date().toISOString();
          if (r.data) c.checkins = Object.assign({}, c.checkins, r.data);
        } catch (e) { verified[d] = false; }
      } catch (e) { msg = '✗ ' + e.message; }
      busy = false; render();
    }

    async function selectDay(d) {
      day = d; pick = {}; feel = null; msg = ''; adding = false; editing = false;
      render();
      if (d !== today && dayTasks[d] === undefined && cfg().token) {
        try {
          const r = await readJSON('tasks/' + d + '.json');
          dayTasks[d] = r.data;
          if (d.slice(0, 7) !== today.slice(0, 7) && !Object.keys(c.checkins || {}).some(k => k.startsWith(d.slice(0, 7)))) {
            const m = await readJSON('checkins/' + d.slice(0, 7) + '.json');
            c.checkins = Object.assign({}, m.data || {}, c.checkins);
          }
        } catch (e) { dayTasks[d] = null; msg = '✗ ' + e.message; }
        if (day === d) render();
      }
    }

    async function toggleTodo(i, on) {
      const text = ((c.state && c.state.todo) || [])[i];
      if (!text) return;
      try {
        const cur = await readJSON('checkins/todo.json');
        const data = cur.data || {};
        if (on) data[text] = today; else delete data[text];
        await writeJSON('checkins/todo.json', data, cur.sha, (on ? 'Done: ' : 'Undo: ') + text);
        c.todoDone = data; saveCache(c);
      } catch (e) { msg = '✗ ' + e.message; render(); }
    }

    view().onclick = (e) => {
      const t = e.target.closest('[data-act],[data-task],[data-feel],[data-exlang],[data-exmin],[data-delx],[data-day]');
      if (!t) return;
      if (t.dataset.day) {
        e.preventDefault();
        if (t.classList.contains('hday') || t.closest('.hm')) window.scrollTo({ top: 0, behavior: 'smooth' });
        return selectDay(t.dataset.day);
      }
      if (t.dataset.act === 'edit') {
        const s = c.checkins && c.checkins[day];
        editing = true; pick = Object.assign({}, (s && s.tasks) || {}); feel = (s && s.feel) || null; msg = '';
        return render();
      }
      if (t.dataset.act === 'editcancel') { editing = false; pick = {}; feel = null; return render(); }
      if (t.dataset.act === 'more') { histN = 35; render(); return loadHistory(); }
      const keep = () => { const el = document.getElementById('exText'); if (el) exText = el.value; const sc = document.getElementById('exScore'); if (sc) exScore = sc.value; };
      if (t.dataset.exlang) { keep(); exLang = t.dataset.exlang; return render(); }
      if (t.dataset.exmin) { keep(); exMin = +t.dataset.exmin; return render(); }
      if (t.dataset.delx != null) return delExtra(+t.dataset.delx);
      if (t.dataset.act === 'exadd') { adding = true; render(); const el = document.getElementById('exText'); if (el) el.focus(); return; }
      if (t.dataset.act === 'excancel') { adding = false; exText = ''; return render(); }
      if (t.dataset.act === 'exsave') return saveExtra();
      if (t.dataset.task) { pick[t.dataset.task] = t.dataset.v; return render(); }
      if (t.dataset.feel) { feel = t.dataset.feel; return render(); }
      if (t.dataset.act === 'settings') return KT.go('settings');
      if (t.dataset.act === 'submit') return submit();
      if (t.dataset.act === 'refresh') { e.preventDefault(); return refresh(); }
    };
    view().onchange = (e) => { const i = e.target.dataset && e.target.dataset.todo; if (i != null) toggleTodo(+i, e.target.checked); };

    render();
    if (cfg().token && c.at && c.today === today) loadHistory();
    const boot = (cfg().token && (!c.at || c.today !== today || Date.now() - new Date(c.at).getTime() > 60000)) ? refresh() : Promise.resolve();
    if (day !== today) boot.then(() => { const d = day; day = today; selectDay(d); });
  };

  // Settings: test the connection
  KT.planTest = async function () {
    try {
      const r = await readJSON('state.json');
      return r.data ? '✓ ' + T('plan_test_ok') : '✗ state.json not found';
    } catch (e) { return '✗ ' + e.message; }
  };
})();
