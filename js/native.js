/* Kissa Talk — bridge to the Android app (Capacitor shell). No-ops in a normal browser. */
(function () {
  const KT = (window.KT = window.KT || {});
  function cap() { return window.Capacitor; }
  function is() { const c = cap(); return !!(c && c.isNativePlatform && c.isNativePlatform()); }
  function plugin() {
    const c = cap();
    if (!is()) return null;
    try { return (c.Plugins && c.Plugins.KissaNative) || (c.registerPlugin && c.registerPlugin('KissaNative')) || null; }
    catch (e) { return null; }
  }
  async function startBackground(opts) {
    const p = plugin(); if (!p) return false;
    try { await p.startBackground(opts || {}); return true; } catch (e) { console.warn('[native] startBackground', e); return false; }
  }
  async function stopBackground() {
    const p = plugin(); if (!p) return;
    try { await p.stopBackground(); } catch (e) { console.warn('[native] stopBackground', e); }
  }
  async function googleIdToken() {
    const p = plugin(); if (!p) throw new Error('Native bridge not available');
    const r = await p.googleSignIn({ serverClientId: KT.GOOGLE_WEB_CLIENT_ID });
    if (!r || !r.idToken) throw new Error('No ID token from Google');
    return r.idToken;
  }
  async function speak(text, lang, rate) {
    const p = plugin(); if (!p || !p.speak) throw new Error('no_native_tts');
    return p.speak({ text, lang, rate: rate || 0.9 });
  }
  const isAndroidBrowser = () => /Android/i.test(navigator.userAgent) && !is();
  KT.native = { is, plugin, startBackground, stopBackground, googleIdToken, isAndroidBrowser, speak,
    APK_URL: 'https://github.com/leo88359/kissa-talk/releases/latest/download/KissaTalk.apk' };

  /* Shared text-to-speech: native Android voice in the APK, best matching browser voice elsewhere.
     Returns a promise that rejects with 'lang_missing' / 'no_voice' so the UI can explain. */
  let voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } return voices; }
  if ('speechSynthesis' in window) { loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {} }
  function waitVoices(ms) {
    return new Promise(res => {
      if (loadVoices().length) return res(voices);
      const t0 = Date.now();
      const iv = setInterval(() => { if (loadVoices().length || Date.now() - t0 > ms) { clearInterval(iv); res(voices); } }, 100);
    });
  }
  KT.speak = async function (text, lang, rate) {
    const tag = lang === 'ja' ? 'ja-JP' : lang === 'en' ? 'en-US' : lang;
    if (is()) {
      try { await speak(text, tag, rate); return; }
      catch (e) { if (String(e && e.message || e).includes('lang_missing')) throw new Error('lang_missing'); /* fall through to web */ }
    }
    if (!('speechSynthesis' in window)) throw new Error('no_voice');
    const vs = await waitVoices(1500);
    const base = tag.slice(0, 2).toLowerCase();
    const cand = vs.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(base));
    if (!cand.length) throw new Error(vs.length ? 'lang_missing' : 'no_voice');
    const v = cand.find(v => /google/i.test(v.name)) || cand.find(v => v.localService) || cand[0];
    speechSynthesis.cancel();
    if (speechSynthesis.paused) speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(text);
    try { u.voice = v; } catch (e) {}
    u.lang = v.lang || tag; u.rate = rate || 0.9;
    setTimeout(() => speechSynthesis.speak(u), 60); // Chrome drops speak() right after cancel()
  };
})();
