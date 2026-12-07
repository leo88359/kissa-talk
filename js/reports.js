/* Kissa Talk — reports generated in the background, independent of which screen is open.
   - The call's recording (WAV, base64) is kept in IndexedDB until its report is done, so a reload or
     leaving the screen doesn't lose pronunciation feedback.
   - Each session carries reportStatus: 'pending' | 'error' | 'done' (synced with the session).
   - Pending / failed reports are retried when the app starts or comes back to the foreground. */
window.KT = window.KT || {};

(function () {
  const T = (...a) => KT.t(...a);
  const running = {};               // id -> promise (de-duplicates runs)
  const listeners = [];
  const DEVICE_KEY = 'kt.deviceId';
  let deviceId = '';
  try { deviceId = localStorage.getItem(DEVICE_KEY) || ''; if (!deviceId) { deviceId = Math.random().toString(36).slice(2, 10); localStorage.setItem(DEVICE_KEY, deviceId); } } catch (e) { deviceId = 'x'; }

  /* ---------- recording storage (IndexedDB) ---------- */
  function db() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open('kissa-talk', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('wav');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction('wav', mode);
      const req = fn(tx.objectStore('wav'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  const putWav = (id, b64) => idb('readwrite', st => st.put(b64, id)).catch(() => {});
  const getWav = (id) => idb('readonly', st => st.get(id)).catch(() => null);
  const delWav = (id) => idb('readwrite', st => st.delete(id)).catch(() => {});

  function emit(id) { listeners.forEach(fn => { try { fn(id); } catch (e) {} }); }

  function update(id, patch) {
    const s = KT.store.getSession(id);
    if (!s) return null;
    Object.assign(s, patch);
    KT.store.saveSession(s);
    return s;
  }

  async function run(id) {
    const s = KT.store.getSession(id);
    if (!s || s.report || !(s.transcript || []).length) return s;
    const settings = KT.store.getSettings();
    if (!settings.apiKey) { update(id, { reportStatus: 'error', reportError: T('r_need_key') }); emit(id); return; }
    update(id, { reportStatus: 'pending', reportDevice: deviceId, reportSince: Date.now(), reportError: '' });
    emit(id);
    // Keep the Android app awake in the background while the report is brewing.
    const nativeBg = !!(KT.native && KT.native.is());
    if (nativeBg) KT.native.startBackground({ title: 'Kissa Talk', text: T('r_brewing') });
    try {
      const wav = (KT.pendingAudio && KT.pendingAudio.id === id && KT.pendingAudio.wav) || await getWav(id) || null;
      const role = KT.roleById(s.roleId, s.lang) || { title: '', name: '' };
      const rep = await KT.makeReport(settings, s, role.title + ' (' + role.name + ')', wav);
      const fresh = KT.store.getSession(id) || s;
      fresh.report = rep;
      fresh.reportStatus = 'done';
      fresh.reportError = '';
      fresh.stats = Object.assign({}, fresh.stats, { hesitations: typeof rep.hesitations === 'number' ? rep.hesitations : (fresh.stats || {}).hesitations });
      const added = KT.store.addWords(rep.vocabulary, id, s.lang);
      KT.store.addMemories(rep.memories, id, s.lang);
      rep.wordsAdded = added;
      KT.store.saveSession(fresh);
      if (KT.pendingAudio && KT.pendingAudio.id === id) KT.pendingAudio = null;
      delWav(id);
    } catch (err) {
      update(id, { reportStatus: 'error', reportError: String(err && err.message || err), reportSince: Date.now() });
    } finally {
      if (nativeBg && !(KT.call && KT.call.active) && !Object.keys(running).some(k => k !== id)) KT.native.stopBackground();
    }
    return KT.store.getSession(id);
  }

  function ensure(id) {
    if (running[id]) return running[id];
    running[id] = run(id).finally(() => { delete running[id]; emit(id); });
    emit(id);
    return running[id];
  }

  // Retry reports left 'pending' (interrupted) or 'error' (network / quota) in the last 7 days.
  function retryPending() {
    if (!navigator.onLine) return;
    const now = Date.now();
    (KT.store.getSessions() || []).forEach(s => {
      if (s.report || running[s.id] || !(s.transcript || []).length) return;
      if (s.reportStatus !== 'pending' && s.reportStatus !== 'error') return;
      if (now - new Date(s.startedAt).getTime() > 7 * 864e5) return;
      // Another device may still be working on it (its recording lives there): give it 10 minutes.
      if (s.reportStatus === 'pending' && s.reportDevice && s.reportDevice !== deviceId && now - (s.reportSince || 0) < 10 * 60e3) return;
      // Failed runs: wait 2 minutes between automatic retries (quota limits).
      if (s.reportStatus === 'error' && now - (s.reportSince || 0) < 2 * 60e3) return;
      ensure(s.id);
    });
  }

  KT.reports = {
    saveRecording: putWav,
    ensure,
    retryPending,
    isRunning: id => !!running[id],
    onChange: fn => listeners.push(fn)
  };

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(retryPending, 800); });
  window.addEventListener('online', () => setTimeout(retryPending, 800));
})();
