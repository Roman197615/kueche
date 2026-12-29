// Datenschicht: gleiche Funktionen für „lokal am Gerät“ (IndexedDB) und „synchronisiert“ (Firebase).
import { firebaseConfig, HAUSHALT_ID } from './config.js';
import { anzahl } from './parser.js';

export const SAMMLUNGEN = ['recipes', 'pantry', 'plan', 'shopping'];

export const STANDARD_EINSTELLUNGEN = {
  persons: 4,
  geminiKey: '',
  geminiModel: 'gemini-flash-latest',
  aiOn: true,
  foodMemory: {},
  lastBackup: null,
};

export const state = {
  recipes: [],
  pantry: [],
  plan: [],
  shopping: [],
  settings: { ...STANDARD_EINSTELLUNGEN },
  mode: 'local', // 'local' | 'firebase'
  user: null,
  ready: false,
  needsLogin: false,
  online: navigator.onLine,
};

const hoerer = new Set();
export function onChange(fn) { hoerer.add(fn); return () => hoerer.delete(fn); }
let geplant = false;
function melden() {
  if (geplant) return;
  geplant = true;
  queueMicrotask(() => { geplant = false; for (const f of hoerer) try { f(); } catch (e) { console.error(e); } });
}

export function neueId() {
  if (crypto.randomUUID) return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Zahlen aus Datenbank, Sicherung oder KI absichern, bevor sie angezeigt oder gespeichert werden */
function geprueft(c, x) {
  if (c === 'recipes' && x.servings != null) return { ...x, servings: anzahl(x.servings) };
  if (c === 'plan' && x.persons != null) return { ...x, persons: anzahl(x.persons) };
  return x;
}
function geprueftEinst(s) { return { ...s, persons: anzahl(s.persons, STANDARD_EINSTELLUNGEN.persons) }; }

function sauber(obj) {
  return JSON.parse(JSON.stringify(obj, (k, v) => (v === undefined ? null : v)));
}

window.addEventListener('online', () => { state.online = true; melden(); });
window.addEventListener('offline', () => { state.online = false; melden(); });

// ═══════════════ Lokaler Speicher (IndexedDB) ═══════════════
const lokal = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('unsere-kueche', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const s of [...SAMMLUNGEN, 'settings', 'photos']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const s = t.objectStore(store);
      const r = fn(s);
      t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
      t.onerror = () => rej(t.error);
    });
  },
  all(store) { return this.tx(store, 'readonly', (s) => s.getAll()); },
  get(store, id) { return this.tx(store, 'readonly', (s) => s.get(id)); },
  put(store, obj) { return this.tx(store, 'readwrite', (s) => s.put(obj)); },
  del(store, id) { return this.tx(store, 'readwrite', (s) => s.delete(id)); },
  clear(store) { return this.tx(store, 'readwrite', (s) => s.clear()); },

  async start() {
    this.db = await this.open();
    for (const c of SAMMLUNGEN) state[c] = (await this.all(c)).map((x) => geprueft(c, x));
    const s = await this.get('settings', 'main');
    state.settings = geprueftEinst({ ...STANDARD_EINSTELLUNGEN, ...(s || {}) });
    delete state.settings.id;
    try { await navigator.storage?.persist?.(); } catch (e) { /* egal */ }
  },
  async save(c, obj) { await this.put(c, sauber(obj)); },
  async remove(c, id) { await this.del(c, id); },
  async saveSettings(s) { await this.put('settings', sauber({ ...s, id: 'main' })); },
  async getPhoto(id) { const p = await this.get('photos', id); return p ? p.data : null; },
  async savePhoto(id, data) { await this.put('photos', { id, data }); },
  async deletePhoto(id) { await this.del('photos', id); },
  async allPhotos() { return this.all('photos'); },
};

