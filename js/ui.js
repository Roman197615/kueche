// Kleine Helfer für Anzeige, Sheets, Meldungen und Datum.
import { foto } from './store.js';
import { iso, plusTage } from './parser.js';

// Gemeinsamer Anzeigezustand (bleibt beim Wechseln der Seiten erhalten)
export const ansicht = { wocheOffset: 0, vorratOrt: 'k', filter: new Set(), suche: '', route: 'start' };

// Neu zeichnen – wird von app.js gesetzt
export let zeichnen = () => {};
export function setZeichnen(f) { zeichnen = f; }

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Datum ----------
export const TAGNAMEN = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const TAGKURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function heute() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export function vonIso(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function wochenStart(d = heute(), offset = 0) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wt = (x.getDay() + 6) % 7; // Montag = 0
  x.setDate(x.getDate() - wt + offset * 7);
  return x;
}
export function wocheTage(start) { return Array.from({ length: 7 }, (_, i) => plusTage(i, start)); }
export function datumKurz(d) { return `${d.getDate()}. ${MONATE[d.getMonth()].slice(0, 3)}.`; }
export function datumLang(d) { return `${TAGNAMEN[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`; }
export function tageBis(isoStr) {
  if (!isoStr) return null;
  return Math.round((vonIso(isoStr) - heute()) / 86400000);
}
export function ablaufText(isoStr) {
  const n = tageBis(isoStr);
  if (n == null) return '';
  if (n < 0) return `<span class="exp over">abgelaufen</span>`;
  if (n === 0) return `<span class="exp soon">läuft heute ab</span>`;
  if (n === 1) return `<span class="exp soon">läuft morgen ab</span>`;
  if (n <= 3) return `<span class="exp soon">noch ${n} Tage</span>`;
  return `<span class="exp muted">bis ${datumKurz(vonIso(isoStr))}</span>`;
}
export { iso, plusTage };

// ---------- Toast ----------
let toastTimer;
export function toast(text, rueckgaengig) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(text)}</span>${rueckgaengig ? '<button type="button">Rückgängig</button>' : ''}`;
  el.hidden = false;
  if (rueckgaengig) el.querySelector('button').onclick = () => { el.hidden = true; rueckgaengig(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, rueckgaengig ? 5000 : 2600);
}

// ---------- Sheet ----------
let sheetAktionen = {};
let sheetBeimSchliessen = null;
export function sheetOeffnen(html, aktionen = {}, beimSchliessen = null) {
  const s = document.getElementById('sheet');
  const b = document.getElementById('sheet-backdrop');
  s.innerHTML = `<div class="grip"></div>${html}`;
  sheetAktionen = aktionen;
  sheetBeimSchliessen = beimSchliessen;
  s.hidden = false; b.hidden = false;
  document.body.style.overflow = 'hidden';
  s.scrollTop = 0;
  fotosLaden(s);
  return s;
}
export function sheetInhalt(html) {
  const s = document.getElementById('sheet');
  const top = s.scrollTop;
  s.innerHTML = `<div class="grip"></div>${html}`;
  s.scrollTop = top;
  fotosLaden(s);
  return s;
}
export function sheetZu() {
  const s = document.getElementById('sheet');
  if (s.hidden) return;
  s.hidden = true;
  document.getElementById('sheet-backdrop').hidden = true;
  document.body.style.overflow = '';
  s.innerHTML = '';
  sheetAktionen = {};
  const f = sheetBeimSchliessen; sheetBeimSchliessen = null;
  if (f) f();
}
export function sheetOffen() { return !document.getElementById('sheet').hidden; }
export function sheetAktion(name) { return sheetAktionen[name]; }

export function sheetKopf(titel) {
  return `<div class="sheet-head"><h2>${titel}</h2><button class="icon-btn" data-act="sheet-zu" aria-label="Schließen">✕</button></div>`;
}

/** Einfache Rückfrage mit zwei Knöpfen */
export function fragen(titel, text, jaText = 'Ja', gefahr = false) {
  return new Promise((res) => {
    let antwort = false;
    sheetOeffnen(`
      ${sheetKopf(esc(titel))}
      <p style="margin-bottom:18px">${esc(text)}</p>
      <div class="btn-row">
        <button class="btn beige" data-act="nein">Abbrechen</button>
        <button class="btn ${gefahr ? 'danger' : ''}" data-act="ja">${esc(jaText)}</button>
      </div>`, {
      ja: () => { antwort = true; sheetZu(); },
      nein: () => sheetZu(),
    }, () => res(antwort));
  });
}

// ---------- Fotos ----------
export function fotosLaden(root) {
  root.querySelectorAll('img[data-photo]').forEach(async (img) => {
    const id = img.dataset.photo;
    img.removeAttribute('data-photo');
    const d = await foto(id);
    if (d && /^data:image\//.test(d)) { img.src = d; img.hidden = false; img.parentElement?.classList.add('has-img'); }
  });
}
export function fotoHtml(photoId, emoji = '🍽️') {
  return photoId ? `<img data-photo="${esc(photoId)}" alt="" hidden><span class="fallback">${emoji}</span>` : emoji;
}

/** Bild verkleinern → JPEG-DataURL (~150 KB) */
export async function bildVerkleinern(file, max = 1000, grenze = 400000) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight;
    const f = Math.min(1, max / Math.max(w, h));
    w = Math.round(w * f); h = Math.round(h * f);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    let q = 0.75, data = c.toDataURL('image/jpeg', q);
    while (data.length > grenze && q > 0.35) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}

// Ein Rezept gilt entweder für Personen oder ergibt Stück (Torte, Kuchen …)
export function rezeptArt(r) {
  if (r?.art) return r.art;
  return /torte|(?<!pfann|eier|erdäpfel|palat)kuchen|guglhupf|kekse/i.test(r?.title || '') ? 'stueck' : 'portionen';
}
export function mengeFuer(r, n) { return rezeptArt(r) === 'stueck' ? `${esc(n)} Stück` : `${esc(n)} ${n === 1 ? 'Person' : 'Personen'}`; }
export function mengeKurz(r, n) { return rezeptArt(r) === 'stueck' ? `${esc(n)} Stk.` : `${esc(n)} P.`; }

export function emojiFuer(r) {
  const t = (r.title || '').toLowerCase();
  const tags = r.tags || [];
  const map = [
    [/nudel|pasta|spaghetti|lasagne|penne/, '🍝'], [/suppe|eintopf|gulasch/, '🍲'], [/curry/, '🍛'], [/salat/, '🥗'],
    [/pizza/, '🍕'], [/burger/, '🍔'], [/kuchen|torte|schmarrn|palatschinken|muffin|kekse/, '🍰'], [/brot|toast|sandwich|jause/, '🥪'],
    [/reis|risotto/, '🍚'], [/ei|omelett/, '🍳'], [/müsli|porridge|oats|haferflocken/, '🥣'], [/fisch|lachs|forelle/, '🐟'],
    [/huhn|hendl|hähnchen|schnitzel/, '🍗'], [/gemüse|ofen/, '🥕'], [/knödel|nockerl/, '🥟'], [/wrap|taco|burrito/, '🌯'],
  ];
  for (const [re, e] of map) if (re.test(t)) return e;
  if (tags.includes('fisch')) return '🐟';
  if (tags.includes('fleisch')) return '🍖';
  return '🍽️';
}
