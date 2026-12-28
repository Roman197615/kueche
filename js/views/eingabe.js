// Spracheingabe → Erkennen → Prüfen → Speichern (für Vorrat, Einkauf, Entfernen, Wochenplan, Rezepte)
import { state, speichern, loeschen, einstellungen } from '../store.js';
import {
  lebensmittelErkennen, absichtErkennen, planErkennen, rezeptErkennen, rezeptFinden, nachschlagen,
  basis, mengeText, EINHEITEN, ZIELE, MAHLZEITEN, gross,
} from '../parser.js';
import { KATEGORIEN, LAGERORTE } from '../data/lebensmittel.js';
import { zusammenfuehren } from '../shopping.js';
import { berechnen, mitHerkunft } from '../planliste.js';
import { planAbgleichen } from '../planaktion.js';
import { kiBereit, kiVerstehen } from '../ai.js';
import { spracheMoeglich, zuhoeren, stoppen } from '../voice.js';
import {
  esc, ansicht, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf, toast, wochenStart, wocheTage, TAGKURZ, datumKurz, iso, heute,
 rezeptArt } from '../ui.js';
import { entwurfSetzen } from './rezept-form.js';

const MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"/></svg>';

const BEISPIELE = {
  vorrat: '„Ich habe noch <b>drei Paprika, zwei Zucchini, Feta, Eier</b> und <b>einen Becher Sauerrahm</b>.“<br>„Im Gefrierschrank: <b>ein halbes Kilo Faschiertes</b>.“',
  einkauf: '„<b>Milch, Brot</b> und <b>500 g Topfen</b> auf die Einkaufsliste.“',
  entfernen: '„Die <b>Milch</b> ist aus und die <b>Paradeiser</b> sind aufgebraucht.“',
  plan: '„<b>Montag Mittag</b> Spaghetti Bolognese, <b>Dienstag abends</b> Gemüsecurry.“',
  rezept: '„Rezept für <b>Zucchini-Nudeln</b> für 4 Personen. Zutaten: 500 g Spaghetti, 2 Zucchini … Zubereitung: Nudeln kochen, dann …“',
  null: '„Ich habe noch drei Paprika …“ · „Milch auf die Einkaufsliste“ · „Montag Mittag Lasagne“ · „Der Topfen ist aus“',
};

function kontextZiel() {
  switch (ansicht.route) {
    case 'vorrat': return 'vorrat';
    case 'einkauf': return 'einkauf';
    case 'woche': return 'plan';
    case 'rezepte': case 'rezept': return 'rezept';
    default: return null;
  }
}

// ═══════════════ 1. Sprechen / Tippen ═══════════════

let sp = { text: '', ziel: null, hoert: false, stop: null, laedt: false };

export function spracheOeffnen(ziel = undefined, vorText = '') {
  sp = { text: vorText, ziel: ziel === undefined ? kontextZiel() : ziel, hoert: false, stop: null, laedt: false };
  sheetOeffnen(spracheHtml(), spracheAktionen, () => { stoppen(); sp.hoert = false; });
  if (!spracheMoeglich) setTimeout(() => document.getElementById('sp-text')?.focus(), 250);
}

function spracheHtml() {
  const z = sp.ziel;
  const ki = kiBereit();
  return `
    ${sheetKopf('Sag es mir')}
    <div class="examples">${BEISPIELE[z] || BEISPIELE.null}</div>
    ${spracheMoeglich ? `
      <button class="mic-big ${sp.hoert ? 'live' : ''}" data-act="mic" aria-label="${sp.hoert ? 'Zuhören beenden' : 'Sprechen'}">${MIC_SVG}</button>
      <div class="mic-hint" id="mic-hint">${sp.hoert ? 'Ich höre zu … tippe zum Beenden' : 'Tippe aufs Mikrofon und sprich'}</div>` : `
      <div class="mic-hint">Tippe ins Feld und nutze das <b>🎤 auf der Tastatur</b> zum Diktieren.</div>`}
    <textarea class="input" id="sp-text" data-input="sp-text" placeholder="${spracheMoeglich ? '… oder hier tippen' : 'Hier diktieren oder tippen'}">${esc(sp.text)}</textarea>
    <div class="interim" id="sp-interim"></div>
    <div class="section-label">Wohin damit?</div>
    <div class="chips wrap">
      <button class="chip ${z == null ? 'on' : ''}" data-act="sp-ziel" data-ziel="">✨ Automatisch</button>
      ${Object.entries(ZIELE).map(([k, v]) => `<button class="chip ${z === k ? 'on' : ''}" data-act="sp-ziel" data-ziel="${k}">${v.icon} ${v.name.replace(/^(In den|Auf die|Aus dem) /, '')}</button>`).join('')}
    </div>
    <button class="btn block" data-act="verstehen" style="margin-top:12px" ${sp.laedt ? 'disabled' : ''}>${sp.laedt ? 'Einen Moment …' : 'Weiter ›'}</button>
    <p class="small muted" style="text-align:center;margin-top:10px">${ki ? '✨ KI hilft beim Verstehen' : 'Erkennung ohne KI'}${!ki && state.settings.geminiKey && !navigator.onLine ? ' (offline)' : ''}</p>`;
}

