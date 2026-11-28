/* SOG Cut – SOG Agent: findet die besten Momente in langen Videos und baut daraus Shorts/Reels.
   Gehirn: Claude über die Anthropic-API (optional). Live-Status: Jarvis-HUD-Ordner (PC, Chrome/Edge). */
(() => {
'use strict';
const S = window.SOG; if (!S) return;
const { $, esc, uid, clamp, fmtShort, fmtMB, sleep, isIOS, toast, svg } = S;
const AIKEY = 'sogcut.ai';
const CFG = Object.assign({ provider: 'gemini', gKey: '', gModel: '', gModels: [], key: '', model: 'claude-sonnet-5-5', ytKey: '', handle: '', about: '', insights: null, count: 5, len: 30, hook: true, subs: true, look: 'gym', mode: 'shorts', jump: true }, (() => { try { return JSON.parse(localStorage.getItem(AIKEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(AIKEY, JSON.stringify(CFG)); } catch (e) {} };
const MODELS = [['claude-sonnet-5-5', 'Sonnet 5.5 · beste Auswahl'], ['claude-haiku-5-5', 'Haiku 5.5 · günstiger']];
let running = null, logLines = [], lastPct = 0, results = [];
try { results = JSON.parse(localStorage.getItem('sogcut.lastRun')) || []; } catch (e) { results = []; }

/* ================= JARVIS HUD ================= */
let hudDir = null, hudN = 0, hudLast = 0;
(async () => { const r = await S.dbGet('kv', 'hud'); if (r && r.handle) hudDir = r.handle; })();
async function hudPerm(ask) {
  if (!hudDir) return false;
  try { let p = await hudDir.queryPermission({ mode: 'readwrite' }); if (p !== 'granted' && ask) p = await hudDir.requestPermission({ mode: 'readwrite' }); return p === 'granted'; } catch (e) { return false; }
}
async function hud(status, text, pct, force) {
  if (!hudDir) return; const now = Date.now();
  if (!force && status === 'arbeitet' && now - hudLast < 1500) return; hudLast = now;
  try {
    if (!(await hudPerm(false))) return;
    const fh = await hudDir.getFileHandle(`${now}-${++hudN}.json`, { create: true });
    const w = await fh.createWritable(); await w.write(JSON.stringify([{ agent: 'SOG Agent', status, text: '[SOG Cut] ' + text, pct: Math.round(clamp(pct || 0, 0, 100)) }])); await w.close();
  } catch (e) { /* HUD ist optional */ }
}
async function hudConnect() {
  if (!window.showDirectoryPicker) return toast('Der HUD-Ordner geht nur am PC in Chrome oder Edge', 4500);
  try {
    hudDir = await window.showDirectoryPicker({ id: 'jarvis-hud', mode: 'readwrite' });
    await S.dbPut('kv', { id: 'hud', handle: hudDir });
    await hud('fertig', 'SOG Agent ist mit dem HUD verbunden', 100, true); toast('Jarvis-HUD verbunden – Test-Status gesendet'); render();
  } catch (e) { if (e && e.name !== 'AbortError') toast('Ordner konnte nicht verbunden werden'); }
}

/* ================= LOG (Terminal) ================= */
function log(text, status = 'arbeitet', pct = lastPct) {
  lastPct = pct;
  const time = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  logLines.push({ time, text, status }); if (logLines.length > 200) logLines.shift();
  const box = $('#agLog'); if (box) { box.insertAdjacentHTML('beforeend', line(logLines[logLines.length - 1])); box.scrollTop = box.scrollHeight; }
  const b = $('#agBar'); if (b) b.style.width = pct + '%';
  hud(status, text, pct, status !== 'arbeitet');
}
const line = l => `<div class="ln ${l.status}"><span>${l.time}</span><b>${l.status === 'fehler' ? '✕' : l.status === 'fertig' ? '✓' : l.status === 'denkt' ? '◆' : '›'}</b>${esc(l.text)}</div>`;

/* ================= CLAUDE ================= */
async function claude(content, system, maxTokens = 1800) {
  if (!CFG.key) throw new Error('Kein Claude-Schlüssel');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': CFG.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: CFG.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }] })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j && j.error && j.error.message || r.statusText;
    if (r.status === 401) throw new Error('Claude-Schlüssel ungültig');
    if (r.status === 402 || /credit|balance/i.test(msg)) throw new Error('Kein Guthaben im Anthropic-Konto');
    if (r.status === 404) throw new Error('Modell nicht verfügbar: ' + CFG.model);
    throw new Error('Claude-Fehler: ' + msg);
  }
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
}
/* ================= SCHNITT-WISSEN ================= */
const RULES_SHORT = `SCHNITT-REGELN FÜR SHORTS/REELS:
1. Hook in den ersten 1–2 Sekunden: mit dem stärksten Moment, einer Aussage oder Action einsteigen – nie mit Anlauf, Begrüßung oder Stille.
2. Tote Luft raus: Pausen über 0,4 s, Ähs, Versprecher, Wiederholungen und Leerlauf zwischen Sätzen wegschneiden (Jump-Cuts).
3. Alle 2–4 Sekunden ein visueller Wechsel (Schnitt oder Zoom-Punch), damit die Aufmerksamkeit bleibt.
4. Zoom-Punch auf Betonungen, Pointen, schwere Wiederholungen und Reaktionen.
5. Jeder Clip erzählt einen Gedanken komplett: nicht mitten im Satz anfangen oder aufhören; das Ende darf auf den Anfang zurückführen (Loop).
6. Länge: so kurz wie möglich, so lang wie nötig – lieber 20 starke als 45 zähe Sekunden.
7. Untertitel immer: viele schauen ohne Ton.`;
const RULES_LONG = `SCHNITT-REGELN FÜR YOUTUBE-VIDEOS:
1. Intro in 15 Sekunden auf den Punkt: zeigen, worum es geht, keine lange Begrüßung.
2. Pausen, Versprecher, doppelte Takes, Warten zwischen Sätzen und langweilige Wiederholungen raus.
3. Spannende Teile (Höhepunkte, Erklärungen, Reaktionen) bleiben vollständig drin.
4. Tempo halten: lange gleichförmige Passagen kürzen, Übergänge sauber auf Satzenden.
5. Kapitel mit klaren Titeln für die YouTube-Beschreibung.`;
function silenceKeep(buf, from, to, minSil = 0.55, pad = 0.12) { // Stille-Erkennung: gibt zu behaltende Abschnitte (Sekunden) zurück
  const L = buf.getChannelData(0), sr = buf.sampleRate, win = Math.round(sr * 0.05), a = Math.floor(from * sr), b = Math.min(L.length, Math.floor(to * sr));
  const rms = []; for (let i = a; i < b; i += win) { let e = 0, c = 0; for (let j = i; j < Math.min(b, i + win); j += 2) { e += L[j] * L[j]; c++; } rms.push(Math.sqrt(e / Math.max(1, c))); }
  if (!rms.length) return [[from, to]];
  const srt = rms.slice().sort((x, y) => x - y), floor = srt[Math.floor(srt.length * .1)], loud = srt[Math.floor(srt.length * .9)], thr = Math.max(0.004, floor + (loud - floor) * 0.12);
  const keep = []; let st = null, quiet = 0;
  for (let i = 0; i <= rms.length; i++) {
    const t = from + i * 0.05, on = i < rms.length && rms[i] > thr;
    if (on) { if (st == null) st = Math.max(from, t - pad); quiet = 0; }
    else if (st != null) { quiet += 0.05; if (quiet >= minSil || i === rms.length) { keep.push([st, Math.min(to, t - quiet + 0.05 + pad)]); st = null; quiet = 0; } }
  }
  const merged = []; for (const k of keep) { if (k[1] - k[0] < 0.25) continue; const l = merged[merged.length - 1]; if (l && k[0] - l[1] < 0.15) l[1] = k[1]; else merged.push(k); }
  return merged.length ? merged : [[from, to]];
}
/* ================= GEMINI ================= */
const GAPI = 'https://generativelanguage.googleapis.com/v1beta/';
function gErr(r, j) {
  const m = j && j.error && j.error.message || r.statusText;
  if (r.status === 400 && /API key/i.test(m)) return new Error('Google-Schlüssel ungültig');
  if (r.status === 403) return new Error('Gemini-API für diesen Schlüssel nicht freigeschaltet');
  if (r.status === 429) return new Error('Gemini-Limit erreicht – kurz warten oder ein anderes Modell wählen');
  if (r.status === 404) return new Error('Modell nicht verfügbar – in Social & KI ein anderes wählen');
  return new Error('Gemini-Fehler: ' + m);
}
async function listGemini() {
  const r = await fetch(GAPI + 'models?pageSize=200&key=' + encodeURIComponent(CFG.gKey)); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw gErr(r, j);
  const ver = n => { const m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? +m[1] : 0; };
  const list = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/(image|tts|embed|live|native-audio|aqa|robotics|computer|learnlm|gemma)/.test(m.name))
    .map(m => ({ id: m.name.replace('models/', ''), label: m.displayName || m.name.replace('models/', ''), v: ver(m.name), flash: /flash/.test(m.name), lite: /lite/.test(m.name), pro: /pro/.test(m.name), prev: /preview|exp/.test(m.name) }))
    .sort((a, b) => b.v - a.v || (a.prev - b.prev) || (b.flash - a.flash) || (a.lite - b.lite));
  CFG.gModels = list.slice(0, 12).map(m => [m.id, m.label]);
  if (!CFG.gModel || !list.some(m => m.id === CFG.gModel)) { const d = list.find(m => m.flash && !m.lite && !m.prev) || list.find(m => m.flash && !m.lite) || list[0]; CFG.gModel = d ? d.id : ''; }
  save(); return list;
}
async function gemini(parts, json = true, maxTokens = 8192) {
  if (!CFG.gKey) throw new Error('Kein Google-Schlüssel');
  if (!CFG.gModel) await listGemini();
  const r = await fetch(GAPI + 'models/' + encodeURIComponent(CFG.gModel) + ':generateContent?key=' + encodeURIComponent(CFG.gKey), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.5, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) } })
  });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw gErr(r, j);
  const c = j.candidates && j.candidates[0];
  if (!c) throw new Error('Gemini hat nichts geantwortet' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (' + j.promptFeedback.blockReason + ')' : ''));
  return ((c.content && c.content.parts) || []).map(p => p.text || '').join('');
}
const aiOn = () => (CFG.provider === 'gemini' && CFG.gKey) || (CFG.provider === 'claude' && CFG.key);
const aiName = () => CFG.provider === 'gemini' ? 'Gemini' : 'Claude';
async function askText(prompt) { return CFG.provider === 'gemini' ? gemini([{ text: prompt }], false, 1200) : claude([{ type: 'text', text: prompt }], 'Du bist ein nüchterner YouTube-Analyst. Kurz, konkret, Deutsch.', 900); }
/* Tonspur als kleine WAV für Gemini (Mono, Abtastrate passend zur Länge) */
function wavFromBuffer(buf, dur) {
  const src = buf.getChannelData(0), inRate = buf.sampleRate;
  const rate = Math.round(clamp(40e6 / 2 / Math.max(1, dur), 6000, 16000)), n = Math.floor(src.length * rate / inRate);
  const out = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, s2) => { for (let i = 0; i < s2.length; i++) out.setUint8(o + i, s2.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
  const k = inRate / rate;
  for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.min(src.length, Math.floor((i + 1) * k)); let sum = 0; for (let j = a; j < b; j++) sum += src[j]; const v = clamp(b > a ? sum / (b - a) : src[a] || 0, -1, 1); out.setInt16(44 + i * 2, v * 32767, true); }
  return new Uint8Array(out.buffer);
}
function b64(u8) { let s2 = ''; const CH = 0x8000; for (let i = 0; i < u8.length; i += CH) s2 += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s2); }
function parseJSON(txt) { const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('Antwort ohne JSON'); return JSON.parse(txt.slice(a, b + 1)); }

