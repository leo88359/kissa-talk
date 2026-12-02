/* Kissa Talk — Firebase web config (public by design; your data is protected by Firestore rules
 * that only allow the owner's verified Google account). If you fork this app, replace this with
 * your own project's config, or set it to null to use the app without cloud sync. */
window.KT = window.KT || {};
KT.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD0wVvrVFOIPYuNVEBAzsT--Sk14XSPUPk',
  authDomain: 'kissa-talk.firebaseapp.com',
  projectId: 'kissa-talk',
  storageBucket: 'kissa-talk.firebasestorage.app',
  messagingSenderId: '50285783911',
  appId: '1:50285783911:web:a08b4b33d2874e86281dc2'
};

// OAuth "Web client" ID — used by the Android app for native Google sign-in (not a secret).
KT.GOOGLE_WEB_CLIENT_ID = '50285783911-qnosdcks97vkenftfhjspe35nohgsg07.apps.googleusercontent.com';
