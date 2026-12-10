// Anmeldung (nur wenn Synchronisierung eingerichtet ist)
import { login } from '../store.js';
import { toast } from '../ui.js';

function render() {
  return `
    <div style="text-align:center;padding-top:8vh;margin-bottom:24px">
      <img src="icons/icon-192.png" alt="" width="96" height="96" style="border-radius:24px;box-shadow:var(--schatten)">
      <h1 style="margin-top:16px">Unsere Küche</h1>
      <p class="muted">Bitte einmal anmelden – danach bleibt ihr angemeldet.</p>
    </div>
    <div class="card">
      <label class="field"><span>E-Mail</span><input class="input" id="l-mail" type="email" autocomplete="username" inputmode="email"></label>
      <label class="field"><span>Passwort</span><input class="input" id="l-pw" type="password" autocomplete="current-password" data-enter="anmelden"></label>
      <button class="btn block" data-act="anmelden">Anmelden</button>
    </div>`;
}

const aktionen = {
  anmelden: async () => {
    const mail = document.getElementById('l-mail').value.trim();
    const pw = document.getElementById('l-pw').value;
    if (!mail || !pw) { toast('Bitte E-Mail und Passwort eingeben.'); return; }
    try {
      await login(mail, pw);
      location.hash = '#/start';
    } catch (e) {
      const c = String(e.code || '');
      toast(c.includes('invalid') || c.includes('wrong') || c.includes('not-found') ? 'E-Mail oder Passwort stimmt nicht.' : c.includes('network') ? 'Keine Internetverbindung.' : 'Anmeldung fehlgeschlagen.');
    }
  },
};

export default { render, aktionen, statisch: true };