// ═══════════════ Firebase (Sync zwischen Geräten) ═══════════════
const FB_V = '10.14.1'; // auch in sw.js ändern
const AUFRAEUMEN = 'kueche-aufraeumen';
const fb = {
  m: null, db: null, auth: null, unsub: [],
  async laden() {
    const [app, fs, au] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-firestore.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-auth.js`),
    ]);
    this.m = { ...app, ...fs, ...au };
    const a = app.initializeApp(firebaseConfig);
    try {
      this.db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    } catch (e) {
      this.db = fs.getFirestore(a);
    }
    // Nur E-Mail/Passwort: ohne den Pop-up-Teil lädt Firebase kein weiteres Google-Skript (apis.google.com) nach.
    // Speicherorte und Reihenfolge wie bei getAuth – wer angemeldet ist, bleibt es.
    this.auth = au.initializeAuth(a, { persistence: [au.indexedDBLocalPersistence, au.browserLocalPersistence, au.browserSessionPersistence] });
  },
  ref(c, id) { return this.m.doc(this.db, 'households', HAUSHALT_ID, c, id); },
  col(c) { return this.m.collection(this.db, 'households', HAUSHALT_ID, c); },

  async start() {
    await this.laden();
    return new Promise((res) => {
      let erstes = true;
      this.m.onAuthStateChanged(this.auth, async (user) => {
        state.user = user ? { email: user.email, uid: user.uid } : null;
        this.stopListen();
        if (user) {
          state.needsLogin = false;
          await this.listen();
        } else {
          state.needsLogin = true;
          for (const c of SAMMLUNGEN) state[c] = [];
          state.settings = { ...STANDARD_EINSTELLUNGEN };
          await this.aufraeumen();
        }
        melden();
        if (erstes) { erstes = false; res(); }
      });
    });
  },
  listen() {
    return new Promise((res) => {
      let offen = SAMMLUNGEN.length + 1;
      const fertig = () => { if (--offen === 0) res(); };
      const timer = setTimeout(() => { offen = -99; res(); }, navigator.onLine ? 10000 : 3000);
      for (const c of SAMMLUNGEN) {
        let erst = true;
        this.unsub.push(this.m.onSnapshot(this.col(c), (snap) => {
          state[c] = snap.docs.map((d) => geprueft(c, { ...d.data(), id: d.id }));
          melden();
          if (erst) { erst = false; fertig(); }
        }, (err) => { console.error(c, err); fehlerMelden(err); if (erst) { erst = false; fertig(); } }));
      }
      let erst = true;
      this.unsub.push(this.m.onSnapshot(this.ref('settings', 'main'), (snap) => {
        state.settings = geprueftEinst({ ...STANDARD_EINSTELLUNGEN, ...(snap.exists() ? snap.data() : {}) });
        melden();
        if (erst) { erst = false; fertig(); if (offen <= 0) clearTimeout(timer); }
      }, (err) => { console.error(err); fehlerMelden(err); if (erst) { erst = false; fertig(); } }));
    });
  },
  stopListen() { for (const u of this.unsub) u(); this.unsub = []; },
  async save(c, obj) { await this.m.setDoc(this.ref(c, obj.id), sauber(obj)); },
  async remove(c, id) { await this.m.deleteDoc(this.ref(c, id)); },
  async saveSettings(s) { await this.m.setDoc(this.ref('settings', 'main'), sauber(s)); },
  async getPhoto(id) {
    const s = await this.m.getDoc(this.ref('photos', id));
    return s.exists() ? s.data().data : null;
  },
  async savePhoto(id, data) { await this.m.setDoc(this.ref('photos', id), { data }); },
  async deletePhoto(id) { await this.m.deleteDoc(this.ref('photos', id)); },
  async allPhotos() {
    // Ohne Internet liefert Firebase nur die schon angesehenen Fotos; was fehlt, zählt exportieren()
    const s = await this.m.getDocs(this.col('photos'));
    return s.docs.map((d) => ({ id: d.id, data: d.data().data }));
  },
  async login(email, pw) { await this.m.signInWithEmailAndPassword(this.auth, email, pw); },
  async logout() {
    localStorage.setItem(AUFRAEUMEN, '1');
    await this.m.signOut(this.auth);
    location.reload(); // danach löscht aufraeumen() die Daten dieses Geräts
  },
  /** Nach dem Abmelden: die am Gerät gespeicherte Kopie der Haushaltsdaten löschen (in Firebase bleibt alles) */
  async aufraeumen() {
    if (!localStorage.getItem(AUFRAEUMEN)) return;
    try {
      await this.m.clearIndexedDbPersistence(this.db);
      localStorage.removeItem(AUFRAEUMEN);
    } catch (e) { console.warn('Gerätekopie wird beim nächsten Start gelöscht', e); } // z. B. noch ein zweites Fenster offen
  },
  /** true, wenn Einträge dieses Geräts noch nicht bei Firebase angekommen sind */
  async ausstehend() {
    return Promise.race([
      this.m.waitForPendingWrites(this.db).then(() => false, () => true),
      new Promise((r) => { setTimeout(() => r(true), 4000); }),
    ]);
  },
};

let adapter = lokal;
let fehlerFn = null;
export function onError(fn) { fehlerFn = fn; }
function fehlerMelden(e) {
  console.error(e);
  const code = e && e.code ? String(e.code) : '';
  let text = 'Speichern hat nicht geklappt.';
  if (code.includes('permission')) text = 'Keine Berechtigung – bist du mit dem richtigen Konto angemeldet?';
  if (fehlerFn) fehlerFn(text);
}

export async function start() {
  if (firebaseConfig && firebaseConfig.apiKey) {
    state.mode = 'firebase';
    adapter = fb;
    // Kein Ausweichen auf einen zweiten, leeren Speicher: Einträge dort kämen nie beim anderen Gerät an.
    await fb.start();
  } else {
    await lokal.start();
  }
  state.ready = true;
  melden();
}

// ═══════════════ Öffentliche Funktionen ═══════════════

/** E-Mail der angemeldeten Person (nur mit Sync) – damit die andere sieht, wer etwas eingetragen hat. */
export function ichEmail() {
  return state.mode === 'firebase' && state.user?.email ? state.user.email.toLowerCase() : '';
}

/** Speichert ein Objekt (neu oder geändert). Gibt die id zurück. */
export function speichern(c, obj) {
  const neu = { ...geprueft(c, obj), id: obj.id || neueId(), updatedAt: Date.now() };
  if (!obj.createdAt) { neu.createdAt = Date.now(); if (ichEmail()) neu.by = ichEmail(); }
  const liste = state[c];
  const i = liste.findIndex((x) => x.id === neu.id);
  if (i >= 0) liste[i] = neu; else liste.push(neu);
  melden();
  adapter.save(c, neu).catch(fehlerMelden);
  return neu.id;
}

export function aendern(c, id, teil) {
  const alt = state[c].find((x) => x.id === id);
  if (!alt) return;
  return speichern(c, { ...alt, ...teil });
}

export function loeschen(c, id) {
  state[c] = state[c].filter((x) => x.id !== id);
  melden();
  adapter.remove(c, id).catch(fehlerMelden);
}

/** Mehrere Änderungen auf einmal: { save: [[c,obj]], remove: [[c,id]] } */
export function stapel({ save = [], remove = [] }) {
  const ids = [];
  for (const [c, id] of remove) { state[c] = state[c].filter((x) => x.id !== id); adapter.remove(c, id).catch(fehlerMelden); }
  for (const [c, obj] of save) {
    const neu = { ...geprueft(c, obj), id: obj.id || neueId(), updatedAt: Date.now(), createdAt: obj.createdAt || Date.now() };
    if (!obj.createdAt && ichEmail()) neu.by = ichEmail();
    const i = state[c].findIndex((x) => x.id === neu.id);
    if (i >= 0) state[c][i] = neu; else state[c].push(neu);
    adapter.save(c, neu).catch(fehlerMelden);
    ids.push(neu.id);
  }
  melden();
  return ids;
}

export function einstellungen(teil) {
  state.settings = geprueftEinst({ ...state.settings, ...teil });
  melden();
  adapter.saveSettings(state.settings).catch(fehlerMelden);
}

const fotoCache = new Map();
export async function foto(id) {
  if (!id) return null;
  if (fotoCache.has(id)) return fotoCache.get(id);
  try {
    const d = await adapter.getPhoto(id);
    if (d) fotoCache.set(id, d);
    return d;
  } catch (e) { return null; }
}
export async function fotoSpeichern(dataUrl) {
  const id = neueId();
  fotoCache.set(id, dataUrl);
  // Nicht auf den Server warten: Bei schlechtem Netz käme das Bild sonst nie ins Rezept. Firebase merkt es sich am Gerät und schickt es nach.
  adapter.savePhoto(id, dataUrl).catch(fehlerMelden);
  return id;
}
export function fotoLoeschen(id) {
  if (!id) return;
  fotoCache.delete(id);
  adapter.deletePhoto(id).catch(() => {});
}

export async function login(email, pw) { return fb.login(email, pw); }
export async function logout() { return fb.logout(); }
export async function ausstehend() { return state.mode === 'firebase' ? fb.ausstehend() : false; }

/** Fotos, die in Rezepten vorkommen, aber in der Liste fehlen */
export function fehlendeFotos(rezepte, fotos) {
  const da = new Set(fotos.filter((f) => f.data).map((f) => f.id));
  const noetig = new Set(rezepte.flatMap((r) => [r.photoId, ...(r.originale || [])]).filter(Boolean));
  return [...noetig].filter((id) => !da.has(id));
}

/** Sicherung als Objekt */
export async function exportieren() {
  const daten = { app: 'unsere-kueche', version: 1, erstellt: new Date().toISOString(), settings: { ...state.settings } };
  for (const c of SAMMLUNGEN) daten[c] = state[c];
  try { daten.photos = await adapter.allPhotos(); } catch (e) { daten.photos = []; }
  return daten;
}

/** Sicherung einspielen (ersetzt alles mit gleicher id, ergänzt den Rest) */
export async function importieren(daten) {
  if (!daten || daten.app !== 'unsere-kueche') throw new Error('Das ist keine Sicherung dieser App.');
  for (const p of daten.photos || []) { fotoCache.set(p.id, p.data); await adapter.savePhoto(p.id, p.data); }
  const save = [];
  for (const c of SAMMLUNGEN) for (const o of daten[c] || []) save.push([c, o]);
  stapel({ save });
  if (daten.settings) {
    const { geminiKey, ...rest } = daten.settings;
    einstellungen({ ...rest, geminiKey: state.settings.geminiKey || geminiKey || '' });
  }
}