/* ================= YOUTUBE KANAL ================= */
function isoDur(d) { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '') || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); }
async function yt(path) {
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '&key=' + encodeURIComponent(CFG.ytKey || CFG.gKey));
  const j = await r.json(); if (!r.ok) throw new Error(j && j.error && j.error.message || 'YouTube-Fehler'); return j;
}
async function analyzeChannel() {
  if (!CFG.ytKey && !CFG.gKey) return toast('Erst den Google-Schlüssel eintragen (Social & KI → KI)');
  let h = CFG.handle.trim(); const m = h.match(/@[\w.\-]+/); h = m ? m[0] : (h.startsWith('@') ? h : '@' + h);
  if (h.length < 2) return toast('Kanal-Handle eintragen, z. B. @deinkanal');
  const btn = $('#ytGo'); btn.disabled = true; btn.textContent = 'Lädt …';
  try {
    const ch = await yt('channels?part=snippet,statistics,contentDetails&forHandle=' + encodeURIComponent(h));
    const c = ch.items && ch.items[0]; if (!c) throw new Error('Kanal ' + h + ' nicht gefunden');
    const up = c.contentDetails.relatedPlaylists.uploads;
    const pl = await yt('playlistItems?part=contentDetails&maxResults=50&playlistId=' + up);
    const ids = pl.items.map(i => i.contentDetails.videoId);
    const vs = ids.length ? await yt('videos?part=snippet,statistics,contentDetails&id=' + ids.join(',')) : { items: [] };
    const vids = vs.items.map(v => ({ id: v.id, title: v.snippet.title, date: v.snippet.publishedAt, views: +v.statistics.viewCount || 0, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0, dur: isoDur(v.contentDetails.duration) }))
      .map(v => ({ ...v, perDay: v.views / Math.max(1, (Date.now() - new Date(v.date)) / 864e5), short: v.dur <= 180 }));
    vids.sort((a, b) => b.views - a.views);
    CFG.insights = { channel: c.snippet.title, handle: h, subs: +c.statistics.subscriberCount || 0, fetched: Date.now(), top: vids.slice(0, 12), count: vids.length, summary: CFG.insights && CFG.insights.handle === h ? CFG.insights.summary : '' };
    save(); render(); toast(vids.length + ' Videos von ' + c.snippet.title + ' geladen');
    if (aiOn() && vids.length) {
      $('#ytSum').textContent = aiName() + ' wertet aus …';
      const rows = vids.slice(0, 15).concat(vids.slice(-5)).map(v => `${v.title} | ${v.views} Aufrufe | ${v.likes} Likes | ${v.short ? 'Short' : 'Video ' + fmtShort(v.dur)} | ${v.date.slice(0, 10)}`).join('\n');
      const txt = await askText(`Kanal: ${c.snippet.title} (${CFG.insights.subs} Abonnenten). Die erfolgreichsten 15 und die schwächsten 5 der letzten ${vids.length} Uploads:\n${rows}\n\nWas funktioniert bei diesem Kanal am besten? Gib 4 knappe Punkte auf Deutsch (Themen, Formate, Titel-Muster, Länge), nur aus diesen Daten abgeleitet, nichts erfinden. Danach eine Zeile "Für Clips:" mit dem wichtigsten Tipp, welche Momente aus langen Videos als Short funktionieren könnten.`);
      CFG.insights.summary = txt.trim(); save(); render();
    }
  } catch (e) { toast(e.message, 5000); }
  finally { const b = $('#ytGo'); if (b) { b.disabled = false; b.textContent = 'Kanal analysieren'; } }
}

