// Startseite: persönliche Übersicht
import { state } from '../store.js';
import { MAHLZEITEN } from '../parser.js';
import { vorschlaege, baldAblaufend } from '../suggest.js';
import { anzeigeMenge } from '../shopping.js';
import { esc, heute, iso, wochenStart, wocheTage, TAGKURZ, datumLang, ablaufText, fotoHtml, emojiFuer, ansicht, zeichnen , mengeKurz } from '../ui.js';
import { neuVomAnderen, gesehenSetzen } from '../neues.js';
import { LAGERORTE } from '../data/lebensmittel.js';
import { kochenOeffnen } from './vorrat.js';
import { beispieleLaden } from './rezepte.js';

const SPAETER = 'kueche-sicherung-spaeter';
const TAG = 86400000;
/** Alle 30 Tage erinnern; „Später“ gibt eine Woche Ruhe. Es genügt, wenn einer von beiden sichert. */
function sicherungFaellig() {
  if (!state.recipes.length) return false;
  if (Date.now() - (state.settings.lastBackup || 0) < 30 * TAG) return false;
  return Date.now() - Number(localStorage.getItem(SPAETER) || 0) > 7 * TAG;
}

function gruss() {
  const h = new Date().getHours();
  if (h < 10) return 'Guten Morgen ☀️';
  if (h < 14) return 'Mahlzeit 🍲';
  if (h < 18) return 'Schönen Nachmittag ☕';
  return 'Guten Abend 🌙';
}

function naechsteMahlzeiten() {
  const h = iso(heute());
  const stunde = new Date().getHours();
  const reihenfolge = { fruehstueck: 0, jause: 1, mittag: 2, abend: 3 };
  const jetztIdx = stunde < 10 ? 0 : stunde < 14 ? 2 : stunde < 20 ? 3 : 4;
  return state.plan
    .filter((p) => p.date > h || (p.date === h && reihenfolge[p.meal] >= Math.min(jetztIdx, 3)))
    .sort((a, b) => (a.date === b.date ? reihenfolge[a.meal] - reihenfolge[b.meal] : a.date < b.date ? -1 : 1))
    .slice(0, 4);
}

