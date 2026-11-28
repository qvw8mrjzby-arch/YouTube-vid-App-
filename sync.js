/* SOG Cut – Synchronisation über Google Drive (Ordner „SOG Cut“).
   Projekte als JSON, Clips als Originaldateien. Auf dem anderen Gerät werden Projekte beim Sync geholt,
   die Clips beim Öffnen nachgeladen. OAuth über Google Identity Services, Scope drive.file. */
(() => {
'use strict';
const S = window.SOG; if (!S) return;
const { $, esc, toast, fmtMB, sleep } = S;
const KEY = 'sogcut.drive';
const ST = Object.assign({ clientId: '', folder: '', last: 0, auto: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
const API = 'https://www.googleapis.com/drive/v3/', UP = 'https://www.googleapis.com/upload/drive/v3/files';
let token = null, tokenExp = 0, tokenClient = null, busyNow = false, remoteCache = null;

/* ---------- Anmeldung ---------- */
function loadGIS() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => rej(new Error('Google-Anmeldung konnte nicht geladen werden (offline?)')); document.head.appendChild(s); });
}
const signedIn = () => token && Date.now() < tokenExp - 60000;
async function signIn(prompt) {
  if (!ST.clientId) throw new Error('Erst die Google-Client-ID eintragen');
  await loadGIS();
  return new Promise((res, rej) => {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: ST.clientId, scope: 'https://www.googleapis.com/auth/drive.file',
      callback: r => { if (r.error) return rej(new Error('Anmeldung abgelehnt: ' + r.error)); token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; res(); },
      error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'Anmeldefenster geschlossen' : 'Anmeldung fehlgeschlagen (Pop-ups erlaubt?)'))
    });
    tokenClient.requestAccessToken({ prompt: prompt || '' });
  });
}
async function api(path, opt = {}) {
  if (!signedIn()) throw new Error('Nicht mit Google Drive angemeldet');
  const r = await fetch(path.startsWith('http') ? path : API + path, { ...opt, headers: { Authorization: 'Bearer ' + token, ...(opt.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error('Google-Anmeldung abgelaufen – bitte neu verbinden'); }
  if (!r.ok && r.status !== 308) { let m = r.statusText; try { const j = await r.json(); m = j.error && j.error.message || m; } catch (e) {} throw new Error('Drive: ' + m); }
  return r;
}

/* ---------- Ordner & Liste ---------- */
async function folderId() {
  if (ST.folder) { try { const r = await api(`files/${ST.folder}?fields=id,trashed`); const j = await r.json(); if (!j.trashed) return ST.folder; } catch (e) {} }
  const q = encodeURIComponent("name='SOG Cut' and mimeType='application/vnd.google-apps.folder' and trashed=false");
  const j = await (await api(`files?q=${q}&fields=files(id)&spaces=drive`)).json();
  if (j.files && j.files[0]) ST.folder = j.files[0].id;
  else { const c = await (await api('files?fields=id', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'SOG Cut', mimeType: 'application/vnd.google-apps.folder' }) })).json(); ST.folder = c.id; }
  save(); return ST.folder;
}
async function listRemote() {
  const fid = await folderId(), out = []; let page = '';
  do {
    const q = encodeURIComponent(`'${fid}' in parents and trashed=false`);
    const j = await (await api(`files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,size,appProperties,modifiedTime)${page ? '&pageToken=' + page : ''}`)).json();
    out.push(...(j.files || [])); page = j.nextPageToken || '';
  } while (page);
  const projects = new Map(), media = new Map();
  for (const f of out) { const a = f.appProperties || {}; if (a.sogType === 'project') projects.set(a.sogId, f); else if (a.sogType === 'media') media.set(a.sogId, f); }
  return remoteCache = { projects, media };
}

