// Wochenplan: 7 Tage × Frühstück / Jause / Mittag / Abend
import { state, speichern, aendern, loeschen } from '../store.js';
import { MAHLZEITEN, TAGS } from '../parser.js';
import { norm } from '../data/lebensmittel.js';
import { vorschlaege } from '../suggest.js';
import {
  esc, ansicht, zeichnen, toast, heute, iso, wochenStart, wocheTage, TAGNAMEN, TAGKURZ, datumKurz, vonIso,
  sheetOeffnen, sheetInhalt, sheetZu, sheetKopf, emojiFuer, rezeptArt, mengeKurz,
} from '../ui.js';
import { rezeptPasst } from './rezepte.js';
import { planAbgleichen, planPersonen } from '../planaktion.js';

const rezeptVon = (id) => state.recipes.find((r) => r.id === id);
const einheitWort = (r) => (rezeptArt(r) === 'stueck' ? 'Stück' : 'Personen');

function eintraegeAm(datum, mahl) {
  return state.plan.filter((p) => p.date === datum && p.meal === mahl).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function render() {
  const start = wochenStart(heute(), ansicht.wocheOffset);
  const tage = wocheTage(start);
  const h = iso(heute());
  const label = ansicht.wocheOffset === 0 ? 'Diese Woche' : ansicht.wocheOffset === 1 ? 'Nächste Woche' : ansicht.wocheOffset === -1 ? 'Letzte Woche' : `KW ab ${datumKurz(start)}`;
  const anzahl = state.plan.filter((p) => tage.some((d) => iso(d) === p.date)).length;
  return `
    <div class="head"><div><h1>Wochenplan</h1><div class="sub">${anzahl} ${anzahl === 1 ? 'Mahlzeit' : 'Mahlzeiten'} geplant</div></div>
      <div class="head-actions"><a class="icon-btn salbei" href="#/einkauf" aria-label="Zur Einkaufsliste" style="text-decoration:none">🧺</a></div></div>
    <div class="week-nav">
      <button class="icon-btn" data-act="woche" data-d="-1" aria-label="Vorige Woche">‹</button>
      <div class="label">${label}<div class="small muted" style="font-weight:500">${datumKurz(tage[0])} – ${datumKurz(tage[6])}</div></div>
      <button class="icon-btn" data-act="woche" data-d="1" aria-label="Nächste Woche">›</button>
    </div>
    ${ansicht.wocheOffset !== 0 ? '<button class="btn beige small block" data-act="heute" style="margin-bottom:12px">Zur aktuellen Woche</button>' : ''}
    ${tage.map((d) => {
      const di = iso(d);
      return `<div class="day ${di === h ? 'today' : ''}" id="tag-${di}">
        <h3>${TAGNAMEN[d.getDay()]} <small>${datumKurz(d)}${di === h ? ' · heute' : ''}</small></h3>
        ${MAHLZEITEN.map((m) => {
          const es = eintraegeAm(di, m.id);
          return `<div class="slot"><span class="mlabel">${m.icon} ${m.name.replace('essen', '')}</span>
            <div style="flex:1;min-width:0">
              ${es.map((e) => `<div class="dish" data-act="eintrag" data-id="${esc(e.id)}">${esc(e.title)}<span class="pers">${mengeKurz(rezeptVon(e.recipeId), e.persons)}${e.recipeId ? '' : ' · ✎'}</span></div>`).join('')}
              ${es.length ? '' : `<div class="dish add" data-act="leer" data-datum="${di}" data-mahl="${m.id}">＋ eintragen</div>`}
            </div>
            ${es.length ? `<button class="icon-btn" style="width:38px;height:38px;font-size:16px" data-act="leer" data-datum="${di}" data-mahl="${m.id}" aria-label="Noch ein Gericht">＋</button>` : ''}
          </div>`;
        }).join('')}
      </div>`;
    }).join('')}
  `;
}

function nachher() {
  if (ansicht.wocheOffset === 0 && !nachher.gescrollt) {
    nachher.gescrollt = true;
    const el = document.getElementById(`tag-${iso(heute())}`);
    const wt = (new Date().getDay() + 6) % 7;
    if (el && wt >= 2) setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'instant' }), 0);
  }
}