/* ================= VIDEO-ANALYSE ================= */
async function audioLoudness(s, dur) {
  if (s.size > (isIOS ? 700 : 2500) * 1048576) { log('Video sehr groß – Ton-Analyse übersprungen, nur Bild'); return null; }
  try {
    const oc = new OfflineAudioContext(1, 1, 16000);
    const b = await oc.decodeAudioData(await s.file.arrayBuffer());
    const L = b.getChannelData(0), sr = b.sampleRate, hop = Math.round(sr / 2), n = Math.ceil(dur * 2), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let e = 0, c = 0; for (let j = i * hop; j < Math.min(L.length, (i + 1) * hop); j += 4) { e += L[j] * L[j]; c++; } out[i] = c ? Math.sqrt(e / c) : 0; }
    out.buf = b; return out;
  } catch (e) { log('Kein Ton gefunden – Auswahl nur nach Bild'); return null; }
}
async function seekTo(v, tt) {
  return new Promise(r => { const to = setTimeout(r, 2500); v.addEventListener('seeked', () => { clearTimeout(to); r(); }, { once: true }); if (v.fastSeek) v.fastSeek(tt); else v.currentTime = tt; });
}
async function visualScan(s, dur, p0, p1, fstep) {
  if (window.SOGDemux && window.VideoDecoder) { try { const inf = await SOGDemux.info(s.file, s.id); if (await SOGDemux.supported(inf)) return await visualScanFast(s, dur, p0, p1, fstep, inf); } catch (e) { log('Schneller Scan nicht möglich – nutze Standard-Scan'); } }
  return visualScanSeek(s, dur, p0, p1, fstep);
}
async function visualScanFast(s, dur, p0, p1, fstep, inf) {
  const R = new SOGDemux.FrameReader(s.file, inf), step = clamp(dur / 600, 0.25, 3), n = Math.max(2, Math.floor(dur / step)), w = 64, h = Math.max(16, Math.round(64 * s.h / s.w));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const motion = new Float32Array(n), cx = new Float32Array(n), luma = new Float32Array(n); let prev = null;
  const frames = [], fc = document.createElement('canvas'); fc.width = 448; fc.height = Math.round(448 * s.h / s.w); const fg = fc.getContext('2d'); let nextF = 0;
  const put = (ctx2, f, W2, H2) => { const sw = inf.rot % 180 !== 0, k = Math.max(W2 / (sw ? f.displayHeight : f.displayWidth), H2 / (sw ? f.displayWidth : f.displayHeight)); ctx2.save(); ctx2.translate(W2 / 2, H2 / 2); ctx2.rotate(inf.rot * Math.PI / 180); ctx2.drawImage(f, -f.displayWidth * k / 2, -f.displayHeight * k / 2, f.displayWidth * k, f.displayHeight * k); ctx2.restore(); };
  try {
    for (let i = 0; i < n; i++) {
      if (running && running.cancel) break;
      const tt = Math.min(dur - 0.05, i * step + step / 2), f = await R.frameAt(tt); if (!f) continue;
      put(g, f, w, h);
      const d = g.getImageData(0, 0, w, h).data, cur = new Float32Array(w * h); let lsum = 0;
      for (let k = 0, q = 0; k < d.length; k += 4, q++) { cur[q] = (d[k] * .299 + d[k + 1] * .587 + d[k + 2] * .114) / 255; lsum += cur[q]; }
      luma[i] = lsum / (w * h);
      if (prev) { let tot = 0, wx = 0; for (let x = 0; x < w; x++) { let col = 0; for (let y = 0; y < h; y++) { const q = y * w + x; col += Math.abs(cur[q] - prev[q]); } tot += col; wx += col * (x + .5) / w; } motion[i] = tot / (w * h); cx[i] = tot > 0 ? wx / tot : .5; } else cx[i] = .5;
      prev = cur;
      if (fstep && tt >= nextF) { put(fg, f, fc.width, fc.height); frames.push({ t: tt, data: fc.toDataURL('image/jpeg', 0.6).split(',')[1] }); nextF = tt + fstep; }
      if (i % Math.max(1, Math.floor(n / 20)) === 0) log(`⚡ Bild-Analyse ${Math.round(i / n * 100)} % (${fmtShort(tt)} von ${fmtShort(dur)})`, 'arbeitet', p0 + (p1 - p0) * i / n);
    }
  } finally { R.close(); }
  return { step, motion, cx, luma, frames };
}
async function visualScanSeek(s, dur, p0, p1, fstep) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = s.url;
  await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 6000); v.load(); });
  const step = clamp(dur / 420, 0.5, 4), n = Math.max(2, Math.floor(dur / step)), w = 64, h = Math.max(16, Math.round(64 * s.h / s.w));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const motion = new Float32Array(n), cx = new Float32Array(n), luma = new Float32Array(n); let prev = null;
  const frames = [], fc = document.createElement('canvas'); fc.width = 448; fc.height = Math.round(448 * s.h / s.w); const fg = fc.getContext('2d'); let nextF = 0;
  for (let i = 0; i < n; i++) {
    if (running && running.cancel) break;
    await seekTo(v, Math.min(dur - 0.05, i * step + step / 2));
    try { g.drawImage(v, 0, 0, w, h); } catch (e) { continue; }
    const d = g.getImageData(0, 0, w, h).data, cur = new Float32Array(w * h); let lsum = 0;
    for (let k = 0, q = 0; k < d.length; k += 4, q++) { cur[q] = (d[k] * .299 + d[k + 1] * .587 + d[k + 2] * .114) / 255; lsum += cur[q]; }
    luma[i] = lsum / (w * h);
    if (prev) { let tot = 0, wx = 0; for (let x = 0; x < w; x++) { let col = 0; for (let y = 0; y < h; y++) { const q = y * w + x; col += Math.abs(cur[q] - prev[q]); } tot += col; wx += col * (x + .5) / w; } motion[i] = tot / (w * h); cx[i] = tot > 0 ? wx / tot : .5; } else cx[i] = .5;
    prev = cur;
    const tt = i * step + step / 2;
    if (fstep && tt >= nextF) { try { fg.drawImage(v, 0, 0, fc.width, fc.height); frames.push({ t: tt, data: fc.toDataURL('image/jpeg', 0.6).split(',')[1] }); } catch (e) {} nextF = tt + fstep; }
    if (i % Math.max(1, Math.floor(n / 20)) === 0) log(`Bild-Analyse ${Math.round(i / n * 100)} % (${fmtShort(i * step)} von ${fmtShort(dur)})`, 'arbeitet', p0 + (p1 - p0) * i / n);
  }
  v.removeAttribute('src'); v.load();
  return { step, motion, cx, luma, frames };
}
function norm(a) { let m = 0, sd = 0; const n = a.length; for (const x of a) m += x; m /= n || 1; for (const x of a) sd += (x - m) ** 2; sd = Math.sqrt(sd / (n || 1)) || 1; return Array.from(a, x => clamp((x - m) / sd, -2, 3)); }
function cxFor(vis, st, len) { let sw = 0, sx = 0; for (let i = 0; i < vis.motion.length; i++) { const tt = i * vis.step; if (tt >= st && tt < st + len) { sw += vis.motion[i] + 1e-4; sx += vis.cx[i] * (vis.motion[i] + 1e-4); } } return sw ? sx / sw : .5; }
function pickWindows(dur, vis, loud, L, want) {
  const secs = Math.floor(dur), sc = new Float32Array(secs), mot = new Float32Array(secs), dark = new Float32Array(secs);
  for (let t = 0; t < secs; t++) { const i = Math.min(vis.motion.length - 1, Math.floor(t / vis.step)); mot[t] = vis.motion[i]; dark[t] = vis.luma[i] < 0.06 ? 1 : 0; }
  const mN = norm(mot); let lN = null, oN = null;
  if (loud) { const l = new Float32Array(secs), o = new Float32Array(secs); for (let t = 0; t < secs; t++) { l[t] = Math.max(loud[t * 2] || 0, loud[t * 2 + 1] || 0); o[t] = Math.max(0, l[t] - (t ? l[t - 1] : l[t])); } lN = norm(l); oN = norm(o); }
  for (let t = 0; t < secs; t++) sc[t] = (lN ? 0.5 * lN[t] + 0.2 * oN[t] + 0.3 * mN[t] : mN[t]) - dark[t] * 2;
  const pre = new Float32Array(secs + 1); for (let t = 0; t < secs; t++) pre[t + 1] = pre[t] + sc[t];
  const used = new Uint8Array(secs), out = [];
  for (let k = 0; k < want; k++) {
    let best = -1e9, bs = -1;
    for (let st = 0; st + L <= secs; st++) { let clash = false; for (let q = Math.max(0, st - 2); q < Math.min(secs, st + L + 2); q += 1) if (used[q]) { clash = true; break; } if (clash) continue; const v = pre[st + L] - pre[st]; if (v > best) { best = v; bs = st; } }
    if (bs < 0) break;
    // auf einen Szenenwechsel oder eine ruhige Stelle davor ausrichten
    let st = bs; const cuts = [];
    for (let i = 1; i < vis.motion.length; i++) { const tt = i * vis.step; if (tt >= bs - 3 && tt <= bs + 1 && vis.motion[i] > 0.12) cuts.push(tt); }
    if (cuts.length) st = cuts[0]; st = clamp(st, 0, Math.max(0, dur - L));
    for (let q = Math.floor(st); q < Math.min(secs, st + L); q++) used[q] = 1;
    let sw = 0, sx = 0; for (let i = 0; i < vis.motion.length; i++) { const tt = i * vis.step; if (tt >= st && tt < st + L) { sw += vis.motion[i] + 1e-4; sx += vis.cx[i] * (vis.motion[i] + 1e-4); } }
    out.push({ id: k + 1, start: +st.toFixed(2), len: L, score: best / L, cx: sw ? sx / sw : .5 });
  }
  return out;
}
async function grabFrames(s, times, wpx) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = s.url;
  await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 6000); v.load(); });
  const c = document.createElement('canvas'); c.width = wpx; c.height = Math.round(wpx * s.h / s.w); const g = c.getContext('2d'); const out = [];
  for (const tt of times) { await new Promise(r => { const to = setTimeout(r, 2500); v.addEventListener('seeked', () => { clearTimeout(to); r(); }, { once: true }); v.currentTime = tt; }); try { g.drawImage(v, 0, 0, c.width, c.height); out.push(c.toDataURL('image/jpeg', 0.6)); } catch (e) { out.push(null); } }
  v.removeAttribute('src'); v.load(); return out;
}
function cardThumb(frame, s, px) {
  return new Promise(r => { if (!frame) return r(''); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 180; c.height = 320; const g = c.getContext('2d'); const k = Math.max(180 / im.width, 320 / im.height); const dw = im.width * k; const ox = px * Math.max(0, dw - 180) / 2; g.drawImage(im, (180 - dw) / 2 + ox, (320 - im.height * k) / 2, dw, im.height * k); r(c.toDataURL('image/jpeg', 0.75)); }; im.onerror = () => r(''); im.src = frame; });
}

