// Vorrat: Kühlschrank, Gefrierschrank, Vorratsschrank
import { state, speichern, aendern, loeschen, einstellungen } from '../store.js';
import { mengeText, EINHEITEN, nachschlagen, gross } from '../parser.js';
import { LAGERORTE } from '../data/lebensmittel.js';
import { baldAblaufend, vorschlaege } from '../suggest.js';
import { esc, ansicht, zeichnen, toast, ablaufText, tageBis, sheetOeffnen, sheetZu, sheetKopf, fotoHtml, emojiFuer } from '../ui.js';
import { schnellEingabe, zahlFeld } from './eingabe.js';
import { kiBereit } from '../ai.js';
import { ideenOeffnen } from './rezepte.js';

function render() {
  const ort = ansicht.vorratOrt;
  const items = state.pantry.filter((p) => (p.storage || 'k') === ort).sort((a, b) => {
    const ta = tageBis(a.expires), tb = tageBis(b.expires);
    if (ta != null && tb != null && ta !== tb) return ta - tb;
    if (ta != null && tb == null) return -1;
    if (tb != null && ta == null) return 1;
    return a.name.localeCompare(b.name, 'de');
  });
  const bald = baldAblaufend(state.pantry, 3);
  return `
    <div class="head"><div><h1>Vorrat</h1><div class="sub">${state.pantry.length} Lebensmittel zu Hause</div></div>
      <div class="head-actions"><button class="icon-btn salbei" data-act="kochen" aria-label="Was kann ich kochen?">👩‍🍳</button></div></div>

    ${bald.length ? `<div class="notice">⏰ Bald verbrauchen: <b>${bald.map((p) => esc(p.name)).join(', ')}</b>
      <button class="link-btn" data-act="kochen" style="display:block;padding:6px 0 0;color:#8a4733">Was kann ich daraus kochen? ›</button></div>` : ''}

    <div class="seg">${Object.entries(LAGERORTE).map(([k, v]) => {
      const n = state.pantry.filter((p) => (p.storage || 'k') === k).length;
      return `<button class="${k === ort ? 'on' : ''}" data-act="ort" data-ort="${k}">${v.icon} ${{ k: 'Kühlschrank', g: 'Tiefkühl', v: 'Vorrat' }[k]}<br><small style="font-weight:500">${n}</small></button>`;
    }).join('')}</div>

    <div class="search" style="margin-bottom:12px"><input class="input" placeholder="＋ In den ${LAGERORTE[ort].name} legen" data-enter="hinzu" enterkeyhint="done" autocomplete="off"></div>

    ${items.length ? `<div class="card" style="padding:4px 12px"><ul class="list">${items.map((p) => `
      <li class="row">
        <div class="grow" data-act="bearbeiten" data-id="${esc(p.id)}" style="cursor:pointer">
          <div class="title">${esc(p.name)}</div>
          <div class="meta">${ablaufText(p.expires) || '<span class="muted">kein Ablaufdatum</span>'}</div>
        </div>
        <span class="qty">${esc(mengeText(p.qty, p.unit))}</span>
        ${p.qty != null && !p.unit && p.qty > 1 ? `<button class="icon-btn" style="width:42px;height:42px;font-size:20px" data-act="minus" data-id="${esc(p.id)}" aria-label="Eins weniger">−</button>` : ''}
        <button class="icon-btn" style="width:42px;height:42px;font-size:16px" data-act="weg" data-id="${esc(p.id)}" aria-label="Aufgebraucht">✓</button>
      </li>`).join('')}</ul></div>
      <p class="small muted" style="text-align:center;margin-top:8px">✓ = aufgebraucht · Tippen zum Bearbeiten</p>`
    : `<div class="card empty"><span class="big">${LAGERORTE[ort].icon}</span>Hier ist noch nichts.<br>Tippe aufs Mikrofon und sag z. B.<br><i>„Ich habe noch drei Paprika, Feta und Eier.“</i></div>`}
  `;
}