// ═══════════════ Gericht auswählen (mit Live-Vorschlägen) ═══════════════
let wahl = null; // { datum, mahl, suche, filter:Set, ersetzt: id|null, persons }

function kandidaten() {
  const { suche, filter, mahl } = wahl;
  let liste = state.recipes.filter((r) => rezeptPasst(r, filter, suche));
  const bewertung = new Map(vorschlaege(liste, state.pantry, state.settings.foodMemory, { max: 999 }).map((v) => [v.recipe.id, v]));
  const q = norm(suche);
  liste = liste.map((r) => {
    let s = 0;
    if ((r.meals || []).includes(mahl)) s += 2;
    const v = bewertung.get(r.id);
    if (v) s += v.score * 1.5;
    if (q && norm(r.title).startsWith(q)) s += 3;
    else if (q && norm(r.title).includes(q)) s += 2;
    return { r, s, v };
  }).sort((a, b) => b.s - a.s || a.r.title.localeCompare(b.r.title, 'de'));
  return liste;
}

function wahlListe() {
  const k = kandidaten();
  const frei = wahl.suche.trim();
  let html = '';
  if (frei) html += `<div class="row" data-act="w-frei" style="cursor:pointer"><span style="font-size:24px">✎</span><div class="grow"><div class="title">„${esc(frei)}“ eintragen</div><div class="meta">ohne Rezept, z. B. Reste, auswärts essen</div></div></div>`;
  if (!k.length) html += `<div class="empty">${state.recipes.length ? 'Kein passendes Rezept.' : 'Noch keine Rezepte – tippe einfach den Namen ein.'}</div>`;
  html += k.slice(0, 40).map(({ r, v }) => `
    <div class="row" data-act="w-rezept" data-id="${esc(r.id)}" style="cursor:pointer">
      <span style="font-size:26px">${emojiFuer(r)}</span>
      <div class="grow"><div class="title">${esc(r.title)}</div>
        <div class="meta">${v ? `${v.da.length} von ${v.da.length + v.fehlt.length} Zutaten da${v.bald.length ? ' · ⏰ verbraucht ' + esc(v.bald.slice(0, 2).join(', ')) : ''}` : (r.tags || []).slice(0, 3).map((t) => TAGS.find((x) => x.id === t)?.name).filter(Boolean).join(' · ')}</div>
      </div></div>`).join('');
  return html;
}

function wahlHtml() {
  const d = vonIso(wahl.datum);
  const m = MAHLZEITEN.find((x) => x.id === wahl.mahl);
  return `${sheetKopf(`${m.icon} ${m.name}`)}
    <p class="muted" style="margin:-8px 0 12px">${TAGNAMEN[d.getDay()]}, ${datumKurz(d)}</p>
    <div class="search"><input class="input" id="w-suche" type="search" placeholder="Gericht suchen oder eintippen" value="${esc(wahl.suche)}" data-input="w-suche" data-enter="w-enter" autocomplete="off"></div>
    <div class="chips">${TAGS.map((t) => `<button class="chip ${wahl.filter.has(t.id) ? 'on' : ''}" data-act="w-filter" data-id="${t.id}">${t.icon} ${t.name}</button>`).join('')}</div>
    <div class="kv" style="align-items:center;margin-bottom:6px"><b>Personen</b>
      <span class="stepper"><button data-act="w-pers" data-d="-1">−</button><span class="val">${wahl.persons}</span><button data-act="w-pers" data-d="1">＋</button></span></div>
    <div id="w-liste">${wahlListe()}</div>`;
}

function waehlen(datum, mahl, ersetzt = null) {
  const alt = ersetzt ? state.plan.find((p) => p.id === ersetzt) : null;
  wahl = { datum, mahl, suche: '', filter: new Set(), ersetzt, persons: alt?.persons || state.settings.persons };
  sheetOeffnen(wahlHtml(), wahlAktionen);
}

