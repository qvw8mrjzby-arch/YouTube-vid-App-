/* SOG Cut – gemeinsame Google-Anmeldung (Drive-Sync + YouTube-Statistik) über Google Identity Services */
(() => {
'use strict';
const KEY = 'sogcut.google';
const ST = Object.assign({ clientId: '' }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
// alte Drive-Einstellung übernehmen
try { const d = JSON.parse(localStorage.getItem('sogcut.drive') || '{}'); if (!ST.clientId && d.clientId) ST.clientId = d.clientId; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
const SCOPES = { drive: 'https://www.googleapis.com/auth/drive.file', yt: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly' };
let token = null, exp = 0, granted = '';
function loadGIS() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => rej(new Error('Google-Anmeldung konnte nicht geladen werden (offline?)')); document.head.appendChild(s); });
}
const valid = need => token && Date.now() < exp - 60000 && need.split(' ').every(s => granted.includes(s));
async function getToken(what, interactive = true) {
  const need = what.map(w => SCOPES[w]).join(' ');
  if (valid(need)) return token;
  if (!interactive) throw new Error('Nicht angemeldet');
  if (!ST.clientId) throw new Error('Erst die Google-Client-ID eintragen (Verbinden → Google)');
  await loadGIS();
  const all = [...new Set((granted + ' ' + need).trim().split(/\s+/))].join(' ');
  return new Promise((res, rej) => {
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: ST.clientId, scope: all, include_granted_scopes: true,
      callback: r => { if (r.error) return rej(new Error('Anmeldung abgelehnt: ' + r.error)); token = r.access_token; exp = Date.now() + (r.expires_in || 3600) * 1000; granted = r.scope || all; res(token); },
      error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'Anmeldefenster geschlossen' : 'Anmeldung fehlgeschlagen (Pop-ups erlaubt?)'))
    });
    tc.requestAccessToken({ prompt: '' });
  });
}
window.SOGGoogle = {
  get clientId() { return ST.clientId; }, setClientId(v) { ST.clientId = v; save(); token = null; granted = ''; },
  getToken, signedIn: what => valid(what.map(w => SCOPES[w]).join(' ')), drop() { token = null; granted = ''; }
};
})();