function textAusFeld() {
  const t = document.getElementById('sp-text');
  if (t) sp.text = t.value;
  return sp.text;
}

const spracheAktionen = {
  'sp-text': (el) => { sp.text = el.value; },
  'sp-ziel': (el) => { textAusFeld(); sp.ziel = el.dataset.ziel || null; sheetInhalt(spracheHtml()); },
  mic: () => {
    textAusFeld();
    if (sp.hoert) { stoppen(); sp.hoert = false; sheetInhalt(spracheHtml()); return; }
    sp.hoert = true;
    sheetInhalt(spracheHtml());
    zuhoeren({
      onTeil: (t) => { const el = document.getElementById('sp-interim'); if (el) el.textContent = t; },
      onFertig: (t) => {
        if (!t) return;
        sp.text = (textAusFeld().trim() + (sp.text.trim() ? ', ' : '') + t).trim();
        const el = document.getElementById('sp-text'); if (el) el.value = sp.text;
        const i = document.getElementById('sp-interim'); if (i) i.textContent = '';
      },
      onEnde: (grund) => {
        sp.hoert = false;
        if (document.getElementById('sp-text')) sheetInhalt(spracheHtml());
        if (grund === 'verweigert') toast('Mikrofon nicht erlaubt – bitte mit der Tastatur diktieren.');
      },
    });
  },
  verstehen: async () => {
    const text = textAusFeld().trim();
    if (!text) { toast('Sag oder tippe zuerst etwas 🙂'); return; }
    stoppen(); sp.hoert = false;
    const ws = wochenStart(heute(), ansicht.wocheOffset);
    let ziel = sp.ziel || absichtErkennen(text, kontextZiel());
    let ergebnis = null;
    if (kiBereit()) {
      sp.laedt = true; sheetInhalt(spracheHtml());
      try {
        ergebnis = await kiVerstehen(text, { ziel: sp.ziel || kontextZiel(), wocheStart: ws, standardPersonen: state.settings.persons });
        if (!sp.ziel && ergebnis.ziel) ziel = ergebnis.ziel;
      } catch (e) {
        console.warn(e);
        toast('KI gerade nicht erreichbar – ich erkenne es ohne KI.');
      }
      sp.laedt = false;
    }
    if (!ziel) ziel = 'einkauf';
    pruefenOeffnen({ ziel, text, ki: ergebnis, wocheStart: ws });
  },
};

// ═══════════════ 2. Prüfen ═══════════════

let pr = null; // { ziel, text, items, plan, ki, wocheStart }

function ohneKi(ziel, text, ws) {
  const mem = state.settings.foodMemory || {};
  if (ziel === 'plan') return { plan: planErkennen(text, state.recipes, ws, state.settings.persons) };
  if (ziel === 'rezept') return { rezept: rezeptErkennen(text, mem, state.settings.persons) };
  return { items: lebensmittelErkennen(text, mem) };
}

export function pruefenOeffnen({ ziel, text, ki = null, wocheStart: ws, items = null }) {
  pr = { ziel, text, ki, wocheStart: ws || wochenStart(heute(), ansicht.wocheOffset), items: [], plan: [] };
  befuellen(items);
  if (pr.ziel === 'rezept') return rezeptUebernehmen();
  sheetOeffnen(pruefenHtml(), pruefenAktionen);
}