function eintragen(daten) {
  // Torten & Co.: so viele Stück wie im Rezept, nicht nach Personen hochrechnen
  const r = rezeptVon(daten.recipeId);
  const persons = r && rezeptArt(r) === 'stueck' ? r.servings || 1 : wahl.persons;
  if (wahl.ersetzt) {
    aendern('plan', wahl.ersetzt, { ...daten, persons });
    planAbgleichen(wahl.ersetzt);
    toast('Geändert – Einkaufsliste angepasst');
  } else {
    const id = speichern('plan', { date: wahl.datum, meal: wahl.mahl, persons, ...daten });
    const { anzahl } = planAbgleichen(id);
    toast(`${daten.title} eingeplant${anzahl ? ` · ${anzahl} Zutaten auf der Liste` : ''}`);
  }
  sheetZu();
}

const wahlAktionen = {
  'w-suche': (el) => { wahl.suche = el.value; document.getElementById('w-liste').innerHTML = wahlListe(); },
  'w-enter': () => {
    const k = kandidaten();
    const q = norm(wahl.suche);
    const genau = k.find(({ r }) => norm(r.title) === q);
    if (genau) eintragen({ title: genau.r.title, recipeId: genau.r.id });
    else if (wahl.suche.trim()) eintragen({ title: wahl.suche.trim(), recipeId: null });
  },
  'w-filter': (el) => { const id = el.dataset.id; if (wahl.filter.has(id)) wahl.filter.delete(id); else wahl.filter.add(id); sheetInhalt(wahlHtml()); },
  'w-pers': (el) => { wahl.persons = Math.max(1, Math.min(30, wahl.persons + +el.dataset.d)); sheetInhalt(wahlHtml()); },
  'w-frei': () => eintragen({ title: wahl.suche.trim(), recipeId: null }),
  'w-rezept': (el) => { const r = state.recipes.find((x) => x.id === el.dataset.id); if (r) eintragen({ title: r.title, recipeId: r.id }); },
};

// ═══════════════ Eintrag: öffnen / ändern / verschieben / löschen ═══════════════
function eintragOeffnen(id) {
  const e = state.plan.find((p) => p.id === id);
  if (!e) return;
  const d = vonIso(e.date);
  const m = MAHLZEITEN.find((x) => x.id === e.meal);
  sheetOeffnen(`${sheetKopf(esc(e.title))}
    <p class="muted" style="margin:-8px 0 14px">${m.icon} ${m.name} · ${TAGNAMEN[d.getDay()]}, ${datumKurz(d)}</p>
    <div class="kv" style="align-items:center;margin-bottom:12px"><b>${einheitWort(rezeptVon(e.recipeId))}</b>
      <span class="stepper"><button data-act="e-pers" data-d="-1">−</button><span class="val" id="e-pers">${e.persons}</span><button data-act="e-pers" data-d="1">＋</button></span></div>
    <div class="stack">
      ${e.recipeId && state.recipes.some((r) => r.id === e.recipeId) ? '<button class="btn block" data-act="e-rezept">📖 Rezept öffnen</button>' : ''}
      <button class="btn soft block" data-act="e-aendern">🔄 Anderes Gericht</button>
      <button class="btn soft block" data-act="e-verschieben">↔️ Verschieben</button>
      <button class="btn danger block" data-act="e-loeschen">Löschen</button>
    </div>`, {
    'e-pers': (el) => {
      const x = state.plan.find((p) => p.id === id);
      const n = Math.max(1, Math.min(30, x.persons + +el.dataset.d));
      const von = x.persons;
      aendern('plan', id, { persons: n });
      planPersonen(id, von, n);
      document.getElementById('e-pers').textContent = n;
    },
    'e-rezept': () => { sheetZu(); location.hash = `#/rezept/${e.recipeId}`; },
    'e-aendern': () => waehlen(e.date, e.meal, id),
    'e-verschieben': () => einplanenOeffnen({ verschiebe: id, title: e.title }),
    'e-loeschen': () => {
      const kopie = { ...state.plan.find((p) => p.id === id) };
      loeschen('plan', id);
      const liste = planAbgleichen(id);
      sheetZu();
      toast(`${kopie.title} entfernt`, () => { speichern('plan', kopie); liste.zurueck(); });
    },
  });
}

