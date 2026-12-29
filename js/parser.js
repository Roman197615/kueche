// Erkennung von gesprochenem/getipptem Text – funktioniert komplett ohne KI.
import { INDEX, KATEGORIEN, norm } from './data/lebensmittel.js';

// ---------- Grundbausteine ----------

const L = '\\p{L}';
// Wortgrenzen, die auch mit Umlauten funktionieren (ohne Lookbehind → läuft auf älteren iPhones)
function wort(src, flags = 'giu') {
  return new RegExp(`(^|[^${L}\\d])(?:${src})(?=$|[^${L}])`, flags);
}
function ersetze(text, src, mit = ' ') {
  return text.replace(wort(src), (m, vor) => vor + mit);
}
export function hat(text, src) {
  return wort(src, 'iu').test(text);
}

export const EINHEITEN = ['', 'g', 'kg', 'dag', 'ml', 'l', 'EL', 'TL', 'Stk', 'Becher', 'Packung', 'Dose', 'Glas', 'Flasche', 'Bund', 'Prise', 'Zehe', 'Scheibe', 'Tasse', 'Handvoll', 'Kopf', 'Netz', 'Tube', 'Schuss', 'Msp'];

const EINHEIT_WOERTER = {
  g: ['g', 'gr', 'gramm'],
  kg: ['kg', 'kilo', 'kilogramm', 'kilos'],
  dag: ['dag', 'dkg', 'deka', 'dekagramm', 'dekagramm'],
  ml: ['ml', 'milliliter'],
  cl: ['cl', 'zentiliter'],
  l: ['l', 'liter', 'ltr'],
  EL: ['el', 'esslöffel', 'eßlöffel', 'essl', 'löffel', 'suppenlöffel'],
  TL: ['tl', 'teelöffel', 'teel', 'kaffeelöffel'],
  Becher: ['becher', 'bechern'],
  Packung: ['packung', 'packungen', 'pkg', 'pck', 'packerl', 'packerln', 'päckchen', 'pack', 'beutel', 'sackerl'],
  Dose: ['dose', 'dosen'],
  Glas: ['glas', 'gläser', 'glaserl'],
  Flasche: ['flasche', 'flaschen', 'fl'],
  Bund: ['bund', 'bünde', 'bündel', 'büschel'],
  Stk: ['stk', 'stück', 'stücke', 'stueck'],
  Prise: ['prise', 'prisen'],
  Zehe: ['zehe', 'zehen'],
  Scheibe: ['scheibe', 'scheiben', 'blatt', 'blätter'],
  Tasse: ['tasse', 'tassen', 'häferl'],
  Handvoll: ['handvoll'],
  Kopf: ['kopf', 'köpfe'],
  Netz: ['netz', 'netze', 'sack', 'säcke'],
  Tube: ['tube', 'tuben'],
  Schuss: ['schuss', 'spritzer', 'schluck'],
  Msp: ['msp', 'messerspitze', 'messerspitzen'],
};
const EINHEIT_INDEX = new Map();
for (const [u, ws] of Object.entries(EINHEIT_WOERTER)) for (const w of ws) EINHEIT_INDEX.set(w, u);

const ZAHLEN = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, eines: 1,
  zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50,
  sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100, einhundert: 100, zweihundert: 200,
  dreihundert: 300, vierhundert: 400, fünfhundert: 500, sechshundert: 600, siebenhundert: 700, achthundert: 800,
  tausend: 1000, eintausend: 1000,
  halb: 0.5, halbe: 0.5, halben: 0.5, halber: 0.5, halbes: 0.5,
  eineinhalb: 1.5, anderthalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5, viereinhalb: 4.5,
  viertel: 0.25, dreiviertel: 0.75,
  paar: 2, einige: 3, mehrere: 3,
  // „zweimal Paprika“ = 2 Paprika
  einmal: 1, zweimal: 2, dreimal: 3, viermal: 4, fünfmal: 5, sechsmal: 6, siebenmal: 7, achtmal: 8, neunmal: 9, zehnmal: 10, zwölfmal: 12,
};

function zahl(w) {
  if (w == null) return null;
  const s = String(w).toLowerCase().replace(',', '.');
  if (s === '½') return 0.5;
  if (s === '¼') return 0.25;
  if (s === '¾') return 0.75;
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const br = s.match(/^(\d+)\/(\d+)$/);
  if (br) return +br[1] / +br[2];
  if (s in ZAHLEN) return ZAHLEN[s];
  return null;
}

/**
 * Personen- bzw. Stückzahl als echte Zahl. Was von außen kommt (KI, Sicherung, Datenbank),
 * könnte Text mit eingeschleustem Code sein – hier bleibt nur die Zahl übrig.
 */
export function anzahl(v, standard = 4) {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.min(500, Math.round(n * 100) / 100) : standard;
}

export function gross(s) {
  s = String(s || '').trim();
  return s ? s.charAt(0).toLocaleUpperCase('de') + s.slice(1) : s;
}

// ---------- Lebensmittel nachschlagen ----------

function varianten(k) {
  const v = [k];
  for (const end of ['n', 'en', 'e', 's', 'er', 'ern', 'chen']) if (k.endsWith(end) && k.length - end.length >= 3) v.push(k.slice(0, -end.length));
  for (const end of ['n', 'e', 'en', 's']) v.push(k + end);
  return v;
}

