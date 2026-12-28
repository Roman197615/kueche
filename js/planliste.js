// Wochenplan ↔ Einkaufsliste: Jedes Gericht trägt seine Zutaten ein und nimmt genau diese wieder mit.
//
// Ein Artikel merkt sich, woraus seine Menge besteht:
//   quellen: [{ plan, titel, qty, unit }]  – Anteile aus dem Wochenplan
//   basis:   [{ qty, unit, titel: [] }]    – selbst hinzugefügt bzw. schon vor dieser Funktion vorhanden
// Die angezeigte Menge wird daraus berechnet. Artikel ohne beides bleiben unangetastet.
import { basis, nachschlagen, mengeText } from './parser.js';
import { skalieren, vorratIndex, istBasis, kaufMenge } from './shopping.js';

function summieren(anteile) {
  const m = new Map();
  for (const a of anteile) {
    const u = a.unit || '';
    if (!m.has(u)) m.set(u, { unit: u, qty: null });
    if (a.qty != null) m.get(u).qty = (m.get(u).qty || 0) + a.qty;
  }
  return [...m.values()];
}

/** Menge, Hinweis und „schon zu Hause“ eines Artikels neu ausrechnen */
export function berechnen(it, pantry, memory = {}) {
  const quellen = it.quellen || [], eigene = it.basis || [];
  const vorrat = vorratIndex(pantry, memory).get(it.key) || [];
  const hinweise = [];
  let brauchen = summieren(quellen);
  let zuHause = null; // Text, falls aus dem Wochenplan nichts gekauft werden muss
  if (quellen.length && !it.doch) {
    if (!vorrat.length) {
      if (istBasis(it.key) && !eigene.length) zuHause = 'Grundzutat – nur kaufen, wenn aus';
    } else if (vorrat.some((x) => x.qty == null)) zuHause = 'im Vorrat';
    else {
      const rest = [];
      for (const t of brauchen) {
        const gleich = vorrat.filter((x) => x.unit === t.unit);
        if (t.qty == null) continue;
        if (!gleich.length) {
          rest.push(t);
          hinweise.push(`${vorrat.map((x) => mengeText(x.qty, x.unit) || 'etwas').join(', ')} im Vorrat – reicht das?`);
          continue;
        }
        const da = gleich.reduce((a, x) => a + x.qty, 0);
        if (t.qty - da > 0.0001) { rest.push({ ...t, qty: t.qty - da }); hinweise.push(`${mengeText(da, t.unit)} schon da`); }
        else hinweise.push(`${mengeText(da, t.unit)} im Vorrat`);
      }
      if (!rest.length) zuHause = hinweise.join(' · ') || 'im Vorrat';
      else brauchen = rest;
    }
  }
  const covered = !!zuHause && !eigene.length;
  if (zuHause && eigene.length) brauchen = []; // Selbst Hinzugefügtes wird gekauft, der Plan-Anteil ist gedeckt
  const roh = summieren([...brauchen, ...eigene]).map((t) => kaufMenge(t));
  const extra = roh.map((t) => t.hinweis).filter(Boolean);
  let teile = roh.filter((t) => t.qty != null || t.unit).map((t) => ({ qty: t.qty, unit: t.unit }));
  const eins = teile.length <= 1;
  const rezepte = [...new Set([...quellen.map((q) => q.titel), ...eigene.flatMap((b) => b.titel || [])])];
  const hinweis = [covered ? zuHause : it.doch ? 'trotzdem kaufen' : [...new Set(hinweise)].join(' · '), ...extra].filter(Boolean).join(' · ');
  return {
    ...it,
    qty: eins ? teile[0]?.qty ?? null : null,
    unit: eins ? teile[0]?.unit || '' : '',
    teile: eins ? null : teile,
    mengen: eins ? null : teile.map((t) => mengeText(t.qty, t.unit)).filter(Boolean).join(' + '),
    recipes: rezepte,
    hinweis: hinweis || null,
    covered,
  };
}

/** Bestehenden Artikel so vorbereiten, dass man Anteile dazurechnen kann – seine Menge bleibt erhalten */
export function mitHerkunft(x) {
  if (x.quellen || x.basis) return { ...x, quellen: [...(x.quellen || [])], basis: [...(x.basis || [])] };
  const b = basis(x.qty, x.unit);
  return { ...x, quellen: [], basis: x.covered ? [] : [{ qty: b.qty, unit: b.unit, titel: x.recipes || [] }] };
}

/**
 * Liste an einen Plan-Eintrag angleichen. Reine Berechnung, speichert nichts.
 * planId: betroffener Eintrag · neu: { entry, recipe } oder null (Gericht weg)
 * → { save: [artikel], remove: [id] }. Abgehakte Artikel (schon im Korb) bleiben, wie sie sind.
 */
export function abgleich(shopping, planId, neu, pantry, memory = {}) {
  const liste = new Map(shopping.map((x) => [x.id, x]));
  const geaendert = new Set();
  const weg = [];
  for (const x of shopping) {
    if (x.checked || !x.quellen?.some((q) => q.plan === planId)) continue;
    liste.set(x.id, { ...mitHerkunft(x), quellen: x.quellen.filter((q) => q.plan !== planId) });
    geaendert.add(x.id);
  }
  if (neu?.recipe) {
    const { entry, recipe } = neu;
    const zut = skalieren(recipe.ingredients || [], recipe.servings || 4, entry.persons || recipe.servings || 4);
    let nr = 0;
    for (const z of zut) {
      if (!z.name) continue;
      const info = nachschlagen(z.name, memory);
      const b = basis(z.qty, z.unit);
      // Liegt genau dieser Anteil schon im Korb, nicht ein zweites Mal auf die Liste setzen
      if (shopping.some((x) => x.checked && x.key === info.key && x.quellen?.some((q) => q.plan === planId && q.titel === recipe.title))) continue;
      const passend = [...liste.values()].filter((x) => !x.checked && x.key === info.key);
      const da = passend.find((x) => x.quellen) || passend.find((x) => !x.covered) || passend[0];
      const it = da ? mitHerkunft(da) : { id: `p-${planId}-${nr++}`, name: z.name, key: info.key, cat: info.cat, checked: false, source: 'plan', quellen: [], basis: [] };
      it.quellen.push({ plan: planId, titel: recipe.title, qty: b.qty, unit: b.unit });
      liste.set(it.id, it);
      geaendert.add(it.id);
    }
  }
  const save = [];
  for (const id of geaendert) {
    const it = liste.get(id);
    if (!it.quellen.length && !it.basis.length) { if (shopping.some((x) => x.id === id)) weg.push(id); }
    else save.push(berechnen(it, pantry, memory));
  }
  return { save, remove: weg };
}

/** Personenzahl eines Gerichts geändert: nur dessen noch offene Anteile umrechnen */
export function umrechnen(shopping, planId, faktor, pantry, memory = {}) {
  const save = shopping
    .filter((x) => !x.checked && x.quellen?.some((q) => q.plan === planId))
    .map((x) => berechnen({ ...mitHerkunft(x), quellen: x.quellen.map((q) => (q.plan === planId && q.qty != null ? { ...q, qty: q.qty * faktor } : q)) }, pantry, memory));
  return { save, remove: [] };
}