function render() {
  const h = heute();
  const hIso = iso(h);
  const ws = wochenStart(h, 0);
  const tage = wocheTage(ws);
  const naechste = naechsteMahlzeiten();
  const offen = state.shopping.filter((x) => !x.checked && !x.covered);
  const bald = baldAblaufend(state.pantry, 3);
  const sugg = vorschlaege(state.recipes, state.pantry, state.settings.foodMemory, { max: 3 });
  const leer = !state.recipes.length && !state.pantry.length && !state.plan.length;
  const neu = neuVomAnderen();

  return `
    <div class="head">
      <div><div class="greeting">${gruss()}</div><h1 style="font-size:26px">${datumLang(h)}</h1></div>
      <div class="head-actions"><a class="icon-btn" href="#/einstellungen" aria-label="Einstellungen" style="text-decoration:none">⚙️</a></div>
    </div>

    ${neu.length ? `<div class="card salbei">
      <div class="card-title"><h2>🆕 Neu</h2><button class="link-btn" data-act="gesehen">Gesehen ✓</button></div>
      ${neu.map((p) => p.zeilen.map((z) => `<p style="margin:0 0 8px">${z.icon} <b>${esc(p.wer)}</b> ${esc(z.text)}:<br><span class="muted">${esc(z.namen.slice(0, 5).join(', '))}${z.namen.length > 5 ? ` … und ${z.namen.length - 5} mehr` : ''}</span></p>`).join('')).join('')}
    </div>` : ''}

    ${sicherungFaellig() ? `<div class="card beige">
      <div class="card-title"><h2>💾 Zeit für eine Sicherung</h2><button class="link-btn" data-act="sicherung-spaeter">Später</button></div>
      <p class="muted" style="margin-bottom:12px">${state.settings.lastBackup ? 'Die letzte ist über einen Monat alt.' : 'Ihr habt noch keine gemacht.'} So bleiben eure Rezepte auch dann erhalten, wenn einmal etwas schiefgeht.</p>
      <a class="btn soft block" href="#/einstellungen">Zu den Einstellungen</a>
    </div>` : ''}

    ${leer ? `<div class="card salbei">
      <h2 style="margin-bottom:6px">Willkommen in eurer Küche 🌿</h2>
      <p style="margin-bottom:12px">So geht's los: Tippe unten rechts aufs <b>Mikrofon</b> und sag, was im Kühlschrank ist – oder sprich euer erstes Rezept ein.</p>
      <button class="btn block" data-act="beispiele">Beispielrezepte laden</button>
    </div>` : ''}

    <div class="card">
      <div class="card-title"><h2>🗓️ Diese Woche</h2><a href="#/woche">Planen ›</a></div>
      <div class="weekstrip">${tage.map((d) => {
        const n = state.plan.filter((p) => p.date === iso(d)).length;
        return `<a href="#/woche" class="${iso(d) === hIso ? 'today' : ''}" data-act="zur-woche">${TAGKURZ[d.getDay()]}<b>${d.getDate()}</b><span class="dots">${'<i></i>'.repeat(Math.min(n, 4))}</span></a>`;
      }).join('')}</div>
    </div>

    <div class="card">
      <div class="card-title"><h2>🍽️ Als Nächstes</h2></div>
      ${naechste.length ? `<ul class="list">${naechste.map((p) => {
        const m = MAHLZEITEN.find((x) => x.id === p.meal);
        const d = p.date === hIso ? 'Heute' : p.date === iso(new Date(h.getTime() + 86400000)) ? 'Morgen' : TAGKURZ[new Date(p.date + 'T12:00').getDay()];
        const inner = `<span style="font-size:24px">${m.icon}</span><div class="grow"><div class="title">${esc(p.title)}</div><div class="meta">${d} · ${m.name} · ${mengeKurz(state.recipes.find((r) => r.id === p.recipeId), p.persons)}</div></div>${p.recipeId ? '<span class="muted">›</span>' : ''}`;
        return p.recipeId ? `<li><a class="row" href="#/rezept/${esc(p.recipeId)}" style="text-decoration:none;color:inherit">${inner}</a></li>` : `<li class="row">${inner}</li>`;
      }).join('')}</ul>` : `<p class="muted">Noch nichts geplant. <a href="#/woche">Jetzt planen</a></p>`}
    </div>

    ${bald.length ? `<div class="card" style="background:var(--terrakotta-hell);box-shadow:none">
      <div class="card-title"><h2>⏰ Bald verbrauchen</h2><a href="#/vorrat" style="color:#8a4733">Vorrat ›</a></div>
      <ul class="list">${bald.slice(0, 5).map((p) => `<li class="row" style="min-height:44px;border-color:rgba(200,130,107,.2)"><span class="grow title">${esc(p.name)}</span>${ablaufText(p.expires)}</li>`).join('')}</ul>
    </div>` : ''}

    <div class="card">
      <div class="card-title"><h2>👩‍🍳 Daraus kochen</h2>${state.pantry.length ? '<button class="link-btn" data-act="kochen">Mehr ›</button>' : ''}</div>
      ${sugg.length ? sugg.map((x) => `
        <a class="sugg" href="#/rezept/${esc(x.recipe.id)}" style="text-decoration:none;color:inherit;margin-bottom:12px">
          <div class="ph">${fotoHtml(x.recipe.photoId, emojiFuer(x.recipe))}</div>
          <div style="flex:1;min-width:0"><div class="title" style="font-weight:700">${esc(x.recipe.title)}</div>
            <div class="bar"><i style="width:${Math.round(x.anteil * 100)}%"></i></div>
            <div class="small">${x.fehlt.length ? `<span class="ing-miss">fehlt: ${esc(x.fehlt.slice(0, 3).join(', '))}${x.fehlt.length > 3 ? ' …' : ''}</span>` : '<span class="ing-have"><b>Alles da!</b></span>'}
            ${x.bald.length ? ` · <span style="color:#b0583f">⏰ ${esc(x.bald[0])}</span>` : ''}</div>
          </div></a>`).join('') : `<p class="muted">${state.recipes.length ? 'Sag mir, was im Kühlschrank ist – dann schlage ich passende Rezepte vor.' : 'Sobald Rezepte und Vorrat da sind, schlage ich hier passende Gerichte vor.'}</p>`}
    </div>

    <div class="card">
      <div class="card-title"><h2>🧺 Einkaufsliste</h2><a href="#/einkauf">${offen.length ? `${offen.length} offen ›` : 'Öffnen ›'}</a></div>
      ${offen.length ? `<ul class="list">${offen.slice(0, 5).map((x) => `<li class="row" style="min-height:44px"><span class="grow">${esc(x.name)}</span><span class="qty">${esc(anzeigeMenge(x))}</span></li>`).join('')}</ul>
        ${offen.length > 5 ? `<p class="small muted" style="margin-top:6px">… und ${offen.length - 5} mehr</p>` : ''}` : '<p class="muted">Nichts zu kaufen 🎉</p>'}
    </div>

    <div class="card">
      <div class="card-title"><h2>🥕 Zu Hause</h2><a href="#/vorrat">Vorrat ›</a></div>
      <div class="btn-row">${Object.entries(LAGERORTE).map(([k, v]) => `<button class="btn beige small" data-act="ort" data-ort="${k}" style="flex-direction:column;gap:0;min-height:64px">${v.icon}<span>${state.pantry.filter((p) => (p.storage || 'k') === k).length}</span></button>`).join('')}</div>
    </div>
  `;
}

const aktionen = {
  'sicherung-spaeter': () => { localStorage.setItem(SPAETER, String(Date.now())); zeichnen(); },
  gesehen: () => { gesehenSetzen(); zeichnen(); },
  kochen: () => kochenOeffnen(),
  beispiele: () => beispieleLaden(),
  ort: (el) => { ansicht.vorratOrt = el.dataset.ort; location.hash = '#/vorrat'; },
  'zur-woche': () => { ansicht.wocheOffset = 0; location.hash = '#/woche'; },
};

export default { render, aktionen };