let suffixKeys = null;
function suffixListe() {
  if (!suffixKeys) suffixKeys = [...INDEX.keys()].filter((k) => k.length >= 4 && !k.includes(' ')).sort((a, b) => b.length - a.length);
  return suffixKeys;
}

/**
 * Sucht ein Lebensmittel. Liefert { key, cat, storage, diet, bekannt }.
 * memory: gelernte Zuordnungen { key: { cat, storage } }
 */
export function nachschlagen(name, memory = {}) {
  const k = norm(name).replace(/-/g, ' ');
  if (!k) return { key: '', cat: 'sonst', storage: 'k', diet: '?', bekannt: false };
  const treffer = (e) => ({ key: e.key, cat: e.cat, storage: e.storage, diet: e.diet, bekannt: true, name: e.name });
  const mem = (key) => {
    const m = memory[key];
    return m ? { key, cat: m.cat || 'sonst', storage: m.storage || 'k', diet: m.diet ?? '?', bekannt: true } : null;
  };
  if (mem(k)) return mem(k);
  for (const v of varianten(k)) if (INDEX.has(v)) return mergeMem(treffer(INDEX.get(v)), memory);
  const woerter = k.split(' ').filter(Boolean);
  // ohne Eigenschaftswörter: „rote Paprika“ → „paprika“, „frischer Lachs“ → „lachs“
  for (let i = 1; i < woerter.length; i++) {
    const rest = woerter.slice(i).join(' ');
    for (const v of varianten(rest)) if (INDEX.has(v)) return mergeMem(treffer(INDEX.get(v)), memory);
  }
  // „Paprika rot“ → erstes Wort
  if (woerter.length > 1) for (const v of varianten(woerter[0])) if (INDEX.has(v)) return mergeMem(treffer(INDEX.get(v)), memory);
  // zusammengesetzte Wörter: „Vollkornspaghetti“ endet auf „spaghetti“
  const letztes = woerter[woerter.length - 1];
  for (const s of suffixListe()) {
    if (letztes.length > s.length && letztes.endsWith(s)) return mergeMem(treffer(INDEX.get(s)), memory);
  }
  return { key: k, cat: 'sonst', storage: 'k', diet: '?', bekannt: false };
}
function mergeMem(t, memory) {
  const m = memory[t.key];
  return m ? { ...t, cat: m.cat || t.cat, storage: m.storage || t.storage } : t;
}

// ---------- Einheiten & Mengen ----------

export function basis(qty, unit) {
  if (qty == null || qty === '') return { qty: null, unit: unit || '' };
  qty = Number(qty);
  switch (unit) {
    case 'kg': return { qty: qty * 1000, unit: 'g' };
    case 'dag': return { qty: qty * 10, unit: 'g' };
    case 'l': return { qty: qty * 1000, unit: 'ml' };
    case 'cl': return { qty: qty * 10, unit: 'ml' };
    case 'Stk': return { qty, unit: '' };
    default: return { qty, unit: unit || '' };
  }
}

const BRUECHE = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1 / 3, '⅓'], [2 / 3, '⅔']];
export function zahlText(q) {
  if (q == null || q === '' || isNaN(q)) return '';
  const ganz = Math.floor(q + 1e-9);
  const rest = q - ganz;
  if (rest < 0.04) return String(ganz);
  for (const [w, z] of BRUECHE) if (Math.abs(rest - w) < 0.04) return (ganz ? ganz : '') + z;
  return String(Math.round(q * 10) / 10).replace('.', ',');
}

/** Hübsche Anzeige: 1500 g → 1,5 kg, 0,25 l → 250 ml */
export function mengeText(qty, unit) {
  if (qty == null || qty === '' || isNaN(qty)) return unit && unit !== 'Stk' ? unit : '';
  let q = Number(qty), u = unit || '';
  if (u === 'g' && q >= 1000) { q = q / 1000; u = 'kg'; }
  else if (u === 'ml' && q >= 1000) { q = q / 1000; u = 'l'; }
  else if (u === 'g' || u === 'ml') q = q >= 100 ? Math.round(q / 10) * 10 : Math.round(q);
  if (u === 'kg' || u === 'l') return String(Math.round(q * 100) / 100).replace('.', ',') + ' ' + u;
  const z = zahlText(q);
  return u && u !== 'Stk' ? `${z} ${u}` : z;
}

// ---------- Füllwörter ----------

