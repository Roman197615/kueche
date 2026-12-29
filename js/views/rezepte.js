// Rezeptsammlung: Suche, Filter, Karten
import { state, stapel } from '../store.js';
import { TAGS, ARTEN, MAHLZEITEN, tagsVon } from '../parser.js';
import { norm } from '../data/lebensmittel.js';
import { esc, ansicht, fotoHtml, fotosLaden, emojiFuer, toast, zeichnen, sheetOeffnen, sheetZu, sheetKopf, sheetInhalt } from '../ui.js';
import { entwurfLeeren, entwurfSetzen } from './rezept-form.js';
import { spracheOeffnen } from './eingabe.js';
import { kiBereit, kiIdeen } from '../ai.js';
import { BEISPIELREZEPTE } from '../data/beispielrezepte.js';
import { fotoImportOeffnen, linkImportOeffnen } from './import.js';
import { rezeptbuchOeffnen } from './rezeptbuch.js';
import { einordnenOeffnen, einordnenHinweis } from './einordnen.js';

export function rezeptPasst(r, filter, suche) {
  const ids = tagsVon(r).map((t) => t.id);
  // Kategorien untereinander: eine davon reicht (Kuchen oder Torte)
  const arten = ARTEN.filter((a) => filter.has(a.id));
  if (arten.length && !arten.some((a) => ids.includes(a.id))) return false;
  for (const f of filter) {
    if (ARTEN.some((a) => a.id === f)) continue;
    if (MAHLZEITEN.some((m) => m.id === f)) { if (!(r.meals || []).includes(f)) return false; }
    else if (!ids.includes(f)) return false;
  }
  if (suche) {
    const q = norm(suche);
    const heu = norm([r.title, ...(r.ingredients || []).map((z) => z.name), r.notes || ''].join(' '));
    if (!q.split(' ').every((w) => heu.includes(w))) return false;
  }
  return true;
}

function karte(r) {
  const tags = tagsVon(r).slice(0, 2);
  return `<a class="rcard" href="#/rezept/${esc(r.id)}">
    <div class="ph">${fotoHtml(r.photoId, emojiFuer(r))}</div>
    <div class="body"><div class="name">${esc(r.title)}</div>
    <div class="meta">${tags.map((t) => t.icon + ' ' + t.name).join(' · ') || `${(r.ingredients || []).length} Zutaten`}</div></div>
  </a>`;
}

function liste() {
  const treffer = state.recipes
    .filter((r) => rezeptPasst(r, ansicht.filter, ansicht.suche))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  if (!state.recipes.length) {
    return `<div class="card empty"><span class="big">📖</span>Noch keine Rezepte.<br>Sprich dein erstes Rezept ein oder lade ein paar Beispiele.
      <div class="stack" style="margin-top:14px">
        <button class="btn block" data-act="diktieren">🎙️ Rezept einsprechen</button>
        <button class="btn beige block" data-act="beispiele">Beispielrezepte laden</button>
      </div></div>`;
  }
  if (!treffer.length) return `<div class="empty"><span class="big">🔍</span>Nichts gefunden.<br><button class="link-btn" data-act="filter-weg">Filter zurücksetzen</button></div>`;
  return `<p class="small muted" style="margin:0 4px 10px">${treffer.length} ${treffer.length === 1 ? 'Rezept' : 'Rezepte'}</p><div class="recipe-grid">${treffer.map(karte).join('')}</div>`;
}

