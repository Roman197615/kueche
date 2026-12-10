// Rezeptvorschläge aus dem, was zu Hause ist.
import { nachschlagen } from './parser.js';
import { istBasis } from './shopping.js';
import { tageBis } from './ui.js';

export { istBasis };

export function vorschlaege(rezepte, pantry, memory = {}, { max = 3, filter = null } = {}) {
  const vorrat = new Map();
  for (const p of pantry) {
    const key = p.key || nachschlagen(p.name, memory).key;
    const n = tageBis(p.expires);
    const alt = vorrat.get(key);
    if (!alt || (n != null && (alt.tage == null || n < alt.tage))) vorrat.set(key, { tage: n, item: p });
  }
  const ergebnis = [];
  for (const r of rezepte) {
    if (filter && !filter(r)) continue;
    const zut = (r.ingredients || []).filter((z) => z.name);
    if (!zut.length) continue;
    const da = [], fehlt = [], bald = [];
    let zaehlbar = 0, echteDa = 0;
    for (const z of zut) {
      const key = nachschlagen(z.name, memory).key;
      const v = vorrat.get(key);
      if (v) {
        da.push(z.name);
        if (!istBasis(key)) { zaehlbar++; echteDa++; }
        if (v.tage != null && v.tage <= 3) bald.push(z.name);
      } else if (!istBasis(key)) {
        fehlt.push(z.name);
        zaehlbar++;
      }
    }
    if (!echteDa) continue;
    const anteil = zaehlbar ? echteDa / zaehlbar : 0;
    ergebnis.push({ recipe: r, da, fehlt, bald, anteil, score: anteil + bald.length * 0.3 });
  }
  return ergebnis.sort((a, b) => b.score - a.score).slice(0, max);
}

/** Lebensmittel, die bald ablaufen (≤ tage) */
export function baldAblaufend(pantry, tage = 3) {
  return pantry
    .filter((p) => p.expires && tageBis(p.expires) <= tage)
    .sort((a, b) => (a.expires < b.expires ? -1 : 1));
}
