// Spracheingabe über die eingebaute Spracherkennung von Safari/Chrome (gratis, ohne KI).
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const spracheMoeglich = !!SR;

let aktiv = null;

/**
 * Startet das Zuhören.
 * onTeil(text)  – vorläufiger Text (live)
 * onFertig(text) – erkannter, fertiger Satz
 * onEnde(grund) – Zuhören beendet
 */
export function zuhoeren({ onTeil, onFertig, onEnde }) {
  if (!SR) { onEnde?.('nicht-unterstuetzt'); return () => {}; }
  stoppen();
  const r = new SR();
  r.lang = 'de-AT';
  r.interimResults = true;
  r.continuous = true;
  r.maxAlternatives = 1;
  let beendet = false;
  r.onresult = (ev) => {
    let teil = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const res = ev.results[i];
      if (res.isFinal) onFertig?.(res[0].transcript.trim());
      else teil += res[0].transcript;
    }
    onTeil?.(teil.trim());
  };
  r.onerror = (ev) => {
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { beendet = true; onEnde?.('verweigert'); }
    else if (ev.error === 'no-speech') { /* einfach weiter */ }
    else console.warn('Spracherkennung:', ev.error);
  };
  r.onend = () => {
    if (aktiv === r) aktiv = null;
    if (!beendet) { beendet = true; onEnde?.('fertig'); }
  };
  try {
    r.start();
    aktiv = r;
  } catch (e) {
    onEnde?.('fehler');
  }
  return () => { try { r.stop(); } catch (e) { /* schon aus */ } };
}

export function stoppen() {
  if (aktiv) { try { aktiv.stop(); } catch (e) { /* egal */ } aktiv = null; }
}
