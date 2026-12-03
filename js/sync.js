/* Kissa Talk — Phase 4: cloud sync with Firebase (Google sign-in + Firestore)
 *
 * Local-first: everything keeps working offline in localStorage. When signed in,
 * each change triggers a debounced full sync: pull → merge (newest wins, deletions
 * kept as tombstones) → save locally → push. Data lives under users/{uid}/ only.
 */
window.KT = window.KT || {};

/* ---------------- pure merge helpers (unit-tested) ---------------- */
KT.syncMerge = (function () {
  const t = (v) => (v ? new Date(v).getTime() || 0 : 0);
  const tsSession = (s) => t(s.updatedAt || s.startedAt);
  const tsWord = (w) => t(w.updatedAt || (w.srs && w.srs.last) || w.addedAt);
  const tsMemory = (m) => t(m.updatedAt || m.date);

  // Union of two lists by id; the newer copy wins; ids in `deleted` (map id → iso) are dropped
  // unless the item was changed after it was deleted.
  function byId(local, remote, deleted, ts) {
    const map = new Map();
    [...(remote || []), ...(local || [])].forEach(item => {
      if (!item || !item.id) return;
      const cur = map.get(item.id);
      if (!cur || ts(item) >= ts(cur)) map.set(item.id, item);
    });
    const del = deleted || {};
    const out = [...map.values()].filter(item => !(del[item.id] && t(del[item.id]) >= ts(item)));
    // newest first (sessions by start time, others by their timestamp)
    return out.sort((a, b) => t(b.startedAt || b.addedAt || b.date) - t(a.startedAt || a.addedAt || a.date));
  }

  function deletedMaps(a, b) {
    const out = {};
    ['sessions', 'words', 'memories'].forEach(k => {
      out[k] = Object.assign({}, (a || {})[k] || {});
      Object.entries((b || {})[k] || {}).forEach(([id, ts]) => {
        if (!out[k][id] || t(ts) > t(out[k][id])) out[k][id] = ts;
      });
    });
    return out;
  }

  function weekly(a, b) {
    const out = Object.assign({}, a || {});
    Object.entries(b || {}).forEach(([k, v]) => {
      if (!out[k] || t(v && v.createdAt) > t(out[k] && out[k].createdAt)) out[k] = v;
    });
    return out;
  }

  // Newer settings win field by field, but a filled-in value is never replaced by an empty one.
  const KEEP_FILLED = ['apiKey', 'profile', 'userName', 'ghToken'];
  function settings(local, remote) {
    if (!remote) return local || {};
    if (!local) return remote;
    const newer = t(remote.updatedAt) > t(local.updatedAt) ? remote : local;
    const older = newer === remote ? local : remote;
    const out = Object.assign({}, older, newer);
    KEEP_FILLED.forEach(k => { if (!newer[k] && older[k]) out[k] = older[k]; });
    return out;
  }

  return { byId, deletedMaps, weekly, settings, tsSession, tsWord, tsMemory };
})();

