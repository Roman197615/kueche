// Einkaufsliste: aus Wochenplan erzeugen, abhaken, Gekauftes in den Vorrat
import { state, speichern, aendern, loeschen, stapel, einstellungen } from '../store.js';
import { mengeText, EINHEITEN, nachschlagen, gross } from '../parser.js';
import { KATEGORIEN, bereichFolge } from '../data/lebensmittel.js';
import { listeErzeugen } from '../shopping.js';
import { esc, toast, zeichnen, vonIso, heute, iso, wochenStart, wocheTage, datumKurz, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf, fragen } from '../ui.js';
import { schnellEingabe, vorratHinzufuegen, zahlFeld } from './eingabe.js';

let zuHauseOffen = false;

function gruppiert(items) {
  const g = new Map();
  for (const it of items) {
    const c = KATEGORIEN[it.cat] ? it.cat : 'sonst';
    if (!g.has(c)) g.set(c, []);
    g.get(c).push(it);
  }
  const folge = bereichFolge(state.settings.bereichFolge);
  return [...g.entries()].sort((a, b) => folge.indexOf(a[0]) - folge.indexOf(b[0]));
}

function zeile(it) {
  return `<li class="row check-row ${it.checked ? 'done' : ''}" data-act="abhaken" data-id="${esc(it.id)}">
    <span class="check">${it.checked ? '✓' : ''}</span>
    <div class="grow"><div class="title">${esc(it.name)}</div>
      ${it.hinweis || (it.recipes || []).length ? `<div class="meta">${esc(it.hinweis || '')}${it.hinweis && (it.recipes || []).length ? ' · ' : ''}${esc((it.recipes || []).slice(0, 2).join(', '))}</div>` : ''}</div>
    <span class="qty">${esc(mengeText(it.qty, it.unit))}</span>
    <button class="icon-btn" style="width:40px;height:40px;font-size:16px;background:transparent" data-act="bearbeiten" data-id="${esc(it.id)}" aria-label="Bearbeiten">⋯</button>
  </li>`;
}

function render() {
  const alle = state.shopping.filter((x) => !x.covered);
  const offen = alle.filter((x) => !x.checked);
  const erledigt = alle.filter((x) => x.checked);
  const zuHause = state.shopping.filter((x) => x.covered);
  return `
    <div class="head"><div><h1>Einkaufsliste</h1><div class="sub">${offen.length ? `${offen.length} offen` : 'Alles erledigt'}${erledigt.length ? ` · ${erledigt.length} im Korb` : ''}</div></div></div>

    <div class="search" style="margin-bottom:10px"><input class="input" placeholder="＋ Artikel hinzufügen (z. B. 2 Liter Milch)" data-enter="hinzu" id="e-neu" enterkeyhint="done" autocomplete="off"></div>
    <div class="btn-row" style="margin-bottom:14px">
      <button class="btn soft small" data-act="erzeugen">🗓️ Aus Wochenplan</button>
      <button class="btn soft small" data-act="voice">🎙️ Einsprechen</button>
    </div>

    ${alle.length ? '' : `<div class="card empty"><span class="big">🧺</span>Die Liste ist leer.<br>Erzeuge sie aus dem Wochenplan oder füge etwas hinzu.</div>`}

    ${gruppiert(offen).map(([c, items]) => `
      <div class="section-label">${KATEGORIEN[c].icon} ${KATEGORIEN[c].name}</div>
      <div class="card" style="padding:4px 12px"><ul class="list">${items.sort((a, b) => a.name.localeCompare(b.name, 'de')).map(zeile).join('')}</ul></div>`).join('')}

    ${erledigt.length ? `
      <div class="section-label">✓ Im Korb</div>
      <div class="card" style="padding:4px 12px"><ul class="list">${erledigt.map(zeile).join('')}</ul></div>
      <div class="stack">
        <button class="btn block" data-act="fertig">✓ Fertig – Gekauftes in den Vorrat</button>
        <button class="btn beige block" data-act="abgehakt-weg">Abgehakte nur löschen</button>
      </div>` : ''}

    ${zuHause.length ? `
      <div class="section-label" data-act="zuhause" style="cursor:pointer">🏡 Schon zu Hause (${zuHause.length}) ${zuHauseOffen ? '▾' : '▸'}</div>
      ${zuHauseOffen ? `<div class="card" style="padding:4px 12px"><ul class="list">${zuHause.map((it) => `
        <li class="row"><div class="grow"><div class="title">${esc(it.name)}</div><div class="meta">${esc(it.hinweis || '')}</div></div>
        <span class="qty">${esc(mengeText(it.qty, it.unit))}</span>
        <button class="btn soft small" data-act="doch-kaufen" data-id="${esc(it.id)}">Doch kaufen</button></li>`).join('')}</ul></div>` : ''}` : ''}

    ${alle.length ? '<button class="link-btn" data-act="alles-weg" style="display:block;margin:18px auto 0">Ganze Liste leeren</button>' : ''}
  `;
}

