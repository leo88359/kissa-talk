/* Kissa Talk — Plan tab: today's tasks from the study coach (private GitHub repo), one-tap check-in, streak, 5-week grid */
window.KT = window.KT || {};

(function () {
  const U = () => KT.ui;
  const T = (...a) => KT.t(...a);
  const CACHE = 'kt.plan.cache.v1';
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
    const ok = d => { const c = checkins[d]; return c && Object.values(c.tasks || {}).some(v => v === 'done' || v === 'part'); };
    let d = ok(today) ? today : addDays(today, -1), n = 0;
    while (ok(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  function dayScore(c) {
    if (!c) return null;
    const v = Object.values(c.tasks || {});
    if (!v.length) return null;
    return v.reduce((a, x) => a + (x === 'done' ? 1 : x === 'part' ? .5 : 0), 0) / v.length;
  }

  function kissaMinutesToday(today) {
    return (KT.store.getSessions() || []).filter(s => ymd(new Date(s.startedAt)) === today)
      .reduce((a, s) => a + Math.round((s.durationSec || 0) / 60), 0);
  }

  /* ---------- view ---------- */
  KT.VIEWS.plan = function () {
    const { view, esc } = U();
    const { token } = cfg();
    let c = cache();
    let pick = {}, feel = null, busy = false, msg = '';
    const today = ymd();

    function render() {
      const fresh = c && c.today === today;
      const tasks = fresh && c.tasks && c.tasks.tasks || [];
      const done = fresh && c.checkins && c.checkins[today];
      const st = c.checkins ? streak(c.checkins, today) : 0;
      const todo = (c.state && c.state.todo) || [];
      view().innerHTML = `
        <h1 class="page-title fade">${T('plan_h')}</h1>
        <p class="lede fade">${esc(fresh && c.tasks && c.tasks.note || T('plan_sub'))}</p>
        ${!token ? `<section class="card fade"><h2>${T('plan_connect_h')}</h2><p class="small muted">${T('plan_connect_p')}</p>
          <button class="btn primary" data-act="settings">${T('plan_connect_btn')}</button></section>` : ''}
        <section class="stats plan-stats fade">
          <div class="stat"><b class="serif">${st}</b><span>${T('plan_streak')}</span></div>
          ${EXAMS.map(([n, d]) => `<div class="stat"><b class="serif">${Math.max(0, daysBetween(today, d))}</b><span>${T('plan_days_to', n)}</span></div>`).join('')}
        </section>
        <section class="card fade">
          <div class="row-between"><h2>${T('plan_today')}</h2>${c.tasks && c.tasks.mode ? `<span class="pill">${esc(c.tasks.mode === 'light' ? T('plan_light') : T('plan_normal'))}</span>` : ''}</div>
          ${tasks.length ? `<ul class="tasks">${tasks.map(t => {
            const v = (done && done.tasks && done.tasks[t.id]) || pick[t.id];
            return `<li class="task ${t.must ? 'must' : ''}">
              <div class="tt"><span class="lg ${esc(t.lang || '')}">${t.lang === 'en' ? 'EN' : t.lang === 'ja' ? 'JA' : '★'}</span>${esc(t.text)}${t.min ? `<small> · ${esc(t.min)}′</small>` : ''}</div>
              <div class="tri">${['done', 'part', 'skip'].map(k => `<button class="tb ${v === k ? 'on ' + k : ''}" data-task="${esc(t.id)}" data-v="${k}" ${done ? 'disabled' : ''}>${T('plan_' + k)}</button>`).join('')}</div>
            </li>`;
          }).join('')}</ul>
          ${done ? `<p class="ok-line">✓ ${T('plan_checked')}</p>` : `
            <p class="small muted" style="margin:14px 0 6px">${T('plan_feel')}</p>
            <div class="chips">${['good', 'ok', 'tired'].map(k => `<button class="chip ${feel === k ? 'on' : ''}" data-feel="${k}">${T('plan_feel_' + k)}</button>`).join('')}</div>
            <button class="btn primary wide" data-act="submit" ${busy ? 'disabled' : ''} style="margin-top:14px">${busy ? T('plan_sending') : T('plan_submit')}</button>`}`
          : `<p class="muted small">${token ? T('plan_no_tasks') : T('plan_no_token_tasks')}</p>
             <ul class="tasks"><li class="task must"><div class="tt"><span class="lg">★</span>${T('plan_fallback')}</div></li></ul>`}
          ${msg ? `<p class="small" style="margin-top:8px">${esc(msg)}</p>` : ''}
        </section>
        ${todo.length ? `<section class="card fade"><h2>${T('plan_todo')}</h2><ul class="chk">${todo.map((x, i) => {
          const on = !!(c.todoDone && c.todoDone[x]);
          return `<li><label><input type="checkbox" data-todo="${i}" ${on ? 'checked' : ''}><span>${esc(x)}</span></label></li>`;
        }).join('')}</ul></section>` : ''}
        <section class="card fade"><h2>${T('plan_grid')}</h2>${gridHTML()}
          <p class="small muted" style="margin-top:8px">${c.at ? T('plan_updated', new Date(c.at).toLocaleString(KT.locale())) : ''}
          ${token ? ` · <a href="#" data-act="refresh">${T('plan_refresh')}</a>` : ''}</p></section>`;
    }

    function gridHTML() {
      const ck = c.checkins || {};
      const days = [];
      for (let i = 34; i >= 0; i--) days.push(addDays(today, -i));
      return `<div class="hm">${days.map(d => {
        const s = dayScore(ck[d]);
        const lvl = s == null ? 0 : s >= .99 ? 4 : s >= .6 ? 3 : s > 0 ? 2 : 1;
        return `<i class="l${lvl}${d === today ? ' today' : ''}" title="${d}"></i>`;
      }).join('')}</div><div class="hm-key small muted"><i class="l1"></i>${T('plan_k0')}<i class="l2"></i>${T('plan_k1')}<i class="l4"></i>${T('plan_k2')}</div>`;
    }

    async function refresh() {
      if (!cfg().token) return render();
      msg = T('plan_loading'); render();
      try { c = await load(); msg = ''; } catch (e) { msg = '✗ ' + e.message; }
      render();
    }

    async function submit() {
      const tasks = (c.tasks && c.tasks.tasks) || [];
      if (!tasks.every(t => pick[t.id])) { msg = T('plan_pick_all'); return render(); }
      busy = true; msg = ''; render();
      const month = today.slice(0, 7);
      const mins = kissaMinutesToday(today);
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          const cur = await readJSON('checkins/' + month + '.json');
          const data = cur.data || {};
          data[today] = { tasks: pick, feel: feel || 'ok', kissaMin: mins, at: new Date().toISOString(), src: 'app' };
          const w = await writeJSON('checkins/' + month + '.json', data, cur.sha, 'Check-in ' + today + ' (Kissa Talk)');
          if (!w.conflict) { c.checkins = Object.assign({}, c.checkins, data); saveCache(c); msg = T('plan_thanks'); break; }
        }
      } catch (e) { msg = '✗ ' + e.message; }
      busy = false; render();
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
      const t = e.target.closest('[data-act],[data-task],[data-feel]');
      if (!t) return;
      if (t.dataset.task) { pick[t.dataset.task] = t.dataset.v; return render(); }
      if (t.dataset.feel) { feel = t.dataset.feel; return render(); }
      if (t.dataset.act === 'settings') return KT.go('settings');
      if (t.dataset.act === 'submit') return submit();
      if (t.dataset.act === 'refresh') { e.preventDefault(); return refresh(); }
    };
    view().onchange = (e) => { const i = e.target.dataset && e.target.dataset.todo; if (i != null) toggleTodo(+i, e.target.checked); };

    render();
    if (cfg().token && (!c.at || c.today !== today || Date.now() - new Date(c.at).getTime() > 60000)) refresh();
  };

  // Settings: test the connection
  KT.planTest = async function () {
    try {
      const r = await readJSON('state.json');
      return r.data ? '✓ ' + T('plan_test_ok') : '✗ state.json not found';
    } catch (e) { return '✗ ' + e.message; }
  };
})();