/* ---------------- Firebase sync engine ---------------- */
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
  let fb = null;            // loaded Firebase modules + instances
  let user = null;
  let timer = null;
  let running = null;
  let suppress = false;     // true while we write merged data locally
  const listeners = new Set();
  let savedLast = null;
  try { savedLast = localStorage.getItem('kt.lastSync'); } catch (e) {}
  const state = { status: 'off', lastSync: savedLast, error: null, email: null };

  const configured = () => !!(KT.FIREBASE_CONFIG && KT.FIREBASE_CONFIG.apiKey);
  const onHttps = () => /^https?:$/.test(location.protocol);
  const clean = (x) => JSON.parse(JSON.stringify(x == null ? null : x)); // drop undefined for Firestore
  function emit() { listeners.forEach(fn => { try { fn(Object.assign({}, state)); } catch (e) {} }); }
  function set(patch) { Object.assign(state, patch); emit(); }

  async function load() {
    if (fb) return fb;
    const [appM, authM, fsM] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
    ]);
    const app = appM.initializeApp(KT.FIREBASE_CONFIG);
    fb = { authM, fsM, auth: authM.getAuth(app), db: fsM.getFirestore(app) };
    return fb;
  }

  async function init() {
    if (!configured()) { set({ status: 'unconfigured' }); return; }
    if (!onHttps()) { set({ status: 'local-file' }); return; }
    try {
      await load();
      fb.authM.onAuthStateChanged(fb.auth, (u) => {
        user = u;
        if (u) { set({ status: 'idle', email: u.email }); syncNow(); }
        else set({ status: 'signed-out', email: null });
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && user) syncNow();
      });
    } catch (e) {
      set({ status: 'error', error: 'Could not load Firebase: ' + e.message });
    }
  }

  async function signIn() {
    await load();
    if (KT.native && KT.native.is()) {
      // Inside the Android app Google blocks OAuth pop-ups in WebViews -> native account picker.
      const idToken = await KT.native.googleIdToken();
      await fb.authM.signInWithCredential(fb.auth, fb.authM.GoogleAuthProvider.credential(idToken));
      return;
    }
    const provider = new fb.authM.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await fb.authM.signInWithPopup(fb.auth, provider); // popup works on GitHub Pages (no third-party storage needed)
  }

  async function signOut() {
    if (!fb) return;
    await fb.authM.signOut(fb.auth);
  }

  function notify() {
    if (suppress || !user) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 2500);
  }

  async function syncNow() {
    if (!user || !fb) return;
    if (running) return running;
    running = (async () => {
      set({ status: 'syncing', error: null });
      const { fsM, db } = fb;
      const { read, write, KEYS } = KT.store._raw;
      const M = KT.syncMerge;
      const base = ['users', user.uid];
      const kt = (name) => fsM.doc(db, ...base, 'kt', name);
      try {
        // 1) pull
        const [rSettings, rWords, rMem, rWeekly, rDel, rSess] = await Promise.all([
          fsM.getDoc(kt('settings')), fsM.getDoc(kt('words')), fsM.getDoc(kt('memories')),
          fsM.getDoc(kt('weekly')), fsM.getDoc(kt('deleted')), fsM.getDocs(fsM.collection(db, ...base, 'sessions'))
        ]);
        const remote = {
          settings: rSettings.exists() ? rSettings.data() : null,
          words: rWords.exists() ? (rWords.data().items || []) : [],
          memories: rMem.exists() ? (rMem.data().items || []) : [],
          weekly: rWeekly.exists() ? (rWeekly.data().map || {}) : {},
          deleted: rDel.exists() ? rDel.data() : {},
          sessions: rSess.docs.map(d => d.data())
        };

        // 2) merge
        const deleted = M.deletedMaps(read(KEYS.DELETED_KEY, {}), remote.deleted);
        const merged = {
          settings: M.settings(read(KEYS.SETTINGS_KEY, null), remote.settings),
          sessions: M.byId(read(KEYS.SESSIONS_KEY, []), remote.sessions, deleted.sessions, M.tsSession),
          words: M.byId(read(KEYS.WORDS_KEY, []), remote.words, deleted.words, M.tsWord),
          memories: M.byId(read(KEYS.MEMORY_KEY, []), remote.memories, deleted.memories, M.tsMemory).slice(0, 60),
          weekly: M.weekly(read(KEYS.WEEKLY_KEY, {}), remote.weekly),
          deleted
        };

        // 3) save locally without triggering another sync
        suppress = true;
        if (merged.settings && Object.keys(merged.settings).length) write(KEYS.SETTINGS_KEY, merged.settings, true);
        write(KEYS.SESSIONS_KEY, merged.sessions, true);
        write(KEYS.WORDS_KEY, merged.words, true);
        write(KEYS.MEMORY_KEY, merged.memories, true);
        write(KEYS.WEEKLY_KEY, merged.weekly, true);
        write(KEYS.DELETED_KEY, deleted, true);
        suppress = false;

        // 4) push (batched; Firestore allows 500 writes per batch)
        const ops = [];
        if (merged.settings && Object.keys(merged.settings).length) ops.push(['set', kt('settings'), clean(merged.settings)]);
        ops.push(['set', kt('words'), { items: clean(merged.words), updatedAt: new Date().toISOString() }]);
        ops.push(['set', kt('memories'), { items: clean(merged.memories), updatedAt: new Date().toISOString() }]);
        ops.push(['set', kt('weekly'), { map: clean(merged.weekly) }]);
        ops.push(['set', kt('deleted'), clean(deleted)]);
        const remoteById = new Map(remote.sessions.map(s => [s.id, s]));
        merged.sessions.forEach(s => {
          const r = remoteById.get(s.id);
          if (!r || M.tsSession(s) > M.tsSession(r)) ops.push(['set', fsM.doc(db, ...base, 'sessions', s.id), clean(s)]);
        });
        const keep = new Set(merged.sessions.map(s => s.id));
        remote.sessions.forEach(r => { if (!keep.has(r.id)) ops.push(['delete', fsM.doc(db, ...base, 'sessions', r.id)]); });
        for (let i = 0; i < ops.length; i += 400) {
          const batch = fsM.writeBatch(db);
          ops.slice(i, i + 400).forEach(([kind, ref, data]) => kind === 'set' ? batch.set(ref, data) : batch.delete(ref));
          await batch.commit();
        }

        const at = new Date().toISOString();
        try { localStorage.setItem('kt.lastSync', at); } catch (e) {}
        set({ status: 'idle', lastSync: at });
        if (KT.onSynced) KT.onSynced();
      } catch (e) {
        suppress = false;
        const msg = /permission/i.test(e.message)
          ? 'Permission denied. Check the Firestore rules (your Gmail address must match).'
          : e.message;
        set({ status: 'error', error: msg });
      } finally {
        running = null;
      }
    })();
    return running;
  }

  KT.sync = {
    init, signIn, signOut, syncNow, notify,
    state: () => Object.assign({}, state),
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    configured, onHttps
  };
})();
