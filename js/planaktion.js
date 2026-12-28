// Speichert den Abgleich Wochenplan → Einkaufsliste.
import { state, stapel, loeschen, speichern } from './store.js';
import { abgleich, umrechnen } from './planliste.js';
import { heute, iso } from './ui.js';

function anwenden({ save, remove }) {
  const vorher = [...save.map((x) => x.id), ...remove].map((id) => [id, state.shopping.find((x) => x.id === id)]);
  stapel({ save: save.map((x) => ['shopping', x]), remove: remove.map((id) => ['shopping', id]) });
  const offen = save.filter((x) => !x.covered).length;
  return {
    anzahl: offen,
    zurueck: () => { for (const [id, alt] of vorher) { if (alt) speichern('shopping', alt); else loeschen('shopping', id); } },
  };
}

/** Nach jeder Änderung am Wochenplan aufrufen (auch nach dem Löschen eines Eintrags) */
export function planAbgleichen(planId) {
  const entry = state.plan.find((p) => p.id === planId);
  const recipe = entry?.recipeId ? state.recipes.find((r) => r.id === entry.recipeId) : null;
  // Vergangene Tage nicht nachträglich einkaufen
  const neu = recipe && entry.date >= iso(heute()) ? { entry, recipe } : null;
  return anwenden(abgleich(state.shopping, planId, neu, state.pantry, state.settings.foodMemory));
}

export function planPersonen(planId, von, auf) {
  if (von > 0) anwenden(umrechnen(state.shopping, planId, auf / von, state.pantry, state.settings.foodMemory));
}
