// Einstellungen: Personen, KI-Schlüssel, Sync, Sicherung
import { state, einstellungen, exportieren, importieren, logout, ausstehend, fehlendeFotos } from '../store.js';
import { KATEGORIEN, bereichFolge } from '../data/lebensmittel.js';
import { esc, toast, zeichnen, fragen } from '../ui.js';
import { kiTesten } from '../ai.js';
import { beispieleLaden } from './rezepte.js';
import { spracheMoeglich } from '../voice.js';

function render() {
  const s = state.settings;
  const sync = state.mode === 'firebase';
  const gelernt = Object.keys(s.foodMemory || {}).length;
  const backupTage = s.lastBackup ? Math.floor((Date.now() - s.lastBackup) / 86400000) : null;
  return `
    <a class="back" href="#/start">‹ Start</a>
    <div class="head"><h1>Einstellungen</h1></div>

    <div class="card">
      <h2 style="margin-bottom:8px">👨‍👩‍👧 Haushalt</h2>
      <div class="kv" style="align-items:center"><span>Standard-Personen</span>
        <span class="stepper"><button data-act="pers" data-d="-1">−</button><span class="val">${esc(s.persons)}</span><button data-act="pers" data-d="1">＋</button></span></div>
      <p class="small muted">Wird beim Einplanen und für die Mengen verwendet – pro Gericht änderbar.</p>
    </div>

    <div class="card">
      <h2 style="margin-bottom:8px">🛒 Weg durch den Supermarkt</h2>
      <p class="small muted" style="margin-bottom:8px">So ist die Einkaufsliste sortiert. Mit den Pfeilen an euren Markt anpassen.</p>
      ${bereichFolge(s.bereichFolge).map((k, i, alle) => `<div class="kv" style="align-items:center"><span>${i + 1}. ${KATEGORIEN[k].icon} ${KATEGORIEN[k].name}</span>
        <span class="stepper"><button data-act="weg" data-k="${k}" data-d="-1" aria-label="${KATEGORIEN[k].name} nach oben" ${i === 0 ? 'disabled' : ''}>↑</button><button data-act="weg" data-k="${k}" data-d="1" aria-label="${KATEGORIEN[k].name} nach unten" ${i === alle.length - 1 ? 'disabled' : ''}>↓</button></span></div>`).join('')}
    </div>

    <div class="card">
      <h2 style="margin-bottom:8px">🔄 Synchronisierung</h2>
      ${sync ? `<p><span class="status-dot ${state.online ? '' : 'off'}"></span>${state.online ? 'Aktiv' : 'Offline – wird nachgeholt'} · angemeldet als <b>${esc(state.user?.email || '')}</b></p>
        <p class="small muted" style="margin:6px 0 12px">Alles, was ihr eintragt, erscheint sofort auch am anderen iPhone.</p>
        <button class="btn beige small" data-act="abmelden">Abmelden</button>`
      : `<p><span class="status-dot off"></span>Nur auf diesem Gerät gespeichert.</p>
        <p class="small muted" style="margin-top:6px">Damit ihr beide dieselben Daten seht, einmal Firebase einrichten (Anleitung: README, Abschnitt „Synchronisierung“). Bis dahin regelmäßig eine Sicherung machen.</p>`}
    </div>

    <div class="card">
      <h2 style="margin-bottom:8px">✨ KI (optional, gratis)</h2>
      <p class="small muted" style="margin-bottom:12px">Die App funktioniert auch ohne KI. Mit einem kostenlosen Google-Gemini-Schlüssel versteht sie freie Sätze noch besser und kann neue Rezeptideen vorschlagen. ${sync ? 'Der Schlüssel gilt für beide Geräte.' : ''}</p>
      <label class="field"><span>Gemini-Schlüssel</span><input class="input" id="k-key" type="password" autocomplete="off" placeholder="AIza…" value="${esc(s.geminiKey || '')}"></label>
      <details style="margin-bottom:12px"><summary class="small" style="cursor:pointer;color:var(--salbei-dunkel);font-weight:600">Erweitert: KI-Modell</summary>
        <label class="field" style="margin-top:8px"><span>Modell</span><input class="input" id="k-model" value="${esc(s.geminiModel || 'gemini-flash-latest')}"></label>
      </details>
      <div class="btn-row">
        <button class="btn soft" data-act="k-test">Testen</button>
        <button class="btn" data-act="k-ok">Speichern</button>
      </div>
      ${s.geminiKey ? `<div class="kv" style="margin-top:12px;align-items:center"><span>KI verwenden</span><button class="chip ${s.aiOn !== false ? 'on' : ''}" data-act="k-an">${s.aiOn !== false ? 'An' : 'Aus'}</button></div>` : ''}
      <p class="small muted" style="margin-top:10px">Schlüssel holen: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → „Create API key“. Was ihr von der KI lesen lasst (Texte, Links, Fotos), geht an Google. Laut Googles Bedingungen wird es in Österreich und der EU nicht zur Verbesserung der Google-Produkte verwendet, aber für begrenzte Zeit gespeichert, um Missbrauch zu erkennen. Fotografiert also nur Rezepte, nichts Persönliches.</p>
    </div>

    <div class="card">
      <h2 style="margin-bottom:8px">💾 Sicherung</h2>
      <p class="small muted" style="margin-bottom:12px">${backupTage == null ? 'Noch keine Sicherung gemacht.' : backupTage === 0 ? 'Letzte Sicherung: heute.' : `Letzte Sicherung vor ${backupTage} ${backupTage === 1 ? 'Tag' : 'Tagen'}.`} Die Datei z. B. in iCloud Drive ablegen.</p>
      <div class="btn-row">
        <button class="btn soft" data-act="export">Sichern</button>
        <label class="btn beige">Einspielen<input type="file" accept="application/json,.json" data-change="import" hidden></label>
      </div>
    </div>

    <div class="card">
      <h2 style="margin-bottom:8px">📖 Rezepte & Erkennung</h2>
      <button class="btn beige block" data-act="beispiele">Beispielrezepte laden</button>
      <div class="kv" style="margin-top:12px"><span>Selbst gelernte Zuordnungen</span><b>${gelernt}</b></div>
      ${gelernt ? '<button class="link-btn" data-act="vergessen">Gelerntes zurücksetzen</button>' : ''}
      <div class="kv"><span>Mikrofon-Knopf</span><b>${spracheMoeglich ? 'verfügbar' : 'Tastatur-Diktat'}</b></div>
    </div>

    <p class="small muted" style="text-align:center;margin-top:20px">Unsere Küche · Version 1.0</p>
  `;
}

