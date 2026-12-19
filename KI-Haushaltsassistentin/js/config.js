// ─────────────────────────────────────────────────────────────
//  Einstellungen für die gemeinsame Synchronisierung (Firebase)
// ─────────────────────────────────────────────────────────────
// Solange hier `null` steht, speichert die App alles nur lokal
// auf dem jeweiligen Gerät.
//
// Für Sync zwischen Annas und Romans iPhone: Anleitung in README.md
// (Abschnitt „Synchronisierung einrichten“) befolgen und dann den
// Block aus der Firebase-Konsole hier einfügen, z. B.:
//
// export const firebaseConfig = {
//   apiKey: "AIza…",
//   authDomain: "unsere-kueche-1234.firebaseapp.com",
//   projectId: "unsere-kueche-1234",
//   storageBucket: "unsere-kueche-1234.appspot.com",
//   messagingSenderId: "1234567890",
//   appId: "1:1234567890:web:abc123",
// };

export const firebaseConfig = {
  apiKey: "AIzaSyDck5gx5h6HM0Zk1eQaWYmyFz14bMKIYGM",
  authDomain: "unsere-kueche-c0806.firebaseapp.com",
  projectId: "unsere-kueche-c0806",
  storageBucket: "unsere-kueche-c0806.firebasestorage.app",
  messagingSenderId: "1015164217847",
  appId: "1:1015164217847:web:ace6079126087d745966f2",
};

// Name des gemeinsamen Haushalts in der Datenbank (nicht ändern,
// sobald Daten gespeichert sind).
export const HAUSHALT_ID = 'zuhause';
