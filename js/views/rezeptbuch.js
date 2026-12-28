// Rezeptbuch bzw. einzelnes Rezept als PDF: teilen (mit „Drucken“) oder herunterladen.
import { state, foto } from '../store.js';
import { esc, toast, emojiFuer, sheetOeffnen, sheetInhalt, sheetZu, sheetKopf } from '../ui.js';
import { pdfErzeugen } from '../pdf.js';

/** Foto als RGB-JPEG mit bekannter Größe */
async function fotoFuerPdf(photoId) {
  const d = await foto(photoId);
  if (!d || !/^data:image\//.test(d)) return null;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = d; });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  const roh = atob(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
  return { bytes: Uint8Array.from(roh, (z) => z.charCodeAt(0)), w: c.width, h: c.height };
}

export async function rezeptPdf(rezepte, titel, buch = false) {
  let abgebrochen = false;
  const kopf = sheetKopf(buch ? '📕 Rezeptbuch' : '🖨️ Rezept als PDF');
  sheetOeffnen(`${kopf}<div class="loading" style="padding:30px 0"><div class="spinner"></div><p>Ich setze die Seiten …</p></div>`, {}, () => { abgebrochen = true; });
  try {
    const fotos = new Map();
    const originale = new Map();
    const laden = (id) => fotoFuerPdf(id).catch(() => null);
    for (const r of rezepte) {
      const f = r.photoId ? await laden(r.photoId) : null;
      if (f) fotos.set(r.id, f);
      originale.set(r.id, (await Promise.all((r.originale || []).map(laden))).filter(Boolean));
    }
    const blob = pdfErzeugen(rezepte, fotos, { buch, titel, originale });
    if (abgebrochen) return;
    const name = `${titel.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Rezept'}.pdf`;
    const datei = new File([blob], name, { type: 'application/pdf' });
    const kannTeilen = !!(navigator.canShare && navigator.canShare({ files: [datei] }));
    const url = URL.createObjectURL(blob);
    // Erst jetzt ein Knopf: Safari erlaubt Teilen nur direkt nach einem Antippen
    sheetOeffnen(`${kopf}<p class="muted" style="margin:-6px 0 14px">„${esc(name)}“ ist fertig.</p>
      <div class="stack">
        ${kannTeilen ? '<button class="btn block" data-act="teilen">🖨️ Drucken / Teilen / Sichern</button>' : ''}
        <a class="btn ${kannTeilen ? 'beige' : ''} block" href="${url}" download="${esc(name)}">⬇️ PDF herunterladen</a>
      </div>`, {
      teilen: async () => {
        try { await navigator.share({ files: [datei], title: titel }); sheetZu(); }
        catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt – bitte herunterladen.'); }
      },
    }, () => setTimeout(() => URL.revokeObjectURL(url), 60000));
  } catch (e) {
    console.error(e);
    sheetInhalt(`${kopf}<div class="notice">Das PDF konnte nicht erstellt werden.</div>`);
  }
}

export function rezeptbuchOeffnen() {
  const alle = [...state.recipes].sort((a, b) => a.title.localeCompare(b.title, 'de'));
  const gewaehlt = new Set(alle.map((r) => r.id));
  const html = () => `${sheetKopf('📕 Rezeptbuch')}
    <p class="muted" style="margin:-6px 0 8px">Welche Rezepte sollen hinein? <button class="link-btn" data-act="alle">${gewaehlt.size === alle.length ? 'Keine' : 'Alle'}</button></p>
    ${alle.map((r) => `<div class="row check-row" data-act="wahl" data-id="${esc(r.id)}"><span class="check" style="${gewaehlt.has(r.id) ? 'background:var(--salbei)' : ''}">${gewaehlt.has(r.id) ? '✓' : ''}</span><span style="font-size:22px">${emojiFuer(r)}</span><span class="grow title">${esc(r.title)}</span></div>`).join('')}
    <button class="btn block" data-act="los" style="margin-top:14px" ${gewaehlt.size ? '' : 'disabled'}>PDF erstellen (${gewaehlt.size})</button>`;
  sheetOeffnen(html(), {
    wahl: (el) => { const id = el.dataset.id; if (gewaehlt.has(id)) gewaehlt.delete(id); else gewaehlt.add(id); sheetInhalt(html()); },
    alle: () => { if (gewaehlt.size === alle.length) gewaehlt.clear(); else alle.forEach((r) => gewaehlt.add(r.id)); sheetInhalt(html()); },
    los: () => rezeptPdf(alle.filter((r) => gewaehlt.has(r.id)), 'Unsere Rezepte', true),
  });
}
