// Rezept anlegen / bearbeiten (auch Prüf-Bildschirm nach einem Rezept-Diktat)
import { state, speichern, loeschen, fotoSpeichern, fotoLoeschen } from '../store.js';
import { EINHEITEN, TAGS, ARTEN, MAHLZEITEN, tagsVon, tagsVorschlagen, artVorschlag, istArt, vegZaehlt, passendZurArt, lebensmittelErkennen, gross, anzahl } from '../parser.js';
import { esc, toast, fragen, fotoHtml, fotosLaden, bildVerkleinern, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf, rezeptArt } from '../ui.js';
import { spracheMoeglich, zuhoeren, stoppen } from '../voice.js';

let entwurf = null;
let entwurfFuer = null;
// Fotos erst beim Speichern bzw. Abbrechen wirklich löschen, damit nie ein gespeichertes Bild verloren geht
let neueFotos = new Set(); // in dieser Bearbeitung dazugekommen
let wegFotos = new Set(); // in dieser Bearbeitung entfernt

export function entwurfSetzen(r) {
  entwurf = leererEntwurf(r);
  entwurfFuer = 'neu';
  neueFotos = new Set(entwurf.originale);
  wegFotos = new Set();
}
export function entwurfLeeren() { entwurf = null; entwurfFuer = null; }

function leererEntwurf(r = {}) {
  return {
    id: r.id || null,
    title: r.title || '',
    servings: anzahl(r.servings, state.settings.persons || 4),
    // auch Ausgeblendetes behalten, falls die Kategorie noch geändert wird
    tags: [...new Set([...(r.tags || []), ...tagsVon(r).map((t) => t.id)])],
    meals: [...(r.meals || [])],
    ingredients: (r.ingredients || []).map((z) => ({ ...z })),
    steps: [...(r.steps || [])],
    notes: r.notes || '',
    photoId: r.photoId || null,
    originale: [...(r.originale || [])],
    art: r.art || null,
    // Selbst gewählt (oder schon gespeichert): beim Speichern nichts mehr dazuraten
    selbst: !!r.id,
    createdAt: r.createdAt || null,
  };
}

function vorbereiten(id) {
  const fuer = id || 'neu';
  if (entwurf && entwurfFuer === fuer) return;
  neueFotos = new Set();
  wegFotos = new Set();
  if (id) {
    const r = state.recipes.find((x) => x.id === id);
    entwurf = leererEntwurf(r || {});
  } else entwurf = leererEntwurf();
  entwurfFuer = fuer;
  if (!entwurf.ingredients.length) entwurf.ingredients.push({ qty: null, unit: '', name: '' });
  if (!entwurf.steps.length) entwurf.steps.push('');
}

function zahlFeld(q) { return q == null || q === '' || isNaN(q) ? '' : String(Math.round(Number(q) * 100) / 100).replace('.', ','); }