function bearbeitenOeffnen(id) {
  const p = state.pantry.find((x) => x.id === id);
  if (!p) return;
  sheetOeffnen(`${sheetKopf('Lebensmittel')}
    <label class="field"><span>Name</span><input class="input" id="v-name" value="${esc(p.name)}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label class="field"><span>Menge</span><input class="input" id="v-menge" inputmode="decimal" value="${zahlFeld(p.qty)}" placeholder="optional"></label>
      <label class="field"><span>Einheit</span><select class="input" id="v-einheit">${EINHEITEN.map((u) => `<option value="${u}" ${u === (p.unit || '') ? 'selected' : ''}>${u || 'Stück'}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span>Wo?</span><select class="input" id="v-ort">${Object.entries(LAGERORTE).map(([k, v]) => `<option value="${k}" ${k === p.storage ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select></label>
    <label class="field"><span>Haltbar bis (optional)</span><input class="input" id="v-ablauf" type="date" value="${esc(p.expires || '')}"></label>
    <div class="btn-row"><button class="btn danger" data-act="v-weg">Entfernen</button><button class="btn" data-act="v-ok">Speichern</button></div>`, {
    'v-ok': () => {
      const name = gross(document.getElementById('v-name').value.trim()) || p.name;
      const q = parseFloat(document.getElementById('v-menge').value.replace(',', '.'));
      const ort = document.getElementById('v-ort').value;
      const key = nachschlagen(name, state.settings.foodMemory).key;
      aendern('pantry', id, { name, key, qty: isNaN(q) ? null : q, unit: document.getElementById('v-einheit').value, storage: ort, expires: document.getElementById('v-ablauf').value || null });
      if (ort !== p.storage) {
        const mem = { ...(state.settings.foodMemory || {}) };
        mem[key] = { ...(mem[key] || {}), storage: ort, cat: mem[key]?.cat || nachschlagen(name).cat };
        einstellungen({ foodMemory: mem });
      }
      sheetZu();
    },
    'v-weg': () => { sheetZu(); wegNehmen(id); },
  });
}

function wegNehmen(id) {
  const k = state.pantry.find((x) => x.id === id);
  if (!k) return;
  loeschen('pantry', id);
  toast(`${k.name} aufgebraucht`, () => speichern('pantry', { ...k }));
}

/** „Was kann ich kochen?“ */
export function kochenOeffnen() {
  const v = vorschlaege(state.recipes, state.pantry, state.settings.foodMemory, { max: 8 });
  sheetOeffnen(`${sheetKopf('👩‍🍳 Was kann ich kochen?')}
    ${v.length ? v.map((x) => `
      <a class="card sugg" href="#/rezept/${esc(x.recipe.id)}" style="text-decoration:none;color:inherit;display:flex">
        <div class="ph">${fotoHtml(x.recipe.photoId, emojiFuer(x.recipe))}</div>
        <div style="flex:1;min-width:0">
          <h3>${esc(x.recipe.title)}</h3>
          <div class="bar"><i style="width:${Math.round(x.anteil * 100)}%"></i></div>
          <div class="small ing-have">✓ ${esc(x.da.join(', '))}</div>
          ${x.fehlt.length ? `<div class="small ing-miss">✗ fehlt: ${esc(x.fehlt.join(', '))}</div>` : '<div class="small ing-have"><b>Alles da!</b></div>'}
          ${x.bald.length ? `<div class="small" style="color:#b0583f">⏰ verbraucht: ${esc(x.bald.join(', '))}</div>` : ''}
        </div>
      </a>`).join('') : `<div class="empty"><span class="big">🍳</span>${state.recipes.length ? 'Kein Rezept passt zu dem, was gerade da ist.' : 'Noch keine Rezepte gespeichert.'}</div>`}
    ${kiBereit() ? '<button class="btn soft block" data-act="k-ideen">✨ Neue Ideen von der KI</button>' : ''}`, {
    'k-ideen': () => ideenOeffnen(),
  });
}

const aktionen = {
  ort: (el) => { ansicht.vorratOrt = el.dataset.ort; zeichnen(); },
  hinzu: (el) => {
    const t = el.value.trim();
    if (!t) return;
    const ortGenannt = /kühlschrank|gefrier|tiefkühl|vorratsschrank|speis/i.test(t);
    schnellEingabe(t, 'vorrat', ortGenannt ? null : ansicht.vorratOrt);
    el.value = '';
  },
  bearbeiten: (el) => bearbeitenOeffnen(el.dataset.id),
  minus: (el) => { const p = state.pantry.find((x) => x.id === el.dataset.id); if (p) aendern('pantry', p.id, { qty: p.qty - 1 }); },
  weg: (el) => wegNehmen(el.dataset.id),
  kochen: () => kochenOeffnen(),
};

export default { render, aktionen };