const FUELL_PHRASEN = [
  '(ich|wir) (habe|hab|haben|hätte|hätten|brauche|brauch|brauchen|bräuchte|bräuchten|kaufe|kaufen|möchte|möchten|will|wollen|muss|müssen|sollte|sollten|nehme|nehmen|hab mir|haben uns)',
  'es gibt', 'gibt es', 'da sind', 'da ist', 'da haben wir', 'wir haben', 'ich habe', 'habe ich', 'haben wir', 'hab ich',
  '(auf|in|zur|zu) (die |der |unsere |meine )?(einkaufsliste|liste|einkaufszettel)',
  '(im|in den|in dem|in der|vom|aus dem|aus der|ins) (kühlschrank|kühlschrank|gefrierschrank|tiefkühler|tiefkühlschrank|tiefkühlfach|gefrierfach|gefriertruhe|vorratsschrank|vorrat|speis|speisekammer|kasten|küchenkasten)',
  '(ist|sind) (aus|leer|weg|alle|aufgebraucht|verbraucht|gegessen|abgelaufen|kaputt|schlecht)',
  'nicht mehr da', 'nicht mehr',
  'aufgebraucht', 'verbraucht', 'ausgegangen', 'gegessen', 'weggeworfen', 'abgelaufen',
  'unbedingt', 'dringend', 'gerne', 'vielleicht', 'eventuell', 'wieder', 'natürlich', 'halt', 'also', 'genug',
  'noch', 'bitte', 'auch', 'außerdem', 'ausserdem', 'dann', 'zusätzlich', 'mal', 'einfach', 'eingefroren', 'gekauft', 'neu',
  'nachkaufen', 'besorgen', 'kaufen', 'kauf', 'schreib', 'schreibe', 'setz', 'setze', 'notier', 'notiere', 'füg', 'füge', 'hinzu', 'hinzufügen',
  'dazu', 'entferne', 'entfernen', 'lösche', 'löschen', 'streiche', 'streichen', 'nimm', 'raus', 'heraus', 'vorhanden', 'übrig', 'okay', 'ok', 'so',
  'der', 'die', 'das', 'den', 'dem', 'des', 'meine', 'unsere', 'unser', 'mein', 'etwas', 'bisschen', 'ein bisschen', 'ca', 'circa', 'ungefähr', 'etwa', 'rund',
  'liegen', 'liegt', 'ist', 'sind', 'haben', 'hätten', 'brauchen', 'brauche',
];
const FUELL_RE = FUELL_PHRASEN.map((p) => wort(p));

function fuellRaus(text) {
  let t = ' ' + text + ' ';
  for (let r = 0; r < 2; r++) for (const re of FUELL_RE) t = t.replace(re, (m, vor) => vor + ' ');
  return t.replace(/\s+/g, ' ').trim();
}

// ---------- Ablaufdatum ----------

