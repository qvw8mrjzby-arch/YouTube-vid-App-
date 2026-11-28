/* SOG Cut – SOG Agent: findet die besten Momente in langen Videos und baut daraus Shorts/Reels.
   Gehirn: Claude über die Anthropic-API (optional). Live-Status: Jarvis-HUD-Ordner (PC, Chrome/Edge). */
(() => {
'use strict';
const S = window.SOG; if (!S) return;
const { $, esc, uid, clamp, fmtShort, fmtMB, sleep, isIOS, toast, svg } = S;
const AIKEY = 'sogcut.ai';
const CFG = Object.assign({ key: '', model: 'claude-sonnet-5-5', ytKey: '', handle: '', about: '', insights: null, count: 5, len: 30, hook: true, look: 'gym' }, (() => { try { return JSON.parse(localStorage.getItem(AIKEY)) || {}; } catch (e) { return {}; } })());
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
function parseJSON(txt) { const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('Antwort ohne JSON'); return JSON.parse(txt.slice(a, b + 1)); }

/* ================= YOUTUBE KANAL ================= */
function isoDur(d) { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '') || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); }
async function yt(path) {
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '&key=' + encodeURIComponent(CFG.ytKey));
  const j = await r.json(); if (!r.ok) throw new Error(j && j.error && j.error.message || 'YouTube-Fehler'); return j;
}
async function analyzeChannel() {
  if (!CFG.ytKey) return toast('Erst den YouTube-Schlüssel eintragen');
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
    if (CFG.key && vids.length) {
      $('#ytSum').textContent = 'Claude wertet aus …';
      const rows = vids.slice(0, 15).concat(vids.slice(-5)).map(v => `${v.title} | ${v.views} Aufrufe | ${v.likes} Likes | ${v.short ? 'Short' : 'Video ' + fmtShort(v.dur)} | ${v.date.slice(0, 10)}`).join('\n');
      const txt = await claude([{ type: 'text', text: `Kanal: ${c.snippet.title} (${CFG.insights.subs} Abonnenten). Die erfolgreichsten 15 und die schwächsten 5 der letzten ${vids.length} Uploads:\n${rows}\n\nWas funktioniert bei diesem Kanal am besten? Gib 4 knappe Punkte auf Deutsch (Themen, Formate, Titel-Muster, Länge), nur aus diesen Daten abgeleitet, nichts erfinden. Danach eine Zeile "Für Clips:" mit dem wichtigsten Tipp, welche Momente aus langen Videos als Short funktionieren könnten.` }], 'Du bist ein nüchterner YouTube-Analyst. Kurz, konkret, Deutsch.', 700);
      CFG.insights.summary = txt.trim(); save(); render();
    }
  } catch (e) { toast(e.message, 5000); }
  finally { const b = $('#ytGo'); if (b) { b.disabled = false; b.textContent = 'Kanal analysieren'; } }
}