/**
 * Tag + Mahlzeit wählen – für „Einplanen“ (aus Rezept) und „Verschieben“.
 * { recipeId, title, persons } oder { verschiebe: id, title }
 */
export function einplanenOeffnen(opt) {
  let offset = ansicht.route === 'woche' ? ansicht.wocheOffset : 0;
  let pers = opt.persons || state.settings.persons;
  const html = () => {
    const tage = wocheTage(wochenStart(heute(), offset));
    const h = iso(heute());
    return `${sheetKopf(opt.verschiebe ? 'Verschieben nach …' : 'Einplanen')}
      <p class="muted" style="margin:-8px 0 12px">${esc(opt.title)}</p>
      <div class="week-nav"><button class="icon-btn" data-act="p-w" data-d="-1">‹</button>
        <div class="label small">${datumKurz(tage[0])} – ${datumKurz(tage[6])}</div>
        <button class="icon-btn" data-act="p-w" data-d="1">›</button></div>
      ${!opt.verschiebe ? `<div class="kv" style="align-items:center;margin-bottom:8px"><b>${einheitWort(rezeptVon(opt.recipeId))}</b><span class="stepper"><button data-act="p-pers" data-d="-1">−</button><span class="val">${pers}</span><button data-act="p-pers" data-d="1">＋</button></span></div>` : ''}
      <div style="display:grid;grid-template-columns:62px repeat(4,1fr);gap:5px;align-items:center;font-size:13px">
        <span></span>${MAHLZEITEN.map((m) => `<span style="text-align:center">${m.icon}<br>${m.name.replace('essen', '').replace('Frühstück', 'Früh&shy;stück')}</span>`).join('')}
        ${tage.map((d) => `<b style="${iso(d) === h ? 'color:var(--salbei-dunkel)' : ''}">${TAGKURZ[d.getDay()]} ${d.getDate()}.</b>${MAHLZEITEN.map((m) => {
          const belegt = state.plan.some((p) => p.date === iso(d) && p.meal === m.id);
          return `<button class="chip" style="min-height:44px;padding:4px;${belegt ? 'background:var(--beige)' : ''}" data-act="p-ziel" data-datum="${iso(d)}" data-mahl="${m.id}" aria-label="${TAGNAMEN[d.getDay()]} ${m.name}">${belegt ? '•' : '＋'}</button>`;
        }).join('')}`).join('')}
      </div>
      <p class="small muted" style="margin-top:10px">• = dort steht schon etwas (es wird dazugelegt)</p>`;
  };
  sheetOeffnen(html(), {
    'p-w': (el) => { offset += +el.dataset.d; sheetInhalt(html()); },
    'p-pers': (el) => { pers = Math.max(1, Math.min(30, pers + +el.dataset.d)); sheetInhalt(html()); },
    'p-ziel': (el) => {
      const { datum, mahl } = el.dataset;
      const d = vonIso(datum);
      const m = MAHLZEITEN.find((x) => x.id === mahl);
      if (opt.verschiebe) aendern('plan', opt.verschiebe, { date: datum, meal: mahl });
      else planAbgleichen(speichern('plan', { date: datum, meal: mahl, title: opt.title, recipeId: opt.recipeId || null, persons: pers }));
      sheetZu();
      toast(`${opt.title} → ${TAGKURZ[d.getDay()]} ${m.name}`);
    },
  });
}

const aktionen = {
  woche: (el) => { ansicht.wocheOffset += +el.dataset.d; zeichnen(); window.scrollTo(0, 0); },
  heute: () => { ansicht.wocheOffset = 0; zeichnen(); },
  leer: (el) => waehlen(el.dataset.datum, el.dataset.mahl),
  eintrag: (el) => eintragOeffnen(el.dataset.id),
};

export default { render, nachher, aktionen };
