// Kleiner PDF-Erzeuger für das Rezeptbuch (A4, ohne fremde Bibliothek, funktioniert offline).
import { mengeText } from './parser.js';
import { rezeptArt, mengeFuer } from './ui.js';

const B = 595, H = 842, RAND = 56;
const BRAUN = '0.42 0.33 0.27', SALBEI = '0.37 0.48 0.36';

// Zeichenbreiten von Helvetica (in Tausendstel) für die Zeichen 32–126
const BREITE = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const SONDER = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };

/** Auf den Zeichensatz der PDF-Schrift bringen; Emojis u. Ä. fallen weg */
function winAnsi(s) {
  let out = '';
  for (const c of String(s ?? '').replace(/⅓/g, '1/3').replace(/⅔/g, '2/3').replace(/[\t\r\n]+/g, ' ').normalize('NFC')) {
    const n = c.codePointAt(0);
    if ((n >= 32 && n <= 126) || (n >= 160 && n <= 255)) out += c;
    else if (SONDER[c]) out += String.fromCharCode(SONDER[c]);
  }
  return out;
}
function breite(s, groesse, fett) {
  let w = 0;
  for (const c of s) {
    const basisZeichen = c.normalize('NFD')[0];
    w += BREITE[basisZeichen.charCodeAt(0) - 32] ?? 600;
  }
  return (w * groesse) / 1000 * (fett ? 1.07 : 1);
}
function umbrechen(text, groesse, fett, max) {
  const zeilen = [];
  let z = '';
  for (let wort of winAnsi(text).split(' ').filter(Boolean)) {
    while (breite(wort, groesse, fett) > max) { // sehr lange Wörter (Links) teilen
      let n = wort.length - 1;
      while (n > 1 && breite(wort.slice(0, n), groesse, fett) > max) n--;
      if (z) { zeilen.push(z); z = ''; }
      zeilen.push(wort.slice(0, n));
      wort = wort.slice(n);
    }
    const probe = z ? `${z} ${wort}` : wort;
    if (z && breite(probe, groesse, fett) > max) { zeilen.push(z); z = wort; } else z = probe;
  }
  if (z) zeilen.push(z);
  return zeilen;
}
const flucht = (s) => s.replace(/[\\()]/g, '\\$&');
const zeichne = (s, x, y, groesse, fett, farbe) => `BT /F${fett ? 2 : 1} ${groesse} Tf ${farbe} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${flucht(s)}) Tj ET\n`;

/** Seiten eines Rezepts setzen */
function rezeptSeiten(r, foto, originale = []) {
  const seiten = [];
  let seite, y;
  const neueSeite = () => { seite = { inhalt: '', foto: null }; seiten.push(seite); y = H - RAND; };
  const platz = (h) => { if (y - h < RAND) neueSeite(); };
  const absatz = (text, { groesse = 11.5, fett = false, farbe = BRAUN, x = RAND, max = B - 2 * RAND, vor = '' } = {}) => {
    umbrechen(text, groesse, fett, max).forEach((z, i) => {
      platz(groesse * 1.45);
      y -= groesse * 1.45;
      if (i === 0 && vor) seite.inhalt += zeichne(vor, x - 18, y, groesse, true, SALBEI);
      seite.inhalt += zeichne(z, x, y, groesse, fett, farbe);
    });
  };
  const titel = (t) => { platz(60); y -= 14; absatz(t, { groesse: 14, fett: true, farbe: SALBEI }); y -= 4; };

  neueSeite();
  absatz(r.title, { groesse: 24, fett: true });
  absatz(rezeptArt(r) === 'stueck' ? `Ergibt ${r.servings || 1} Stück` : `Für ${mengeFuer(r, r.servings || 4)}`, { groesse: 11, farbe: SALBEI });
  if (foto) {
    const f = Math.min((B - 2 * RAND) / foto.w, 220 / foto.h);
    const w = foto.w * f, h = foto.h * f;
    y -= h + 12;
    seite.foto = foto;
    seite.inhalt += `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${RAND} ${y.toFixed(1)} cm /Bild Do Q\n`;
  }
  if ((r.ingredients || []).length) {
    titel('Zutaten');
    for (const z of r.ingredients) {
      const m = winAnsi(mengeText(z.qty, z.unit));
      const zeilen = umbrechen(z.name, 11.5, false, B - 2 * RAND - 90);
      platz(17 * zeilen.length);
      zeilen.forEach((t, i) => {
        y -= 17;
        if (i === 0 && m) seite.inhalt += zeichne(m, RAND, y, 11.5, true, BRAUN);
        seite.inhalt += zeichne(t, RAND + 90, y, 11.5, false, BRAUN);
      });
    }
  }
  if ((r.steps || []).length) {
    titel('Zubereitung');
    r.steps.forEach((s, i) => { absatz(s, { x: RAND + 18, max: B - 2 * RAND - 18, vor: `${i + 1}.` }); y -= 6; });
  }
  if (r.notes) {
    titel('Notizen');
    for (const zeile of String(r.notes).split('\n')) absatz(zeile);
  }
  // Jedes Originalbild bekommt eine eigene Seite, so groß wie möglich
  for (const o of originale) {
    neueSeite();
    absatz(`Original: ${r.title}`, { groesse: 14, fett: true, farbe: SALBEI });
    const f = Math.min((B - 2 * RAND) / o.w, (y - RAND - 12) / o.h);
    const w = o.w * f, h = o.h * f;
    seite.foto = o;
    seite.inhalt += `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${((B - w) / 2).toFixed(1)} ${(y - 12 - h).toFixed(1)} cm /Bild Do Q\n`;
  }
  return seiten;
}