/* ================= VIDEO-ANALYSE ================= */
async function audioLoudness(s, dur) {
  if (s.size > (isIOS ? 700 : 2500) * 1048576) { log('Video sehr groß – Ton-Analyse übersprungen, nur Bild'); return null; }
  try {
    const oc = new OfflineAudioContext(1, 1, 8000);
    const b = await oc.decodeAudioData(await s.file.arrayBuffer());
    const L = b.getChannelData(0), sr = b.sampleRate, hop = Math.round(sr / 2), n = Math.ceil(dur * 2), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let e = 0, c = 0; for (let j = i * hop; j < Math.min(L.length, (i + 1) * hop); j += 2) { e += L[j] * L[j]; c++; } out[i] = c ? Math.sqrt(e / c) : 0; }
    return out;
  } catch (e) { log('Kein Ton gefunden – Auswahl nur nach Bild'); return null; }
}
async function seekTo(v, tt) {
  return new Promise(r => { const to = setTimeout(r, 2500); v.addEventListener('seeked', () => { clearTimeout(to); r(); }, { once: true }); if (v.fastSeek) v.fastSeek(tt); else v.currentTime = tt; });
}
async function visualScan(s, dur, p0, p1) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = s.url;
  await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 6000); v.load(); });
  const step = clamp(dur / 420, 0.5, 4), n = Math.max(2, Math.floor(dur / step)), w = 64, h = Math.max(16, Math.round(64 * s.h / s.w));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const motion = new Float32Array(n), cx = new Float32Array(n), luma = new Float32Array(n); let prev = null;
  for (let i = 0; i < n; i++) {
    if (running && running.cancel) break;
    await seekTo(v, Math.min(dur - 0.05, i * step + step / 2));
    try { g.drawImage(v, 0, 0, w, h); } catch (e) { continue; }
    const d = g.getImageData(0, 0, w, h).data, cur = new Float32Array(w * h); let lsum = 0;
    for (let k = 0, q = 0; k < d.length; k += 4, q++) { cur[q] = (d[k] * .299 + d[k + 1] * .587 + d[k + 2] * .114) / 255; lsum += cur[q]; }
    luma[i] = lsum / (w * h);
    if (prev) { let tot = 0, wx = 0; for (let x = 0; x < w; x++) { let col = 0; for (let y = 0; y < h; y++) { const q = y * w + x; col += Math.abs(cur[q] - prev[q]); } tot += col; wx += col * (x + .5) / w; } motion[i] = tot / (w * h); cx[i] = tot > 0 ? wx / tot : .5; } else cx[i] = .5;
    prev = cur;
    if (i % Math.max(1, Math.floor(n / 20)) === 0) log(`Bild-Analyse ${Math.round(i / n * 100)} % (${fmtShort(i * step)} von ${fmtShort(dur)})`, 'arbeitet', p0 + (p1 - p0) * i / n);
  }
  v.removeAttribute('src'); v.load();
  return { step, motion, cx, luma };
}
function norm(a) { let m = 0, sd = 0; const n = a.length; for (const x of a) m += x; m /= n || 1; for (const x of a) sd += (x - m) ** 2; sd = Math.sqrt(sd / (n || 1)) || 1; return Array.from(a, x => clamp((x - m) / sd, -2, 3)); }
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
    log('Ton wird analysiert (Lautstärke, Peaks) …', 'arbeitet', 6);
    const loud = await audioLoudness(s, dur);
    if (running.cancel) throw new Error('abgebrochen');
    const vis = await visualScan(s, dur, 12, 62);
    if (running.cancel) throw new Error('abgebrochen');
    const want = CFG.key ? Math.min(10, Math.max(CFG.count + 3, Math.round(CFG.count * 1.6))) : CFG.count;
    let cands = pickWindows(dur, vis, loud, L, want);
    if (!cands.length) throw new Error('Keine passenden Stellen gefunden');
    log(`${cands.length} starke Momente gefunden`, 'arbeitet', 66);
    const frames = await grabFrames(s, cands.flatMap(c => [c.start + c.len * .15, c.start + c.len * .5, c.start + c.len * .85]), CFG.key ? 320 : 240);
    if (running.cancel) throw new Error('abgebrochen');
    let picks = cands.slice().sort((a, b) => b.score - a.score).slice(0, CFG.count).map(c => ({ ...c }));
    if (CFG.key) {
      log(`Claude (${(MODELS.find(m => m[0] === CFG.model) || [0, CFG.model])[1].split(' · ')[0]}) schaut sich die Kandidaten an …`, 'denkt', 72);
      const content = [{ type: 'text', text: `Aus einem langen YouTube-Video ("${s.name}", ${fmtShort(dur)}) hat die Analyse ${cands.length} Kandidaten für ${L}-Sekunden-Clips (TikTok/Instagram Reels, 9:16) gefunden. Pro Kandidat siehst du 3 Bilder (Anfang, Mitte, Ende).` }];
      cands.forEach((c, i) => { content.push({ type: 'text', text: `Kandidat ${c.id}: Start ${fmtShort(c.start)}, Energie-Wert ${c.score.toFixed(2)}` }); for (let j = 0; j < 3; j++) { const f = frames[i * 3 + j]; if (f) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.split(',')[1] } }); } });
      const ctxt = [CFG.about ? 'Über den Creator: ' + CFG.about : '', CFG.insights && CFG.insights.summary ? 'Was auf dem Kanal funktioniert:\n' + CFG.insights.summary : ''].filter(Boolean).join('\n\n');
      content.push({ type: 'text', text: `${ctxt}\n\nWähle die ${CFG.count} besten Kandidaten für virale Shorts. Bewerte, was wirklich zu sehen ist (Action, Emotion, klarer Moment, gutes Licht). Für jeden: ein Hook-Text fürs Video (max. 6 Wörter, Deutsch, Großbuchstaben, passend zu dem, was man sieht – keine erfundenen Zahlen, Gewichte oder Fakten), eine Caption (1–2 Sätze, Deutsch) und 4–6 Hashtags.\nAntworte NUR mit JSON: {"clips":[{"id":1,"score":8,"warum":"kurz","hook":"…","caption":"…","hashtags":["#…"]}]}, beste zuerst.` });
      try {
        const ans = parseJSON(await claude(content, 'Du bist ein erfahrener Short-Form-Video-Editor für Fitness- und Gym-Content. Du antwortest ausschließlich mit gültigem JSON.', 2000));
        const map = new Map(cands.map(c => [c.id, c]));
        const sel = (ans.clips || []).map(x => map.get(+x.id) && { ...map.get(+x.id), ai: x }).filter(Boolean).slice(0, CFG.count);
        if (sel.length) { picks = sel; log(`Claude hat ${sel.length} Clips ausgewählt und Hooks geschrieben`, 'denkt', 82); }
      } catch (e) { log('Claude nicht erreichbar (' + e.message + ') – nehme die Auswahl der Analyse', 'fehler', 80); }
    }
    log('Projekte werden gebaut …', 'arbeitet', 86);
    const base = s.name.replace(/\.\w+$/, '');
    for (let i = 0; i < picks.length; i++) {
      const c = picks[i], px = clamp(-(c.cx - 0.5) * 2.2, -1, 1);
      const p = S.newProject('9:16'); const clip = S.newClip(s);
      clip.in = c.start; clip.out = Math.min(dur, c.start + c.len); clip.fit = 'cover'; clip.px = +px.toFixed(2); clip.fo = 0.25; clip.fi = 0;
      if (CFG.look !== 'none') clip.fx.p = CFG.look;
      p.clips = [clip]; p.dur = clip.out - clip.in;
      const hook = c.ai && c.ai.hook ? String(c.ai.hook).slice(0, 60) : '';
      if (CFG.hook && hook) p.texts = [{ id: uid(), start: 0, dur: Math.min(3.2, p.dur), text: hook.toUpperCase(), size: 7, color: '#ffffff', x: 50, y: 22, bold: true, bg: false, st: true, font: 'anton', anim: 'pop' }];
      p.name = `Short ${i + 1}${hook ? ' – ' + hook : ' · ' + fmtShort(c.start)}`;
      p.social = { from: base, start: c.start, len: c.len, caption: c.ai ? c.ai.caption || '' : '', hashtags: c.ai && Array.isArray(c.ai.hashtags) ? c.ai.hashtags : [], why: c.ai ? c.ai.warum || '' : '', score: c.ai ? c.ai.score : null };
      p.thumb = await cardThumb(frames[cands.findIndex(x => x.id === c.id) * 3 + 1], s, px);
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
      <div class="panel"><h3>${svg('spark')} Clips aus langem Video</h3>
        <div class="lab">Wie viele Clips</div>${chips('ac', [[3, '3'], [5, '5'], [8, '8']], CFG.count)}
        <div class="lab">Länge pro Clip</div>${chips('al', [[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']], CFG.len)}
        <div class="lab">Look</div>${chips('ak', [['gym', 'Gym Dark'], ['cine', 'Cinematic'], ['punch', 'Punch'], ['none', 'Original']], CFG.look)}
        <div class="lab">Hook-Text oben</div>${chips('ah', [['1', 'An (von Claude)'], ['0', 'Aus']], CFG.hook ? '1' : '0')}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
          <button class="btn red" id="agFile" style="min-height:52px;font-size:16px">${svg('play')} Video wählen &amp; Agent starten</button>
          <button class="btn ghost" id="agPick">Aus meinen Clips</button>
          <button class="btn ghost" id="agStop" hidden>Stopp</button></div>
        <p class="note">${CFG.key ? 'Claude ist verbunden: wählt die besten Momente und schreibt Hook, Caption und Hashtags.' : 'Ohne Claude wählt die Analyse nach Lautstärke und Bewegung aus, aber ohne Hook-Texte. Verbinde Claude rechts für die volle KI.'} Die Analyse läuft auf deinem Gerät, nur Vorschaubilder gehen an Claude.</p>
      </div>
      <div class="term"><div class="term-h"><i></i><i></i><i></i><span>sog-agent</span><span id="agState">${running ? 'läuft' : 'bereit'}</span></div>
        <div class="bar" style="margin:0"><i id="agBar" style="width:${running ? lastPct : 0}%"></i></div>
        <div id="agLog">${logLines.length ? logLines.map(line).join('') : '<div class="ln"><span>--:--:--</span><b>›</b>Bereit. Wähl ein langes Video.</div>'}</div></div>
      <div class="sec" style="margin-top:22px"><h3>Fertige Clips</h3></div><div id="agRes"></div>
    </div>
    <div>
      <div class="panel"><h3><span class="dot ${CFG.key ? 'on' : ''}"></span>Claude verbinden</h3>
        <input type="password" id="aiKey" placeholder="sk-ant-…" value="${esc(CFG.key)}" autocomplete="off">
        <div class="lab">Modell</div>${chips('am', MODELS, CFG.model)}
        <div style="display:flex;gap:8px;margin-top:6px"><button class="btn sm red" id="aiSave">Speichern &amp; testen</button>${CFG.key ? '<button class="btn sm ghost" id="aiDel">Entfernen</button>' : ''}</div>
        <details class="note"><summary>So bekommst du den Schlüssel</summary>1. <a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a> öffnen und anmelden<br>2. Unter Billing etwas Guthaben aufladen (abgerechnet wird nach Verbrauch, pro Video wenige Cent)<br>3. API Keys → Create Key → Schlüssel hier einfügen<br>Der Schlüssel bleibt nur auf diesem Gerät gespeichert. Dein Claude-Abo kann eine Website nicht nutzen, darum der eigene Schlüssel.</details>
      </div>
      <div class="panel"><h3>${svg('play')} Dein Kanal</h3>
        <input type="text" id="ytH" placeholder="@deinkanal" value="${esc(CFG.handle)}">
        <input type="password" id="ytK" placeholder="YouTube-API-Schlüssel" value="${esc(CFG.ytKey)}" style="margin-top:8px" autocomplete="off">
        <textarea id="aiAbout" placeholder="Über deinen Content (optional), z. B. Gym-Vlogs, Push/Pull/Legs, Motivation" style="margin-top:8px;min-height:60px">${esc(CFG.about)}</textarea>
        <button class="btn sm red" id="ytGo" style="margin-top:8px">Kanal analysieren</button>
        ${ins ? `<p class="note">${esc(ins.channel)} · ${ins.subs.toLocaleString('de-DE')} Abos · ${ins.count} Videos geprüft</p><div class="ytl">${ins.top.slice(0, 6).map(v => `<a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt=""><span><b>${esc(v.title)}</b><small class="mono">${v.views.toLocaleString('de-DE')} Aufrufe · ${v.short ? 'Short' : fmtShort(v.dur)}</small></span></a>`).join('')}</div>` : ''}
        <p class="note" id="ytSum" style="white-space:pre-line">${ins && ins.summary ? esc(ins.summary) : ''}</p>
        <details class="note"><summary>YouTube-Schlüssel (kostenlos)</summary>1. <a href="https://console.cloud.google.com" target="_blank" rel="noopener">console.cloud.google.com</a> → neues Projekt<br>2. APIs &amp; Dienste → Bibliothek → „YouTube Data API v3“ aktivieren<br>3. Anmeldedaten → API-Schlüssel erstellen → hier einfügen</details>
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
  r.querySelector('#aiSave').onclick = async () => {
    CFG.key = r.querySelector('#aiKey').value.trim(); save();
    if (!CFG.key) return toast('Schlüssel eintragen');
    toast('Teste Verbindung …');
    try { const a = await claude([{ type: 'text', text: 'Antworte nur mit: OK' }], 'Antworte knapp.', 10); toast(/ok/i.test(a) ? 'Claude ist verbunden ✓' : 'Antwort erhalten: ' + a); } catch (e) { toast(e.message, 5000); }
    render();
  };
  const del = r.querySelector('#aiDel'); if (del) del.onclick = () => { CFG.key = ''; save(); render(); };
  r.querySelector('#ytH').onchange = e => { CFG.handle = e.target.value.trim(); save(); };
  r.querySelector('#ytK').onchange = e => { CFG.ytKey = e.target.value.trim(); save(); };
  r.querySelector('#aiAbout').onchange = e => { CFG.about = e.target.value.trim().slice(0, 600); save(); };
  r.querySelector('#ytGo').onclick = () => { CFG.handle = r.querySelector('#ytH').value.trim(); CFG.ytKey = r.querySelector('#ytK').value.trim(); CFG.about = r.querySelector('#aiAbout').value.trim(); save(); analyzeChannel(); };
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
      <div class="sa"><button class="btn sm red" data-open="${esc(p.id)}">Öffnen</button>${cap ? `<button class="btn sm ghost" data-cap="${esc(cap)}">Caption kopieren</button>` : ''}</div></div></div>`;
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
window.SOGAgent = { render };
})();