/* ================= CLIPS BAUEN ================= */
function segmentsFor(c, loud, dur) {
  const st = c.start, en = Math.min(dur, c.start + c.len); let segs = null;
  if (c.ai && Array.isArray(c.ai.segmente) && c.ai.segmente.length) {
    segs = c.ai.segmente.map(g => [clamp(+g.start, st, en), clamp(+g.end, st, en)]).filter(g => isFinite(g[0]) && isFinite(g[1]) && g[1] - g[0] >= 0.3).sort((a, b) => a[0] - b[0]);
    const m = []; for (const g of segs) { const l = m[m.length - 1]; if (l && g[0] <= l[1]) l[1] = Math.max(l[1], g[1]); else m.push(g); } segs = m;
    if (!segs.length || segs.reduce((a, g) => a + g[1] - g[0], 0) < Math.min(5, (en - st) * 0.3)) segs = null;
  }
  if (!segs && CFG.jump && loud && loud.buf) segs = silenceKeep(loud.buf, st, en, 0.45, 0.1);
  return segs && segs.length ? segs : [[st, en]];
}
function buildClips(s, segs, c, px) {
  const zooms = c.ai && Array.isArray(c.ai.zooms) ? c.ai.zooms.map(Number).filter(isFinite) : [];
  const out = []; let k = 0;
  for (const [a, b] of segs) {
    const cuts = [a, ...zooms.filter(z => z > a + 0.4 && z < b - 0.4), b];
    for (let i = 0; i < cuts.length - 1; i++) {
      const clip = S.newClip(s); clip.in = +cuts[i].toFixed(3); clip.out = +cuts[i + 1].toFixed(3); clip.fit = 'cover'; clip.px = +px.toFixed(2);
      if (CFG.look !== 'none') clip.fx.p = CFG.look;
      if (i > 0) clip.mo = 'punch';
      else if (CFG.jump && segs.length > 1 && k % 2 === 1) clip.z = 1.12; // Jump-Cut: abwechselnd leicht reingezoomt
      out.push(clip);
    }
    k++;
  }
  out[out.length - 1].fo = 0.25;
  return out;
}
async function autoCut(s, dur, loud, vis, ctxt, useG) {
  let keep = null, chapters = [], titles = [], desc = '';
  if (useG) {
    log(`Gemini (${CFG.gModel}) schneidet das ganze Video …`, 'denkt', 64);
    try {
      const parts = [{ text: `Video "${s.name}", Länge ${dur.toFixed(1)} Sekunden. Es folgen ${vis.frames.length} Einzelbilder mit Zeitstempel${loud && loud.buf ? ' und danach die komplette Tonspur' : ''}.` }];
      for (const f of vis.frames) { parts.push({ text: `[${f.t.toFixed(1)} s]` }); parts.push({ inlineData: { mimeType: 'image/jpeg', data: f.data } }); }
      if (loud && loud.buf) { parts.push({ text: 'Tonspur, beginnt bei 0 s:' }); parts.push({ inlineData: { mimeType: 'audio/wav', data: b64(wavFromBuffer(loud.buf, dur)) } }); }
      parts.push({ text: `${ctxt}

${RULES_LONG}

Schneide dieses Rohvideo zu einem fertigen YouTube-Video nach den Regeln. Gib zurück:
- behalten: alle Abschnitte, die drinbleiben, chronologisch {start, end} in Sekunden (genau auf Satzanfänge/-enden)
- kapitel: {start (Sekunden im Rohvideo), titel} – 3 bis 8 Kapitel
- titel_ideen: 3 YouTube-Titel auf Deutsch, nur was wirklich im Video passiert
- beschreibung: 2–3 Sätze für die YouTube-Beschreibung
Antworte nur mit JSON: {"behalten":[{"start":0,"end":0}],"kapitel":[{"start":0,"titel":""}],"titel_ideen":[],"beschreibung":""}` });
      const ans = parseJSON(await gemini(parts, true, 16384));
      keep = (ans.behalten || []).map(g => [clamp(+g.start, 0, dur), clamp(+g.end, 0, dur)]).filter(g => isFinite(g[0]) && isFinite(g[1]) && g[1] - g[0] >= 0.4).sort((a, b) => a[0] - b[0]);
      if (keep.reduce((a, g) => a + g[1] - g[0], 0) < dur * 0.15) keep = null;
      chapters = Array.isArray(ans.kapitel) ? ans.kapitel : []; titles = Array.isArray(ans.titel_ideen) ? ans.titel_ideen : []; desc = ans.beschreibung || '';
      if (keep) log(`Gemini behält ${keep.length} Abschnitte`, 'denkt', 82);
    } catch (e) { log('Gemini: ' + e.message + ' – schneide lokal nach Stille', 'fehler', 80); }
  }
  if (!keep) {
    if (!loud || !loud.buf) throw new Error('Für den Auto-Schnitt ohne KI braucht das Video eine Tonspur');
    log('Stille und Pausen werden erkannt …', 'arbeitet', 80);
    keep = silenceKeep(loud.buf, 0, dur, 0.7, 0.15);
  }
  const p = S.newProject(s.w >= s.h ? '16:9' : '9:16'); p.name = (titles[0] || s.name.replace(/\.\w+$/, '') + ' – Auto-Schnitt').slice(0, 80);
  p.clips = keep.map((g, i) => { const c = S.newClip(s); c.in = +g[0].toFixed(3); c.out = +g[1].toFixed(3); if (CFG.jump && i % 2 === 1 && keep.length > 2) c.z = 1.08; return c; });
  if (CFG.look !== 'none') p.clips.forEach(c => c.fx.p = CFG.look);
  p.dur = keep.reduce((a, g) => a + g[1] - g[0], 0);
  const mapT = srcT => { let acc = 0; for (const [a, b] of keep) { if (srcT < a) return acc; if (srcT <= b) return acc + srcT - a; acc += b - a; } return acc; };
  const chap = chapters.map(c => ({ t: mapT(+c.start || 0), title: String(c.titel || '') })).filter(c => c.title).sort((a, b) => a.t - b.t);
  if (chap.length) chap[0].t = 0;
  const chapTxt = chap.map(c => `${fmtShort(c.t)} ${c.title}`).join('\n');
  p.social = { from: s.name, start: 0, len: p.dur, ai: useG && chapters.length ? 'Gemini' : '', caption: [desc, chapTxt].filter(Boolean).join('\n\n'), hashtags: [], why: `${fmtShort(dur)} → ${fmtShort(p.dur)} (${Math.round((1 - p.dur / dur) * 100)} % rausgeschnitten)${titles.length ? ' · Titel-Ideen: ' + titles.join(' | ') : ''}`, score: null, kind: 'auto' };
  const th = await grabFrames(s, [keep[0][0] + 1], 480);
  p.thumb = th[0] || '';
  await S.dbPut('projects', p); results = [p.id];
  localStorage.setItem('sogcut.lastRun', JSON.stringify(results));
  log(`Fertig: ${fmtShort(dur)} → ${fmtShort(p.dur)}, ${keep.length} Schnitte${chap.length ? ', ' + chap.length + ' Kapitel' : ''}`, 'fertig', 100);
  toast('YouTube-Video geschnitten');
}
/* ================= AGENT ================= */
async function runAgent(file, existingId) {
  if (running) return;
  if (hudDir) await hudPerm(true);
  running = { cancel: false }; logLines = []; results = []; renderRun(); const lb = $('#agLog'); if (lb) lb.innerHTML = ''; renderResults();
  try {
    log('SOG Agent startet', 'arbeitet', 1);
    let s;
    if (existingId) s = await S.ensureSource(existingId);
    else { log('Video wird geladen: ' + file.name); s = (await S.importFiles([file]))[0]; }
    if (!s || s.kind !== 'video') throw new Error('Das ist kein Video, das dieser Browser öffnen kann');
    const dur = s.dur, L = Math.min(CFG.len, Math.floor(dur));
    if (dur < 8) throw new Error('Das Video ist zu kurz für Clips');
    log(`${s.name}: ${fmtShort(dur)}, ${s.w}×${s.h}, ${fmtMB(s.size)}`, 'arbeitet', 4);
    log('Ton wird analysiert …', 'arbeitet', 6);
    const loud = await audioLoudness(s, dur);
    if (running.cancel) throw new Error('abgebrochen');
    const useG = CFG.provider === 'gemini' && !!CFG.gKey, useC = CFG.provider === 'claude' && !!CFG.key;
    const vis = await visualScan(s, dur, 12, 60, useG ? clamp(dur / 110, 1.5, 20) : 0);
    if (running.cancel) throw new Error('abgebrochen');
    const local = pickWindows(dur, vis, loud, L, useC ? Math.min(10, Math.max(CFG.count + 3, Math.round(CFG.count * 1.6))) : CFG.count);
    if (!local.length && !useG) throw new Error('Keine passenden Stellen gefunden');
    log(`Analyse: ${local.length} starke Momente gefunden`, 'arbeitet', 62);
    let picks = local.slice().sort((x, y) => y.score - x.score).slice(0, CFG.count).map(c => ({ ...c }));
    const stat = window.SOGStats ? window.SOGStats.summary() : '';
    const ctxt = [CFG.about ? 'Über den Creator: ' + CFG.about : '', stat ? 'Seine YouTube-Statistik:\n' + stat : ''].filter(Boolean).join('\n\n');
    if (CFG.mode === 'autocut') { await autoCut(s, dur, loud, vis, ctxt, useG); return; }
    if (useG) {
      log(`Gemini (${CFG.gModel}) schaut und hört sich das ganze Video an …`, 'denkt', 64);
      try {
        const parts = [{ text: `Video "${s.name}", Länge ${dur.toFixed(1)} Sekunden. Es folgen ${vis.frames.length} Einzelbilder mit Zeitstempel${loud && loud.buf ? ' und danach die komplette Tonspur' : ' (keine Tonspur verfügbar)'}.` }];
        for (const f of vis.frames) { parts.push({ text: `[${f.t.toFixed(1)} s]` }); parts.push({ inlineData: { mimeType: 'image/jpeg', data: f.data } }); }
        if (loud && loud.buf) { parts.push({ text: 'Tonspur, beginnt bei 0 s:' }); parts.push({ inlineData: { mimeType: 'audio/wav', data: b64(wavFromBuffer(loud.buf, dur)) } }); }
        parts.push({ text: `${ctxt}

${RULES_SHORT}

Du bist ein Top-Editor für TikTok und Instagram Reels (Hochformat 9:16). Finde die ${CFG.count} besten Momente für eigenständige Clips von etwa ${L} Sekunden (erlaubt ${Math.max(5, L - 8)} bis ${L + 10} Sekunden). Nutze Bild UND Ton: starke Aussagen, Reaktionen, Lacher, Höhepunkte, schwere Sätze, schnelle Action. Jeder Clip muss für sich funktionieren: starker Einstieg in den ersten 2 Sekunden, nicht mitten im Satz anfangen oder aufhören. Keine Überschneidungen.
Für jeden Clip:
- start, end: Sekunden im Video (Dezimalzahl)
- focus_x: 0 bis 1, wo die Hauptperson horizontal im Bild steht (für den 9:16-Zuschnitt)
- hook: max. 6 Wörter, Deutsch, Großbuchstaben, nur was wirklich passiert oder gesagt wird – keine erfundenen Zahlen, Gewichte oder Fakten
- caption: 1–2 Sätze auf Deutsch, hashtags: 4–6 passende
- score: 1–10, warum: ein kurzer Satz
- untertitel: wenn gesprochen wird, die gesprochenen Worte im Clip als Liste {start, end, text} (Sekunden im Video, kurze Zeilen mit höchstens 6 Wörtern, Originalsprache, wortgetreu); sonst leere Liste
- segmente: die Teile zwischen start und end, die drinbleiben (chronologisch, Sekunden im Video). Pausen, Ähs und Leerlauf weglassen (Jump-Cuts nach den Regeln). Wenn alles gut ist: ein Segment von start bis end.
- zooms: Liste von Zeitpunkten (Sekunden im Video) für Zoom-Punches auf Betonungen und Höhepunkte
Antworte nur mit JSON: {"clips":[{"start":0,"end":0,"focus_x":0.5,"hook":"","caption":"","hashtags":[],"score":0,"warum":"","untertitel":[],"segmente":[{"start":0,"end":0}],"zooms":[]}]}, beste zuerst.` });
        const ans = parseJSON(await gemini(parts, true, 8192));
        const ok = [];
        for (const x of (ans.clips || [])) {
          let st = +x.start, en = +x.end; if (!isFinite(st) || !isFinite(en)) continue;
          st = clamp(st, 0, Math.max(0, dur - 3)); en = clamp(en, st + 3, Math.min(dur, st + 90));
          if (ok.some(o => st < o.start + o.len && en > o.start)) continue;
          const fx = +x.focus_x;
          ok.push({ id: ok.length + 1, start: +st.toFixed(2), len: +(en - st).toFixed(2), cx: isFinite(fx) ? clamp(fx, 0, 1) : cxFor(vis, st, en - st), score: +x.score || 0, ai: x });
          if (ok.length >= CFG.count) break;
        }
        if (ok.length) { picks = ok; log(`Gemini hat ${ok.length} Clips gewählt, Hooks${CFG.subs ? ' und Untertitel' : ''} geschrieben`, 'denkt', 84); }
        else log('Gemini hat keine brauchbaren Clips geliefert – nehme die lokale Auswahl', 'fehler', 84);
      } catch (e) { log('Gemini: ' + e.message + ' – nehme die lokale Auswahl', 'fehler', 84); }
    } else if (useC && local.length) {
      const frames = await grabFrames(s, local.flatMap(c => [c.start + c.len * .15, c.start + c.len * .5, c.start + c.len * .85]), 320);
      if (running.cancel) throw new Error('abgebrochen');
      log(`Claude (${(MODELS.find(m => m[0] === CFG.model) || [0, CFG.model])[1].split(' · ')[0]}) schaut sich die Kandidaten an …`, 'denkt', 72);
      const content = [{ type: 'text', text: `Aus einem langen YouTube-Video ("${s.name}", ${fmtShort(dur)}) hat die Analyse ${local.length} Kandidaten für ${L}-Sekunden-Clips (TikTok/Instagram Reels, 9:16) gefunden. Pro Kandidat siehst du 3 Bilder (Anfang, Mitte, Ende).` }];
      local.forEach((c, i) => { content.push({ type: 'text', text: `Kandidat ${c.id}: Start ${fmtShort(c.start)}, Energie-Wert ${c.score.toFixed(2)}` }); for (let j = 0; j < 3; j++) { const f = frames[i * 3 + j]; if (f) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.split(',')[1] } }); } });
      content.push({ type: 'text', text: `${ctxt}\n\nWähle die ${CFG.count} besten Kandidaten für virale Shorts. Bewerte, was wirklich zu sehen ist (Action, Emotion, klarer Moment, gutes Licht). Für jeden: ein Hook-Text fürs Video (max. 6 Wörter, Deutsch, Großbuchstaben, passend zu dem, was man sieht – keine erfundenen Zahlen, Gewichte oder Fakten), eine Caption (1–2 Sätze, Deutsch) und 4–6 Hashtags.\nAntworte NUR mit JSON: {"clips":[{"id":1,"score":8,"warum":"kurz","hook":"…","caption":"…","hashtags":["#…"]}]}, beste zuerst.` });
      try {
        const ans = parseJSON(await claude(content, 'Du bist ein erfahrener Short-Form-Video-Editor für Fitness- und Gym-Content. Du antwortest ausschließlich mit gültigem JSON.', 2000));
        const map = new Map(local.map(c => [c.id, c]));
        const sel = (ans.clips || []).map(x => map.get(+x.id) && { ...map.get(+x.id), ai: x }).filter(Boolean).slice(0, CFG.count);
        if (sel.length) { picks = sel; log(`Claude hat ${sel.length} Clips ausgewählt und Hooks geschrieben`, 'denkt', 84); }
      } catch (e) { log('Claude: ' + e.message + ' – nehme die lokale Auswahl', 'fehler', 84); }
    }
    if (!picks.length) throw new Error('Keine passenden Stellen gefunden');
    log('Projekte werden gebaut …', 'arbeitet', 88);
    const thumbs = await grabFrames(s, picks.map(c => c.start + c.len / 2), 320);
    const base = s.name.replace(/\.\w+$/, '');
    for (let i = 0; i < picks.length; i++) {
      const c = picks[i], px = clamp(-(c.cx - 0.5) * 2.2, -1, 1);
      const p = S.newProject('9:16');
      const segs = segmentsFor(c, loud, dur);
      p.clips = buildClips(s, segs, c, px); p.dur = p.clips.reduce((a, k) => a + (k.out - k.in), 0); p.texts = [];
      const mapT = srcT => { let acc = 0; for (const [a, b] of segs) { if (srcT >= a && srcT <= b) return acc + (srcT - a); acc += b - a; } return null; };
      const hook = c.ai && c.ai.hook ? String(c.ai.hook).slice(0, 60) : '';
      if (CFG.hook && hook) p.texts.push({ id: uid(), start: 0, dur: Math.min(3.2, p.dur), text: hook.toUpperCase(), size: 7, color: '#ffffff', x: 50, y: 22, bold: true, bg: false, st: true, font: 'anton', anim: 'pop' });
      if (CFG.subs && c.ai && Array.isArray(c.ai.untertitel)) {
        for (const u of c.ai.untertitel.slice(0, 120)) {
          let us = mapT(+u.start), ue = mapT(+u.end); if (us == null && ue != null) us = Math.max(0, ue - 1.2); if (ue == null && us != null) ue = Math.min(p.dur, us + 1.5); if (us == null || !isFinite(us) || !isFinite(ue) || ue - us < 0.2 || !u.text) continue;
          p.texts.push({ id: uid(), start: +us.toFixed(2), dur: +(ue - us).toFixed(2), text: String(u.text).slice(0, 80), size: 5.2, color: '#ffffff', x: 50, y: 70, bold: true, bg: false, st: true, font: 'inter', anim: 'none', sub: true });
        }
      }
      p.name = `Short ${i + 1}${hook ? ' – ' + hook : ' · ' + fmtShort(c.start)}`;
      p.social = { from: base, start: c.start, len: c.len, ai: c.ai ? aiName() : '', caption: c.ai ? c.ai.caption || '' : '', hashtags: c.ai && Array.isArray(c.ai.hashtags) ? c.ai.hashtags : [], why: c.ai ? c.ai.warum || '' : '', score: c.ai ? c.ai.score : null };
      p.thumb = await cardThumb(thumbs[i], s, px);
      await S.dbPut('projects', p); results.push(p.id);
    }
    localStorage.setItem('sogcut.lastRun', JSON.stringify(results));
    log(`Fertig: ${picks.length} Clips bereit zum Exportieren`, 'fertig', 100);
    toast(picks.length + ' Shorts erstellt');
  } catch (e) {
    log(e.message === 'abgebrochen' ? 'Abgebrochen' : 'Fehler: ' + e.message, 'fehler', lastPct);
  } finally { running = null; renderRun(); renderResults(); }
}

