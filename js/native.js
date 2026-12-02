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
  const isAndroidBrowser = () => /Android/i.test(navigator.userAgent) && !is();
  KT.native = { is, plugin, startBackground, stopBackground, googleIdToken, isAndroidBrowser,
    APK_URL: 'https://github.com/leo88359/kissa-talk/releases/latest/download/KissaTalk.apk' };
})();