function befuellen(itemsVorgabe = null) {
  const { ziel, text, ki } = pr;
  if (ziel === 'plan') {
    pr.plan = ki?.plan?.length ? ki.plan : ohneKi('plan', text, pr.wocheStart).plan;
    const tage = wocheTage(pr.wocheStart).map(iso);
    const h = iso(heute());
    for (const p of pr.plan) if (!p.date) p.date = tage.includes(h) ? h : tage[0];
  } else if (ziel !== 'rezept') {
    if (itemsVorgabe) pr.items = itemsVorgabe;
    else if (!pr.items.length) pr.items = ki?.items?.length ? ki.items : ohneKi(ziel, text).items;
  }
}

function rezeptUebernehmen() {
  const r = pr.ki?.rezept || ohneKi('rezept', pr.text).rezept;
  entwurfSetzen({ ...r, _neu: true });
  sheetZu();
  if (location.hash === '#/rezept-neu') window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = '#/rezept-neu';
  toast('Rezept erkannt – bitte kurz prüfen.');
}

function einheitOptionen(sel) {
  return EINHEITEN.map((u) => `<option value="${u}" ${u === (sel || '') ? 'selected' : ''}>${u || 'Stück'}</option>`).join('');
}

function vorratTreffer(item) {
  const k = item.key || nachschlagen(item.name, state.settings.foodMemory).key;
  return state.pantry.filter((p) => (p.key || nachschlagen(p.name).key) === k);
}

function pruefenHtml() {
  const z = pr.ziel;
  const zielChips = `
    <div class="chips wrap" style="margin-bottom:12px">
      ${Object.entries(ZIELE).map(([k, v]) => `<button class="chip ${z === k ? 'on' : ''}" data-act="pr-ziel" data-ziel="${k}">${v.icon} ${v.name.replace(/^(In den|Auf die|Aus dem) /, '')}</button>`).join('')}
    </div>`;
  let inhalt = '';
  if (z === 'plan') inhalt = planHtml();
  else inhalt = itemsHtml();
  const knopf = { vorrat: 'In den Vorrat legen', einkauf: 'Auf die Einkaufsliste', entfernen: 'Aus dem Vorrat nehmen', plan: 'In den Wochenplan' }[z];
  const anzahl = z === 'plan' ? pr.plan.length : pr.items.length;
  return `
    ${sheetKopf('Passt das so?')}
    <p class="small muted" style="margin:-6px 0 10px">„${esc(pr.text.length > 140 ? pr.text.slice(0, 140) + ' …' : pr.text)}“${pr.ki ? ' · ✨ KI' : ''}</p>
    ${zielChips}
    ${inhalt}
    <div class="btn-row" style="margin-top:14px">
      <button class="btn beige" data-act="pr-zurueck">‹ Ändern</button>
      <button class="btn" data-act="pr-speichern" ${anzahl ? '' : 'disabled'}>${knopf}</button>
    </div>`;
}

