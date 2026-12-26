/* Firebase settings for Lazem Blox online play.
   Hazem's project: lazem-games. Filled in from the config he sent on Telegram (Dec 10 2026).
   A Firebase web API key is meant to be public; the rules in net/ are what protect the data. */
window.LZ_FIREBASE_CONFIG = {
  apiKey: "AIzaSyA-_7B366mQlGX8nrnWGvoITQHCcIKNVJM",
  authDomain: "lazem-games.firebaseapp.com",
  projectId: "lazem-games",
  storageBucket: "lazem-games.firebasestorage.app",
  messagingSenderId: "22080419790",
  appId: "1:22080419790:web:e2edeaebe771d459675d9f",
  measurementId: "G-HQWWLRRBDN",

  /* Realtime Database URL. Leave "" to use Firestore instead.
     If you turn on Realtime Database in the console, copy the URL it shows
     (it looks like https://lazem-games-default-rtdb.firebaseio.com) and paste it here.
     With a URL, multiplayer uses RTDB (true presence, instant). Without one, it uses Firestore. */
  databaseURL: "",

  /* No email, no password, still a real user id: a silent guest account.
     Anonymous sign-in is already enabled in the lazem-games project, and the live rules
     only accept a player's presence document when it is keyed by that guest id and carries
     an owner field. Both are measured, not assumed. */
  useAnonymousAuth: true
};