/* ---------- Upload ---------- */
async function uploadSmall(meta, body, type, existingId) {
  const boundary = 'sog' + Math.random().toString(36).slice(2);
  const blob = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`, body, `\r\n--${boundary}--`]);
  const url = existingId ? `${UP}/${existingId}?uploadType=multipart&fields=id` : `${UP}?uploadType=multipart&fields=id`;
  return (await api(url, { method: existingId ? 'PATCH' : 'POST', headers: { 'content-type': 'multipart/related; boundary=' + boundary }, body: blob })).json();
}
async function uploadBig(meta, blob, onProg) {
  const start = await api(`${UP}?uploadType=resumable&fields=id`, { method: 'POST', headers: { 'content-type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'application/octet-stream', 'X-Upload-Content-Length': String(blob.size) }, body: JSON.stringify(meta) });
  const loc = start.headers.get('Location'); if (!loc) throw new Error('Drive hat keine Upload-Adresse geliefert');
  const CH = 8 * 1024 * 1024; let off = 0;
  while (off < blob.size) {
    const end = Math.min(blob.size, off + CH), part = blob.slice(off, end);
    let tries = 0, r;
    for (;;) {
      try { r = await fetch(loc, { method: 'PUT', headers: { 'Content-Range': `bytes ${off}-${end - 1}/${blob.size}` }, body: part }); }
      catch (e) { r = null; }
      if (r && (r.status === 308 || r.ok)) break;
      if (++tries > 4) throw new Error('Upload abgebrochen (Netz?)'); await sleep(1500 * tries);
    }
    if (r.ok) { onProg && onProg(1); return r.json(); }
    const rg = r.headers.get('Range'); off = rg ? +rg.split('-')[1] + 1 : end; onProg && onProg(off / blob.size);
  }
  throw new Error('Upload unvollständig');
}

/* ---------- Sync ---------- */
function setStatus(t) { const e = $('#drvStat'); if (e) e.textContent = t; }
async function sync(manual) {
  if (busyNow) return; if (!ST.clientId) return manual && toast('Google Drive ist noch nicht eingerichtet (Verbinden → Google Drive)');
  busyNow = true;
  try {
    if (!signedIn()) { if (!manual) return; await signIn(); }
    setStatus('Vergleiche mit Drive …');
    const fid = await folderId(), remote = await listRemote();
    const local = await S.dbAll('projects'), localIds = new Set(local.map(p => p.id));
    let up = 0, down = 0, mediaUp = 0;
    for (const p of local) {
      const rf = remote.projects.get(p.id), rUpd = rf ? +rf.appProperties.updated || 0 : 0;
      if (rf && rUpd >= (p.updated || 0)) continue;
      const ids = [...new Set([...p.clips.map(c => c.src), ...p.music.map(m => m.src)])];
      for (const id of ids) {
        if (remote.media.has(id)) continue;
        const r = await S.dbGet('media', id); if (!r || !r.blob) continue;
        setStatus(`Lade „${r.name}“ hoch (${fmtMB(r.blob.size)}) …`);
        const f = await uploadBig({ name: r.name, parents: [fid], appProperties: { sogType: 'media', sogId: id, kind: r.kind || '', lib: r.lib ? '1' : '0' } }, r.blob,
          q => setStatus(`Lade „${r.name}“ hoch … ${Math.round(q * 100)} %`));
        remote.media.set(id, { id: f.id, appProperties: { sogId: id } }); mediaUp++;
      }
      const meta = { name: `${p.name}.sogproject.json`, appProperties: { sogType: 'project', sogId: p.id, updated: String(p.updated || Date.now()) } };
      if (!rf) meta.parents = [fid];
      await uploadSmall(meta, JSON.stringify(p), 'application/json', rf && rf.id); up++;
    }
    for (const [id, rf] of remote.projects) {
      const lp = localIds.has(id) ? local.find(p => p.id === id) : null;
      if (lp && (lp.updated || 0) >= (+rf.appProperties.updated || 0)) continue;
      setStatus(`Hole Projekt „${rf.name.replace('.sogproject.json', '')}“ …`);
      const p = await (await api(`files/${rf.id}?alt=media`)).json();
      await S.dbPut('projects', p); down++;
    }
    ST.last = Date.now(); save();
    setStatus(`Synchron · ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${up} hoch, ${down} runter, ${mediaUp} Clips hochgeladen`);
    if (manual || up || down) toast(`Sync fertig: ${up} hoch, ${down} runter`);
    if (down) S.renderPage();
  } catch (e) { setStatus('Fehler: ' + e.message); if (manual) toast(e.message, 5000); }
  finally { busyNow = false; }
}
/* Clip fehlt lokal → aus Drive laden (wird von app.js beim Öffnen aufgerufen) */
async function fetchMedia(id) {
  if (!ST.clientId) return null;
  try {
    if (!signedIn()) await signIn();
    const remote = remoteCache && remoteCache.media.has(id) ? remoteCache : await listRemote();
    const f = remote.media.get(id); if (!f) return null;
    const total = +f.size || 0; S.busy(true, `Lade „${f.name}“ aus Drive …`);
    const r = await api(`files/${f.id}?alt=media`);
    let blob;
    if (r.body && total) {
      const rd = r.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; S.busy(true, `Lade „${f.name}“ aus Drive … ${Math.round(got / total * 100)} % (${fmtMB(got)})`); }
      blob = new Blob(parts, { type: r.headers.get('content-type') || '' });
    } else blob = await r.blob();
    const a = f.appProperties || {};
    const rec = { id, name: f.name, type: blob.type, size: blob.size, kind: a.kind || undefined, lib: a.lib === '1', added: Date.now(), blob: new File([blob], f.name, { type: blob.type }) };
    await S.dbPut('media', rec); S.busy(false);
    return S.makeSource(rec);
  } catch (e) { S.busy(false); toast('Clip konnte nicht aus Drive geladen werden: ' + e.message, 5000); return null; }
}
let autoT;
function changed() { if (!ST.auto || !signedIn()) return; clearTimeout(autoT); autoT = setTimeout(() => sync(false), 15000); }

/* ---------- UI (Verbinden-Seite) ---------- */
function render() {
  const box = $('#drv'); if (!box) return;
  box.innerHTML = `<h3><span class="dot ${signedIn() ? 'on' : ''}"></span>Google Drive Sync</h3>
    <p>Projekte und Clips landen in deinem Drive im Ordner „SOG Cut“. Auf dem anderen Gerät einmal synchronisieren – Projekte erscheinen sofort, Clips laden beim Öffnen.</p>
    ${ST.clientId ? '' : `<input type="text" id="drvId" placeholder="Google-OAuth-Client-ID (…apps.googleusercontent.com)" autocomplete="off">`}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      ${ST.clientId ? `<button class="btn red" id="drvSync">${signedIn() ? 'Jetzt synchronisieren' : 'Mit Google anmelden & synchronisieren'}</button><button class="btn sm ghost" id="drvAuto">Auto-Sync: ${ST.auto ? 'an' : 'aus'}</button><button class="btn sm ghost" id="drvReset">Client-ID ändern</button>` : '<button class="btn red" id="drvSave">Speichern</button>'}
    </div>
    <p class="note mono" id="drvStat">${ST.last ? 'Zuletzt synchron: ' + new Date(ST.last).toLocaleString('de-DE') : 'Noch nie synchronisiert.'}</p>
    <details class="note"><summary>Einmalig einrichten (5 Minuten, kostenlos)</summary>
      1. <a href="https://console.cloud.google.com" target="_blank" rel="noopener">console.cloud.google.com</a> → dasselbe Projekt wie dein Gemini-Schlüssel<br>
      2. APIs &amp; Dienste → Bibliothek → <b>Google Drive API</b> aktivieren<br>
      3. OAuth-Zustimmungsbildschirm → Extern → App-Name „SOG Cut“ → bei Testnutzer deine Gmail-Adresse eintragen<br>
      4. Anmeldedaten → Anmeldedaten erstellen → <b>OAuth-Client-ID</b> → Webanwendung<br>
      5. Autorisierte JavaScript-Quellen: <span class="mono">${esc(location.origin)}</span><br>
      6. Die Client-ID (endet auf .apps.googleusercontent.com) hier einfügen – auf iPad <b>und</b> PC.<br>
      SOG Cut sieht nur Dateien, die es selbst angelegt hat (Berechtigung drive.file).</details>`;
  const sv = $('#drvSave'); if (sv) sv.onclick = () => { const v = $('#drvId').value.trim(); if (!/\.apps\.googleusercontent\.com$/.test(v)) return toast('Das sieht nicht wie eine Client-ID aus'); ST.clientId = v; save(); render(); };
  const sy = $('#drvSync'); if (sy) sy.onclick = async () => { await sync(true); render(); };
  const au = $('#drvAuto'); if (au) au.onclick = () => { ST.auto = !ST.auto; save(); render(); };
  const rs = $('#drvReset'); if (rs) rs.onclick = () => { ST.clientId = ''; ST.folder = ''; token = null; save(); render(); };
}
window.SOGSync = { render, sync, fetchMedia, changed, get ready() { return !!ST.clientId; }, get signedIn() { return signedIn(); } };
})();
