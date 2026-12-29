// Unsere Küche – Hauptprogramm: Seitenwechsel, Klicks, Neuzeichnen.
import * as store from './store.js';
import { state } from './store.js';
import { ansicht, setZeichnen, sheetZu, sheetAktion, sheetOffen, toast, fotosLaden, esc } from './ui.js';
import { spracheOeffnen } from './views/eingabe.js';
import start from './views/start.js';
import rezepte from './views/rezepte.js';
import rezept from './views/rezept.js';
import rezeptForm from './views/rezept-form.js';
import woche from './views/woche.js';
import einkauf from './views/einkauf.js';
import vorrat from './views/vorrat.js';
import einstellungen from './views/einstellungen.js';
import login from './views/login.js';

const SEITEN = { start, rezepte, rezept, 'rezept-neu': rezeptForm, 'rezept-bearbeiten': rezeptForm, woche, einkauf, vorrat, einstellungen, login };
const TABS = { start: 'start', rezepte: 'rezepte', rezept: 'rezepte', 'rezept-neu': 'rezepte', 'rezept-bearbeiten': 'rezepte', woche: 'woche', einkauf: 'einkauf', vorrat: 'vorrat', einstellungen: 'start' };

const viewEl = document.getElementById('view');
let aktuell = { name: null, params: [] };
let wartet = false;

function route() {
  const h = location.hash.replace(/^#\/?/, '') || 'start';
  const [name, ...params] = h.split('/').map(decodeURIComponent);
  return { name: SEITEN[name] ? name : 'start', params };
}

function zeichnen(neueSeite = false) {
  if (!state.ready) return;
  let { name, params } = route();
  if (state.needsLogin) name = 'login';
  const seite = SEITEN[name];
  // Während getippt wird nicht neu zeichnen (sonst springt der Cursor weg)
  const fokus = document.activeElement;
  if (!neueSeite && name === aktuell.name && fokus && viewEl.contains(fokus) && /INPUT|TEXTAREA|SELECT/.test(fokus.tagName)) {
    wartet = true;
    return;
  }
  if (!neueSeite && seite.statisch && name === aktuell.name) return;
  const y = window.scrollY;
  const gleich = name === aktuell.name && params.join('/') === aktuell.params.join('/');
  aktuell = { name, params };
  ansicht.route = name;
  viewEl.innerHTML = seite.render(...params);
  seite.nachher?.(viewEl, ...params);
  fotosLaden(viewEl);
  if (gleich && !neueSeite) window.scrollTo(0, y); else window.scrollTo(0, 0);
  const tab = TABS[name];
  document.querySelectorAll('#tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  document.getElementById('tabbar').hidden = name === 'login';
  document.getElementById('fab-mic').hidden = name === 'login' || name === 'einstellungen' || name === 'rezept-neu' || name === 'rezept-bearbeiten';
}

let geplant = false;
function bald() {
  if (geplant) return;
  geplant = true;
  requestAnimationFrame(() => { geplant = false; zeichnen(false); });
}
setZeichnen(bald);

// ---------- Klicks & Eingaben (ein Zuhörer für alles) ----------
function aktionFinden(name) {
  const seite = SEITEN[aktuell.name];
  return seite?.aktionen?.[name] || GLOBAL[name];
}

const GLOBAL = {
  voice: () => spracheOeffnen(),
  'sheet-zu': () => sheetZu(),
  'neu-laden': () => location.reload(),
  gehe: (el) => { location.hash = el.dataset.to; },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const name = el.dataset.act;
  const imSheet = el.closest('#sheet');
  const fn = (imSheet && sheetAktion(name)) || aktionFinden(name) || (imSheet ? null : sheetAktion(name));
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
for (const typ of ['input', 'change']) {
  document.addEventListener(typ, (ev) => {
    const el = ev.target.closest(`[data-${typ}]`);
    if (!el) return;
    const name = el.dataset[typ];
    const fn = (el.closest('#sheet') && sheetAktion(name)) || aktionFinden(name);
    if (fn) fn(el, ev);
  });
}
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  const el = ev.target.closest('[data-enter]');
  if (!el) return;
  const fn = (el.closest('#sheet') && sheetAktion(el.dataset.enter)) || aktionFinden(el.dataset.enter);
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (wartet && !(document.activeElement && viewEl.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) {
      wartet = false; zeichnen(false);
    }
  }, 50);
});
document.getElementById('sheet-backdrop').addEventListener('click', () => sheetZu());

window.addEventListener('hashchange', () => { if (sheetOffen()) sheetZu(); zeichnen(true); });
store.onChange(bald);
store.onError((t) => toast(t));

// ---------- Start ----------
(async () => {
  try {
    await store.start();
  } catch (e) {
    console.error(e);
    const netz = !navigator.onLine || /import|fetch|load|network/i.test(String(e.message || e));
    viewEl.innerHTML = `<div class="card"><h2 style="margin-bottom:8px">${netz ? '📶 Keine Verbindung' : 'Hoppla'}</h2>
      <p class="muted" style="margin-bottom:14px">${netz ? 'Die Küche konnte nicht geladen werden. Eure Daten sind sicher gespeichert – bitte mit Internet noch einmal versuchen.' : `Die App konnte nicht starten: ${esc(e.message || e)}`}</p>
      <button class="btn block" data-act="neu-laden">Noch einmal versuchen</button></div>`;
    document.getElementById('tabbar').hidden = true;
    document.getElementById('fab-mic').hidden = true;
    window.addEventListener('online', () => location.reload(), { once: true });
    return;
  }
  zeichnen(true);
})();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