function herunterladen(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const aktionen = {
  pers: (el) => { einstellungen({ persons: Math.max(1, Math.min(20, state.settings.persons + +el.dataset.d)) }); },
  weg: (el) => {
    const folge = bereichFolge(state.settings.bereichFolge);
    const i = folge.indexOf(el.dataset.k);
    const j = i + +el.dataset.d;
    if (i < 0 || j < 0 || j >= folge.length) return;
    [folge[i], folge[j]] = [folge[j], folge[i]];
    einstellungen({ bereichFolge: folge });
  },
  abmelden: async () => {
    if (!(await fragen('Abmelden?', 'Eure Daten werden von diesem Gerät gelöscht, bleiben aber online gespeichert. Danach musst du dich hier neu anmelden.', 'Abmelden'))) return;
    toast('Einen Moment …');
    if (await ausstehend() && !(await fragen('Noch nicht alles übertragen', 'Einträge von diesem Gerät sind vielleicht noch nicht online gespeichert und gingen beim Abmelden verloren. Besser zuerst mit Internet verbinden und kurz warten.', 'Trotzdem abmelden', true))) return;
    try { await logout(); } catch (e) { toast('Abmelden hat nicht geklappt.'); }
  },
  'k-test': async (el) => {
    const key = document.getElementById('k-key').value.trim();
    const model = document.getElementById('k-model').value.trim();
    if (!key) { toast('Bitte zuerst einen Schlüssel eintragen.'); return; }
    el.disabled = true; el.textContent = 'Teste …';
    try { await kiTesten(key, model); toast('✓ Die KI antwortet!'); }
    catch (e) { toast(e.message || 'Hat nicht geklappt.'); }
    el.disabled = false; el.textContent = 'Testen';
  },
  'k-ok': () => {
    einstellungen({ geminiKey: document.getElementById('k-key').value.trim(), geminiModel: document.getElementById('k-model').value.trim() || 'gemini-flash-latest' });
    toast('Gespeichert');
    document.activeElement?.blur?.();
    zeichnen();
  },
  'k-an': () => einstellungen({ aiOn: state.settings.aiOn === false }),
  export: async () => {
    const beginn = Date.now();
    toast('Sicherung wird vorbereitet …');
    const daten = await exportieren();
    const fehlen = fehlendeFotos(daten.recipes, daten.photos).length;
    if (fehlen) {
      if (!(await fragen('Nicht alle Fotos dabei', `${fehlen === 1 ? '1 Foto fehlt' : `${fehlen} Fotos fehlen`} in der Sicherung${state.online ? '' : ', weil gerade kein Internet da ist'}. Rezepte, Listen und Vorrat sind vollständig.`, 'Trotzdem sichern'))) return;
    } else if (Date.now() - beginn > 2500) {
      // iPhone öffnet „Teilen“ nur kurz nach einem Tipp
      if (!(await fragen('Sicherung ist fertig', 'Jetzt speichern, zum Beispiel in iCloud Drive.', 'Speichern'))) return;
    }
    delete daten.settings.geminiKey;
    const blob = new Blob([JSON.stringify(daten)], { type: 'application/json' });
    const datei = `unsere-kueche-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], datei, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Sicherung Unsere Küche' }); }
        catch (e) {
          if (e.name === 'AbortError') throw e;
          herunterladen(blob, datei); // Teilen nicht möglich (z. B. am Computer) → normal speichern
        }
      } else herunterladen(blob, datei);
      if (fehlen) toast('Sicherung ohne alle Fotos erstellt');
      else { einstellungen({ lastBackup: Date.now() }); toast('Sicherung erstellt'); }
    } catch (e) { if (e.name !== 'AbortError') toast('Sicherung fehlgeschlagen'); }
  },
  import: async (el) => {
    const f = el.files && el.files[0];
    if (!f) return;
    try {
      const daten = JSON.parse(await f.text());
      if (!(await fragen('Sicherung einspielen?', 'Einträge aus der Datei werden übernommen. Gleiche Einträge werden überschrieben, alles andere bleibt.', 'Einspielen'))) return;
      await importieren(daten);
      toast('Sicherung eingespielt ✓');
    } catch (e) { toast(e.message || 'Die Datei konnte nicht gelesen werden.'); }
    el.value = '';
  },
  beispiele: () => beispieleLaden(),
  vergessen: async () => { if (await fragen('Gelerntes zurücksetzen?', 'Selbst zugeordnete Kategorien und Lagerorte werden vergessen.', 'Zurücksetzen')) einstellungen({ foodMemory: {} }); },
};

export default { render, aktionen };