function render() {
  const f = ansicht.filter;
  return `
    <div class="head">
      <div><h1>Rezepte</h1><div class="sub">Eure Sammlung</div></div>
      <div class="head-actions"><button class="icon-btn salbei" data-act="neu" aria-label="Neues Rezept">＋</button></div>
    </div>
    <div class="search"><input class="input" type="search" placeholder="Suchen – Name oder Zutat" value="${esc(ansicht.suche)}" data-input="suche"></div>
    <div class="chips wrap">${ARTEN.map((a) => `<button class="chip ${f.has(a.id) ? 'on' : ''}" data-act="filter" data-id="${a.id}">${a.icon} ${a.name}</button>`).join('')}</div>
    <div class="chips">
      ${TAGS.filter((t) => !ARTEN.includes(t)).map((t) => `<button class="chip ${f.has(t.id) ? 'on' : ''}" data-act="filter" data-id="${t.id}">${t.icon} ${t.name}</button>`).join('')}
      ${MAHLZEITEN.map((m) => `<button class="chip ${f.has(m.id) ? 'on' : ''}" data-act="filter" data-id="${m.id}">${m.icon} ${m.name}</button>`).join('')}
    </div>
    <div class="btn-row" style="margin-bottom:14px">
      <button class="btn soft small" data-act="diktieren">🎙️ Einsprechen</button>
      <button class="btn soft small" data-act="neu">✎ Eintippen</button>
      ${kiBereit() ? '<button class="btn soft small" data-act="ideen">✨ Ideen</button>' : ''}
    </div>
    <div class="btn-row" style="margin-bottom:14px">
      <button class="btn soft small" data-act="aus-foto">📷 Aus Foto</button>
      <button class="btn soft small" data-act="aus-link">🔗 Aus Link</button>
      ${state.recipes.length ? '<button class="btn soft small" data-act="rezeptbuch">📕 Buch/PDF</button>' : ''}
    </div>
    ${einordnenHinweis()}
    <div id="rliste">${liste()}</div>`;
}

export function beispieleLaden() {
  const vorhanden = new Set(state.recipes.map((r) => norm(r.title)));
  const neu = BEISPIELREZEPTE.filter((r) => !vorhanden.has(norm(r.title)));
  stapel({ save: neu.map((r) => ['recipes', { ...r }]) });
  toast(neu.length ? `${neu.length} Beispielrezepte geladen` : 'Die Beispiele sind schon da');
}

// ---------- KI-Ideen ----------
let ideen = [];
export async function ideenOeffnen() {
  ideen = [];
  sheetOeffnen(`${sheetKopf('✨ Neue Ideen')}<div class="loading" style="padding:30px 0"><div class="spinner"></div><p>Ich schaue in euren Vorrat …</p></div>`, ideenAktionen);
  try {
    ideen = await kiIdeen({ standardPersonen: state.settings.persons });
    sheetInhalt(ideenHtml());
  } catch (e) {
    sheetInhalt(`${sheetKopf('✨ Neue Ideen')}<div class="notice">${esc(e.message || 'Die KI ist gerade nicht erreichbar.')}</div>`);
  }
}
function ideenHtml() {
  if (!ideen.length) return `${sheetKopf('✨ Neue Ideen')}<div class="empty">Keine Ideen bekommen – später nochmal probieren.</div>`;
  return `${sheetKopf('✨ Neue Ideen')}
    <p class="small muted" style="margin:-6px 0 12px">Vorschläge der KI aus eurem Vorrat. Gefällt dir eins, übernimm es in die Sammlung.</p>
    ${ideen.map((r, i) => `<div class="card">
      <h3>${esc(r.title)}</h3>
      <p class="small muted" style="margin:4px 0 8px">${r.ingredients.map((z) => esc(z.name)).join(', ')}</p>
      <details><summary class="small" style="cursor:pointer;color:var(--salbei-dunkel);font-weight:600">Zubereitung ansehen</summary>
        <ol class="steps" style="margin-top:10px">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>
      <button class="btn soft small block" style="margin-top:10px" data-act="idee-nehmen" data-i="${i}">In meine Rezepte übernehmen</button>
    </div>`).join('')}`;
}
const ideenAktionen = {
  'idee-nehmen': (el) => {
    const r = ideen[+el.dataset.i];
    entwurfSetzen(r);
    sheetZu();
    location.hash = '#/rezept-neu';
  },
};

const aktionen = {
  suche: (el) => { ansicht.suche = el.value; const l = document.getElementById('rliste'); l.innerHTML = liste(); fotosLaden(l); },
  filter: (el) => { const id = el.dataset.id; if (ansicht.filter.has(id)) ansicht.filter.delete(id); else ansicht.filter.add(id); zeichnen(); },
  'filter-weg': () => { ansicht.filter.clear(); ansicht.suche = ''; zeichnen(); },
  neu: () => { entwurfLeeren(); location.hash = '#/rezept-neu'; },
  diktieren: () => spracheOeffnen('rezept'),
  beispiele: () => beispieleLaden(),
  ideen: () => ideenOeffnen(),
  'aus-foto': () => fotoImportOeffnen(),
  'aus-link': () => linkImportOeffnen(),
  rezeptbuch: () => rezeptbuchOeffnen(),
  einordnen: () => einordnenOeffnen(),
};

export default { render, aktionen };