function itemsHtml() {
  const z = pr.ziel;
  if (!pr.items.length) {
    return `<div class="empty"><span class="big">🤔</span>Ich habe nichts erkannt.<br>Füge selbst etwas hinzu oder ändere den Text.</div>
      <button class="btn soft block" data-act="pr-neu">＋ Eintrag hinzufügen</button>`;
  }
  return pr.items.map((it, i) => {
    let zusatz = '';
    if (z === 'vorrat') {
      zusatz = `<select class="input" data-change="pr-ort" data-i="${i}">${Object.entries(LAGERORTE).map(([k, v]) => `<option value="${k}" ${it.storage === k ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select>
        <input class="input" type="date" data-change="pr-ablauf" data-i="${i}" value="${esc(it.expires || '')}" aria-label="Ablaufdatum" style="min-height:38px;padding:6px 8px;font-size:14px">`;
    } else if (z === 'einkauf') {
      zusatz = `<select class="input" data-change="pr-kat" data-i="${i}">${Object.entries(KATEGORIEN).map(([k, v]) => `<option value="${k}" ${it.cat === k ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select>`;
    } else if (z === 'entfernen') {
      const t = vorratTreffer(it);
      zusatz = t.length
        ? `<span class="small ing-have">✓ gefunden: ${t.map((p) => esc(`${p.name}${p.qty != null ? ' (' + mengeText(p.qty, p.unit) + ')' : ''}`)).join(', ')}</span>`
        : `<span class="small ing-miss">✗ nicht im Vorrat</span>`;
    }
    return `
      <div class="rv-item">
        <div class="q">
          <input class="input" inputmode="decimal" placeholder="Menge" data-input="pr-menge" data-i="${i}" value="${zahlFeld(it.qty)}">
          <select class="input" data-change="pr-einheit" data-i="${i}">${einheitOptionen(it.unit)}</select>
        </div>
        <div class="n">
          <input class="input" data-input="pr-name" data-change="pr-name-fertig" data-i="${i}" value="${esc(it.name)}">
          ${zusatz}
        </div>
        <button class="del" data-act="pr-weg" data-i="${i}" aria-label="Entfernen">✕</button>
      </div>`;
  }).join('') + `<button class="btn soft block" data-act="pr-neu" style="margin-top:6px">＋ Eintrag hinzufügen</button>`;
}

function planHtml() {
  if (!pr.plan.length) {
    return `<div class="empty"><span class="big">🗓️</span>Ich habe kein Gericht erkannt.<br>Sag z. B. „Montag Mittag Lasagne“.</div>
      <button class="btn soft block" data-act="pl-neu">＋ Mahlzeit hinzufügen</button>`;
  }
  const tage = [...wocheTage(pr.wocheStart), ...wocheTage(wochenStart(pr.wocheStart, 1))];
  return pr.plan.map((p, i) => `
    <div class="card" style="padding:12px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
        <select class="input" data-change="pl-tag" data-i="${i}">${tage.map((d) => `<option value="${iso(d)}" ${iso(d) === p.date ? 'selected' : ''}>${TAGKURZ[d.getDay()]}, ${datumKurz(d)}</option>`).join('')}</select>
        <select class="input" data-change="pl-mahl" data-i="${i}">${MAHLZEITEN.map((m) => `<option value="${m.id}" ${m.id === p.meal ? 'selected' : ''}>${m.icon} ${m.name}</option>`).join('')}</select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 40px;gap:8px;align-items:center">
        <input class="input" data-input="pl-titel" data-change="pl-titel-fertig" data-i="${i}" value="${esc(p.title)}">
        <button class="del mini-del" data-act="pl-weg" data-i="${i}" aria-label="Entfernen">✕</button>
      </div>
      <div class="small" style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span class="${p.recipeId ? 'ing-have' : 'muted'}">${p.recipeId ? '📖 aus deinen Rezepten' : '✎ ohne Rezept (nur Notiz)'}</span>
        <span class="stepper" style="transform:scale(.85);transform-origin:right"><button data-act="pl-pers" data-i="${i}" data-d="-1">−</button><span class="val">${esc(p.persons)} P.</span><button data-act="pl-pers" data-i="${i}" data-d="1">＋</button></span>
      </div>
    </div>`).join('') + `<button class="btn soft block" data-act="pl-neu">＋ Mahlzeit hinzufügen</button>`;
}

function neuZeichnen() { sheetInhalt(pruefenHtml()); }
export function zahlFeld(q) {
  return q == null || q === '' || isNaN(q) ? '' : String(Math.round(Number(q) * 100) / 100).replace('.', ',');
}
function zahlLesen(v) {
  v = String(v || '').trim().replace(',', '.');
  if (!v) return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

const pruefenAktionen = {
  'pr-ziel': (el) => {
    const neu = el.dataset.ziel;
    const warItems = pr.ziel !== 'plan' && pr.ziel !== 'rezept';
    pr.ziel = neu;
    if (neu === 'rezept') return rezeptUebernehmen();
    if (neu === 'plan') befuellen();
    else if (!warItems) { pr.items = []; befuellen(); }
    neuZeichnen();
  },
  'pr-zurueck': () => spracheOeffnen(pr.ziel, pr.text),
  'pr-menge': (el) => { pr.items[+el.dataset.i].qty = zahlLesen(el.value); },
  'pr-einheit': (el) => { pr.items[+el.dataset.i].unit = el.value; },
  'pr-name': (el) => { pr.items[+el.dataset.i].name = el.value; },
  'pr-name-fertig': (el) => {
    const it = pr.items[+el.dataset.i];
    if (!it) return;
    it.name = gross(el.value.trim());
    const info = nachschlagen(it.name, state.settings.foodMemory);
    it.key = info.key;
    if (!it.gelernt) { it.cat = info.cat; it.storage = info.storage; }
    neuZeichnen();
  },
  'pr-ort': (el) => { const it = pr.items[+el.dataset.i]; it.storage = el.value; it.gelernt = true; },
  'pr-kat': (el) => { const it = pr.items[+el.dataset.i]; it.cat = el.value; it.gelernt = true; },
  'pr-ablauf': (el) => { pr.items[+el.dataset.i].expires = el.value || null; },
  'pr-weg': (el) => { pr.items.splice(+el.dataset.i, 1); neuZeichnen(); },
  'pr-neu': () => {
    pr.items.push({ qty: null, unit: '', name: '', key: '', cat: 'sonst', storage: pr.ziel === 'vorrat' ? 'k' : 'k', expires: null });
    neuZeichnen();
    const inputs = document.querySelectorAll('#sheet [data-input="pr-name"]');
    inputs[inputs.length - 1]?.focus();
  },
  'pl-tag': (el) => { pr.plan[+el.dataset.i].date = el.value; },
  'pl-mahl': (el) => { pr.plan[+el.dataset.i].meal = el.value; },
  'pl-titel': (el) => { pr.plan[+el.dataset.i].title = el.value; },
  'pl-titel-fertig': (el) => {
    const p = pr.plan[+el.dataset.i];
    const f = rezeptFinden(el.value, state.recipes);
    p.recipeId = f ? f.recipe.id : null;
    if (f && f.score >= 0.85) p.title = f.recipe.title;
    neuZeichnen();
  },
  'pl-weg': (el) => { pr.plan.splice(+el.dataset.i, 1); neuZeichnen(); },
  'pl-neu': () => {
    pr.plan.push({ date: iso(heute()), meal: 'mittag', title: '', recipeId: null, persons: state.settings.persons });
    neuZeichnen();
  },
  'pl-pers': (el) => { const p = pr.plan[+el.dataset.i]; p.persons = Math.max(1, Math.min(20, p.persons + +el.dataset.d)); neuZeichnen(); },
  'pr-speichern': () => {
    // Werte aus noch fokussierten Feldern übernehmen
    document.querySelectorAll('#sheet [data-input="pr-name"]').forEach((el) => { const it = pr.items[+el.dataset.i]; if (it) it.name = el.value; });
    const ziel = pr.ziel;
    if (ziel === 'plan') return planSpeichern(pr.plan.filter((p) => p.title.trim()));
    const items = pr.items.filter((i) => i.name.trim()).map((i) => {
      const name = gross(i.name.trim());
      const info = nachschlagen(name, state.settings.foodMemory);
      return { ...i, name, key: info.key };
    });
    lernen(items);
    if (ziel === 'vorrat') vorratHinzufuegen(items);
    else if (ziel === 'einkauf') einkaufHinzufuegen(items);
    else if (ziel === 'entfernen') ausVorratNehmen(items);
    sheetZu();
  },
};

function lernen(items) {
  const neu = {};
  for (const it of items) if (it.gelernt && it.key) neu[it.key] = { cat: it.cat, storage: it.storage };
  if (Object.keys(neu).length) einstellungen({ foodMemory: { ...(state.settings.foodMemory || {}), ...neu } });
}

// ═══════════════ 3. Speichern (auch von anderen Seiten genutzt) ═══════════════

function rueckgaengigMacher() {
  const log = [];
  return {
    vorher(c, id) { const alt = state[c].find((x) => x.id === id); log.push([c, id, alt ? { ...alt } : null]); },
    neu(c, id) { log.push([c, id, null]); },
    undo() { for (const [c, id, alt] of log.reverse()) { if (alt) speichern(c, alt); else loeschen(c, id); } toast('Rückgängig gemacht'); },
  };
}

export function vorratHinzufuegen(items, still = false) {
  const u = rueckgaengigMacher();
  for (const it of items) {
    const b = basis(it.qty, it.unit);
    const gleich = state.pantry.find((p) => p.key === it.key && p.storage === it.storage && basis(p.qty, p.unit).unit === b.unit);
    if (gleich) {
      u.vorher('pantry', gleich.id);
      const a = basis(gleich.qty, gleich.unit);
      const qty = a.qty != null && b.qty != null ? a.qty + b.qty : (a.qty ?? b.qty);
      speichern('pantry', { ...gleich, qty, unit: b.unit || a.unit, expires: it.expires || gleich.expires || null });
    } else {
      const id = speichern('pantry', { name: it.name, key: it.key, qty: it.qty, unit: it.unit || '', storage: it.storage || 'k', cat: it.cat || 'sonst', expires: it.expires || null });
      u.neu('pantry', id);
    }
  }
  if (!still) toast(`${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'} im Vorrat`, () => u.undo());
}

export function einkaufHinzufuegen(items, still = false) {
  const u = rueckgaengigMacher();
  for (const it of items) {
    // Steht das schon aus dem Wochenplan auf der Liste? Dann dort dazurechnen (eine Zeile).
    const ausPlan = state.shopping.find((x) => !x.checked && x.key === it.key && (x.quellen || x.basis));
    if (ausPlan) {
      const neu = mitHerkunft(ausPlan);
      const b = basis(it.qty, it.unit);
      neu.basis.push({ qty: b.qty, unit: b.unit, titel: [] });
      u.vorher('shopping', ausPlan.id);
      speichern('shopping', berechnen(neu, state.pantry, state.settings.foodMemory));
      continue;
    }
    const gleich = zusammenfuehren(state.shopping.filter((x) => !x.covered), it);
    if (gleich) { u.vorher('shopping', gleich.id); speichern('shopping', gleich); }
    else {
      const id = speichern('shopping', { name: it.name, key: it.key, qty: it.qty, unit: it.unit || '', cat: it.cat || nachschlagen(it.name, state.settings.foodMemory).cat, checked: false, source: 'manual' });
      u.neu('shopping', id);
    }
  }
  if (!still) toast(`${items.length} auf der Einkaufsliste`, () => u.undo());
}

export function ausVorratNehmen(items) {
  const u = rueckgaengigMacher();
  let gefunden = 0;
  for (const it of items) {
    const t = vorratTreffer(it);
    if (!t.length) continue;
    gefunden++;
    const b = basis(it.qty, it.unit);
    let rest = b.qty;
    for (const p of t) {
      const a = basis(p.qty, p.unit);
      u.vorher('pantry', p.id);
      if (rest != null && a.qty != null && a.unit === b.unit && a.qty > rest) {
        speichern('pantry', { ...p, qty: a.qty - rest, unit: a.unit });
        rest = 0;
        break;
      }
      loeschen('pantry', p.id);
      if (rest != null && a.qty != null && a.unit === b.unit) rest -= a.qty;
      if (rest != null && rest <= 0) break;
    }
  }
  const nicht = items.length - gefunden;
  toast(`${gefunden} aus dem Vorrat genommen${nicht ? ` · ${nicht} nicht gefunden` : ''}`, gefunden ? () => u.undo() : null);
}

export // Torten & Co. ohne eigene Angabe: Stückzahl aus dem Rezept statt Personen im Haushalt
function planZahl(p) {
  const r = state.recipes.find((x) => x.id === p.recipeId);
  if (r && rezeptArt(r) === 'stueck' && (!p.persons || p.persons === state.settings.persons)) return r.servings || 1;
  return p.persons || state.settings.persons;
}

function planSpeichern(eintraege) {
  const u = rueckgaengigMacher();
  const listen = [];
  for (const p of eintraege) {
    const id = speichern('plan', { date: p.date, meal: p.meal, title: p.title.trim(), recipeId: p.recipeId || null, persons: planZahl(p) });
    u.neu('plan', id);
    listen.push(planAbgleichen(id));
  }
  sheetZu();
  toast(`${eintraege.length} ${eintraege.length === 1 ? 'Mahlzeit' : 'Mahlzeiten'} eingeplant`, () => { for (const l of listen.reverse()) l.zurueck(); u.undo(); });
}

/** Kurze Texteingabe (Einkauf/Vorrat-Feld): direkt speichern, ohne Prüf-Bildschirm */
export function schnellEingabe(text, ziel, storage = null) {
  const items = lebensmittelErkennen(text, state.settings.foodMemory || {});
  if (!items.length) {
    const name = gross(text.trim());
    if (!name) return;
    const info = nachschlagen(name, state.settings.foodMemory);
    items.push({ qty: null, unit: '', name, key: info.key, cat: info.cat, storage: info.storage, expires: null });
  }
  if (storage) for (const i of items) i.storage = storage;
  if (ziel === 'vorrat') vorratHinzufuegen(items);
  else einkaufHinzufuegen(items);
}