export function iso(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), t = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${t}`;
}
function plusTage(n, von = new Date()) {
  const d = new Date(von.getFullYear(), von.getMonth(), von.getDate());
  d.setDate(d.getDate() + n);
  return d;
}

function ablaufFinden(seg) {
  let datum = null;
  let t = seg;
  // „14.12.“ / „14.12.2026“ oder „am 14.12“ – aber nicht „1.5 kg“
  const m = t.match(/(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(\d{4}|\d{2}(?!\d)))?/) || t.match(/(?:am|bis|zum|mhd)\s+(\d{1,2})\.(\d{1,2})(?![\d.])()/i);
  if (m) {
    const heute = new Date();
    let jahr = m[3] ? +m[3] : heute.getFullYear();
    if (jahr < 100) jahr += 2000;
    const d = new Date(jahr, +m[2] - 1, +m[1]);
    if (!m[3] && d < plusTage(-30)) d.setFullYear(jahr + 1);
    if (!isNaN(d)) { datum = iso(d); t = t.replace(m[0], ' '); }
  }
  const rel = t.match(/(?:läuft|haltbar|ablauf\w*)?\s*(?:bis\s*)?(?:in\s+(\w+)\s+tag(?:en)?|übermorgen|morgen)(?:\s*ab)?/i);
  if (!datum && rel && /läuft|haltbar|ablauf|bis/i.test(t)) {
    let n = 0;
    if (rel[1]) n = zahl(rel[1]) || 0;
    else if (/übermorgen/i.test(rel[0])) n = 2;
    else n = 1;
    datum = iso(plusTage(n));
    t = t.replace(rel[0], ' ');
  }
  t = ersetze(t, 'läuft (am |bis )?ab|läuft|haltbar bis|haltbar|mindestens haltbar bis|mhd|ab');
  return { datum, rest: t };
}

// ---------- Lagerort im Satz ----------

function lagerortIm(text) {
  const t = text.toLowerCase();
  if (/gefrier|tiefkühl|eingefroren|tiefgefroren|truhe/.test(t)) return 'g';
  if (/vorratsschrank|speis|speisekammer|vorrat|küchenkasten|kasten|keller/.test(t)) return 'v';
  if (/kühlschrank/.test(t)) return 'k';
  return null;
}

// ---------- Einzelnen Eintrag zerlegen ----------

/** „ein halbes Kilo Erdäpfel“ → { qty: 0.5, unit: 'kg', name: 'Erdäpfel' } */
export function eintragZerlegen(text) {
  let t = String(text || '').replace(/(\d)\s*([a-zA-ZäöüÄÖÜß]+)/g, (m, d, u) => (EINHEIT_INDEX.has(u.toLowerCase()) ? `${d} ${u}` : m));
  const w = t.split(/\s+/).filter(Boolean);
  let i = 0, qty = null, unit = '';
  const lw = (j) => (w[j] || '').toLowerCase().replace(/[.:]$/, '');

  const z = zahl(lw(0));
  if (z != null) {
    const ersteIstArtikel = /^(ein|eine|einen|einem|einer|eines)$/.test(lw(0));
    const z2 = zahl(lw(1));
    if (ersteIstArtikel && z2 != null && z2 < 1) { qty = z2; i = 2; } // „ein halbes“, „ein viertel“
    else if (ersteIstArtikel && lw(1) === 'paar') { qty = 2; i = 2; }
    else if (z >= 1 && z2 != null && z2 < 1 && !ersteIstArtikel) { qty = z + z2; i = 2; } // „1 ½“
    else if (lw(1) === 'und' && /^halb/.test(lw(2))) { qty = z + 0.5; i = 3; } // „zwei und halb“
    else { qty = z; i = 1; }
    // „zweihundert fünfzig Gramm“
    const z3 = zahl(lw(i));
    if (z3 != null && z3 >= 1 && qty >= 100 && z3 < 100) { qty += z3; i++; }
  }
  // Einheit
  const u = EINHEIT_INDEX.get(lw(i));
  if (u && w.length > i + 1) { unit = u; i++; }
  else if (u && qty != null && w.length === i + 1 && u !== 'l' && u !== 'g') { unit = u; i++; }
  if (unit === 'cl') { unit = 'ml'; qty = qty != null ? qty * 10 : qty; }
  // „ein Kilo“ ohne Zahl davor
  if (qty == null && unit) qty = 1;
  // Verbindungswörter
  while (/^(von|vom|an|mit|à|a|x)$/.test(lw(i))) i++;
  let name = w.slice(i).join(' ').replace(/^[,.;:\-–\s]+|[,.;:\-–\s]+$/g, '');
  // „Paprika drei Stück“ – Menge am Ende
  if (qty == null) {
    const m = name.match(/^(.*?\S)\s+(\d+(?:[.,]\d+)?|\p{L}+)\s*(\p{L}+)?$/u);
    if (m) {
      const q2 = zahl(m[2]);
      const u2 = m[3] ? EINHEIT_INDEX.get(m[3].toLowerCase()) : '';
      if (q2 != null && (m[3] == null || u2)) { qty = q2; unit = u2 || ''; name = m[1]; }
    }
  }
  if (unit === 'Stk') unit = '';
  return { qty, unit, name: gross(name) };
}

// ---------- Mehrere Einträge in einem Satz ----------

function zerteilen(text) {
  return String(text || '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\n+/g, ',')
    .split(/[,;]|(?:\.\s)|(?:\.$)|\s+und\s+|\s+sowie\s+|\s+plus\s+|\s+außerdem\s+|\s+ausserdem\s+|\s+&\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------- Aufzählungen ohne Beistrich (Diktat) trennen ----------

const BEIWORT = /^((bio|tk|coca)|(rot|gelb|grün|weiß|schwarz|braun|neu|klein|groß|frisch|reif|haltbar|gemischt|gerieben|passiert|getrocknet)(e|er|es|en)?|\p{L}+(isch|ig|lich)(e|er|es|en))$/iu;
const VERBINDUNG = /^(von|vom|an|mit|ohne|aus|in|im|für|zum|zur|à|a|x)$/i;

/** „Klopapier Küchenrolle 6 Äpfel“ → ['Klopapier', 'Küchenrolle', '6 Äpfel'] */
function aufzaehlungTrennen(text, memory = {}) {
  const w = text.replace(/(\d)\s*([a-zA-ZäöüÄÖÜß]+)/g, (m, d, u) => (EINHEIT_INDEX.has(u.toLowerCase()) ? `${d} ${u}` : m))
    .split(/\s+/).filter(Boolean);
  const istZahl = (s) => s != null && zahl(s) != null;
  const istEinheit = (s) => s != null && EINHEIT_INDEX.has(s.toLowerCase());
  const bekannt = (s) => {
    if (BEIWORT.test(s)) return false;
    // klein geschrieben nur bei Treffer im Wörterbuch, sonst ist es eher ein Eigenschaftswort
    if (s[0] === s[0].toLowerCase()) return varianten(norm(s)).some((v) => INDEX.has(v));
    return nachschlagen(s, memory).bekannt;
  };
  const beiwort = (s) => !bekannt(s) && (BEIWORT.test(s) || s[0] === s[0].toLowerCase());

  const teile = [];
  let akt = [], hatName = false;
  const neu = () => { if (akt.length) teile.push(akt.join(' ')); akt = []; hatName = false; };

  for (let i = 0; i < w.length; i++) {
    // Namen aus mehreren Wörtern („gelbe Rüben“, „Crème fraîche“) zusammenlassen
    let n = Math.min(4, w.length - i);
    while (n > 1 && !INDEX.has(norm(w.slice(i, i + n).join(' ')))) n--;
    if (n > 1) {
      if (hatName) neu();
      akt.push(...w.slice(i, i + n)); hatName = true; i += n - 1;
      continue;
    }
    const s = w[i];
    if (istZahl(s) || istEinheit(s)) {
      // Menge am Schluss („Paprika drei Stück“) gehört noch dazu, sonst beginnt etwas Neues
      if (hatName && !w.slice(i).every((x) => istZahl(x) || istEinheit(x))) neu();
    } else if (VERBINDUNG.test(s)) {
      hatName = false;
    } else if (beiwort(s)) {
      if (hatName && w.slice(i + 1).some((x) => !beiwort(x))) neu();
    } else {
      if (hatName) neu();
      hatName = true;
    }
    akt.push(s);
  }
  neu();
  return teile;
}

/**
 * Lebensmittel aus freiem Text: „Ich habe noch drei Paprika, zwei Zucchini, Feta, Eier und einen Becher Sauerrahm.“
 * → [{ qty, unit, name, key, cat, storage, expires }]
 */
export function lebensmittelErkennen(text, memory = {}) {
  const segmente = zerteilen(text);
  const alleOrte = new Set(segmente.map(lagerortIm).filter(Boolean));
  const einzigerOrt = alleOrte.size === 1 ? [...alleOrte][0] : null;
  let zuletzt = null;
  const items = [];
  for (const seg of segmente) {
    const ort = lagerortIm(seg);
    if (ort) zuletzt = ort;
    const { datum, rest } = ablaufFinden(seg);
    // „2x Paprika“, „2 x Paprika“ → „2 Paprika“
    const sauber = fuellRaus(rest).replace(/(\d)\s*[x×](?=\s)/gi, '$1');
    if (!sauber) continue;
    for (const teil of aufzaehlungTrennen(sauber, memory)) {
      const e = eintragZerlegen(teil);
      if (!e.name || e.name.length < 2) continue;
      if (/^(ich|wir|es|und|oder|mit|für|zum|zur)$/i.test(e.name)) continue;
      const info = nachschlagen(e.name, memory);
      items.push({
        qty: e.qty, unit: e.unit, name: e.name, key: info.key, cat: info.cat,
        storage: ort || einzigerOrt || zuletzt || info.storage, expires: datum, bekannt: info.bekannt,
      });
    }
  }
  return items;
}

// ---------- Absicht erkennen ----------

export const ZIELE = {
  vorrat: { name: 'In den Vorrat', icon: '🥕' },
  einkauf: { name: 'Auf die Einkaufsliste', icon: '🧺' },
  entfernen: { name: 'Aus dem Vorrat nehmen', icon: '➖' },
  plan: { name: 'In den Wochenplan', icon: '🗓️' },
  rezept: { name: 'Neues Rezept', icon: '📖' },
};

const TAGE = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag'];
const TAG_RE = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s?|heute|morgen|übermorgen';
const MAHL_RE = 'frühstück|frühstücken|jause|jausen|jausnen|mittag|mittags|mittagessen|abend|abends|abendessen|nachtmahl|abendbrot';

export function absichtErkennen(text, standard = null) {
  const t = String(text || '').toLowerCase();
  if (hat(t, 'rezept|zutaten|zubereitung|man nehme|man braucht|backrohr|vorheizen|anbraten|köcheln|umrühren|unterrühren|abschmecken')) return 'rezept';
  if (hat(t, '(ist|sind) (aus|leer|weg|alle|aufgebraucht|verbraucht|abgelaufen|schlecht)|aufgebraucht|verbraucht|ausgegangen|nicht mehr da|haben (wir )?kein\\w*|entfern\\w*|lösch\\w*|streich\\w*|gegessen|weggeworfen|nimm|raus')) return 'entfernen';
  if (hat(t, 'einkaufsliste|einkaufszettel|liste|kaufen|kauf|besorgen|brauch\\w*|bräucht\\w*|fehlt|fehlen|nachkaufen')) return 'einkauf';
  if (hat(t, TAG_RE) && hat(t, MAHL_RE + '|essen|gibt es|kochen|machen wir|wochenplan')) return 'plan';
  if (hat(t, 'wochenplan') || (hat(t, MAHL_RE) && hat(t, TAG_RE))) return 'plan';
  if (hat(t, 'habe noch|hab noch|haben noch|im kühlschrank|im gefrierschrank|im tiefkühler|vorrat|vorratsschrank|eingefroren|gekauft|da sind|gibt es noch|ist noch|sind noch|übrig')) return 'vorrat';
  if (t.length > 220 && hat(t, 'dann|danach|anschließend')) return 'rezept';
  return standard;
}

// ---------- Wochenplan ----------

export const MAHLZEITEN = [
  { id: 'fruehstueck', name: 'Frühstück', icon: '🥐' },
  { id: 'jause', name: 'Jause', icon: '🍎' },
  { id: 'mittag', name: 'Mittagessen', icon: '🍲' },
  { id: 'abend', name: 'Abendessen', icon: '🌙' },
];

function mahlzeitVon(w) {
  w = w.toLowerCase();
  if (/^frühstück/.test(w)) return 'fruehstueck';
  if (/^jaus/.test(w)) return 'jause';
  if (/^mittag/.test(w)) return 'mittag';
  if (/^(abend|nachtmahl)/.test(w)) return 'abend';
  return null;
}

/**
 * Titel-Abgleich mit gespeicherten Rezepten (für Plan & Suche).
 * Liefert { recipe, score } oder null.
 */
export function rezeptFinden(titel, rezepte) {
  const q = norm(titel);
  if (!q) return null;
  const qw = q.split(' ').filter((x) => x.length > 2);
  let best = null;
  for (const r of rezepte) {
    const n = norm(r.title);
    let s = 0;
    if (n === q) s = 1;
    else if (n.includes(q) || q.includes(n)) s = 0.85;
    else {
      const nw = n.split(' ');
      const gleich = qw.filter((w) => nw.some((x) => x.startsWith(w.slice(0, Math.max(4, w.length - 2))) || w.startsWith(x.slice(0, Math.max(4, x.length - 2)))));
      s = qw.length ? (gleich.length / Math.max(qw.length, nw.length)) * 0.8 : 0;
    }
    if (!best || s > best.score) best = { recipe: r, score: s };
  }
  return best && best.score >= 0.4 ? best : null;
}

/**
 * „Montag Mittag Lasagne und am Dienstag abends Gemüsecurry“
 * → [{ date, meal, title, recipeId, persons }]
 * wocheStart: Date (Montag der angezeigten Woche)
 */
export function planErkennen(text, rezepte, wocheStart, standardPersonen = 4) {
  const roh = String(text || '').replace(/[.,;!?]/g, ' , ').split(/\s+/).filter(Boolean);
  const eintraege = [];
  let tag = null, mahl = null, gericht = [], personen = null;
  const heute = new Date();
  const push = () => {
    const titel = fuellPlan(gericht.join(' '));
    if (titel) {
      const f = rezeptFinden(titel, rezepte);
      eintraege.push({
        date: tag, meal: mahl || 'mittag', title: f ? f.recipe.title : gross(titel),
        recipeId: f ? f.recipe.id : null, persons: personen || standardPersonen,
      });
    }
    gericht = []; personen = null;
  };
  for (let i = 0; i < roh.length; i++) {
    const w = roh[i].toLowerCase();
    const tagIdx = TAGE.findIndex((d) => w === d || w === d + 's');
    let neuerTag = null;
    if (tagIdx >= 0) neuerTag = iso(plusTage(tagIdx, wocheStart));
    else if (w === 'heute') neuerTag = iso(heute);
    else if (w === 'morgen' && !mahlzeitVon(roh[i - 1] || '')) neuerTag = iso(plusTage(1, heute));
    else if (w === 'übermorgen') neuerTag = iso(plusTage(2, heute));
    if (neuerTag) {
      if (gericht.length) push();
      tag = neuerTag; mahl = null;
      continue;
    }
    const m = mahlzeitVon(w);
    if (m && !/^(abendessen|mittagessen)$/.test(w) || (m && /^(abendessen|mittagessen)$/.test(w))) {
      if (gericht.length) push();
      mahl = m;
      continue;
    }
    if (w === 'für' && roh[i + 2] && /^(personen|portionen|leute)$/i.test(roh[i + 2])) {
      personen = zahl(roh[i + 1]) || null; i += 2; continue;
    }
    if (w === ',') { if (gericht.length && fuellPlan(gericht.join(' '))) push(); continue; }
    gericht.push(roh[i]);
  }
  if (gericht.length) push();
  return eintraege;
}

function fuellPlan(s) {
  let t = ' ' + s + ' ';
  t = ersetze(t, 'am|zum|zu|zur|beim|gibt es|gibt\'s|gibts|es gibt|essen wir|machen wir|kochen wir|koche ich|mache ich|wir essen|wir machen|wir kochen|es|gibt|essen|kochen|machen|planen|plane|bitte|und|dann|wochenplan|in den|im|in|eintragen|trag|ein|eine|einen|danach|wir|ich|soll|sollen|nächste woche|diese woche|woche|das|den|die|der');
  return t.replace(/\s+/g, ' ').trim();
}

// ---------- Rezepte ----------

// Kategorie (Art des Gerichts). Gespeichert wie die Eigenschaften in r.tags.
export const ARTEN = [
  { id: 'vorspeise', name: 'Vorspeise', icon: '🫒', titel: /vorspeise|carpaccio|bruschetta|antipasti/i },
  { id: 'suppe', name: 'Suppe', icon: '🥣', titel: /suppe/i },
  { id: 'salat', name: 'Salat', icon: '🥗', titel: /salat/i },
  { id: 'hauptspeise', name: 'Hauptspeise', icon: '🍽️', titel: /raclette|fondue|schnitzel|braten|gulasch|risotto|lasagne|spaghetti|curry|auflauf/i },
  { id: 'dessert', name: 'Dessert', icon: '🍮', titel: /dessert|tiramisu|panna cotta|mousse au|pudding|sorbet|crème brûlée/i },
  { id: 'kuchen', name: 'Kuchen', icon: '🍰', titel: /(?<!pfann|eier|erdäpfel|kartoffel|palat|leb|reibe)kuchen|gugelhupf|guglhupf/i },
  { id: 'torte', name: 'Torte', icon: '🎂', titel: /torte(?!l)/i },
  { id: 'kekse', name: 'Kekse', icon: '🍪', titel: /keks|plätzchen|busserl|cookie|lebkuchen|vanillekipferl|florentiner/i },
];
export const istArt = (id) => ARTEN.some((a) => a.id === id);

/** Kategorie nach dem Namen; sonst Hauptspeise, wenn es zu Mittag oder Abend passt. */
export function artVorschlag(r) {
  const nachName = ARTEN.filter((a) => a.titel.test(r.title || '')).map((a) => a.id);
  // „Kekskuchen“ ist ein Kuchen, „Schnitzelsalat“ ein Salat
  const klar = nachName.filter((id) => id !== 'hauptspeise' && !(id === 'kekse' && nachName.length > 1));
  if (klar.length) return klar.slice(0, 1);
  if (nachName.length || (r.meals || []).some((m) => m === 'mittag' || m === 'abend')) return ['hauptspeise'];
  return [];
}

/** „Vegetarisch“ und „Vegan“ gibt es nur bei Vorspeisen und Hauptspeisen. */
export const vegZaehlt = (ids) => ids.includes('vorspeise') || ids.includes('hauptspeise');
export const passendZurArt = (ids) => (vegZaehlt(ids) ? ids : ids.filter((id) => id !== 'vegetarisch' && id !== 'vegan'));

/** Eigenschaften samt Kategorie. Nur solange niemand selbst gewählt hat, wird die Kategorie abgeleitet. */
export function tagsVon(r) {
  const ids = new Set(r.tags || []);
  if (!r.einordnungFest && !ARTEN.some((a) => ids.has(a.id))) artVorschlag(r).forEach((id) => ids.add(id));
  const zeigen = passendZurArt([...ids]);
  return TAGS.filter((t) => zeigen.includes(t.id));
}

const ERSATZ = /vegan|vegetarisch|veggie|soja|tofu|seitan|pflanzlich|fleischlos/i;
const FLEISCH = /(?<!frucht|kokos|kürbis)fleisch(?!los|tomate|paradeiser)|speck(?!ig)|schinken|wurst|würst|salami|chorizo|prosciutto|pancetta|bacon|mortadella|selch|rind(?!e)|kalb|schwein|lamm(?!salat)|h[uü]hn(?!er[- ]?ei)|hendl|hähnchen|geflügel|pute|truthahn|\bente\b|entenbrust|\bgans|\bwild\b|wildfleisch|wildragout|hirsch|\breh\b|rehragout|kaninchen|faschiert|hackfleisch|leber(?!knödelfrei)|\bschnitzel|\bsteaks?\b|ripperl|kotelett|grammel|kebab|döner|cevap|ćevap|bolognese|carbonara|gelatine|(?<!butter|kokos)schmalz/i;
const FISCH = /fisch|lachs(?!schinken)|forelle|thun|garnele|shrimp|krabbe|scampi|muschel(?!nudel)|sardell|an[cs]h?ovi|sardine|karpfen|zander|kabeljau|dorsch|makrele|hering|calamari|krebs|meeresfrüchte|kaviar|worcester/i;
// Gibt es mit und ohne Fleisch: nie von selbst als vegetarisch bezeichnen
const UNKLAR = /raclette|fondue|burger|grill/i;

/** Fleisch / Fisch / vegetarisch / vegan aus Name und Zutaten – im Zweifel nicht vegetarisch. */
export function ernaehrung(title, zutaten, memory = {}) {
  const namen = [title || '', ...zutaten.map((z) => z.name || '')].filter((n) => n && !ERSATZ.test(n));
  const diets = zutaten.filter((z) => !ERSATZ.test(z.name || '')).map((z) => nachschlagen(z.name, memory).diet);
  const fleisch = diets.includes('F') || namen.some((n) => FLEISCH.test(n));
  const fisch = diets.includes('S') || namen.some((n) => FISCH.test(n));
  const vegetarisch = !fleisch && !fisch && zutaten.length > 0 && !(UNKLAR.test(title || '') && !ERSATZ.test(title || ''));
  const vegan = vegetarisch && !diets.includes('T') && !diets.includes('?');
  return { fleisch, fisch, vegetarisch, vegan };
}

export const TAGS = [
  ...ARTEN,
  { id: 'vegetarisch', name: 'Vegetarisch', icon: '🥦' },
  { id: 'fleisch', name: 'Fleisch', icon: '🍗' },
  { id: 'fisch', name: 'Fisch', icon: '🐟' },
  { id: 'vegan', name: 'Vegan', icon: '🌱' },
  { id: 'warm', name: 'Warm', icon: '🔥' },
  { id: 'kalt', name: 'Kalt', icon: '❄️' },
  { id: 'schnell', name: 'Schnell', icon: '⏱️' },
  { id: 'kinder', name: 'Kinderfreundlich', icon: '🧒' },
  { id: 'gesund', name: 'Gesund', icon: '💚' },
];

export function tagsVorschlagen(zutaten, schritteText = '', memory = {}, titel = '') {
  const e = ernaehrung(titel, zutaten, memory);
  const tags = new Set(Object.keys(e).filter((k) => e[k]));
  const s = schritteText.toLowerCase();
  if (/brat|koch|back|ofen|backrohr|dünst|gar|grill|röst|frittier|überbacken|köchel|erhitz|pfanne|topf|dämpf|schmor|wärm/.test(s)) tags.add('warm');
  else if (zutaten.length) tags.add('kalt');
  const minuten = [...s.matchAll(/(\d+)\s*(?:min|minuten)/g)].reduce((a, m) => a + +m[1], 0);
  const stunden = /stunde|std/.test(s);
  if (!stunden && ((minuten > 0 && minuten <= 30) || (minuten === 0 && zutaten.length <= 6 && s.length < 400))) tags.add('schnell');
  return [...tags];
}

/**
 * Freies Diktat → Rezept-Entwurf { title, servings, ingredients, steps, tags }
 */
export function rezeptErkennen(text, memory = {}, standardPersonen = 4) {
  let t = String(text || '').trim();
  const zeilen = t.split(/\n+/).map((z) => z.trim()).filter(Boolean);
  let titel = '';
  const tm = t.match(/rezept\s+(?:für|heißt|namens|von)\s+(?:ein(?:e|en)?\s+)?([^.,:\n]{2,60}?)(?=[.,:\n]|\s+für\s+\S+\s+(?:personen|portionen)|\s+zutaten|$)/i);
  if (tm) titel = tm[1];
  else if (zeilen.length > 1 && zeilen[0].length <= 60 && !/\d/.test(zeilen[0].slice(0, 2))) titel = zeilen[0].replace(/:$/, '');
  else {
    const vor = t.split(/[.:\n]|\s+zutaten\b|\s+für\s+\S+\s+personen/i)[0];
    titel = vor.split(/\s+/).slice(0, 6).join(' ');
  }
  titel = gross(titel.replace(/^(das |ein |eine |mein |unser )?(rezept|gericht)\s*(für|heißt|:)?\s*/i, '').trim());

  let portionen = standardPersonen;
  const pm = t.match(/für\s+(\d+|\p{L}+)\s+(?:personen|portionen|leute|esser)/iu);
  if (pm && zahl(pm[1])) portionen = zahl(pm[1]);

  let zutatenText = '', schritteText = '';
  const zIdx = t.search(/zutaten\s*:?/i);
  const sIdx = t.search(/(zubereitung|so geht['’]?s|anleitung|und so geht|so wird['’]?s gemacht|vorgehen)\s*:?/i);
  if (zIdx >= 0) {
    const start = zIdx + t.slice(zIdx).match(/zutaten\s*:?/i)[0].length;
    if (sIdx > zIdx) {
      zutatenText = t.slice(start, sIdx);
      schritteText = t.slice(sIdx).replace(/^(zubereitung|so geht['’]?s|anleitung|und so geht|so wird['’]?s gemacht|vorgehen)\s*:?/i, '');
    } else {
      // Zutaten bis zum ersten Satz mit Tätigkeitswort
      const rest = t.slice(start);
      const saetze = rest.split(/(?:\.\s+|\n+)/);
      const zi = [], si = [];
      let inSchritten = false;
      for (const s of saetze) {
        if (!inSchritten && istSchritt(s)) inSchritten = true;
        (inSchritten ? si : zi).push(s);
      }
      zutatenText = zi.join(', ');
      schritteText = si.join('. ');
    }
  } else {
    const saetze = t.split(/(?:[.!?]\s+|\n+)/).filter(Boolean);
    const zi = [], si = [];
    saetze.forEach((s, i) => {
      if (i === 0 && titel && s.trim().toLowerCase().startsWith(titel.toLowerCase()) && s.length < titel.length + 30) return;
      if (/^(man braucht|du brauchst|wir brauchen|ich brauche|ich nehme|dafür braucht|dafür brauchen|benötigt|man nehme)/i.test(s.trim()) || (!istSchritt(s) && (s.match(/\d/g) || []).length >= 2)) zi.push(s);
      else si.push(s);
    });
    zutatenText = zi.join(', ');
    schritteText = si.join('. ');
  }
  zutatenText = zutatenText.replace(/(man braucht|du brauchst|wir brauchen|ich brauche|ich nehme|dafür braucht man|dafür brauchen wir|dafür braucht|benötigt werden|man nehme)\s*:?/gi, ' ');
  zutatenText = zutatenText.replace(/für\s+(\d+|\p{L}+)\s+(personen|portionen|leute)/giu, ' ');

  const zutaten = zerteilen(zutatenText)
    .map((s) => eintragZerlegen(fuellRaus(s)))
    .filter((z) => z.name && z.name.length > 1)
    .map((z) => ({ qty: z.qty, unit: z.unit, name: z.name }));

  const schritte = schritteText
    .split(/\n+|[.!?]\s+|[.!?]$|\s*(?:,\s*)?(?:und\s+)?\b(?:dann|danach|anschließend|zum schluss|zuletzt|als nächstes|zuerst|im anschluss)\b\s*/i)
    .map((s) => (s || '').replace(/^[\s,;:\-–]+|[\s,;:\-–]+$/g, ''))
    .filter((s) => s && s.length > 3)
    .map((s) => gross(s) + (/[.!?]$/.test(s) ? '' : '.'));

  return {
    title: titel || 'Neues Rezept',
    servings: portionen,
    ingredients: zutaten,
    steps: schritte,
    tags: tagsVorschlagen(zutaten, schritteText, memory, titel),
    meals: [],
  };
}

function istSchritt(s) {
  return /\b(brat\w*|koch\w*|schneid\w*|würfel\w*|rühr\w*|back\w*|gib|geben|mischen|misch\w*|vermeng\w*|schäl\w*|hack\w*|dünst\w*|heiz\w*|servier\w*|abschmeck\w*|würz\w*|leg\w*|stell\w*|lass\w*|füll\w*|streu\w*|verrühr\w*|aufkoch\w*|köchel\w*|abgieß\w*|wasch\w*|zerdrück\w*|reib\w*|schlag\w*|unterheb\w*|anricht\w*|vorheiz\w*)\b/i.test(s);
}

// ---------- Hilfen für andere Module ----------

export function kategorieName(id) {
  return (KATEGORIEN[id] || KATEGORIEN.sonst).name;
}
export { TAGE, plusTage };
