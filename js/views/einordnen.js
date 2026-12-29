// Alle Rezepte auf einmal einordnen: erst Vorschau, dann übernehmen. Geändert werden nur Kategorie und Fleisch/Fisch/vegetarisch/vegan.
import { state, stapel } from '../store.js';
import { TAGS, ARTEN, istArt, artVorschlag, ernaehrung, tagsVon, passendZurArt } from '../parser.js';
import { esc, toast, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf, sheetOffen } from '../ui.js';
import { kiBereit, kiEinordnen } from '../ai.js';

const ESSEN = ['fleisch', 'fisch', 'vegetarisch', 'vegan'];
let vorschlaege = [];
let hinweis = '';
let lauf = 0;

export function einordnenHinweis() {
  const offen = state.recipes.filter((r) => !r.einordnungFest).length;
  if (!state.recipes.length) return '';
  return `<button class="btn ${offen ? '' : 'beige'} small block" style="margin-bottom:14px" data-act="einordnen">🗂️ Rezepte einordnen${offen ? ` (${offen} offen)` : ''}</button>`;
}

const gleich = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const namen = (ids) => TAGS.filter((t) => ids.includes(t.id)).map((t) => `${t.icon} ${t.name}`).join(' · ') || '–';

function neueTags(r, ki) {
  const regel = ernaehrung(r.title, r.ingredients || [], state.settings.foodMemory || {});
  const alt = r.tags || [];
  let art;
  const e = { ...regel };
  if (ki) {
    art = istArt(ki.kategorie) ? [ki.kategorie] : [];
    // Fleisch/Fisch: es zählt, was KI ODER Zutatenliste findet
    e.fleisch = regel.fleisch || ki.fleisch === true;
    e.fisch = regel.fisch || ki.fisch === true;
    e.vegetarisch = !e.fleisch && !e.fisch && ki.vegetarisch === true;
    e.vegan = e.vegetarisch && ki.vegan === true;
  } else art = artVorschlag(r);
  if (!art.length) art = alt.filter(istArt);
  return passendZurArt([...art, ...ESSEN.filter((k) => e[k]), ...alt.filter((t) => !istArt(t) && !ESSEN.includes(t))]);
}

function html() {
  const zurueck = state.recipes.some((r) => r.einordnungVorher);
  const n = vorschlaege.filter((v) => v.an).length;
  return `${sheetKopf('🗂️ Rezepte einordnen')}
    ${hinweis ? `<div class="notice">${esc(hinweis)}</div>` : ''}
    ${vorschlaege.length ? `<p class="small muted" style="margin:-6px 0 10px">Antippen nimmt den Haken weg. Einzelnes könnt ihr danach im Rezept unter ✎ ändern.</p>
      ${vorschlaege.map((v, i) => `<div class="row check-row" data-act="wahl" data-i="${i}"><span class="check" style="${v.an ? 'background:var(--salbei)' : ''}">${v.an ? '✓' : ''}</span>
        <span class="grow"><span class="title">${esc(v.titel)}</span><br><span class="small">${esc(namen(v.neu))}</span><br><span class="small muted">bisher: ${esc(namen(v.alt))}${v.selbst ? ' (selbst gewählt)' : ''}</span></span></div>`).join('')}
      <button class="btn block" data-act="los" style="margin-top:14px" ${n ? '' : 'disabled'}>Übernehmen (${n})</button>`
    : '<div class="empty">Alles schon passend eingeordnet.</div>'}
    ${zurueck ? '<button class="btn beige block" data-act="zurueck" style="margin-top:10px">Letzte Einordnung zurücknehmen</button>' : ''}`;
}

const aktionen = {
  wahl: (el) => { const v = vorschlaege[+el.dataset.i]; v.an = !v.an; sheetInhalt(html()); },
  los: () => {
    const save = [];
    for (const r of state.recipes) {
      const v = vorschlaege.find((x) => x.id === r.id);
      if (!v) continue;
      // Ohne Haken: so lassen, wie es angezeigt wird, und nicht mehr nachfragen
      const tags = v.an ? v.neu : v.alt;
      save.push(['recipes', { ...r, tags, einordnungFest: true, einordnungVorher: v.an ? { tags: r.tags || [], fest: !!r.einordnungFest } : null }]);
    }
    const n = vorschlaege.filter((v) => v.an).length;
    stapel({ save });
    sheetZu();
    toast(`${n} Rezepte eingeordnet ✓`);
  },
  zurueck: () => {
    const save = state.recipes.filter((r) => r.einordnungVorher)
      .map((r) => ['recipes', { ...r, tags: r.einordnungVorher.tags, einordnungFest: r.einordnungVorher.fest, einordnungVorher: null }]);
    stapel({ save });
    sheetZu();
    toast('Zurückgenommen');
  },
};

export async function einordnenOeffnen() {
  const meins = ++lauf;
  let abgebrochen = false;
  vorschlaege = [];
  hinweis = '';
  sheetOeffnen(`${sheetKopf('🗂️ Rezepte einordnen')}<div class="loading" style="padding:30px 0"><div class="spinner"></div><p>Ich sehe mir eure Rezepte an …</p></div>`, aktionen, () => { abgebrochen = true; });
  const rezepte = [...state.recipes].sort((a, b) => a.title.localeCompare(b.title, 'de'));
  const ki = new Map();
  if (kiBereit()) {
    try {
      for (let ab = 0; ab < rezepte.length; ab += 40) {
        const teil = rezepte.slice(ab, ab + 40);
        for (const x of await kiEinordnen(teil)) if (teil[x.nr]) ki.set(teil[x.nr].id, x);
      }
    } catch (e) { hinweis = `${e.message || 'Die KI ist gerade nicht erreichbar.'} Die übrigen Vorschläge kommen ohne KI.`; }
  } else hinweis = 'Ohne KI-Schlüssel: Vorschläge nach Name und Zutaten.';
  if (abgebrochen || meins !== lauf || !sheetOffen()) return;
  for (const r of rezepte) {
    const alt = tagsVon(r).map((t) => t.id);
    const neu = neueTags(r, ki.get(r.id));
    // Selbst Gewähltes nur vorschlagen, nicht angehakt
    if (!gleich(alt, neu)) vorschlaege.push({ id: r.id, titel: r.title, alt, neu, an: !r.einordnungFest, selbst: !!r.einordnungFest });
    else if (!r.einordnungFest) vorschlaege.push({ id: r.id, titel: r.title, alt, neu, an: true });
  }
  sheetInhalt(html());
}