// ---------- Aus Wochenplan erzeugen ----------
function erzeugenOeffnen() {
  const ws = wochenStart(heute(), 0);
  const h = iso(heute());
  const bereiche = [
    { id: 'rest', name: 'Rest dieser Woche', von: h, bis: iso(wocheTage(ws)[6]) },
    { id: 'woche', name: 'Ganze Woche', von: iso(ws), bis: iso(wocheTage(ws)[6]) },
    { id: 'naechste', name: 'Nächste Woche', von: iso(wochenStart(heute(), 1)), bis: iso(wocheTage(wochenStart(heute(), 1))[6]) },
    { id: '7', name: 'Nächste 7 Tage', von: h, bis: iso(new Date(heute().getTime() + 6 * 86400000)) },
  ];
  const anzahl = (b) => state.plan.filter((p) => p.date >= b.von && p.date <= b.bis && p.recipeId).length;
  sheetOeffnen(`${sheetKopf('Einkaufsliste erzeugen')}
    <p class="muted" style="margin:-6px 0 14px">Ich rechne alle Zutaten zusammen, ziehe ab, was ihr zu Hause habt, und sortiere nach Supermarkt-Bereichen.</p>
    <div class="stack">${bereiche.map((b) => `<button class="btn ${anzahl(b) ? 'soft' : 'beige'} block" data-act="bereich" data-von="${b.von}" data-bis="${b.bis}" style="justify-content:space-between">
      <span>${b.name}<br><small style="font-weight:500">${datumKurz(vonIso(b.von))} – ${datumKurz(vonIso(b.bis))}</small></span><span>${anzahl(b)} Gerichte</span></button>`).join('')}</div>
    <p class="small muted" style="margin-top:12px">Selbst hinzugefügte Artikel bleiben erhalten. Gerichte ohne Rezept werden übersprungen.</p>`, {
    bereich: (el) => {
      const eintraege = state.plan.filter((p) => p.date >= el.dataset.von && p.date <= el.dataset.bis && p.recipeId);
      if (!eintraege.length) { toast('In diesem Zeitraum ist nichts mit Rezept geplant.'); return; }
      const { liste, zuHause } = listeErzeugen(eintraege, state.recipes, state.pantry, state.settings.foodMemory);
      const alt = state.shopping.filter((x) => (x.source === 'plan' && !x.checked) || x.covered);
      stapel({
        remove: alt.map((x) => ['shopping', x.id]),
        save: [
          ...liste.map((it) => ['shopping', { ...it, checked: false, source: 'plan' }]),
          ...zuHause.map((it) => ['shopping', { ...it, checked: false, source: 'plan', covered: true }]),
        ],
      });
      sheetZu();
      toast(`${liste.length} Artikel auf der Liste${zuHause.length ? ` · ${zuHause.length} schon zu Hause` : ''}`);
    },
  });
}