/**
 * rezepte: in gewünschter Reihenfolge · fotos: Map rezept.id → { bytes (JPEG), w, h }
 * buch: mit Titelblatt und Inhaltsverzeichnis → Blob
 */
export function pdfErzeugen(rezepte, fotos = new Map(), { buch = false, titel = 'Unsere Rezepte', originale = new Map() } = {}) {
  const gesetzt = rezepte.map((r) => rezeptSeiten(r, fotos.get(r.id), originale.get(r.id)));
  const seiten = [];
  if (buch) {
    const mitte = (s, y, g, farbe) => zeichne(s, (B - breite(s, g, true)) / 2, y, g, true, farbe);
    seiten.push({ inhalt: mitte(winAnsi(titel), H / 2 + 20, 32, BRAUN) + mitte(winAnsi('Unsere Küche'), H / 2 - 20, 14, SALBEI) });
    const jeSeite = 34;
    const verzeichnis = Math.ceil(rezepte.length / jeSeite);
    let nr = 1 + verzeichnis + 1; // Seitenzahl des ersten Rezepts
    const zeilen = rezepte.map((r, i) => {
      let t = winAnsi(r.title);
      while (t && breite(t, 12, false) > B - 2 * RAND - 50) t = t.slice(0, -1);
      const z = { t, nr };
      nr += gesetzt[i].length;
      return z;
    });
    for (let v = 0; v < verzeichnis; v++) {
      let inhalt = zeichne('Inhalt', RAND, H - RAND - 20, 20, true, BRAUN);
      zeilen.slice(v * jeSeite, (v + 1) * jeSeite).forEach((z, i) => {
        const y = H - RAND - 56 - i * 20;
        inhalt += zeichne(z.t, RAND, y, 12, false, BRAUN) + zeichne(String(z.nr), B - RAND - breite(String(z.nr), 12, false), y, 12, false, BRAUN);
      });
      seiten.push({ inhalt });
    }
  }
  gesetzt.forEach((s) => seiten.push(...s));
  if (buch) seiten.forEach((s, i) => { if (i) s.inhalt += zeichne(String(i + 1), B / 2 - 4, 30, 9, false, BRAUN); });
  return schreiben(seiten);
}

function bytes(s) {
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255;
  return a;
}

function schreiben(seiten) {
  const objekte = []; // Objekt n liegt in objekte[n-1]
  const neu = (teile) => { objekte.push(teile); return objekte.length; };
  neu(null); neu(null); // 1 Katalog, 2 Seitenverzeichnis
  const f1 = neu(['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']);
  const f2 = neu(['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']);
  const bilder = new Map();
  const nummern = seiten.map((s) => {
    let xo = '';
    if (s.foto) {
      if (!bilder.has(s.foto)) {
        bilder.set(s.foto, neu([`<< /Type /XObject /Subtype /Image /Width ${s.foto.w} /Height ${s.foto.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.foto.bytes.length} >>\nstream\n`, s.foto.bytes, '\nendstream']));
      }
      xo = ` /XObject << /Bild ${bilder.get(s.foto)} 0 R >>`;
    }
    const c = neu([`<< /Length ${s.inhalt.length} >>\nstream\n${s.inhalt}\nendstream`]);
    return neu([`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${B} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xo} >> /Contents ${c} 0 R >>`]);
  });
  objekte[0] = ['<< /Type /Catalog /Pages 2 0 R >>'];
  objekte[1] = [`<< /Type /Pages /Count ${nummern.length} /Kids [${nummern.map((n) => `${n} 0 R`).join(' ')}] >>`];

  const teile = [bytes('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')];
  let laenge = teile[0].length;
  const dazu = (x) => { const b = typeof x === 'string' ? bytes(x) : x; teile.push(b); laenge += b.length; };
  const stellen = objekte.map((o, i) => {
    const hier = laenge;
    dazu(`${i + 1} 0 obj\n`); o.forEach(dazu); dazu('\nendobj\n');
    return hier;
  });
  const xref = laenge;
  dazu(`xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${stellen.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`);
  dazu(`trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(teile, { type: 'application/pdf' });
}
