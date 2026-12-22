// „Neu von Anna / Roman“: was die andere Person seit dem letzten „Gesehen“ eingetragen hat.
import { state, ichEmail } from './store.js';
import { gross } from './parser.js';

const SCHLUESSEL = 'kueche-gesehen';

function gesehenSeit() {
  let t = Number(localStorage.getItem(SCHLUESSEL));
  if (!t) { t = Date.now(); localStorage.setItem(SCHLUESSEL, String(t)); } // erstes Mal: nichts nachträglich melden
  return t;
}

export function gesehenSetzen() {
  localStorage.setItem(SCHLUESSEL, String(Date.now()));
}

function vorname(email) {
  const m = String(email || '').split('@')[0].match(/^\p{L}+/u);
  return m ? gross(m[0]) : 'Jemand';
}

const BEREICHE = [
  { c: 'shopping', icon: '🧺', text: (n) => `${n === 1 ? 'hat 1 Sache' : `hat ${n} Sachen`} auf die Einkaufsliste gesetzt`, name: (x) => x.name, gilt: (x) => !x.covered && !x.checked },
  { c: 'pantry', icon: '🥕', text: (n) => `${n === 1 ? 'hat 1 Sache' : `hat ${n} Sachen`} in den Vorrat gelegt`, name: (x) => x.name },
  { c: 'plan', icon: '🗓️', text: (n) => `${n === 1 ? 'hat 1 Mahlzeit' : `hat ${n} Mahlzeiten`} in den Wochenplan eingetragen`, name: (x) => x.title },
  { c: 'recipes', icon: '📖', text: (n) => `${n === 1 ? 'hat 1 neues Rezept' : `hat ${n} neue Rezepte`} angelegt`, name: (x) => x.title },
];

/** [{ wer: 'Anna', zeilen: [{ icon, text, namen: [...] }] }] – leer, wenn nichts Neues da ist. */
export function neuVomAnderen() {
  const ich = ichEmail();
  if (!ich) return [];
  const seit = gesehenSeit();
  const personen = new Map();
  for (const b of BEREICHE) {
    const neu = state[b.c].filter((x) => x.by && x.by !== ich && x.createdAt > seit && (!b.gilt || b.gilt(x)))
      .sort((a, z) => a.createdAt - z.createdAt);
    for (const x of neu) {
      if (!personen.has(x.by)) personen.set(x.by, new Map());
      const z = personen.get(x.by);
      if (!z.has(b.c)) z.set(b.c, []);
      z.get(b.c).push(b.name(x));
    }
  }
  return [...personen.entries()].map(([by, bereiche]) => ({
    wer: vorname(by),
    zeilen: BEREICHE.filter((b) => bereiche.has(b.c)).map((b) => ({ icon: b.icon, text: b.text(bereiche.get(b.c).length), namen: bereiche.get(b.c) })),
  }));
}