// ---------- Artikel bearbeiten ----------
function bearbeitenOeffnen(id) {
  const it = state.shopping.find((x) => x.id === id);
  if (!it) return;
  sheetOeffnen(`${sheetKopf('Artikel')}
    <label class="field"><span>Name</span><input class="input" id="a-name" value="${esc(it.name)}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label class="field"><span>Menge</span><input class="input" id="a-menge" inputmode="decimal" value="${zahlFeld(it.qty)}"></label>
      <label class="field"><span>Einheit</span><select class="input" id="a-einheit">${EINHEITEN.map((u) => `<option value="${u}" ${u === (it.unit || '') ? 'selected' : ''}>${u || 'Stück'}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span>Bereich im Supermarkt</span><select class="input" id="a-kat">${Object.entries(KATEGORIEN).map(([k, v]) => `<option value="${k}" ${k === it.cat ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select></label>
    <div class="btn-row"><button class="btn danger" data-act="a-weg">Löschen</button><button class="btn" data-act="a-ok">Speichern</button></div>`, {
    'a-ok': () => {
      const name = gross(document.getElementById('a-name').value.trim()) || it.name;
      const q = parseFloat(document.getElementById('a-menge').value.replace(',', '.'));
      const cat = document.getElementById('a-kat').value;
      const key = nachschlagen(name, state.settings.foodMemory).key;
      aendern('shopping', id, { name, key, qty: isNaN(q) ? null : q, unit: document.getElementById('a-einheit').value, cat });
      if (cat !== it.cat) {
        const mem = { ...(state.settings.foodMemory || {}) };
        mem[key] = { ...(mem[key] || {}), cat, storage: mem[key]?.storage || nachschlagen(name).storage };
        einstellungen({ foodMemory: mem });
      }
      sheetZu();
    },
    'a-weg': () => { const k = { ...it }; loeschen('shopping', id); sheetZu(); toast(`${k.name} gelöscht`, () => speichern('shopping', k)); },
  });
}

const aktionen = {
  abhaken: (el, ev) => {
    if (ev.target.closest('[data-act="bearbeiten"]')) return;
    const it = state.shopping.find((x) => x.id === el.dataset.id);
    if (it) aendern('shopping', it.id, { checked: !it.checked });
    if (navigator.vibrate) navigator.vibrate(10);
  },
  bearbeiten: (el) => bearbeitenOeffnen(el.dataset.id),
  hinzu: (el) => { const t = el.value.trim(); if (!t) return; schnellEingabe(t, 'einkauf'); el.value = ''; },
  erzeugen: () => erzeugenOeffnen(),
  zuhause: () => { zuHauseOffen = !zuHauseOffen; zeichnen(); },
  'doch-kaufen': (el) => aendern('shopping', el.dataset.id, { covered: false, hinweis: 'trotzdem kaufen' }),
  fertig: () => {
    const gekauft = state.shopping.filter((x) => x.checked && !x.covered);
    const items = gekauft.map((x) => {
      const info = nachschlagen(x.name, state.settings.foodMemory);
      return { name: x.name, key: info.key, qty: x.qty, unit: x.unit, storage: info.storage, cat: x.cat, expires: null };
    }).filter((x) => x.cat !== 'drogerie');
    vorratHinzufuegen(items, true);
    stapel({ remove: gekauft.map((x) => ['shopping', x.id]) });
    toast(`${items.length} Sachen in den Vorrat gelegt 🧺`);
  },
  'abgehakt-weg': () => { const g = state.shopping.filter((x) => x.checked); stapel({ remove: g.map((x) => ['shopping', x.id]) }); toast(`${g.length} gelöscht`, () => stapel({ save: g.map((x) => ['shopping', x]) })); },
  'alles-weg': async () => {
    if (!(await fragen('Liste leeren?', 'Alle Artikel der Einkaufsliste werden gelöscht.', 'Leeren', true))) return;
    const g = [...state.shopping];
    stapel({ remove: g.map((x) => ['shopping', x.id]) });
    toast('Liste geleert', () => stapel({ save: g.map((x) => ['shopping', x]) }));
  },
};

export default { render, aktionen };