function render(id) {
  vorbereiten(id);
  const e = entwurf;
  const neu = !e.id;
  return `
    <a class="back" href="${neu ? '#/rezepte' : `#/rezept/${esc(e.id)}`}" data-act="abbrechen">‹ ${neu ? 'Rezepte' : 'Zurück'}</a>
    <div class="head"><h1>${neu ? 'Neues Rezept' : 'Bearbeiten'}</h1></div>

    <div class="card">
      <div class="photo-pick">
        <div class="ph">${fotoHtml(e.photoId, '📷')}</div>
        <div class="stack" style="flex:1">
          <label class="btn soft small" style="width:100%">📷 Titelbild wählen<input type="file" accept="image/*" data-change="foto" hidden></label>
          ${e.photoId ? '<button class="btn beige small" data-act="foto-weg" style="width:100%">Titelbild entfernen</button>' : ''}
        </div>
      </div>
    </div>

    <div class="card">
      <h3 style="margin-bottom:4px">Original-Rezept</h3>
      <p class="small muted" style="margin-bottom:10px">Die handschriftliche Karte, Buchseite oder ein Screenshot. Steht im Rezept und im PDF.</p>
      ${e.originale.length ? `<div class="originale">${e.originale.map((f, i) => `<div class="o"><div class="ph">${fotoHtml(f, '📄')}</div><button class="mini-del" data-act="o-weg" data-i="${i}" aria-label="Bild entfernen">✕</button></div>`).join('')}</div>` : ''}
      <label class="btn soft small" style="width:100%">＋ Bilder vom Original<input type="file" accept="image/*" multiple data-change="originale" hidden></label>
    </div>

    <div class="card">
      <label class="field"><span>Name des Gerichts</span><input class="input" data-input="titel" value="${esc(e.title)}" placeholder="z. B. Omas Erdäpfelgulasch"></label>
      <div class="chips wrap">${[['portionen', 'Für Personen'], ['stueck', 'Ergibt Stück (Torte, Kuchen)']].map(([k, n]) => `<button class="chip ${rezeptArt(e) === k ? 'on' : ''}" data-act="art" data-id="${k}">${n}</button>`).join('')}</div>
      <div class="kv" style="align-items:center"><b>${rezeptArt(e) === 'stueck' ? 'Stück' : 'Personen'}</b>
        <span class="stepper"><button data-act="port" data-d="-1">−</button><span class="val">${esc(e.servings)}</span><button data-act="port" data-d="1">＋</button></span>
      </div>
      <p class="small muted" style="margin-top:8px">So viel ergeben die Zutaten unten. Ändern rechnet die Mengen nicht um.</p>
    </div>

    <div class="card">
      <h3 style="margin-bottom:8px">Kategorie</h3>
      <div class="chips wrap">${ARTEN.map((a) => `<button class="chip ${e.tags.includes(a.id) ? 'on' : ''}" data-act="tag" data-id="${a.id}">${a.icon} ${a.name}</button>`).join('')}</div>
      <div class="card-title" style="margin-top:10px"><h3>Eigenschaften</h3><button class="link-btn" data-act="tags-auto">✨ vorschlagen</button></div>
      <div class="chips wrap">${TAGS.filter((t) => !ARTEN.includes(t) && (vegZaehlt(e.tags) || !['vegetarisch', 'vegan'].includes(t.id))).map((t) => `<button class="chip ${e.tags.includes(t.id) ? 'on' : ''}" data-act="tag" data-id="${t.id}">${t.icon} ${t.name}</button>`).join('')}</div>
      <div class="section-label" style="margin-top:10px">Passt zu</div>
      <div class="chips wrap">${MAHLZEITEN.map((m) => `<button class="chip ${e.meals.includes(m.id) ? 'on' : ''}" data-act="mahl" data-id="${m.id}">${m.icon} ${m.name}</button>`).join('')}</div>
    </div>

    <div class="card">
      <div class="card-title"><h3>Zutaten <span class="muted small">für ${esc(e.servings)} ${rezeptArt(e) === 'stueck' ? 'Stück' : e.servings === 1 ? 'Person' : 'Personen'}</span></h3><button class="link-btn" data-act="diktat" data-art="zutaten">🎙️ diktieren</button></div>
      ${e.ingredients.map((z, i) => `
        <div class="ing-edit">
          <input class="input" inputmode="decimal" placeholder="Menge" data-zi="${i}" data-f="qty" value="${zahlFeld(z.qty)}">
          <select class="input" data-zi="${i}" data-f="unit">${EINHEITEN.map((u) => `<option value="${u}" ${u === (z.unit || '') ? 'selected' : ''}>${u || 'Stück'}</option>`).join('')}</select>
          <input class="input" placeholder="Zutat" data-zi="${i}" data-f="name" value="${esc(z.name)}">
          <button class="mini-del" data-act="z-weg" data-i="${i}" aria-label="Zutat entfernen">✕</button>
        </div>`).join('')}
      <button class="btn soft small" data-act="z-neu" style="margin-top:6px">＋ Zutat</button>
    </div>

    <div class="card">
      <div class="card-title"><h3>Zubereitung</h3><button class="link-btn" data-act="diktat" data-art="schritte">🎙️ diktieren</button></div>
      ${e.steps.map((s, i) => `
        <div class="step-edit">
          <textarea class="input" data-si="${i}" placeholder="Schritt ${i + 1}">${esc(s)}</textarea>
          <button class="mini-del" data-act="s-weg" data-i="${i}" aria-label="Schritt entfernen">✕</button>
        </div>`).join('')}
      <button class="btn soft small" data-act="s-neu" style="margin-top:6px">＋ Schritt</button>
    </div>

    <div class="card">
      <label class="field" style="margin:0"><span>Notizen</span><textarea class="input" data-input="notizen" placeholder="Tipps, Varianten, wer's besonders gern isst …" style="min-height:90px">${esc(e.notes)}</textarea></label>
    </div>

    <button class="btn block" data-act="speichern">✓ Rezept speichern</button>
    ${!neu ? '<button class="btn danger block" data-act="loeschen" style="margin-top:10px">Rezept löschen</button>' : ''}
  `;
}

/** Alle Felder in den Entwurf übernehmen */
function einlesen() {
  const v = document.getElementById('view');
  const t = v.querySelector('[data-input="titel"]'); if (t) entwurf.title = t.value;
  const n = v.querySelector('[data-input="notizen"]'); if (n) entwurf.notes = n.value;
  v.querySelectorAll('[data-zi]').forEach((el) => {
    const z = entwurf.ingredients[+el.dataset.zi];
    if (!z) return;
    if (el.dataset.f === 'qty') { const x = parseFloat(el.value.replace(',', '.')); z.qty = isNaN(x) ? null : x; }
    else z[el.dataset.f] = el.value;
  });
  v.querySelectorAll('[data-si]').forEach((el) => { entwurf.steps[+el.dataset.si] = el.value; });
}

// Neu zeichnen. Vorher NICHT nochmal einlesen: die alten Felder würden gelöschte Zeilen wieder überschreiben.
// Jede Aktion ruft einlesen() selbst auf, bevor sie den Entwurf ändert.
function neu() {
  const v = document.getElementById('view');
  const y = window.scrollY;
  v.innerHTML = render(entwurf.id);
  fotosLaden(v);
  window.scrollTo(0, y);
}

const aktionen = {
  titel: () => {},
  abbrechen: () => { const ziel = entwurf.id ? `#/rezept/${entwurf.id}` : '#/rezepte'; neueFotos.forEach(fotoLoeschen); entwurfLeeren(); location.hash = ziel; },
  art: (el) => { einlesen(); entwurf.art = el.dataset.id; neu(); },
  port: (el) => { einlesen(); entwurf.servings = Math.max(1, Math.min(30, entwurf.servings + +el.dataset.d)); neu(); },
  tag: (el) => {
    einlesen();
    const id = el.dataset.id;
    const an = !entwurf.tags.includes(id);
    let tags = an ? [...entwurf.tags, id] : entwurf.tags.filter((x) => x !== id);
    // Widersprüche auflösen: vegetarisch/vegan und Fleisch/Fisch schließen sich aus
    if (an && ['fleisch', 'fisch'].includes(id)) tags = tags.filter((x) => !['vegetarisch', 'vegan'].includes(x));
    if (an && ['vegetarisch', 'vegan'].includes(id)) tags = tags.filter((x) => !['fleisch', 'fisch'].includes(x));
    entwurf.tags = tags;
    entwurf.selbst = true;
    neu();
  },
  mahl: (el) => { einlesen(); const id = el.dataset.id; entwurf.meals = entwurf.meals.includes(id) ? entwurf.meals.filter((x) => x !== id) : [...entwurf.meals, id]; neu(); },
  'tags-auto': () => {
    einlesen();
    const vorschlag = tagsVorschlagen(entwurf.ingredients.filter((z) => z.name), entwurf.steps.join('. '), state.settings.foodMemory, entwurf.title);
    entwurf.selbst = true;
    entwurf.tags = [...new Set([...entwurf.tags.filter((t) => ['kinder', 'gesund'].includes(t) || ARTEN.some((a) => a.id === t)), ...vorschlag])];
    neu();
  },
  'z-neu': () => { einlesen(); entwurf.ingredients.push({ qty: null, unit: '', name: '' }); neu(); const f = document.querySelectorAll('[data-f="name"]'); f[f.length - 1]?.focus(); },
  'z-weg': (el) => { einlesen(); entwurf.ingredients.splice(+el.dataset.i, 1); neu(); },
  's-neu': () => { einlesen(); entwurf.steps.push(''); neu(); const f = document.querySelectorAll('[data-si]'); f[f.length - 1]?.focus(); },
  's-weg': (el) => { einlesen(); entwurf.steps.splice(+el.dataset.i, 1); neu(); },
  foto: async (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    einlesen();
    toast('Foto wird vorbereitet …');
    try {
      const data = await bildVerkleinern(file);
      einlesen();
      const fotoId = await fotoSpeichern(data);
      einlesen();
      if (entwurf.photoId) wegFotos.add(entwurf.photoId);
      neueFotos.add(fotoId);
      entwurf.photoId = fotoId;
      neu();
    } catch (e) { toast('Das Foto konnte nicht gelesen werden.'); }
  },
  'foto-weg': () => { einlesen(); wegFotos.add(entwurf.photoId); entwurf.photoId = null; neu(); },
  originale: async (el) => {
    const dateien = [...(el.files || [])];
    if (!dateien.length) return;
    const ziel = entwurf;
    toast('Bilder werden vorbereitet …');
    for (const f of dateien) {
      try {
        // größer als das Titelbild, damit Handschrift lesbar bleibt
        const id = await fotoSpeichern(await bildVerkleinern(f, 1600, 700000));
        if (entwurf !== ziel) { fotoLoeschen(id); return; }
        einlesen();
        neueFotos.add(id);
        entwurf.originale.push(id);
        neu();
      } catch (e) { toast('Ein Bild konnte nicht gelesen werden.'); }
    }
  },
  'o-weg': (el) => { einlesen(); const [id] = entwurf.originale.splice(+el.dataset.i, 1); if (id) wegFotos.add(id); neu(); },
  diktat: (el) => { einlesen(); diktatOeffnen(el.dataset.art); },
  speichern: () => {
    einlesen();
    const e = entwurf;
    if (!e.title.trim()) { toast('Bitte gib dem Rezept einen Namen.'); document.querySelector('[data-input="titel"]')?.focus(); return; }
    const zutaten = e.ingredients.filter((z) => z.name && z.name.trim()).map((z) => ({ qty: z.qty, unit: z.unit || '', name: gross(z.name.trim()) }));
    const schritte = e.steps.map((s) => s.trim()).filter(Boolean);
    // Neues Rezept ohne eigene Wahl: Eigenschaften vorschlagen. Sonst gilt genau das Angehakte.
    let tags = e.tags;
    if (!e.selbst && tags.every(istArt)) tags = [...tags, ...tagsVorschlagen(zutaten, schritte.join('. '), state.settings.foodMemory, e.title)];
    if (!e.selbst && !tags.some(istArt)) tags = [...tags, ...artVorschlag({ title: e.title, meals: e.meals })];
    const alt = e.id ? state.recipes.find((r) => r.id === e.id) : null;
    const id = speichern('recipes', {
      ...(alt || {}), id: e.id || undefined, title: e.title.trim(), servings: e.servings, tags: passendZurArt(tags), meals: e.meals,
      ingredients: zutaten, steps: schritte, notes: e.notes.trim(), photoId: e.photoId || null, originale: e.originale, art: e.art || null,
      einordnungFest: true, einordnungVorher: null,
    });
    wegFotos.forEach(fotoLoeschen);
    entwurfLeeren();
    toast('Rezept gespeichert ✓');
    location.hash = `#/rezept/${id}`;
  },
  loeschen: async () => {
    einlesen();
    const ok = await fragen('Rezept löschen?', `„${entwurf.title}“ wird endgültig gelöscht. Einträge im Wochenplan bleiben als Notiz erhalten.`, 'Löschen', true);
    if (!ok) return;
    const id = entwurf.id;
    new Set([entwurf.photoId, ...entwurf.originale, ...neueFotos, ...wegFotos]).forEach(fotoLoeschen);
    loeschen('recipes', id);
    entwurfLeeren();
    toast('Rezept gelöscht');
    location.hash = '#/rezepte';
  },
};

