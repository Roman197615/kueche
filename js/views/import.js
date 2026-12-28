// Rezept aus Foto (auch handschriftlich) oder aus einem Link übernehmen. Danach prüft man es im Formular.
import { state, fotoSpeichern } from '../store.js';
import { esc, toast, bildVerkleinern, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf } from '../ui.js';
import { kiBereit, rezeptAusFotos, rezeptAusLink } from '../ai.js';
import { entwurfSetzen } from './rezept-form.js';

let lauf = 0; // wird das Fenster geschlossen, verfällt eine noch laufende Anfrage

function ohneKi(titel) {
  const grund = !navigator.onLine ? 'Dafür braucht es Internet.'
    : !state.settings.geminiKey ? 'Dafür braucht es die kostenlose KI. Trag in den Einstellungen einen Gemini-Schlüssel ein.'
      : 'Die KI ist ausgeschaltet. In den Einstellungen wieder einschalten.';
  sheetOeffnen(`${sheetKopf(titel)}<div class="notice">${grund}</div>
    <button class="btn block" data-act="einst">⚙️ Einstellungen</button>`, { einst: () => { sheetZu(); location.hash = '#/einstellungen'; } });
}

function warten(titel, text) {
  sheetInhalt(`${sheetKopf(titel)}<div class="loading" style="padding:30px 0"><div class="spinner"></div><p>${text}</p></div>`);
}

async function uebernehmen(nr, holen, nochmal, nichts) {
  try {
    const r = await holen();
    if (nr !== lauf) return;
    if (!r) { nochmal(nichts); return; }
    entwurfSetzen(r);
    sheetZu();
    location.hash = '#/rezept-neu';
    toast('Rezept erkannt – bitte kurz prüfen.');
  } catch (e) {
    console.warn(e);
    if (nr === lauf) nochmal(e instanceof SyntaxError ? nichts : e.message || 'Hat nicht geklappt.');
  }
}

export function fotoImportOeffnen() {
  if (!kiBereit()) return ohneKi('📷 Rezept aus Foto');
  const html = (fehler = '') => `${sheetKopf('📷 Rezept aus Foto')}
    ${fehler ? `<div class="notice">${esc(fehler)}</div>` : ''}
    <p class="muted" style="margin:-6px 0 14px">Gedruckt, handgeschrieben oder ein Screenshot (z. B. von Instagram oder TikTok). Geht das Rezept über mehrere Seiten, wähle alle Fotos aus. Sie bleiben als Original beim Rezept.</p>
    <label class="btn block">📷 Fotografieren oder auswählen<input type="file" accept="image/*" multiple data-change="bilder" hidden></label>`;
  lauf++;
  sheetOeffnen(html(), {
    bilder: async (el) => {
      const dateien = [...(el.files || [])].slice(0, 4);
      if (!dateien.length) return;
      const nr = ++lauf;
      warten('📷 Rezept aus Foto', 'Ich lese das Rezept …');
      await uebernehmen(nr, async () => {
        const bilder = [];
        for (const f of dateien) bilder.push(await bildVerkleinern(f, 1600, 1200000));
        const r = await rezeptAusFotos(bilder, { standardPersonen: state.settings.persons });
        if (!r || nr !== lauf) return r;
        const originale = [];
        for (const f of dateien) originale.push(await fotoSpeichern(await bildVerkleinern(f, 1600, 700000)));
        return { ...r, originale };
      }, (t) => sheetInhalt(html(t)), 'Auf dem Foto habe ich kein Rezept erkannt.');
    },
  }, () => { lauf++; });
}

export function linkImportOeffnen() {
  if (!kiBereit()) return ohneKi('🔗 Rezept aus Link');
  let link = '';
  const html = (fehler = '') => `${sheetKopf('🔗 Rezept aus Link')}
    ${fehler ? `<div class="notice">${esc(fehler)}</div>` : ''}
    <label class="field"><span>Link zum Rezept</span><input class="input" id="i-link" type="url" inputmode="url" autocomplete="off" placeholder="https://…" value="${esc(link)}" data-enter="holen"></label>
    <button class="btn block" data-act="holen">Rezept holen</button>`;
  lauf++;
  sheetOeffnen(html(), {
    holen: async () => {
      link = (document.getElementById('i-link')?.value || '').trim();
      const treffer = link.match(/https?:\/\/\S+/) || (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(link) ? [`https://${link}`] : null);
      if (!treffer) { toast('Bitte einen Link einfügen.'); return; }
      const url = treffer[0];
      const nr = ++lauf;
      warten('🔗 Rezept aus Link', 'Ich hole das Rezept …');
      await uebernehmen(nr, async () => {
        const r = await rezeptAusLink(url, { standardPersonen: state.settings.persons });
        return r && { ...r, notes: [r.notes, `Quelle: ${url}`].filter(Boolean).join('\n') };
      }, (t) => sheetInhalt(html(t)), 'Diese Seite konnte ich nicht lesen. Tipp: Mach Screenshots vom Rezept und nimm „Aus Foto“.');
    },
  }, () => { lauf++; });
}
