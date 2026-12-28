// Einkaufsliste aus dem Wochenplan, Mengen zusammenrechnen, Vorrat abziehen.
import { basis, nachschlagen, mengeText } from './parser.js';

// Grundzutaten, die man praktisch immer hat – kommen nicht automatisch auf die Liste
const BASIS = new Set(['salz', 'pfeffer', 'öl', 'olivenöl', 'wasser', 'zucker', 'essig', 'gewürze', 'paprikapulver', 'oregano', 'muskat', 'curry', 'kümmel', 'thymian', 'rosmarin', 'majoran', 'zimt', 'lorbeer', 'suppe']);
export function istBasis(key) { return BASIS.has(key); }

// Einheiten, die man nur ganz kauft (aufrunden) bzw. die man nicht „kauft“ (Löffel, Prise …)
const GANZ = new Set(['', 'Stk', 'Becher', 'Packung', 'Dose', 'Glas', 'Flasche', 'Bund', 'Kopf', 'Netz', 'Tube', 'Zehe']);
const LOEFFEL = new Set(['EL', 'TL', 'Prise', 'Msp', 'Schuss', 'Handvoll', 'Tasse', 'Scheibe']);
export function kaufMenge(e) {
  if (e.qty == null) return e;
  if (GANZ.has(e.unit)) return { ...e, qty: Math.max(1, Math.ceil(e.qty - 0.05)) };
  if (LOEFFEL.has(e.unit)) return { ...e, qty: null, unit: '', hinweis: [e.hinweis, `${mengeText(e.qty, e.unit)} fürs Rezept`].filter(Boolean).join(' · ') };
  return e;
}

/** Mengen eines Rezepts auf andere Personenanzahl umrechnen */
export function skalieren(zutaten, von, auf) {
  const f = von > 0 && auf > 0 ? auf / von : 1;
  return zutaten.map((z) => ({ ...z, qty: z.qty == null || z.qty === '' ? null : Number(z.qty) * f }));
}

/** Vorrat nach Schlüssel gruppieren: key → [{qty, unit, item}] */
export function vorratIndex(pantry, memory = {}) {
  const idx = new Map();
  for (const p of pantry) {
    const key = p.key || nachschlagen(p.name, memory).key;
    const b = basis(p.qty, p.unit);
    if (!idx.has(key)) idx.set(key, []);
    idx.get(key).push({ ...b, item: p });
  }
  return idx;
}

/**
 * Einkaufsliste erzeugen.
 * eintraege: Plan-Einträge (mit recipeId, persons)
 * → { liste: [...], zuHause: [...] }
 */
export function listeErzeugen(eintraege, rezepte, pantry, memory = {}) {
  const sammel = new Map(); // key|unit → {name, key, qty, unit, cat, recipes:Set, ohneMenge}
  for (const e of eintraege) {
    const r = rezepte.find((x) => x.id === e.recipeId);
    if (!r) continue;
    const zut = skalieren(r.ingredients || [], r.servings || 4, e.persons || r.servings || 4);
    for (const z of zut) {
      if (!z.name) continue;
      const info = nachschlagen(z.name, memory);
      const b = basis(z.qty, z.unit);
      const k = `${info.key}|${b.unit}`;
      if (!sammel.has(k)) sammel.set(k, { name: z.name, key: info.key, qty: null, unit: b.unit, cat: info.cat, recipes: new Set(), ohneMenge: false });
      const s = sammel.get(k);
      if (b.qty == null) s.ohneMenge = true;
      else s.qty = (s.qty || 0) + b.qty;
      s.recipes.add(r.title);
    }
  }

  const vorrat = vorratIndex(pantry, memory);
  const liste = [], zuHause = [];
  for (const s of sammel.values()) {
    const v = vorrat.get(s.key) || [];
    const eintrag = { name: s.name, key: s.key, qty: s.qty, unit: s.unit, cat: s.cat, recipes: [...s.recipes] };
    if (!v.length && istBasis(s.key)) { zuHause.push({ ...eintrag, hinweis: 'Grundzutat – nur kaufen, wenn aus' }); continue; }
    if (!v.length) { liste.push(eintrag); continue; }
    // Vorrat ohne Mengenangabe → gilt als vorhanden
    if (v.some((x) => x.qty == null)) { zuHause.push({ ...eintrag, hinweis: 'im Vorrat' }); continue; }
    const gleich = v.filter((x) => x.unit === s.unit);
    if (gleich.length && s.qty != null) {
      const da = gleich.reduce((a, x) => a + x.qty, 0);
      const rest = s.qty - da;
      if (rest <= 0.0001) zuHause.push({ ...eintrag, hinweis: `${mengeText(da, s.unit)} im Vorrat` });
      else liste.push({ ...eintrag, qty: rest, hinweis: `${mengeText(da, s.unit)} schon da` });
      continue;
    }
    if (s.qty == null) { zuHause.push({ ...eintrag, hinweis: 'im Vorrat' }); continue; }
    // andere Einheit (z. B. 3 Stück im Vorrat, Rezept braucht 200 g) → zur Sicherheit anzeigen
    const vt = v.map((x) => mengeText(x.qty, x.unit) || 'etwas').join(', ');
    liste.push({ ...eintrag, hinweis: `${vt} im Vorrat – reicht das?` });
  }
  return { liste: liste.map(kaufMenge), zuHause };
}

/** Mengenangabe eines Artikels, auch bei gemischten Einheiten („250 g + 1 Packung“) */
export function anzeigeMenge(it) { return it.mengen || mengeText(it.qty, it.unit); }

/** Eintrag zu bestehender Liste hinzufügen (gleiches Lebensmittel → Menge addieren) */
export function zusammenfuehren(vorhandene, neu) {
  const b = basis(neu.qty, neu.unit);
  const gleich = vorhandene.find((x) => !x.checked && x.key === neu.key && (basis(x.qty, x.unit).unit === b.unit || (x.qty == null && b.qty == null)));
  if (!gleich) return null;
  const a = basis(gleich.qty, gleich.unit);
  const qty = a.qty == null && b.qty == null ? null : (a.qty || 0) + (b.qty || 0);
  return { ...gleich, qty, unit: b.unit || a.unit };
}