// ---------- Zutaten / Schritte diktieren ----------
let dk = { art: 'zutaten', text: '', hoert: false };
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"/></svg>';

function diktatHtml() {
  const z = dk.art === 'zutaten';
  return `${sheetKopf(z ? 'Zutaten diktieren' : 'Zubereitung diktieren')}
    <div class="examples">${z ? '„500 Gramm Spaghetti, zwei Zucchini, 200 Gramm Feta, eine Zwiebel, Salz und Pfeffer“' : '„Zuerst die Nudeln kochen. Dann die Zwiebel schneiden und anbraten. Danach …“'}</div>
    ${spracheMoeglich ? `<button class="mic-big ${dk.hoert ? 'live' : ''}" data-act="dk-mic">${MIC}</button>
      <div class="mic-hint">${dk.hoert ? 'Ich höre zu … tippe zum Beenden' : 'Tippe aufs Mikrofon und sprich'}</div>` : '<div class="mic-hint">Nutze das <b>🎤 auf der Tastatur</b>.</div>'}
    <textarea class="input" id="dk-text" data-input="dk-text">${esc(dk.text)}</textarea>
    <div class="interim" id="dk-interim"></div>
    <button class="btn block" data-act="dk-ok">Übernehmen</button>`;
}

function diktatOeffnen(art) {
  dk = { art, text: '', hoert: false };
  sheetOeffnen(diktatHtml(), {
    'dk-text': (el) => { dk.text = el.value; },
    'dk-mic': () => {
      dk.text = document.getElementById('dk-text')?.value || dk.text;
      if (dk.hoert) { stoppen(); dk.hoert = false; sheetInhalt(diktatHtml()); return; }
      dk.hoert = true; sheetInhalt(diktatHtml());
      zuhoeren({
        onTeil: (t) => { const i = document.getElementById('dk-interim'); if (i) i.textContent = t; },
        onFertig: (t) => {
          const el = document.getElementById('dk-text');
          dk.text = ((el ? el.value : dk.text).trim() + (dk.art === 'zutaten' ? ', ' : '. ') + t).replace(/^[,.\s]+/, '');
          if (el) el.value = dk.text;
          const i = document.getElementById('dk-interim'); if (i) i.textContent = '';
        },
        onEnde: () => { dk.hoert = false; if (document.getElementById('dk-text')) sheetInhalt(diktatHtml()); },
      });
    },
    'dk-ok': () => {
      stoppen();
      const text = (document.getElementById('dk-text')?.value || '').trim();
      if (!text) { sheetZu(); return; }
      if (dk.art === 'zutaten') {
        const neu = lebensmittelErkennen(text, state.settings.foodMemory).map((x) => ({ qty: x.qty, unit: x.unit, name: x.name }));
        entwurf.ingredients = [...entwurf.ingredients.filter((z) => z.name), ...neu];
        toast(`${neu.length} Zutaten übernommen`);
      } else {
        const schritte = text.split(/\n+|[.!?]\s+|[.!?]$|\s*\b(?:dann|danach|anschließend|zum schluss|zuletzt|als nächstes|zuerst)\b\s*/i)
          .map((s) => (s || '').trim().replace(/^[,;:\-–\s]+|[,;:\-–\s]+$/g, '')).filter((s) => s.length > 3).map((s) => gross(s) + (/[.!?]$/.test(s) ? '' : '.'));
        entwurf.steps = [...entwurf.steps.filter((s) => s.trim()), ...schritte];
        toast(`${schritte.length} Schritte übernommen`);
      }
      sheetZu();
      const v = document.getElementById('view');
      v.innerHTML = render(entwurf.id);
      fotosLaden(v);
    },
  }, () => { stoppen(); dk.hoert = false; });
}

export default { render, aktionen, statisch: true };