/* ================= UI ================= */
const chips = (name, opts, cur) => `<div class="chips">${opts.map(([v, l]) => `<button class="chip${String(v) === String(cur) ? ' on' : ''}" data-${name}="${esc(v)}">${l}</button>`).join('')}</div>`;
function render() {
  const root = $('#soc'); if (!root) return;
  const ins = CFG.insights;
  root.innerHTML = `
  <div class="ph"><div><h1>Social &amp; KI</h1><p>Der SOG Agent macht aus deinen langen Videos fertige Clips für TikTok und Reels: beste Momente finden, auf 9:16 zuschneiden, Hook drauf.</p></div></div>
  <div class="ag-grid">
    <div>
      <div class="panel"><h3>${svg('spark')} Was soll der Agent machen?</h3>
        <div class="modes">${[['shorts', 'Shorts & Reels', 'Die besten Momente → fertige 9:16-Clips mit Hook, Jump-Cuts, Zooms und Untertiteln'], ['autocut', 'YouTube-Video schneiden', 'Rohaufnahme → fertiges Video: Pausen und Versprecher raus, Kapitel und Titel-Ideen']].map(([k, t, d]) => `<button class="mode${CFG.mode === k ? ' on' : ''}" data-md="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        ${CFG.mode === 'shorts' ? `<div class="lab">Wie viele Clips</div>${chips('ac', [[3, '3'], [5, '5'], [8, '8']], CFG.count)}
        <div class="lab">Länge pro Clip</div>${chips('al', [[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']], CFG.len)}` : ''}
        <div class="lab">Jump-Cuts (Pausen raus, abwechselnd Zoom)</div>${chips('aj', [['1', 'An'], ['0', 'Aus']], CFG.jump ? '1' : '0')}
        <div class="lab">Look</div>${chips('ak', [['gym', 'Gym Dark'], ['cine', 'Cinematic'], ['punch', 'Punch'], ['none', 'Original']], CFG.look)}
        ${CFG.mode === 'shorts' ? `<div class="lab">Hook-Text oben</div>${chips('ah', [['1', 'An'], ['0', 'Aus']], CFG.hook ? '1' : '0')}
        <div class="lab">Untertitel (mit Gemini)</div>${chips('as', [['1', 'An'], ['0', 'Aus']], CFG.subs ? '1' : '0')}` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
          <button class="btn red" id="agFile" style="min-height:52px;font-size:16px">${svg('play')} Video wählen &amp; ${CFG.mode === 'shorts' ? 'Shorts bauen' : 'schneiden lassen'}</button>
          <button class="btn ghost" id="agPick">Aus meinen Clips</button>
          <button class="btn ghost" id="agStop" hidden>Stopp</button></div>
        <details class="note rules"><summary>So schneidet der Agent</summary><pre>${esc(CFG.mode === 'shorts' ? RULES_SHORT : RULES_LONG)}</pre></details>
        <p class="note">${CFG.provider === 'gemini' && CFG.gKey ? 'Gemini ist aktiv: sieht und hört das ganze Video, wählt die besten Momente, schreibt Hook, Caption, Hashtags und Untertitel.' : CFG.provider === 'claude' && CFG.key ? 'Claude ist aktiv: wählt aus den stärksten Momenten die besten und schreibt Hook, Caption und Hashtags.' : 'Ohne KI wählt die Analyse nach Lautstärke und Bewegung aus, aber ohne Hook-Texte. Verbinde rechts Gemini (kostenloses Kontingent) für die volle KI.'} Vorschaubilder${CFG.provider === 'gemini' ? ' und die Tonspur' : ''} gehen an den gewählten KI-Dienst, das Video selbst bleibt auf deinem Gerät.</p>
      </div>
      <div class="term"><div class="term-h"><i></i><i></i><i></i><span>sog-agent</span><span id="agState">${running ? 'läuft' : 'bereit'}</span></div>
        <div class="bar" style="margin:0"><i id="agBar" style="width:${running ? lastPct : 0}%"></i></div>
        <div id="agLog">${logLines.length ? logLines.map(line).join('') : '<div class="ln"><span>--:--:--</span><b>›</b>Bereit. Wähl ein langes Video.</div>'}</div></div>
      <div class="sec" style="margin-top:22px"><h3>Fertige Clips</h3></div><div id="agRes"></div>
    </div>
    <div>
      <div class="panel"><h3><span class="dot ${aiOn() ? 'on' : ''}"></span>KI verbinden</h3>
        ${chips('pv', [['gemini', 'Gemini · empfohlen'], ['claude', 'Claude'], ['local', 'Ohne KI']], CFG.provider)}
        ${CFG.provider === 'gemini' ? `<input type="password" id="gKey" placeholder="Google-API-Schlüssel (AIza…)" value="${esc(CFG.gKey)}" autocomplete="off">
        ${CFG.gModels.length ? `<div class="lab">Modell</div><select id="gMod">${CFG.gModels.map(([id, l]) => `<option value="${esc(id)}"${id === CFG.gModel ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn sm red" id="gSave">Speichern &amp; testen</button>${CFG.gKey ? '<button class="btn sm ghost" id="gDel">Entfernen</button>' : ''}</div>
        <details class="note"><summary>So bekommst du den Google-Schlüssel (kostenlos)</summary>1. <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> öffnen, mit Google anmelden<br>2. „API-Schlüssel erstellen“ → kopieren → hier einfügen<br>3. Für die Kanal-Analyse im selben Google-Cloud-Projekt die „YouTube Data API v3“ aktivieren – dann reicht dieser eine Schlüssel.<br>Gemini hat ein kostenloses Kontingent mit Limits pro Minute und Tag. Das geht nicht von deinem Claude-Abo ab. Der Schlüssel bleibt nur auf diesem Gerät.</details>` : ''}
        ${CFG.provider === 'claude' ? `<input type="password" id="aiKey" placeholder="sk-ant-…" value="${esc(CFG.key)}" autocomplete="off">
        <div class="lab">Modell</div>${chips('am', MODELS, CFG.model)}
        <div style="display:flex;gap:8px;margin-top:6px"><button class="btn sm red" id="aiSave">Speichern &amp; testen</button>${CFG.key ? '<button class="btn sm ghost" id="aiDel">Entfernen</button>' : ''}</div>
        <details class="note"><summary>So bekommst du den Claude-Schlüssel</summary>1. <a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a> öffnen und anmelden<br>2. Unter Billing Guthaben aufladen (Abrechnung nach Verbrauch, getrennt von deinem Claude-Abo)<br>3. API Keys → Create Key → hier einfügen</details>` : ''}
        ${CFG.provider === 'local' ? '<p class="note">Ohne KI: Clips werden nur nach Lautstärke, Bewegung und Szenenwechseln gewählt. Kein Schlüssel nötig, aber keine Hooks, Captions und Untertitel.</p>' : ''}
      </div>
      <div class="panel"><h3><span class="dot ${window.SOGStats && window.SOGStats.summary() ? 'on' : ''}"></span>Kanal-Wissen</h3>
        <p>${window.SOGStats && window.SOGStats.summary() ? 'Aktiv: Der Agent kennt deine besten und schwächsten Videos und richtet die Auswahl danach aus.' : 'Verbinde unter „Kanal“ deine YouTube-Statistik. Dann weiß der Agent, was bei dir funktioniert.'}</p>
        <textarea id="aiAbout" placeholder="Über deinen Content (optional), z. B. Gym-Vlogs, Push/Pull/Legs, Motivation" style="min-height:60px">${esc(CFG.about)}</textarea>
        <button class="btn sm ghost" data-go="kanal" style="margin-top:8px">Zur Kanal-Statistik</button>
      </div>
      <div class="panel"><h3><span class="dot ${hudDir ? 'on' : ''}"></span>Jarvis-HUD</h3>
        <p>${hudDir ? 'Verbunden. Der Agent schreibt bei jedem Schritt einen Status in deinen HUD-Ordner.' : 'Am PC (Chrome oder Edge) einmal deinen Ordner <span class="mono">jarvis\\hud\\live-inbox</span> wählen. Dann siehst du den SOG Agent live in deinem HUD arbeiten.'}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm ${hudDir ? 'ghost' : 'red'}" id="hudC">${hudDir ? 'Anderen Ordner wählen' : 'HUD-Ordner verbinden'}</button>${hudDir ? '<button class="btn sm ghost" id="hudT">Test senden</button>' : ''}</div>
      </div>
    </div>
  </div>`;
  bind(root); renderResults(); renderRun();
}
function bind(r) {
  const pick = (name, fn) => r.querySelectorAll(`[data-${name}]`).forEach(b => b.onclick = () => { r.querySelectorAll(`[data-${name}]`).forEach(q => q.classList.toggle('on', q === b)); fn(b.dataset[name]); save(); });
  pick('ac', v => CFG.count = +v); pick('al', v => CFG.len = +v); pick('ak', v => CFG.look = v); pick('ah', v => CFG.hook = v === '1'); pick('am', v => CFG.model = v);
  r.querySelector('#agFile').onclick = () => { S.ensureAC(); if (hudDir) hudPerm(true); $('#fAgent').click(); };
  r.querySelector('#agPick').onclick = pickExisting;
  r.querySelector('#agStop').onclick = () => { if (running) { running.cancel = true; log('Stopp angefordert …'); } };
  pick('as', v => CFG.subs = v === '1'); pick('aj', v => CFG.jump = v === '1');
  r.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { CFG.mode = b.dataset.md; save(); render(); }); pick('pv', v => { CFG.provider = v; save(); render(); });
  const gs = r.querySelector('#gSave'); if (gs) gs.onclick = async () => {
    CFG.gKey = r.querySelector('#gKey').value.trim(); save(); if (!CFG.gKey) return toast('Schlüssel eintragen');
    toast('Teste Gemini …');
    try { const list = await listGemini(); const a = await gemini([{ text: 'Antworte nur mit: OK' }], false, 20); toast(`Gemini verbunden ✓ (${list.length} Modelle, aktiv: ${CFG.gModel})`); if (!/ok/i.test(a)) console.log(a); } catch (e) { toast(e.message, 5000); }
    render();
  };
  const gm = r.querySelector('#gMod'); if (gm) gm.onchange = () => { CFG.gModel = gm.value; save(); };
  const gd = r.querySelector('#gDel'); if (gd) gd.onclick = () => { CFG.gKey = ''; CFG.gModels = []; CFG.gModel = ''; save(); render(); };
  const as2 = r.querySelector('#aiSave'); if (as2) as2.onclick = async () => {
    CFG.key = r.querySelector('#aiKey').value.trim(); save();
    if (!CFG.key) return toast('Schlüssel eintragen');
    toast('Teste Verbindung …');
    try { const a = await claude([{ type: 'text', text: 'Antworte nur mit: OK' }], 'Antworte knapp.', 10); toast(/ok/i.test(a) ? 'Claude ist verbunden ✓' : 'Antwort erhalten: ' + a); } catch (e) { toast(e.message, 5000); }
    render();
  };
  const del = r.querySelector('#aiDel'); if (del) del.onclick = () => { CFG.key = ''; save(); render(); };


  r.querySelector('#aiAbout').onchange = e => { CFG.about = e.target.value.trim().slice(0, 600); save(); };

  r.querySelector('#hudC').onclick = hudConnect;
  const ht = r.querySelector('#hudT'); if (ht) ht.onclick = async () => { await hudPerm(true); await hud('fertig', 'Test vom SOG Agent', 100, true); toast('Test-Status ans HUD gesendet'); };
}
function renderRun() {
  const a = $('#agFile'), p = $('#agPick'), st = $('#agStop'), s = $('#agState');
  if (a) a.disabled = !!running; if (p) p.disabled = !!running; if (st) st.hidden = !running; if (s) s.textContent = running ? 'läuft' : 'bereit';
}
async function renderResults() {
  const box = $('#agRes'); if (!box) return;
  const ps = (await Promise.all(results.map(id => S.dbGet('projects', id)))).filter(Boolean);
  if (!ps.length) { box.innerHTML = '<div class="empty">Hier erscheinen deine fertigen Shorts. Jeder Clip ist ein eigenes Projekt: öffnen, feinschleifen, exportieren.</div>'; return; }
  box.innerHTML = `<div class="sgrid">${ps.map(p => {
    const so = p.social || {}; const cap = [so.caption, (so.hashtags || []).join(' ')].filter(Boolean).join('\n\n');
    return `<div class="scard"><button class="sth" data-open="${esc(p.id)}" style="${p.thumb ? `background-image:url(${p.thumb})` : ''}" aria-label="Öffnen">${so.score ? `<span class="sc">${esc(so.score)}/10</span>` : ''}</button>
      <div class="sm"><b>${esc(p.name)}</b><small class="mono">ab ${fmtShort(so.start)} · ${Math.round(p.dur)} s</small>${so.why ? `<small>${esc(so.why)}</small>` : ''}
      <div class="sa"><button class="btn sm red" data-open="${esc(p.id)}">Öffnen</button>${cap ? `<button class="btn sm ghost" data-cap="${esc(cap)}">${so.kind === 'auto' ? 'Beschreibung + Kapitel kopieren' : 'Caption kopieren'}</button>` : ''}</div></div></div>`;
  }).join('')}</div>`;
  box.onclick = e => { const c = e.target.closest('[data-cap]'); if (c) navigator.clipboard.writeText(c.dataset.cap).then(() => toast('Caption kopiert'), () => toast('Kopieren nicht möglich')); };
}
async function pickExisting() {
  const vids = (await S.dbMeta('media')).filter(m => m.kind === 'video').sort((a, b) => b.added - a.added).slice(0, 20);
  if (!vids.length) return toast('Noch keine Videos auf diesem Gerät – wähl eins aus');
  S.modal(`<h3>Welches Video?</h3><div class="menu">${vids.map(v => `<button data-v="${esc(v.id)}">${svg('play')} ${esc(v.name)} <small class="muted" style="margin-left:auto">${fmtMB(v.size)}</small></button>`).join('')}</div>`, b => {
    b.onclick = e => { const x = e.target.closest('[data-v]'); if (!x) return; S.closeModal(); runAgent(null, x.dataset.v); };
  });
}
$('#fAgent').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) runAgent(f); };
window.SOGAgent = { render, setMode(m) { CFG.mode = m; save(); }, ai: { CFG, aiOn, aiName, askText, gemini, wavFromBuffer, b64, silenceKeep, parseJSON } };
})();
