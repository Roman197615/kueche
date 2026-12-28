// Rezept-Ansicht: Personen umrechnen, vorhanden/fehlt, einplanen, fehlende einkaufen
import { state } from '../store.js';
import { TAGS, MAHLZEITEN, mengeText, nachschlagen } from '../parser.js';
import { skalieren } from '../shopping.js';
import { istBasis } from '../suggest.js';
import { esc, fotoHtml, emojiFuer, zeichnen, toast, rezeptArt, mengeFuer, mengeKurz } from '../ui.js';
import { einkaufHinzufuegen, ausVorratNehmen } from './eingabe.js';
import { einplanenOeffnen } from './woche.js';
import { entwurfLeeren } from './rezept-form.js';
import { rezeptPdf } from './rezeptbuch.js';

const personenJe = new Map(); // gewählte Anzahl je Rezept (nur Anzeige)

// Ohne Umschalten zeigt die Ansicht die Mengen genau so, wie sie im Rezept stehen
const gezeigt = (id, r) => personenJe.get(id) || r?.servings || 4;

function vorratKeys() {
  return new Set(state.pantry.map((p) => p.key || nachschlagen(p.name).key));
}

function render(id) {
  const r = state.recipes.find((x) => x.id === id);
  if (!r) return `<a class="back" href="#/rezepte">‹ Rezepte</a><div class="card empty"><span class="big">🤷</span>Dieses Rezept gibt es nicht mehr.</div>`;
  const pers = gezeigt(id, r);
  const zut = skalieren(r.ingredients || [], r.servings || 4, pers);
  const da = vorratKeys();
  const mem = state.settings.foodMemory;
  const fehlt = zut.filter((z) => { const k = nachschlagen(z.name, mem).key; return !da.has(k) && !istBasis(k); });
  const tags = (r.tags || []).map((t) => TAGS.find((x) => x.id === t)).filter(Boolean);
  const mahl = (r.meals || []).map((m) => MAHLZEITEN.find((x) => x.id === m)).filter(Boolean);
  return `
    <a class="back" href="#/rezepte">‹ Rezepte</a>
    <div class="hero">${fotoHtml(r.photoId, emojiFuer(r))}</div>
    <div class="head">
      <div><h1>${esc(r.title)}</h1>
        <div style="margin-top:6px">${tags.map((t) => `<span class="tag">${t.icon} ${t.name}</span>`).join('')}${mahl.map((m) => `<span class="tag beige">${m.icon} ${m.name}</span>`).join('')}</div>
      </div>
      <div class="head-actions"><button class="icon-btn" data-act="bearbeiten" aria-label="Bearbeiten">✎</button></div>
    </div>

    <div class="btn-row" style="margin-bottom:14px">
      <button class="btn" data-act="einplanen">🗓️ Einplanen</button>
      ${fehlt.length ? `<button class="btn soft" data-act="fehlende">🧺 ${fehlt.length} fehlen</button>` : '<button class="btn soft" disabled>✓ Alles da</button>'}
    </div>

    <div class="card">
      <div class="card-title"><h2>Zutaten</h2>
        <span class="stepper"><button data-act="pers" data-d="-1" aria-label="Weniger">−</button><span class="val">${mengeKurz(r, pers)}</span><button data-act="pers" data-d="1" aria-label="Mehr">＋</button></span>
      </div>
      ${zut.length ? `<ul class="list">${zut.map((z) => {
        const k = nachschlagen(z.name, mem).key;
        const hat = da.has(k);
        return `<li class="row" style="min-height:48px"><span class="${hat ? 'ing-have' : istBasis(k) ? 'muted' : 'ing-miss'}" style="width:20px">${hat ? '✓' : istBasis(k) ? '·' : '○'}</span>
          <span class="grow">${esc(z.name)}</span><span class="qty">${esc(mengeText(z.qty, z.unit))}</span></li>`;
      }).join('')}</ul>
      <p class="small muted" style="margin-top:8px">✓ zu Hause · ○ fehlt · Mengen für ${mengeFuer(r, pers)} (Rezept: ${mengeFuer(r, r.servings || 4)})</p>` : '<p class="muted">Keine Zutaten eingetragen.</p>'}
    </div>

    <div class="card">
      <h2 style="margin-bottom:12px">Zubereitung</h2>
      ${(r.steps || []).length ? `<ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="muted">Keine Schritte eingetragen.</p>'}
    </div>

    ${r.notes ? `<div class="card beige"><h3 style="margin-bottom:6px">Notizen</h3><p style="white-space:pre-wrap">${esc(r.notes)}</p></div>` : ''}

    ${(r.originale || []).length ? `<div class="card"><h2 style="margin-bottom:12px">Original-Rezept</h2>
      ${r.originale.map((f) => `<div class="original">${fotoHtml(f, '📄')}</div>`).join('')}</div>` : ''}

    <button class="btn ghost block" data-act="gekocht">🍽️ Gekocht – Zutaten aus dem Vorrat nehmen</button>
    <button class="btn beige block" data-act="pdf" style="margin-top:10px">🖨️ Drucken / PDF</button>
  `;
}

const aktionen = {
  pers: (el) => {
    const id = location.hash.split('/')[2];
    const r = state.recipes.find((x) => x.id === id);
    const jetzt = gezeigt(id, r);
    personenJe.set(id, Math.max(1, Math.min(30, jetzt + +el.dataset.d)));
    zeichnen();
  },
  pdf: () => { const r = state.recipes.find((x) => x.id === location.hash.split('/')[2]); if (r) rezeptPdf([r], r.title); },
  bearbeiten: () => { const id = location.hash.split('/')[2]; entwurfLeeren(); location.hash = `#/rezept-bearbeiten/${id}`; },
  einplanen: () => {
    const id = location.hash.split('/')[2];
    const r = state.recipes.find((x) => x.id === id);
    if (r) einplanenOeffnen({ recipeId: r.id, title: r.title, persons: personenJe.get(id) || (rezeptArt(r) === 'stueck' ? r.servings : state.settings.persons) });
  },
  fehlende: () => {
    const id = location.hash.split('/')[2];
    const r = state.recipes.find((x) => x.id === id);
    if (!r) return;
    const pers = gezeigt(id, r);
    const da = vorratKeys();
    const mem = state.settings.foodMemory;
    const items = skalieren(r.ingredients || [], r.servings || 4, pers)
      .map((z) => ({ ...z, ...nachschlagen(z.name, mem), name: z.name }))
      .filter((z) => !da.has(z.key) && !istBasis(z.key))
      // schon durch den Wochenplan für dieses Gericht auf der Liste → nicht doppelt rechnen
      .filter((z) => !state.shopping.some((x) => !x.checked && x.key === z.key && (x.quellen || []).some((q) => q.titel === r.title)));
    if (!items.length) { toast('Steht schon auf der Liste 🙂'); return; }
    einkaufHinzufuegen(items);
  },
  gekocht: () => {
    const id = location.hash.split('/')[2];
    const r = state.recipes.find((x) => x.id === id);
    if (!r) return;
    const pers = gezeigt(id, r);
    const mem = state.settings.foodMemory;
    const items = skalieren(r.ingredients || [], r.servings || 4, pers)
      .map((z) => ({ ...z, key: nachschlagen(z.name, mem).key }))
      .filter((z) => !istBasis(z.key));
    ausVorratNehmen(items);
  },
};

export default { render, aktionen };
