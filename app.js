/* SOG Cut – Video-Editor (läuft komplett im Browser) */
(() => {
'use strict';
const VERSION = '3.2.0';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (s, d = 2) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(d); };
const fmtShort = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtMB = b => b > 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : (b / 1048576).toFixed(1) + ' MB';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isIOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const toast = (m, ms = 2800) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); };
const busy = (on, txt) => { $('#busy').classList.toggle('on', !!on); if (txt) $('#busyT').textContent = txt; };
const I = {
  add: '<path d="M12 5v14M5 12h14"/>', music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  format: '<rect x="3" y="6" width="18" height="12" rx="2"/><rect x="9" y="3" width="6" height="18" rx="1.5"/>', exp: '<path d="M12 15V3M7 8l5-5 5 5M4 15v5h16v-5"/>',
  split: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 7.5 20 18M8.6 16.5 20 6"/>', del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', speed: '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M12 3v2"/>', vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
  filter: '<circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/>', adj: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>', fade: '<path d="M3 20 12 4l9 16"/><path d="M7.5 12h9"/>', here: '<path d="M12 3v18M7 8l5-5 5 5"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  back: '<path d="m15 6-6 6 6 6"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', home: '<path d="M3 11 12 4l9 7v9H3z"/><path d="M9 20v-6h6v6"/>', folder: '<path d="M3 7h6l2 2h10v10H3z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>', play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  len: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', beat: '<path d="M3 12h3l2-6 4 12 2-6h7"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', wand: '<path d="M4 20 15 9M14 4v3M19 9h-3M17.5 5.5l-2 2M9 4.5l.8 1.7L11.5 7l-1.7.8L9 9.5l-.8-1.7L6.5 7l1.7-.8z"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', xf: '<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M3 3h3M3 3v3M21 3h-3M21 3v3M3 21h3M3 21v-3M21 21h-3M21 21v-3"/>', rot: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>', flip: '<path d="M12 3v18M8 7 3 12l5 5zM16 7l5 5-5 5z"/>', op: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>', swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', snow: '<path d="M12 2v20M4 7l16 10M20 7 4 17"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', paste: '<path d="M9 4h6v3H9z"/><path d="M8 5H5v16h14V5h-3"/>', key: '<path d="m12 3 7 9-7 9-7-9z"/>', cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z"/>', pkg: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/>'
};
const svg = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24">${I[k]}</svg>`;

/* ================= SETTINGS ================= */
const SET = Object.assign({ res: '4K', fps: 30, engine: 'auto', prev: 'std', q: 'high' }, (() => { try { return JSON.parse(localStorage.getItem('sogcut.set')) || {}; } catch (e) { return {}; } })());
const saveSet = () => { try { localStorage.setItem('sogcut.set', JSON.stringify(SET)); } catch (e) {} };
const RES = { '1080': 1080, '2K': 1440, '4K': 2160 };
const RESNAME = { '1080': '1080p', '2K': '2K · 1440p', '4K': '4K · 2160p' };
const MBPS = { '1080': 14, '2K': 26, '4K': 50 };

/* ================= DATABASE ================= */
let db = null;
function openDB() {
  return new Promise(res => {
    try {
      const q = indexedDB.open('sogcut', 3);
      q.onupgradeneeded = () => { const d = q.result; for (const s of ['projects', 'media', 'thumbs', 'kv']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); };
      q.onsuccess = () => res(db = q.result); q.onerror = () => res(null); q.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
}
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    if (!db) return res(null);
    try { const t = db.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r && 'result' in r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); } catch (e) { rej(e); }
  });
}
const dbPut = (s, v) => tx(s, 'readwrite', st => st.put(v)).catch(e => { toast('Speichern fehlgeschlagen: Speicher voll?'); console.warn(e); });
const dbGet = (s, k) => tx(s, 'readonly', st => st.get(k)).catch(() => null);
const dbDel = (s, k) => tx(s, 'readwrite', st => st.delete(k)).catch(() => null);
const dbAll = s => tx(s, 'readonly', st => st.getAll()).then(r => r || []).catch(() => []);
function dbMeta(s) { // all records without blobs, via cursor (avoids loading big blobs into memory)
  return new Promise(res => {
    if (!db) return res([]);
    const out = []; try { const c = db.transaction(s).objectStore(s).openCursor(); c.onsuccess = () => { const x = c.result; if (x) { const { blob, ...m } = x.value; out.push(m); x.continue(); } else res(out); }; c.onerror = () => res(out); } catch (e) { res(out); }
  });
}

/* ================= AUDIO GRAPH ================= */
let ac = null, master, speaker, capNode = null;
function ensureAC() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
      master = ac.createGain(); speaker = ac.createGain();
      master.connect(speaker); speaker.connect(ac.destination);
    } catch (e) { ac = null; }
  }
  if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  if (ac) for (const id in SRC) { const s = SRC[id]; for (const el of s.els) hook(el); if (s.mel) hook(s.mel); }
}
function hook(el) {
  if (!ac || el._g) return;
  try { const n = ac.createMediaElementSource(el); el._g = ac.createGain(); n.connect(el._g); el._g.connect(master); } catch (e) { el._g = null; }
}
function setGain(el, v) { if (el._g) { if (Math.abs(el._g.gain.value - v) > 0.001) el._g.gain.value = v; } else el.volume = clamp(v, 0, 1); }

/* ================= MEDIA SOURCES ================= */
const SRC = {}; // id -> source
function kindOf(type, name) {
  type = type || ''; name = (name || '').toLowerCase();
  if (type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp|gif|avif)$/.test(name)) return 'image';
  if (type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|oga|flac|opus|aiff?)$/.test(name)) return 'audio';
  return 'video';
}
function mkVideo(url) {
  const v = document.createElement('video');
  v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = url;
  v.addEventListener('seeked', () => { dirty = true; }); v.addEventListener('loadeddata', () => { dirty = true; });
  if ('preservesPitch' in v) v.preservesPitch = true;
  hook(v); return v;
}
function makeSource(rec) {
  return new Promise(res => {
    if (SRC[rec.id]) return res(SRC[rec.id]);
    const kind = rec.kind || kindOf(rec.type, rec.name), url = URL.createObjectURL(rec.blob);
    const s = { id: rec.id, name: rec.name, size: rec.size || rec.blob.size, type: rec.type, kind, url, file: rec.blob, dur: 0, w: 16, h: 9, els: [], mel: null, img: null, thumbs: [], noAudio: false };
    const fail = () => { URL.revokeObjectURL(url); toast('„' + rec.name + '“ kann dieser Browser nicht öffnen'); res(null); };
    if (kind === 'image') {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { s.img = im; s.w = im.naturalWidth; s.h = im.naturalHeight; s.dur = 3600; s.thumbs = [thumbOf(im, s.w, s.h)]; SRC[s.id] = s; res(s); };
      im.onerror = fail; im.src = url; return;
    }
    const el = kind === 'audio' ? new Audio() : mkVideo(url);
    if (kind === 'audio') { el.preload = 'auto'; el.src = url; hook(el); }
    let done = false;
    const ok = () => {
      if (done) return; done = true;
      s.dur = isFinite(el.duration) ? el.duration : 0; s.w = el.videoWidth || 16; s.h = el.videoHeight || 9;
      if (kind === 'audio') s.mel = el; else s.els[0] = el;
      SRC[s.id] = s; res(s);
      if (kind === 'video') queueThumbs(s);
    };
    el.addEventListener('loadedmetadata', ok, { once: true });
    el.addEventListener('error', () => { if (!done) { done = true; fail(); } }, { once: true });
    setTimeout(() => { if (!done && el.readyState >= 1) ok(); }, 8000);
    if (kind !== 'audio') el.load();
  });
}
function getEl(s, slot) { // video playback element; slot 1 only for sources used in several clips
  if (!s.els[slot]) s.els[slot] = mkVideo(s.url);
  return s.els[slot];
}
function getMel(s) { if (!s.mel) { s.mel = new Audio(); s.mel.preload = 'auto'; s.mel.src = s.url; hook(s.mel); } return s.mel; }
function thumbOf(img, w, h) { const c = document.createElement('canvas'); c.width = 112; c.height = 64; const x = c.getContext('2d'); const k = Math.max(112 / w, 64 / h); x.drawImage(img, (112 - w * k) / 2, (64 - h * k) / 2, w * k, h * k); return c.toDataURL('image/jpeg', 0.6); }
const thumbQ = []; let thumbBusy = false;
async function queueThumbs(s) {
  const cached = await dbGet('thumbs', s.id);
  if (cached && cached.list && cached.list.length) { s.thumbs = cached.list; renderTL(); return; }
  thumbQ.push(s); if (thumbBusy) return; thumbBusy = true;
  while (thumbQ.length) await makeThumbs(thumbQ.shift());
  thumbBusy = false;
}
async function makeThumbs(s) {
  if (window.SOGDemux && window.VideoDecoder) {
    try {
      const inf = await SOGDemux.info(s.file, s.id);
      if (await SOGDemux.supported(inf)) {
        const n = clamp(Math.ceil(s.dur / 2), 6, 48), times = Array.from({ length: n }, (_, i) => (i + .5) * s.dur / n), out = [];
        const c = document.createElement('canvas'); c.width = 112; c.height = 64; const x = c.getContext('2d');
        await SOGDemux.keyframes(s.file, inf, times, f => {
          const sw = inf.rot % 180 !== 0, fw = sw ? f.displayHeight : f.displayWidth, fh = sw ? f.displayWidth : f.displayHeight, k = Math.max(112 / fw, 64 / fh);
          x.save(); x.fillStyle = '#000'; x.fillRect(0, 0, 112, 64); x.translate(56, 32); x.rotate(inf.rot * Math.PI / 180); x.drawImage(f, -f.displayWidth * k / 2, -f.displayHeight * k / 2, f.displayWidth * k, f.displayHeight * k); x.restore();
          out.push(c.toDataURL('image/jpeg', 0.6));
        });
        if (out.length) { s.thumbs = out; renderTL(); dbPut('thumbs', { id: s.id, list: out }); return; }
      }
    } catch (e) { /* zurück zur Seek-Methode */ }
  }
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = s.url;
  try { await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; setTimeout(r, 5000); v.load(); }); } catch (e) { return; }
  const n = clamp(Math.ceil(s.dur / 2), 6, 48), out = [];
  for (let i = 0; i < n; i++) {
    await new Promise(r => { const to = setTimeout(r, 2000); v.onseeked = () => { clearTimeout(to); r(); }; v.currentTime = Math.min(Math.max(0, s.dur - 0.05), (i + 0.5) * s.dur / n); });
    try { out.push(thumbOf(v, s.w, s.h)); } catch (e) { out.push(''); }
    if (i % 8 === 7) { s.thumbs = out.slice(); renderTL(); }
  }
  s.thumbs = out; v.removeAttribute('src'); v.load(); renderTL();
  if (out.some(Boolean)) dbPut('thumbs', { id: s.id, list: out });
}
async function audioInfo(s) { // waveform image + beat onsets, cached per source
  if (!s || s.kind === 'image' || s.wfBusy || s.wf) return;
  s.wfBusy = true;
  const c = await dbGet('thumbs', 'wf:' + s.id);
  if (c && c.img) { s.wf = c.img; s.beats = c.beats || []; s.wfBusy = false; renderTL(); return; }
  if (s.size > (isIOS ? 600 : 2000) * 1048576) { s.wfBusy = false; s.beats = []; return; }
  try {
    const sr = 22050, oc = new OfflineAudioContext(1, 1, sr);
    const b = await oc.decodeAudioData(await s.file.arrayBuffer());
    const L = b.getChannelData(0), R2 = b.numberOfChannels > 1 ? b.getChannelData(1) : null, rate = b.sampleRate;
    const Wd = Math.round(clamp(b.duration * 30, 200, 6000)), cvs = document.createElement('canvas'); cvs.width = Wd; cvs.height = 64;
    const g = cvs.getContext('2d'); g.fillStyle = 'rgba(214,243,255,.55)'; const per = Math.max(1, Math.floor(L.length / Wd));
    for (let x = 0; x < Wd; x++) { let m = 0; const o = x * per; for (let i = 0; i < per; i += 4) { const v = Math.abs(L[o + i] || 0); if (v > m) m = v; } const h = Math.max(1, Math.min(1, m * 1.4) * 30); g.fillRect(x, 32 - h, 1, h * 2); }
    const hop = 512, n = Math.floor(L.length / hop), en = new Float32Array(n);
    for (let i = 0; i < n; i++) { let e = 0; const o = i * hop; for (let j = 0; j < hop; j++) { const v = (L[o + j] + (R2 ? R2[o + j] : L[o + j])) * 0.5; e += v * v; } en[i] = Math.sqrt(e / hop); }
    const fl = new Float32Array(n); for (let i = 1; i < n; i++) fl[i] = Math.max(0, en[i] - en[i - 1]);
    const win = Math.round(0.5 * rate / hop), beats = []; let lastB = -1;
    for (let i = 1; i < n - 1; i++) {
      let sum = 0, cnt = 0; for (let j = Math.max(0, i - win); j < Math.min(n, i + win); j++) { sum += fl[j]; cnt++; }
      const thr = sum / cnt * 1.8 + 0.004, tt = i * hop / rate;
      if (fl[i] > thr && fl[i] >= fl[i - 1] && fl[i] >= fl[i + 1] && tt - lastB > 0.22) { beats.push(+tt.toFixed(3)); lastB = tt; }
    }
    s.wf = cvs.toDataURL('image/png'); s.beats = beats;
    dbPut('thumbs', { id: 'wf:' + s.id, img: s.wf, beats });
  } catch (e) { s.beats = []; }
  s.wfBusy = false; renderTL();
}
async function ensureSource(id) {
  if (SRC[id]) return SRC[id];
  const rec = await dbGet('media', id);
  if (rec && rec.blob) return makeSource(rec);
  return window.SOGSync && window.SOGSync.ready ? window.SOGSync.fetchMedia(id) : null;
}
async function importFiles(files, opt = {}) {
  const out = [];
  for (const f of files) {
    const rec = { id: uid(), name: f.name || 'Datei', type: f.type || '', size: f.size, kind: kindOf(f.type, f.name), lib: !!opt.lib, added: Date.now(), blob: f };
    if (opt.audioOnly && rec.kind === 'image') continue;
    const s = await makeSource(rec);
    if (!s) continue;
    if (opt.lib) rec.dur = s.dur;
    await dbPut('media', rec);
    out.push(s);
  }
  return out;
}

/* ================= PROJECT STATE ================= */
let P = null, t = 0, D = 0, CT = 0, pps = 60, playing = false, last = 0, dirty = true, sel = null, EX = null, EXR = 1;
let undoS = [], redoS = [], multi = new Set(), progX = -9;
const PRE = { none: {}, gym: { c: .35, b: -.06, s: -.35, v: .55 }, sw: { g: 1, c: .22 }, cine: { c: .18, s: -.12, k: .12, f: .04, v: .3 }, warm: { k: .35, s: .1 }, kalt: { k: -.35, s: -.05 }, punch: { c: .25, s: .35 }, vintage: { f: .12, s: -.3, k: .2 }, dunkel: { b: -.12, c: .15, v: .4 }, matt: { f: .16, c: -.08, s: -.15 } };
const PRENAME = { none: 'Keiner', gym: 'Gym Dark', sw: 'S/W', cine: 'Cinematic', warm: 'Warm', kalt: 'Kalt', punch: 'Punch', vintage: 'Vintage', dunkel: 'Dunkel', matt: 'Matt' };
const FONTS = { inter: '"Inter Tight"', anton: 'Anton', bebas: '"Bebas Neue"', marker: '"Permanent Marker"', mono: '"JetBrains Mono"' };
const FONTNAME = { inter: 'Clean', anton: 'Anton', bebas: 'Bebas', marker: 'Marker', mono: 'Mono' };
const fx0 = () => ({ p: 'none', b: 0, c: 0, s: 0, k: 0, v: 0 });
const newClip = s => ({ id: uid(), src: s.id, in: 0, out: s.kind === 'image' ? 3 : s.dur, speed: 1, vol: 1, fx: fx0(), fit: null, z: 1, px: 0, py: 0, fi: 0, fo: 0 });
function newProject(aspect) {
  const d = new Date();
  return { id: uid(), name: 'Video ' + d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), created: Date.now(), updated: Date.now(), aspect: aspect || '16:9', autoAspect: !aspect, fit: 'contain', clips: [], music: [], texts: [], thumb: '', dur: 0 };
}
function layout() {
  let x = 0; const cnt = {};
  for (const c of P.clips) { c._s = x; c._l = (c.out - c.in) / c.speed; x += c._l; cnt[c.src] = (cnt[c.src] || 0) + 1; }
  multi = new Set(Object.keys(cnt).filter(k => cnt[k] > 1));
  CT = x; let m = CT;
  if (!CT) { for (const a of P.music) m = Math.max(m, a.start + a.out - a.in); for (const a of P.texts) m = Math.max(m, a.start + a.dur); }
  D = m; t = clamp(t, 0, Math.max(0, D - 0.0005));
}
function rippleAfter(time, delta) { // keep texts & music glued to the video when clips get longer/shorter
  if (!delta) return;
  for (const a of [...P.texts, ...P.music]) if (a.start >= time - 0.001) a.start = Math.max(0, a.start + delta);
}
function clipIdx(tt) { const a = P.clips; for (let i = 0; i < a.length; i++) if (tt >= a[i]._s && tt < a[i]._s + a[i]._l) return i; return a.length && tt >= CT ? a.length - 1 : -1; }
const snap = () => JSON.stringify({ name: P.name, aspect: P.aspect, fit: P.fit, bg: P.bg || 'black', clips: P.clips, overlays: P.overlays || [], music: P.music, texts: P.texts });
function commit() { undoS.push(snap()); if (undoS.length > 120) undoS.shift(); redoS = []; }
function restore(j) { Object.assign(P, JSON.parse(j)); sel = null; }
function find() { if (!sel || !P) return null; return P[sel.k].find(x => x.id === sel.id) || null; }
let saveT, thumbT;
function saveSoon() {
  if (!P) return; clearTimeout(saveT);
  saveT = setTimeout(() => { P.updated = Date.now(); P.dur = D; dbPut('projects', strip(P)); if (window.SOGSync) window.SOGSync.changed(); }, 350);
  clearTimeout(thumbT); thumbT = setTimeout(grabThumb, 1600);
}
function strip(p) { return JSON.parse(JSON.stringify(p, (k, v) => k[0] === '_' ? undefined : v)); }
function grabThumb() {
  if (!P || EX || !P.clips.length) return;
  try { const c = document.createElement('canvas'); const k = 360 / Math.max(cv.width, cv.height); c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); P.thumb = c.toDataURL('image/jpeg', 0.7); dbPut('projects', strip(P)); } catch (e) {}
}
function refresh() {
  layout(); renderTL(); renderTools(); dirty = true; saveSoon();
  $('#eempty').style.display = P.clips.length || P.music.length ? 'none' : 'flex';
  $('#eName').innerHTML = `<b>${esc(P.name)}</b><small>${esc(P.aspect)} · ${fmtShort(D)}</small>`;
  $('#bUndo').disabled = !undoS.length; $('#bRedo').disabled = !redoS.length; updXF();
}

/* ================= RENDERING ================= */
const cv = $('#cv'), ctx = cv.getContext('2d', { alpha: false });
const gc = document.createElement('canvas'); let gl = null, prog, U = {}, tex = [], texKey = ['', ''];
function initGL() {
  try { gl = gc.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: true, alpha: true }); } catch (e) { gl = null; }
  if (!gl) return;
  const vs = 'attribute vec2 p;uniform vec2 PC,PS,VZ,FL;uniform float PA;varying vec2 v;void main(){v=mix(p,1.-p,FL);vec2 d=(p*2.-1.)*PS;float c=cos(PA),s=sin(PA);vec2 r=vec2(d.x*c-d.y*s,d.x*s+d.y*c);gl_Position=vec4((PC+r)/(VZ*.5),0.,1.);}';
  const fs = `precision mediump float;varying vec2 v;uniform sampler2D T;uniform vec2 Z;uniform float B,CT,S,K,V,G,F,O;
  void main(){vec4 tx=texture2D(T,v);vec3 c=tx.rgb;c+=B;c=(c-.5)*(1.+CT)+.5;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.+S);
  c.r+=K*.12;c.b-=K*.12;c=mix(c,vec3(dot(c,vec3(.299,.587,.114))),G);c=c*(1.-F)+F*.3;
  float d=distance(gl_FragCoord.xy/Z,vec2(.5));c*=1.-V*smoothstep(.3,.85,d);float a=tx.a*O;gl_FragColor=vec4(clamp(c,0.,1.)*a,a);}`;
  const sh = (ty, src) => { const s2 = gl.createShader(ty); gl.shaderSource(s2, src); gl.compileShader(s2); return s2; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error('WebGL', gl.getProgramInfoLog(prog)); gl = null; return; }
  gl.useProgram(prog);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['PC', 'PS', 'PA', 'FL', 'VZ', 'T', 'Z', 'B', 'CT', 'S', 'K', 'V', 'G', 'F', 'O']) U[k] = gl.getUniformLocation(prog, k);
  tex = [0, 1].map(() => { const t2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t2); for (const [p2, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p2, v); return t2; });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gc.addEventListener('webglcontextlost', e => { e.preventDefault(); texKey = ['', '']; });
  gc.addEventListener('webglcontextrestored', () => { initGL(); dirty = true; });
}
function fxOf(c) { const p = PRE[c.fx.p] || {}, f = c.fx; return { B: (p.b || 0) + f.b * .3, CT: (p.c || 0) + f.c, S: (p.s || 0) + f.s, K: (p.k || 0) + f.k, V: clamp((p.v || 0) + f.v, 0, 1), G: p.g || 0, F: p.f || 0 }; }
function envAt(st, len, fi, fo, tt) { let a = 1; if (fi > 0) a = Math.min(a, (tt - st) / fi); if (fo > 0) a = Math.min(a, (st + len - tt) / fo); return clamp(a, 0, 1); }
function srcFrame(s, c, ai) {
  if (s.kind === 'image') return s.img;
  return getEl(s, multi.has(s.id) ? ai % 2 : 0);
}
/* Transformation (mit Keyframes): tx/ty = Verschiebung in Bildbreiten/-höhen, s = Größe, rot = Grad, op = Deckkraft */
const TF = ['tx', 'ty', 's', 'rot', 'op'];
function tfBase(c) { return { tx: c.tx || 0, ty: c.ty || 0, s: c.s == null ? 1 : c.s, rot: c.rot || 0, op: c.op == null ? 1 : c.op }; }
function tfAt(c, lt) {
  const base = tfBase(c), k = c.kf; if (!k || !k.length) return base;
  const pickK = q => { const o = {}; for (const f of TF) o[f] = q[f] == null ? base[f] : q[f]; return o; };
  if (lt <= k[0].t) return pickK(k[0]); if (lt >= k[k.length - 1].t) return pickK(k[k.length - 1]);
  let i = 0; while (i < k.length - 2 && lt > k[i + 1].t) i++;
  const A = pickK(k[i]), B2 = pickK(k[i + 1]); let u = (lt - k[i].t) / Math.max(1e-4, k[i + 1].t - k[i].t); u = u * u * (3 - 2 * u);
  const o = {}; for (const f of TF) o[f] = A[f] + (B2[f] - A[f]) * u; return o;
}
function itemSpan(c, kind) { return kind === 'clips' ? [c._s, c._l] : [c.start, c.out - c.in]; }
function layerGeom(c, s, kind, tt = t) {
  const W = cv.width, H = cv.height, [st, len] = itemSpan(c, kind), lt = tt - st, pr = clamp(lt / Math.max(0.01, len), 0, 1);
  let zm = 1, pxm = c.px || 0;
  if (c.mo === 'in') zm = 1 + 0.14 * pr; else if (c.mo === 'out') zm = 1.14 - 0.14 * pr;
  else if (c.mo === 'punch') zm = 1 + 0.16 * Math.pow(Math.max(0, 1 - lt / 0.32), 2);
  else if (c.mo === 'pan') { zm = Math.max(1, 1.18 / (c.z || 1)); pxm = -0.8 + 1.6 * pr; }
  if (c.tr === 'zoom' && lt < 0.35) zm *= 1 + 0.32 * Math.pow(1 - lt / 0.35, 2);
  const T = tfAt(c, lt), fit = kind === 'overlays' ? (c.fit || 'contain') : (c.fit || P.fit);
  const k = (fit === 'cover' ? Math.max(W / s.w, H / s.h) : Math.min(W / s.w, H / s.h)) * (c.z || 1) * zm * T.s;
  const shake = c.tr === 'shake' && lt < 0.45 ? (1 - lt / 0.45) * W * 0.025 : 0, dw = s.w * k, dh = s.h * k;
  return { cx: T.tx * W + pxm * Math.max(0, dw - W) / 2 + Math.sin(lt * 90) * shake, cy: T.ty * H + (c.py || 0) * Math.max(0, dh - H) / 2 + Math.cos(lt * 70) * shake, w: dw, h: dh, rot: T.rot, op: T.op, fh: !!c.fh, fv: !!c.fv, lt, st, len, T };
}
function getOEl(s, id) { s.oels = s.oels || {}; if (!s.oels[id]) s.oels[id] = mkVideo(s.url); return s.oels[id]; }
function activeLayers(tt = t) {
  const L = [], ai = clipIdx(tt), c = P.clips[ai], s = c && SRC[c.src];
  if (c && s) L.push({ c, s, kind: 'clips', fr: srcFrame(s, c, ai) });
  for (const o of P.overlays || []) { if (tt < o.start || tt >= o.start + o.out - o.in) continue; const so = SRC[o.src]; if (so) L.push({ c: o, s: so, kind: 'overlays', fr: so.kind === 'image' ? so.img : getOEl(so, o.id) }); }
  return L;
}
const bgc = document.createElement('canvas'), bgc2 = document.createElement('canvas');
function drawBg(L, W, H) {
  if (!P.bg || P.bg === 'black') return;
  if (P.bg !== 'blur') { ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); return; }
  const ov = FOVR && FOVR.get(L.c.id), s = L.s, fr = ov ? ov.f : L.fr; if (!ov && !(s.kind === 'image' ? fr.complete : fr.readyState >= 2)) return;
  bgc.width = 32; bgc.height = Math.max(8, Math.round(32 * H / W)); const b = bgc.getContext('2d'); const k = Math.max(bgc.width / s.w, bgc.height / s.h);
  try { const xr = ov ? ov.rot : 0, sw = xr % 180 !== 0; b.save(); b.translate(bgc.width / 2, bgc.height / 2); b.rotate(xr * Math.PI / 180); b.drawImage(fr, -(sw ? s.h : s.w) * k / 2, -(sw ? s.w : s.h) * k / 2, (sw ? s.h : s.w) * k, (sw ? s.w : s.h) * k); b.restore(); } catch (e) { return; }
  bgc2.width = 128; bgc2.height = Math.round(128 * H / W); const b2 = bgc2.getContext('2d'); b2.imageSmoothingQuality = 'high'; b2.drawImage(bgc, 0, 0, bgc2.width, bgc2.height);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bgc2, 0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(0, 0, W, H);
}
function needs2D(tt) { // braucht dieses Bild 2D-Ebenen (Text, Hintergrund, Blitz)? Sonst direkt vom GPU-Bild kodieren
  if (!gl) return true; const ai = clipIdx(tt), c = P.clips[ai];
  if (c && !SRC[c.src]) return true;
  if (P.texts.some(x => tt >= x.start && tt < x.start + x.dur)) return true;
  if (P.bg && P.bg !== 'black') return true;
  return !!(c && c.tr === 'flash' && tt - c._s < 0.3);
}
function draw(glOnly) {
  const W = cv.width, H = cv.height, ai = clipIdx(t), c = P.clips[ai], s = c && SRC[c.src];
  if (!glOnly) ctx.fillStyle = '#000', ctx.fillRect(0, 0, W, H);
  const layers = activeLayers();
  if (!glOnly && layers.length && layers[0].kind === 'clips') drawBg(layers[0], W, H);
  if (glOnly && !layers.length) { if (gc.width !== W || gc.height !== H) { gc.width = W; gc.height = H; } gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  if (layers.length) {
    if (gl) {
      if (gc.width !== W || gc.height !== H) { gc.width = W; gc.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, glOnly ? 1 : 0); gl.clear(gl.COLOR_BUFFER_BIT);
      layers.forEach((Lr, i) => {
        const ov = FOVR && FOVR.get(Lr.c.id), unit = i ? 1 : 0, g = layerGeom(Lr.c, Lr.s, Lr.kind), fr = ov ? ov.f : Lr.fr, ready = ov ? true : Lr.s.kind === 'image' ? fr.complete : fr.readyState >= 2, xr = ov ? ov.rot : 0;
        gl.bindTexture(gl.TEXTURE_2D, tex[unit]);
        const key = Lr.s.id + (ov ? ':vf' + fr.timestamp + ':' + Lr.c.id : Lr.s.kind === 'image' ? '' : ':' + fr.currentTime.toFixed(4) + ':' + (fr._kid || (fr._kid = uid())));
        if (ready && texKey[unit] !== key) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fr); texKey[unit] = key; } catch (e) { if (ov) throw new Error('VideoFrame-Upload nicht unterstützt'); } }
        if (!texKey[unit] || texKey[unit].split(':')[0] !== Lr.s.id) return;
        const f = fxOf(Lr.c), O = envAt(g.st, g.len, Lr.c.fi, Lr.c.fo, t) * clamp(g.op, 0, 1);
        const sw = xr % 180 !== 0; gl.uniform2f(U.PC, g.cx, -g.cy); gl.uniform2f(U.PS, (sw ? g.h : g.w) / 2, (sw ? g.w : g.h) / 2); gl.uniform1f(U.PA, -(g.rot + xr) * Math.PI / 180); gl.uniform2f(U.FL, g.fh ? 1 : 0, g.fv ? 1 : 0); gl.uniform2f(U.Z, W, H); gl.uniform2f(U.VZ, W, H);
        for (const q of ['B', 'CT', 'S', 'K', 'V', 'G', 'F']) gl.uniform1f(U[q], f[q]); gl.uniform1f(U.O, O);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      if (glOnly) return;
      ctx.drawImage(gc, 0, 0);
    } else {
      for (const Lr of layers) {
        const g = layerGeom(Lr.c, Lr.s, Lr.kind), fr = Lr.fr; if (!(Lr.s.kind === 'image' ? fr.complete : fr.readyState >= 2)) continue;
        try { ctx.save(); ctx.globalAlpha = envAt(g.st, g.len, Lr.c.fi, Lr.c.fo, t) * clamp(g.op, 0, 1); ctx.translate(W / 2 + g.cx, H / 2 + g.cy); ctx.rotate(g.rot * Math.PI / 180); ctx.scale(g.fh ? -1 : 1, g.fv ? -1 : 1); ctx.drawImage(fr, -g.w / 2, -g.h / 2, g.w, g.h); ctx.restore(); } catch (e) { ctx.restore(); }
      }
    }
    if (c && s && c.tr === 'flash' && t - c._s < 0.3) { ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - (t - c._s) / 0.3, 1.6).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }
  if (c && !s) {
    ctx.fillStyle = '#e5243b'; ctx.font = `600 ${Math.round(H * .045)}px "Inter Tight",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Clip fehlt auf diesem Gerät', W / 2, H / 2);
  }
  for (const x of P.texts) {
    if (t < x.start || t >= x.start + x.dur) continue;
    const a = clamp((t - x.start) / 0.3, 0, 1), aOut = clamp((x.start + x.dur - t) / 0.25, 0, 1);
    let alpha = 1, sc = 1, dy = 0;
    if (!playing && !EX) {} // im pausierten Editor Text immer voll zeigen
    else if (x.anim === 'fade') alpha = Math.min(a, aOut);
    else if (x.anim === 'pop') { const e = 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2); sc = 0.55 + 0.45 * e; alpha = Math.min(1, a * 2); }
    else if (x.anim === 'slide') { dy = (1 - (1 - Math.pow(1 - a, 3))) * H * 0.06; alpha = a; }
    else if (x.anim === 'bounce') { const b2 = clamp((t - x.start) / 0.6, 0, 1); dy = -Math.abs(Math.sin(b2 * Math.PI * 2.5)) * (1 - b2) * H * 0.06; alpha = Math.min(1, a * 3); }
    let shown = String(x.text); if (x.anim === 'type' && (playing || EX)) { const n = Math.ceil(shown.length * clamp((t - x.start) / Math.max(0.3, Math.min(1.6, x.dur * 0.5)), 0, 1)); shown = shown.slice(0, n); }
    const fs = x.size / 100 * H;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate((x.x == null ? 50 : x.x) / 100 * W, x.y / 100 * H + dy); ctx.scale(sc, sc);
    ctx.font = `${x.bold ? 800 : 500} ${fs}px ${FONTS[x.font] || FONTS.inter},"Inter Tight",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const maxW = W * 0.88 / sc, lines = [];
    for (const para of shown.split('\n')) { // automatischer Zeilenumbruch, damit nichts aus dem Bild läuft
      let cur = '';
      for (const w of para.split(/\s+/)) { const tryL = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(tryL).width > maxW) { lines.push(cur); cur = w; } else cur = tryL; }
      lines.push(cur);
    }
    const widest = Math.max(...lines.map(l => ctx.measureText(l).width)); if (widest > maxW) { const k = maxW / widest; ctx.scale(k, k); }
    const y0 = -(lines.length - 1) * fs * 0.6;
    lines.forEach((ln, i) => {
      const y = y0 + i * fs * 1.2;
      if (x.bg) { const w = ctx.measureText(ln).width + fs * .7; ctx.fillStyle = 'rgba(0,0,0,.7)'; const r = fs * .18; roundRect(-w / 2, y - fs * .68, w, fs * 1.36, r); ctx.fill(); }
      else { ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = fs * .22; ctx.shadowOffsetY = fs * .04; }
      if (x.st) { ctx.save(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.14; ctx.strokeStyle = x.color === '#000000' ? '#fff' : '#000'; ctx.strokeText(ln, 0, y); ctx.restore(); }
      ctx.fillStyle = x.color; ctx.fillText(ln, 0, y); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    });
    ctx.restore();
  }
  drawSafe();
}
function drawSafe() {
  if (EX || !P.safe || P.aspect !== '9:16') return;
  const W = cv.width, H = cv.height; ctx.save(); ctx.setLineDash([W * .02, W * .015]); ctx.lineWidth = Math.max(2, W * .004); ctx.strokeStyle = 'rgba(255,84,104,.9)';
  ctx.strokeRect(W * .06, H * .12, W * .78, H * .66); ctx.fillStyle = 'rgba(255,84,104,.12)'; ctx.fillRect(W * .84, H * .35, W * .16, H * .45); ctx.fillRect(0, H * .78, W, H * .22); ctx.restore();
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

let tdrag = null;
cv.addEventListener('pointerdown', e => {
  if (!P || EX) return;
  const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 100, py = (e.clientY - r.top) / r.height * 100;
  let x = sel && sel.k === 'texts' ? find() : null;
  if (x && !(t >= x.start && t < x.start + x.dur)) x = null;
  if (!x) {
    x = P.texts.filter(a => t >= a.start && t < a.start + a.dur).reverse().find(a => Math.abs(py - a.y) < Math.max(4, a.size * 0.9) && Math.abs(px - (a.x == null ? 50 : a.x)) < 38);
    if (x) { sel = { k: 'texts', id: x.id }; renderTL(); renderTools(); }
  }
  if (!x) return;
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  tdrag = { x, ox: px - (x.x == null ? 50 : x.x), oy: py - x.y, snap: snap(), moved: false };
});
cv.addEventListener('pointermove', e => {
  if (!tdrag) return; const r = cv.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width * 100, py = (e.clientY - r.top) / r.height * 100;
  let nx = clamp(px - tdrag.ox, 3, 97); if (Math.abs(nx - 50) < 2) nx = 50; // snap to center
  tdrag.x.x = nx; tdrag.x.y = clamp(py - tdrag.oy, 3, 97); tdrag.moved = true; dirty = true;
});
const endTD = () => { if (!tdrag) return; if (tdrag.moved) { undoS.push(tdrag.snap); redoS = []; saveSoon(); $('#bUndo').disabled = false; } tdrag = null; };
cv.addEventListener('pointerup', endTD); cv.addEventListener('pointercancel', endTD);

/* ================= PLAYBACK ================= */
function allEls() { const o = []; for (const id in SRC) { const s = SRC[id]; for (const e of s.els) if (e) o.push(e); if (s.mel) o.push(s.mel); if (s.oels) o.push(...Object.values(s.oels)); } return o; }
function syncMedia() {
  if (!P) return;
  const want = new Map(), ai = clipIdx(t), c = P.clips[ai];
  if (c) {
    const s = SRC[c.src];
    if (s && s.kind === 'video') want.set(srcFrame(s, c, ai), { target: c.in + (t - c._s) * c.speed, rate: c.speed * EXR, vol: c.vol * envAt(c._s, c._l, c.fi, c.fo, t), play: true });
    const n = P.clips[ai + 1], ns = n && SRC[n.src];
    if (playing && ns && ns.kind === 'video' && t > c._s + c._l - 1.5) { const el = srcFrame(ns, n, ai + 1); if (!want.has(el)) want.set(el, { target: n.in, rate: n.speed * EXR, vol: 0, play: false }); }
  }
  for (const o of P.overlays || []) {
    const s = SRC[o.src]; if (!s || s.kind !== 'video') continue; const len = o.out - o.in;
    if (t >= o.start && t < o.start + len) want.set(getOEl(s, o.id), { target: o.in + t - o.start, rate: EXR, vol: (o.vol || 0) * envAt(o.start, len, o.fi, o.fo, t), play: true });
  }
  for (const m of P.music) {
    const s = SRC[m.src]; if (!s) continue; const len = m.out - m.in;
    if (t >= m.start && t < m.start + len) want.set(getMel(s), { target: m.in + t - m.start, rate: EXR, vol: m.vol * envAt(m.start, len, m.fi, m.fo, t), play: true });
  }
  for (const el of allEls()) {
    const w = want.get(el);
    if (!w) { if (!el.paused) el.pause(); continue; }
    setGain(el, w.vol);
    if (playing && w.play) {
      if (el.playbackRate !== w.rate) { try { el.playbackRate = w.rate; } catch (e) {} }
      if (el.paused) { if (Math.abs(el.currentTime - w.target) > 0.08) el.currentTime = w.target; const p = el.play(); if (p) p.catch(() => {}); }
      else if (Math.abs(el.currentTime - w.target) > 0.3 * Math.max(1, w.rate)) el.currentTime = w.target;
    } else {
      if (!el.paused) el.pause();
      if (!el.seeking && Math.abs(el.currentTime - w.target) > 0.015) el.currentTime = w.target;
    }
  }
}
function unlockAll() {
  ensureAC();
  for (const el of allEls()) if (!el._u) { el._u = 1; const was = el.paused; const p = el.play(); if (p) p.then(() => { if (was && !playing) el.pause(); }).catch(() => {}); }
}
function setPlay(on) {
  if (on && !D) return; if (on && t >= D - 0.03) t = 0;
  playing = on; last = performance.now();
  $('#playIco').innerHTML = on ? I.pause : I.play;
  syncMedia(); dirty = true;
}
/* During precise export the timeline follows the decoder: if the video falls behind, the timeline waits
   instead of repeating frames. Audio is mixed offline, so nothing can drift. */
function videoClock(fallback) {
  const ai = clipIdx(t), c = P.clips[ai], s = c && SRC[c.src];
  if (!s || s.kind !== 'video') return fallback;
  const el = srcFrame(s, c, ai);
  if (el.paused || el.ended || el.readyState < 2) return el.seeking || el.readyState < 2 ? t : fallback;
  const tv = c._s + (el.currentTime - c.in) / c.speed;
  return tv >= c._s + c._l - 0.04 ? fallback : tv;
}
function updateTC() { $('#tc').innerHTML = '<b>' + fmt(t) + '</b> / ' + fmt(D); updXF(); }
function tick(now) {
  requestAnimationFrame(tick);
  if (!P || $('#editor').hidden) return;
  if (EX && EX.turbo) return;
  if (EX && EX.hold) { exHoldCheck(now); return; }
  if (playing) {
    const tWall = t + (now - last) / 1000 * EXR;
    if (EX && EX.kind === 'precise' && EX.amode !== 'live') {
      EX.tk = (EX.tk || 0) + 1;
      if (!EX.tkT) EX.tkT = now;
      else if (now - EX.tkT >= 700) { // adaptive speed: never render fewer ticks than output frames
        const tps = EX.tk * 1000 / (now - EX.tkT), want = clamp(tps / EX.fps * 0.8, 0.08, EX.maxRate);
        const nr = want < EXR ? want : EXR + (want - EXR) * 0.35;
        if (Math.abs(nr - EXR) > 0.02) { EXR = nr; syncMedia(); }
        EX.tk = 0; EX.tkT = now;
      }
      const nt = Math.max(t, Math.min(tWall, videoClock(tWall)));
      if (nt - t < 1e-4) { EX.stall = (EX.stall || 0) + (now - last); if (EX.stall > 1500) { t = tWall; EX.stall = 0; } }
      else { EX.stall = 0; t = nt; }
    } else t = tWall;
    if (t >= D) { t = D; if (EX) { draw(); exFrames(true); } setPlay(false); if (EX) exEnd(); } }
  last = now;
  if (playing || dirty) {
    syncMedia(); draw(); dirty = false;
    if (EX && EX.kind === 'precise' && playing) exFrames(false);
    const x = t * pps; if (Math.abs(tl.scrollLeft - x) > 1) { tl.scrollLeft = x; progX = tl.scrollLeft; }
    updateTC();
    if (EX) exProgress();
    else if (playing) dirty = true;
  }
}

/* ================= TIMELINE ================= */
const tl = $('#tl'), track = $('#track'); let pad = 200, tlRaf = 0;
function renderTL() { cancelAnimationFrame(tlRaf); tlRaf = requestAnimationFrame(_renderTL); }
function _renderTL() {
  if (!P) return;
  pad = tl.clientWidth / 2; const H = tl.clientHeight, W = pad * 2 + Math.max(D, 1) * pps; track.style.width = W + 'px';
  const st = [.1, .25, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find(s => s * pps >= 70) || 600;
  let h = '';
  for (let s = 0; s <= Math.max(D, 1) + st; s += st) h += `<div class="tick" style="left:${pad + s * pps}px">${st < 1 ? fmt(s, 1) : fmtShort(s)}</div>`;
  const vTop = 30, vH = Math.round(H * .31), oh = Math.max(20, Math.round(H * .12)), oTop = vTop + vH + 6, rh = Math.max(22, Math.round(H * .14)), tTop = oTop + oh + 6, mTop = tTop + rh + 6;
  const kfd = (c, x0) => (c.kf || []).map(k => `<i class="kf" style="left:${k.t * pps - 5}px"></i>`).join('');
  h += `<div class="row" style="top:${vTop}px;height:${vH}px">`;
  for (const c of P.clips) {
    const s = SRC[c.src], x = pad + c._s * pps, w = Math.max(3, c._l * pps - 2), on = sel && sel.id === c.id;
    let th = '';
    if (s && s.thumbs.length) { const n = Math.min(300, Math.ceil(w / 56)); for (let i = 0; i < n; i++) { const st2 = c.in + ((i + .5) * 56 / pps) * c.speed; const ix = s.kind === 'image' ? 0 : clamp(Math.round(st2 / s.dur * s.thumbs.length - .5), 0, s.thumbs.length - 1); th += `<div class="th" style="background-image:url(${s.thumbs[ix]})"></div>`; } }
    const badge = [c.speed !== 1 ? c.speed + '×' : '', c.fx.p !== 'none' ? PRENAME[c.fx.p] : '', c.vol === 0 ? 'stumm' : '', (c.z || 1) > 1 ? Math.round(c.z * 100) + '%' : ''].filter(Boolean).join(' · ');
    const fa = (c.fi ? `<div class="fa l" style="width:${Math.min(w, c.fi * pps)}px"></div>` : '') + (c.fo ? `<div class="fa r" style="width:${Math.min(w, c.fo * pps)}px"></div>` : '');
    h += `<div class="it v${on ? ' s' : ''}${s ? '' : ' miss'}" data-k="clips" data-id="${c.id}" style="left:${x}px;width:${w}px">${th}${fa}${kfd(c)}${badge ? `<span class="vb">${esc(badge)}</span>` : ''}${on ? '<div class="hd l" data-h="l"></div><div class="hd r" data-h="r"></div>' : ''}</div>`;
  }
  h += '</div>';
  const row = (arr, k, top, cls, lab, len, st3, extra) => {
    let o = `<div class="row" style="top:${top}px;height:${rh}px">`;
    for (const a of arr) {
      const on = sel && sel.id === a.id, x = pad + st3(a) * pps, w = Math.max(6, len(a) * pps - 2);
      const fa = k === 'music' ? (a.fi ? `<div class="fa l" style="width:${Math.min(w, a.fi * pps)}px"></div>` : '') + (a.fo ? `<div class="fa r" style="width:${Math.min(w, a.fo * pps)}px"></div>` : '') : '';
      let wfs = '', bt = '';
      if (k === 'music') { const s = SRC[a.src]; if (s && s.wf) { wfs = `;background-image:url(${s.wf}),linear-gradient(#0f5a78,#0b4058);background-size:${s.dur * pps}px 100%,100% 100%;background-position:${-a.in * pps}px 0,0 0;background-repeat:no-repeat`; }
        if (s && s.beats && s.beats.length) { const vis = s.beats.filter(b => b >= a.in && b <= a.out); if (vis.length && (a.out - a.in) / vis.length * pps > 5) bt = vis.slice(0, 400).map(b => `<i class="bt" style="left:${(b - a.in) * pps}px"></i>`).join(''); } }
      o += `<div class="it ${cls}${on ? ' s mv' : ''}${k === 'music' && !SRC[a.src] ? ' miss' : ''}" data-k="${k}" data-id="${a.id}" style="${extra ? extra(a) : ''}left:${x}px;width:${w}px${wfs}">${bt}${fa}<span class="lb">${esc(lab(a))}</span>${on ? '<div class="hd l" data-h="l"></div><div class="hd r" data-h="r"></div>' : ''}</div>`;
    }
    return o + '</div>';
  };
  const lanes = []; const laneOf = new Map();
  for (const a of P.texts.slice().sort((p, q) => p.start - q.start)) { let li = lanes.findIndex(e => e <= a.start + 0.001); if (li < 0) { li = lanes.length; lanes.push(0); } lanes[li] = a.start + a.dur; laneOf.set(a.id, li); }
  const nl = Math.max(1, lanes.length);
  h += `<div class="row" style="top:${oTop}px;height:${oh}px">`;
  for (const o of P.overlays || []) {
    const so = SRC[o.src], on = sel && sel.id === o.id, x = pad + o.start * pps, w = Math.max(6, (o.out - o.in) * pps - 2);
    const bgI = so && so.thumbs[0] ? `background-image:url(${so.thumbs[0]});` : '';
    h += `<div class="it o${on ? ' s mv' : ''}${so ? '' : ' miss'}" data-k="overlays" data-id="${o.id}" style="left:${x}px;width:${w}px"><span class="oth" style="${bgI}"></span><span class="lb">${esc(so ? so.name.replace(/\.\w+$/, '') : 'fehlt')}</span>${kfd(o)}${on ? '<div class="hd l" data-h="l"></div><div class="hd r" data-h="r"></div>' : ''}</div>`;
  }
  h += '</div>';
  h += row(P.texts, 'texts', tTop, 't', a => (a.sub ? '' : 'T  ') + a.text.replace(/\n/g, ' '), a => a.dur, a => a.start, a => nl > 1 ? `top:${laneOf.get(a.id) * rh / nl}px;height:${rh / nl - 1}px;bottom:auto;` : '');
  h += row(P.music, 'music', mTop, 'm', a => (a.vo ? '🎙  ' : '♪  ') + (SRC[a.src] ? SRC[a.src].name.replace(/\.\w+$/, '') : 'Audio fehlt'), a => a.out - a.in, a => a.start);
  track.innerHTML = h; tl.scrollLeft = t * pps; progX = tl.scrollLeft;
  $('#tlhead').innerHTML = `<i style="top:${vTop}px;height:${vH}px" title="Video">${svg('play')}</i><i style="top:${oTop}px;height:${oh}px" title="Overlay">${svg('layers')}</i><i style="top:${tTop}px;height:${rh}px" title="Text">${svg('text')}</i><i style="top:${mTop}px;height:${rh}px" title="Audio">${svg('music')}</i>`;
}
tl.addEventListener('scroll', () => {
  if (EX || Math.abs(tl.scrollLeft - progX) < 2) return;
  const nt = tl.scrollLeft / pps; if (Math.abs(nt - t) * pps <= 1.5) return;
  if (playing) setPlay(false);
  t = clamp(nt, 0, Math.max(0, D - 0.0005)); dirty = true;
}, { passive: true });
tl.addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }
  else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); tl.scrollLeft += e.deltaY; }
}, { passive: false });
let pinch = null;
tl.addEventListener('touchstart', e => { if (e.touches.length === 2) { const [a, b] = e.touches; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), p: pps }; } }, { passive: true });
tl.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); const [a, b] = e.touches; pps = clamp(pinch.p * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, 3, 900); _renderTL(); } }, { passive: false });
tl.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });
function zoom(f) { pps = clamp(pps * f, 3, 900); renderTL(); }

let drag = null, moved = false;
track.addEventListener('pointerdown', e => {
  const hd = e.target.closest('.hd'), it = e.target.closest('.it'); moved = false;
  if (!it || EX) return;
  const on = sel && sel.id === it.dataset.id;
  if (hd || (on && it.classList.contains('mv'))) {
    e.preventDefault(); if (playing) setPlay(false);
    const o = P[it.dataset.k].find(x => x.id === it.dataset.id);
    drag = { k: it.dataset.k, o, h: hd ? hd.dataset.h : 'm', x0: e.clientX, orig: { ...o }, snap: snap(), raf: 0, ov: it.dataset.k === 'clips' ? [...P.texts, ...P.music].map(a => [a, a.start]) : null, end0: o._s + o._l, len0: o._l };
  }
});
window.addEventListener('pointermove', e => {
  if (!drag) return; const dx = (e.clientX - drag.x0) / pps; if (Math.abs(e.clientX - drag.x0) > 3) moved = true;
  const { o, orig, k, h } = drag;
  if (k === 'clips') {
    const max = SRC[o.src] ? SRC[o.src].dur : orig.out;
    if (h === 'l') { o.in = clamp(orig.in + dx * o.speed, 0, o.out - 0.1); layout(); t = o._s; }
    else { o.out = clamp(orig.out + dx * o.speed, o.in + 0.1, max); layout(); t = Math.max(o._s, o._s + o._l - 0.02); }
    const dl = o._l - drag.len0; for (const [a, st0] of drag.ov) if (st0 >= drag.end0 - 0.001) a.start = Math.max(0, st0 + dl);
  } else if (k === 'music' || k === 'overlays') {
    const max = SRC[o.src] ? SRC[o.src].dur : orig.out;
    if (h === 'l') { const d2 = clamp(dx, -Math.min(orig.in, orig.start), orig.out - orig.in - 0.1); o.in = orig.in + d2; o.start = orig.start + d2; }
    else if (h === 'r') o.out = clamp(orig.out + dx, o.in + 0.1, max); else o.start = Math.max(0, orig.start + dx);
  } else { if (h === 'l') { const d2 = clamp(dx, -orig.start, orig.dur - 0.2); o.start = orig.start + d2; o.dur = orig.dur - d2; } else if (h === 'r') o.dur = Math.max(0.2, orig.dur + dx); else o.start = Math.max(0, orig.start + dx); }
  layout(); dirty = true; renderTL();
});
window.addEventListener('pointerup', () => { if (!drag) return; if (moved) { undoS.push(drag.snap); redoS = []; } drag = null; refresh(); });
track.addEventListener('click', e => {
  if (moved) { moved = false; return; } if (EX) return;
  const it = e.target.closest('.it');
  sel = it ? { k: it.dataset.k, id: it.dataset.id } : null;
  if (it && it.dataset.k === 'clips') { const c = find(); if (c && (t < c._s || t >= c._s + c._l)) { t = c._s + 0.001; dirty = true; } }
  if (it && it.dataset.k === 'overlays') { const o = find(); if (o && (t < o.start || t >= o.start + o.out - o.in)) { t = o.start + 0.01; dirty = true; } }
  closeSheet(); renderTL(); renderTools();
});

/* ================= TOOLS ================= */
function renderTools() {
  const x = find(); let L;
  if (!x) L = [['add', 'Medien', addMedia], ['wand', 'KI', openAI, 'hot'], ['music', 'Musik', openMusic], ['text', 'Text', addText], ['layers', 'Überlagern', addOverlay], ['cc', 'Untertitel', () => aiSubtitles()], ['mic', 'Voiceover', openVO], ['filter', 'Look', openLookAll], ['format', 'Format', openFormat], ['exp', 'Export', openExport, 'hot']];
  else if (sel.k === 'clips') L = [['back', '', desel], ['split', 'Teilen', split], ['del', 'Löschen', del], ['dup', 'Duplizieren', dup], ['left', 'Nach vorn', () => mv(-1)], ['right', 'Nach hinten', () => mv(1)], ['speed', 'Tempo', openSpeed], ['vol', 'Audio', openVol], ['filter', 'Filter', openFilter], ['xf', 'Transform', openXF], ['adj', 'Anpassen', openAdj], ['crop', 'Zuschnitt', openCrop], ['fade', 'Blende', openFade], ['op', 'Deckkraft', openXF], ['rot', 'Drehen', () => rot90()], ['flip', 'Spiegeln', () => flipH()], ['swap', 'Ersetzen', replaceMedia], ['snow', 'Standbild', freezeFrame], ['copy', 'Kopieren', copyLook], ['paste', 'Einfügen', pasteLook]];
  else if (sel.k === 'overlays') L = [['back', '', desel], ['xf', 'Transform', openXF], ['split', 'Teilen', split], ['del', 'Löschen', del], ['dup', 'Duplizieren', dup], ['filter', 'Filter', openFilter], ['adj', 'Anpassen', openAdj], ['vol', 'Audio', openVol], ['fade', 'Blende', openFade], ['rot', 'Drehen', () => rot90()], ['flip', 'Spiegeln', () => flipH()], ['here', 'Hierhin', toHere], ['swap', 'Ersetzen', replaceMedia], ['copy', 'Kopieren', copyLook], ['paste', 'Einfügen', pasteLook]];
  else if (sel.k === 'music') L = [['back', '', desel], ['split', 'Teilen', split], ['del', 'Löschen', del], ['vol', 'Lautstärke', openVol], ['fade', 'Blende', openFade], ['beat', 'Auf Beat', openBeat], ['here', 'Hierhin', toHere], ['len', 'Videolänge', fitMusic]];
  else L = [['back', '', desel], ['edit', 'Bearbeiten', openTextEdit], ['del', 'Löschen', del], ['dup', 'Duplizieren', dup], ['here', 'Hierhin', toHere]];
  const box = $('#tools'); box.innerHTML = L.map((a, i) => `<button class="tb${a[0] === 'back' ? ' back' : ''}${a[3] ? ' ' + a[3] : ''}" data-i="${i}" aria-label="${a[1] || 'Zurück'}">${svg(a[0])}${a[1] ? '<span>' + a[1] + '</span>' : ''}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('.tb'); if (b && !EX) L[+b.dataset.i][2](); };
  updXF();
}
function desel() { sel = null; closeSheet(); renderTL(); renderTools(); updXF(); }
function addMedia() { ensureAC(); $('#fMedia').click(); }
function split() {
  const x = find(); if (!x) return; setPlay(false);
  if (sel.k === 'clips') {
    const s = x.in + (t - x._s) * x.speed; if (s - x.in < 0.05 || x.out - s < 0.05) return toast('Playhead auf den Clip setzen');
    commit(); const n = { ...JSON.parse(JSON.stringify(x)), id: uid(), in: s, fi: 0 }; x.out = s; x.fo = 0; P.clips.splice(P.clips.indexOf(x) + 1, 0, n); sel = { k: 'clips', id: n.id };
  } else {
    const s = x.in + (t - x.start); if (s - x.in < 0.05 || x.out - s < 0.05) return toast('Playhead auf die Musik setzen');
    commit(); const n = { ...JSON.parse(JSON.stringify(x)), id: uid(), in: s, start: t, fi: 0, kf: [] }; x.out = s; x.fo = 0; P[sel.k].push(n); sel = { k: sel.k, id: n.id };
  }
  refresh();
}
function del() { const x = find(); if (!x) return; commit(); if (sel.k === 'clips') rippleAfter(x._s + x._l, -x._l); P[sel.k].splice(P[sel.k].indexOf(x), 1); sel = null; closeSheet(); refresh(); }
function dup() { const x = find(); if (!x) return; commit(); const n = { ...JSON.parse(JSON.stringify(x)), id: uid() }; if (sel.k === 'clips') rippleAfter(x._s + x._l, x._l); if (sel.k !== 'clips') n.start = (x.start || 0) + (x.dur || (x.out - x.in)); P[sel.k].splice(P[sel.k].indexOf(x) + 1, 0, n); sel = { k: sel.k, id: n.id }; refresh(); }
function mv(d) { const a = P.clips, i = a.indexOf(find()), j = i + d; if (i < 0 || j < 0 || j >= a.length) return; commit(); [a[i], a[j]] = [a[j], a[i]]; layout(); t = a[j]._s + 0.001; refresh(); }
function toHere() { const x = find(); if (!x) return; commit(); x.start = t; refresh(); }
function openBeat() {
  const m = find(), s = m && SRC[m.src];
  if (!s) return;
  if (!s.beats) { audioInfo(s); return toast('Beats werden erkannt … gleich nochmal tippen'); }
  const bs = s.beats.filter(b => b >= m.in && b <= m.out);
  openSheet('Clips auf den Beat', `<p class="note">${bs.length} Beats in dieser Musik erkannt (gelbe Striche in der Spur). Die Clips werden der Reihe nach so gekürzt, dass jeder Schnitt auf einem Beat sitzt.</p>
    <div class="lab">Schnitt alle</div>${chips('bs', [[1, '1 Beat'], [2, '2 Beats'], [4, '4 Beats'], [8, '8 Beats']], 2)}
    <button class="btn red" id="bgo" style="width:100%">Clips auf den Beat legen</button><p class="note">Clips, die zu kurz sind, bleiben so lang sie sind. Rückgängig geht jederzeit.</p>`, r => {
    let step = 2; chipPick(r, 'bs', v => step = +v);
    r.querySelector('#bgo').onclick = () => {
      if (!P.clips.length) return toast('Erst Clips hinzufügen');
      const cuts = bs.map(b => m.start + (b - m.in)).filter((x, i) => i % step === step - 1 && x > 0.2);
      commit(); let pos = P.clips[0]._s, done = 0, ci = 0;
      for (const c of P.clips) {
        const next = cuts.find(x => x > pos + 0.25); if (next == null) break;
        const src = SRC[c.src], maxLen = src && src.kind === 'video' ? (src.dur - c.in) / c.speed : 3600;
        const len = Math.min(next - pos, maxLen); c.out = c.in + len * c.speed; pos += len; done++; ci++;
      }
      closeSheet(); refresh(); toast(done + ' Clips auf den Beat gelegt');
    };
  });
}
function fitMusic() { const x = find(); if (!x || !CT) return; commit(); const s = SRC[x.src]; x.out = clamp(x.in + (CT - x.start), x.in + 0.1, s ? s.dur : x.out); if (!x.fo) x.fo = 2; toast('Musik endet mit dem Video (mit Ausblende)'); refresh(); }
function addText() { commit(); const n = { id: uid(), start: t, dur: 3, text: 'DEIN TEXT', size: 9, color: '#ffffff', x: 50, y: P.aspect === '9:16' ? 30 : 78, bold: true, bg: false, st: true, font: 'anton', anim: 'pop' }; P.texts.push(n); sel = { k: 'texts', id: n.id }; t = Math.min(n.start + 0.4, Math.max(0, D - 0.01)); refresh(); openTextEdit(); }

/* ================= SHEETS ================= */
const sheet = $('#sheet');
function openSheet(title, html, bind) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="sh"><h3>${title}</h3><button class="btn sm" data-x>Fertig</button></div>${html}`;
  sheet.replaceChildren(wrap); sheet.classList.add('on'); sheet.scrollTop = 0;
  wrap.querySelector('[data-x]').onclick = closeSheet; bind && bind(wrap);
}
function closeSheet() { if (EX) return; sheet.classList.remove('on'); }
const chips = (name, opts, cur) => `<div class="chips">${opts.map(([v, l]) => `<button class="chip${String(v) === String(cur) ? ' on' : ''}" data-${name}="${esc(v)}">${l}</button>`).join('')}</div>`;
const slider = (id, label, min, max, val, step = 1, show = v => v) => `<label class="sl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><span id="${id}v">${show(val)}</span></label>`;
function live(root, id, set, show = v => v) {
  const el = root.querySelector('#' + id); let c = false;
  el.addEventListener('input', () => { if (!c) { commit(); c = true; } set(+el.value); root.querySelector('#' + id + 'v').textContent = show(+el.value); layout(); dirty = true; renderTL(); });
  el.addEventListener('change', () => { c = false; refresh(); });
}
function chipPick(root, name, fn) { root.addEventListener('click', e => { const b = e.target.closest(`[data-${name}]`); if (!b) return; root.querySelectorAll(`[data-${name}]`).forEach(q => q.classList.toggle('on', q === b)); fn(b.dataset[name], b); }); }
function openSpeed() {
  const x = find();
  openSheet('Tempo', chips('sp', [[.25, '0,25×'], [.5, '0,5×'], [.75, '0,75×'], [1, '1×'], [1.25, '1,25×'], [1.5, '1,5×'], [2, '2×'], [3, '3×'], [4, '4×']], x.speed) + '<p class="note">Zeitlupe sieht am besten aus mit Clips, die in 60 oder 120 fps gefilmt sind.</p>', r => chipPick(r, 'sp', v => { commit(); const end = x._s + x._l, ol = x._l; x.speed = +v; rippleAfter(end, (x.out - x.in) / x.speed - ol); refresh(); }));
}
function openVol() {
  const x = find();
  openSheet(sel.k === 'music' ? 'Musik-Lautstärke' : sel.k === 'overlays' ? 'Overlay-Ton' : 'Clip-Audio', slider('vv', 'Lautstärke', 0, 200, Math.round(x.vol * 100), 1, v => v + ' %') + chips('vq', [[0, 'Stumm'], [25, 'Leise'], [100, 'Normal'], [150, 'Lauter']], -1) + (sel.k === 'clips' ? '<button class="btn sm ghost" id="muteAll">Alle Clips stumm (nur Musik)</button>' : ''), r => {
    live(r, 'vv', v => x.vol = v / 100, v => v + ' %');
    chipPick(r, 'vq', v => { commit(); x.vol = v / 100; r.querySelector('#vv').value = v; r.querySelector('#vvv').textContent = v + ' %'; refresh(); });
    const ma = r.querySelector('#muteAll'); if (ma) ma.onclick = () => { commit(); P.clips.forEach(c => c.vol = 0); toast('Alle Clips stumm'); refresh(); };
  });
}
function openFilter() {
  const x = find();
  openSheet('Filter', chips('pf', Object.keys(PRE).map(k => [k, PRENAME[k]]), x.fx.p) + '<button class="btn sm ghost" id="fall">Auf alle Clips anwenden</button>', r => {
    chipPick(r, 'pf', v => { commit(); x.fx.p = v; refresh(); });
    r.querySelector('#fall').onclick = () => { commit(); P.clips.forEach(c => c.fx = { ...x.fx }); toast('Look auf alle Clips übertragen'); refresh(); };
  });
}
function openLookAll() {
  if (!P.clips.length) return toast('Füg zuerst Clips hinzu');
  const cur = P.clips[0].fx.p;
  openSheet('Look für das ganze Video', chips('pf', Object.keys(PRE).map(k => [k, PRENAME[k]]), cur) + '<p class="note">Setzt den Filter auf alle Clips. Feinheiten pro Clip: Clip antippen → Anpassen.</p>', r => chipPick(r, 'pf', v => { commit(); P.clips.forEach(c => c.fx.p = v); refresh(); }));
}
function openAdj() {
  const x = find(), f = x.fx, sh = v => (v > 0 ? '+' : '') + v;
  openSheet('Anpassen', slider('ab', 'Helligkeit', -100, 100, Math.round(f.b * 100), 1, sh) + slider('ac', 'Kontrast', -100, 100, Math.round(f.c * 100), 1, sh) + slider('as', 'Sättigung', -100, 100, Math.round(f.s * 100), 1, sh) + slider('ak', 'Temperatur', -100, 100, Math.round(f.k * 100), 1, sh) + slider('av', 'Vignette', 0, 100, Math.round(f.v * 100)) +
    '<div class="chips"><button class="chip" id="ar">Zurücksetzen</button><button class="chip" id="aa">Auf alle Clips</button></div>', r => {
    [['ab', 'b'], ['ac', 'c'], ['as', 's'], ['ak', 'k'], ['av', 'v']].forEach(([id, k]) => live(r, id, v => f[k] = v / 100, k === 'v' ? v => v : sh));
    r.querySelector('#ar').onclick = () => { commit(); Object.assign(f, fx0(), { p: f.p }); refresh(); openAdj(); };
    r.querySelector('#aa').onclick = () => { commit(); P.clips.forEach(c => c.fx = { ...f }); toast('Auf alle Clips übertragen'); refresh(); };
  });
}
function openCrop() {
  const x = find();
  openSheet('Zuschnitt & Position', chips('ft', [['contain', 'Ganz zeigen'], ['cover', 'Bild füllen']], x.fit || P.fit) + slider('cz', 'Zoom', 100, 300, Math.round((x.z || 1) * 100), 1, v => v + ' %') + slider('cx', 'Links / Rechts', -100, 100, Math.round((x.px || 0) * 100)) + slider('cy', 'Oben / Unten', -100, 100, Math.round((x.py || 0) * 100)) +
    '<div class="lab">Bewegung</div>' + chips('mo', [['none', 'Keine'], ['in', 'Langsam rein'], ['out', 'Langsam raus'], ['punch', 'Zoom-Punch'], ['pan', 'Schwenk']], x.mo || 'none') + '<div class="chips"><button class="chip" id="cr">Zurücksetzen</button></div><p class="note">Tipp für Shorts aus Querformat: „Bild füllen“ und mit Links/Rechts den Ausschnitt wählen.</p>', r => {
    chipPick(r, 'ft', v => { commit(); x.fit = v; refresh(); });
    live(r, 'cz', v => x.z = v / 100, v => v + ' %'); live(r, 'cx', v => x.px = v / 100); live(r, 'cy', v => x.py = v / 100);
    r.querySelector('#cr').onclick = () => { commit(); x.z = 1; x.px = 0; x.py = 0; x.fit = null; x.mo = 'none'; refresh(); openCrop(); };
    chipPick(r, 'mo', v => { commit(); x.mo = v; t = x._s + 0.001; refresh(); setPlay(true); });
  });
}
function openFade() {
  const x = find(), isM = sel.k === 'music', len = sel.k === 'clips' ? x._l : x.out - x.in, mx = Math.max(0.5, Math.floor(Math.min(5, len / 2) * 10) / 10);
  openSheet(isM ? 'Musik ein-/ausblenden' : 'Ein-/Ausblenden', slider('fi', 'Einblenden', 0, mx, x.fi || 0, 0.1, v => (+v).toFixed(1) + ' s') + slider('fo', 'Ausblenden', 0, mx, x.fo || 0, 0.1, v => (+v).toFixed(1) + ' s') +
    `<p class="note">${isM ? 'Lautstärke wird sanft hoch- und runtergefahren.' : 'Bild und Ton blenden aus Schwarz ein und nach Schwarz aus.'}</p>` + (sel.k !== 'clips' ? '' : '<div class="lab">Übergang am Clip-Anfang</div>' + chips('tr', [['none', 'Keiner'], ['flash', 'Weiß-Blitz'], ['zoom', 'Zoom-Einstieg'], ['shake', 'Shake']], x.tr || 'none') + '<button class="btn sm ghost" id="trAll">Auf alle Schnitte anwenden</button>'), r => {
    if (sel.k === 'clips') { chipPick(r, 'tr', v => { commit(); x.tr = v; t = x._s + 0.001; refresh(); setPlay(true); }); r.querySelector('#trAll').onclick = () => { commit(); P.clips.forEach((c, i) => { if (i) c.tr = x.tr || 'none'; }); toast('Übergang auf alle Schnitte gelegt'); refresh(); }; }
    live(r, 'fi', v => x.fi = v, v => (+v).toFixed(1) + ' s'); live(r, 'fo', v => x.fo = v, v => (+v).toFixed(1) + ' s');
  });
}
function openTextEdit() {
  const x = find(); if (!x) return;
  if (t < x.start + 0.35 || t >= x.start + x.dur) { t = Math.min(x.start + 0.4, x.start + x.dur - 0.01); dirty = true; }
  openSheet('Text', `<textarea id="tx" aria-label="Text">${esc(x.text)}</textarea><div class="lab">Schrift</div>` + chips('tf', Object.keys(FONTS).map(k => [k, `<span style="font-family:${FONTS[k].replace(/"/g, "'")}">${FONTNAME[k]}</span>`]), x.font || 'inter') +
    slider('tz', 'Größe', 3, 30, x.size) + slider('ty', 'Position', 6, 94, x.y, 1, v => v + ' %') +
    '<div class="lab">Farbe</div>' + chips('tc', [['#ffffff', 'Weiß'], ['#e5243b', 'Rot'], ['#ffd23f', 'Gelb'], ['#3ddc97', 'Grün'], ['#000000', 'Schwarz']], x.color) + `<label class="sl"><span>Eigene Farbe</span><input type="color" id="tcol" value="${esc(x.color)}" style="height:40px;width:100%;background:none;border:0"><span></span></label>` +
    '<div class="lab">Stil</div>' + chips('tb', [['b', 'Fett'], ['k', 'Kontur'], ['g', 'Hintergrund']], '') + '<div class="lab">Animation</div>' + chips('ta', [['none', 'Keine'], ['pop', 'Pop'], ['fade', 'Blende'], ['slide', 'Hoch'], ['bounce', 'Bounce'], ['type', 'Schreibmaschine']], x.anim || 'none') +
    '<p class="note">Position: Text in der Vorschau mit dem Finger oder der Maus verschieben. Dauer: in der Zeitleiste an den weißen Griffen ziehen.</p>', r => {
    const ta = r.querySelector('#tx'); let c = false;
    ta.oninput = () => { if (!c) { commit(); c = true; } x.text = ta.value; dirty = true; renderTL(); }; ta.onchange = () => { c = false; saveSoon(); };
    live(r, 'tz', v => x.size = v); live(r, 'ty', v => x.y = v, v => v + ' %');
    r.querySelector('[data-tb=b]').classList.toggle('on', !!x.bold); r.querySelector('[data-tb=g]').classList.toggle('on', !!x.bg); r.querySelector('[data-tb=k]').classList.toggle('on', !!x.st);
    const col = r.querySelector('#tcol'); col.oninput = () => { x.color = col.value; r.querySelectorAll('[data-tc]').forEach(q => q.classList.remove('on')); dirty = true; }; col.onchange = () => { saveSoon(); };
    r.addEventListener('click', e => {
      const a = e.target.closest('[data-tc]'), b = e.target.closest('[data-tb]'), f = e.target.closest('[data-tf]'), an = e.target.closest('[data-ta]');
      if (!a && !b && !f && !an) return; commit();
      if (a) { x.color = a.dataset.tc; r.querySelectorAll('[data-tc]').forEach(q => q.classList.toggle('on', q === a)); }
      if (b) { const k = b.dataset.tb; if (k === 'b') x.bold = !x.bold; else if (k === 'k') x.st = !x.st; else x.bg = !x.bg; b.classList.toggle('on'); }
      if (f) { x.font = f.dataset.tf; r.querySelectorAll('[data-tf]').forEach(q => q.classList.toggle('on', q === f)); loadFont(x.font); }
      if (an) { x.anim = an.dataset.ta; r.querySelectorAll('[data-ta]').forEach(q => q.classList.toggle('on', q === an)); t = x.start; setPlay(true); setTimeout(() => { if (playing && t >= x.start + 0.6) setPlay(false); }, 700); }
      dirty = true; saveSoon();
    });
  });
}
function loadFont(k) { if (document.fonts && FONTS[k]) document.fonts.load(`700 40px ${FONTS[k]}`).then(() => { dirty = true; }).catch(() => {}); }
async function openMusic() {
  const lib = (await dbMeta('media')).filter(m => m.lib).sort((a, b) => b.added - a.added);
  openSheet('Musik & Sound', `<div class="col"><button class="btn red" id="mf">Audio aus Dateien</button><button class="btn ghost" id="mv">Ton aus einem Video</button></div>
    <div class="lab">Aus deiner Bibliothek</div>${lib.length ? lib.map(m => `<div class="lrow"><span class="nm">${esc(m.name.replace(/\.\w+$/, ''))}</span><span class="muted mono" style="font-size:12px">${fmtShort(m.dur)}</span><button class="btn sm" data-lib="${esc(m.id)}">Einfügen</button></div>`).join('') : '<p class="note">Noch leer. Unter Start → Musik importierst du Sounds einmal und hast sie in jedem Projekt.</p>'}
    <p class="note">Wird am Playhead eingefügt. SoundCloud: Track mit Download-Button laden und hier wählen. Spotify-Songs lassen sich nicht in Videos einbauen.</p>`, r => {
    r.querySelector('#mf').onclick = r.querySelector('#mv').onclick = () => { ensureAC(); $('#fAudio').dataset.mode = 'project'; $('#fAudio').click(); };
    r.addEventListener('click', async e => { const b = e.target.closest('[data-lib]'); if (!b) return; const s = await ensureSource(b.dataset.lib); if (s) addMusic([s]); });
  });
}
function addMusic(list) {
  if (!list.length) return; commit(); let first = null;
  for (const s of list) { if (!s.dur) continue; const out = CT ? Math.min(s.dur, Math.max(1, CT - t)) : s.dur; const m = { id: uid(), src: s.id, start: t, in: 0, out, vol: 1, fi: 0, fo: CT && s.dur > CT - t ? 1.5 : 0 }; P.music.push(m); first = first || m; }
  if (first) sel = { k: 'music', id: first.id }; closeSheet(); ensureAC(); refresh(); list.forEach(audioInfo);
}
/* ----- Transform, Overlays & Co. ----- */
const itemLT = x => t - (sel.k === 'clips' ? x._s : x.start);
function setTF(x, patch) {
  if (x.kf && x.kf.length) {
    const lt = clamp(itemLT(x), 0, (sel.k === 'clips' ? x._l : x.out - x.in));
    let k = x.kf.find(q => Math.abs(q.t - lt) < 0.04);
    if (!k) { k = { t: +lt.toFixed(3), ...tfAt(x, lt) }; x.kf.push(k); x.kf.sort((a, b) => a.t - b.t); }
    Object.assign(k, patch);
  } else Object.assign(x, patch);
  dirty = true;
}
function curTF(x) { return tfAt(x, itemLT(x)); }
function openXF() {
  const x = find(); if (!x) return; const T = curTF(x), isO = sel.k === 'overlays';
  openSheet('Transform', `<p class="note">Tipp: In der Vorschau direkt ziehen, an den Ecken skalieren, am runden Griff drehen – mit zwei Fingern zoomen und drehen.</p>`
    + slider('xs', 'Größe', 5, 400, Math.round(T.s * 100), 1, v => v + ' %') + slider('xx', 'X-Position', -100, 100, Math.round(T.tx * 100)) + slider('xy', 'Y-Position', -100, 100, Math.round(T.ty * 100))
    + slider('xr', 'Drehung', -180, 180, Math.round(T.rot), 1, v => v + '°') + slider('xo', 'Deckkraft', 0, 100, Math.round(T.op * 100), 1, v => v + ' %')
    + (isO ? '<div class="lab">Position</div>' + chips('pp', [['full', 'Vollbild'], ['tr', 'Oben rechts'], ['tl', 'Oben links'], ['br', 'Unten rechts'], ['bl', 'Unten links'], ['c', 'Mitte']], '') : '')
    + `<div class="chips"><button class="chip" id="xR90">↻ 90°</button><button class="chip" id="xFH">⇋ Spiegeln</button><button class="chip" id="xFV">⇅ Kippen</button><button class="chip" id="xKF">◆ Keyframe hier</button><button class="chip" id="xRst">Zurücksetzen</button></div>
    <p class="note">${x.kf && x.kf.length ? `<b>${x.kf.length} Keyframes</b> – Änderungen gelten für den Keyframe am Playhead. Dazwischen wird weich animiert.` : 'Keyframes: Playhead setzen → „◆ Keyframe hier“ → Werte ändern → an andere Stelle → nochmal. So animierst du Zoom, Position und Drehung.'}</p>`, r => {
    const sl = (id, f, k) => { const el = r.querySelector('#' + id); let c2 = false; el.addEventListener('input', () => { if (!c2) { commit(); c2 = true; } setTF(x, { [f]: +el.value / k }); r.querySelector('#' + id + 'v').textContent = id === 'xr' ? el.value + '°' : (id === 'xx' || id === 'xy') ? el.value : el.value + ' %'; renderTL(); }); el.addEventListener('change', () => { c2 = false; refresh(); }); };
    sl('xs', 's', 100); sl('xx', 'tx', 100); sl('xy', 'ty', 100); sl('xr', 'rot', 1); sl('xo', 'op', 100);
    chipPick(r, 'pp', v => { commit(); const P2 = { full: { s: 1, tx: 0, ty: 0 }, tr: { s: .42, tx: .26, ty: -.26 }, tl: { s: .42, tx: -.26, ty: -.26 }, br: { s: .42, tx: .26, ty: .26 }, bl: { s: .42, tx: -.26, ty: .26 }, c: { s: .6, tx: 0, ty: 0 } }[v]; if (v === 'full') x.fit = 'cover'; setTF(x, P2); refresh(); openXF(); });
    r.querySelector('#xR90').onclick = () => { rot90(); openXF(); }; r.querySelector('#xFH').onclick = () => { flipH(); };
    r.querySelector('#xFV').onclick = () => { commit(); x.fv = !x.fv; refresh(); };
    r.querySelector('#xKF').onclick = () => { toggleKF(true); openXF(); };
    r.querySelector('#xRst').onclick = () => { commit(); x.tx = 0; x.ty = 0; x.s = 1; x.rot = 0; x.op = 1; x.fh = x.fv = false; x.kf = []; if (isO) Object.assign(x, { s: .42, tx: .26, ty: -.26 }); refresh(); openXF(); };
  });
}
function rot90() { const x = find(); if (!x) return; commit(); setTF(x, { rot: ((Math.round(curTF(x).rot / 90) * 90 + 90 + 180) % 360) - 180 }); refresh(); toast('Gedreht'); }
function flipH() { const x = find(); if (!x) return; commit(); x.fh = !x.fh; refresh(); }
function toggleKF(forceAdd) {
  const x = find(); if (!x || (sel.k !== 'clips' && sel.k !== 'overlays')) return toast('Erst einen Clip oder ein Overlay antippen');
  const lt = itemLT(x), len = sel.k === 'clips' ? x._l : x.out - x.in; if (lt < 0 || lt > len) return toast('Playhead auf den Clip setzen');
  commit(); x.kf = x.kf || [];
  const i = x.kf.findIndex(q => Math.abs(q.t - lt) < 0.04);
  if (i >= 0 && !forceAdd) { x.kf.splice(i, 1); toast('Keyframe entfernt'); }
  else if (i < 0) { if (!x.kf.length) { const b = tfBase(x); x.kf.push({ t: 0, ...b }); if (lt > 0.04) x.kf.push({ t: +lt.toFixed(3), ...b }); } else x.kf.push({ t: +lt.toFixed(3), ...tfAt(x, lt) }); x.kf.sort((a, b) => a.t - b.t); toast('◆ Keyframe gesetzt – jetzt Werte ändern'); }
  refresh();
}
function addOverlay() { ensureAC(); $('#fMedia').dataset.mode = 'overlay'; $('#fMedia').click(); }
function newOverlay(s) { const len = s.kind === 'image' ? 4 : Math.min(s.dur, Math.max(2, (CT || s.dur) - t)); return { id: uid(), src: s.id, start: t, in: 0, out: len, vol: 0, fx: fx0(), fit: 'contain', tx: .26, ty: -.26, s: .42, rot: 0, op: 1, fi: 0, fo: 0 }; }
function replaceMedia() { $('#fMedia').dataset.mode = 'replace'; $('#fMedia').click(); }
async function doReplace(s) {
  const x = find(); if (!x) return; commit(); const len = x.out - x.in;
  x.src = s.id; if (s.kind === 'image') { x.in = 0; x.out = len; } else { if (x.in >= s.dur - 0.1) x.in = 0; x.out = Math.min(s.dur, x.in + len); }
  refresh(); toast('Ersetzt – Schnitt, Look und Transform bleiben');
}
async function freezeFrame() {
  const x = find(); if (!x || sel.k !== 'clips') return; const s = SRC[x.src]; if (!s) return;
  const ai = P.clips.indexOf(x), fr = srcFrame(s, x, ai);
  const c2 = document.createElement('canvas'), k = Math.min(1, 1920 / Math.max(s.w, s.h)); c2.width = Math.round(s.w * k); c2.height = Math.round(s.h * k);
  try { c2.getContext('2d').drawImage(fr, 0, 0, c2.width, c2.height); } catch (e) { return toast('Bild nicht bereit'); }
  const blob = await new Promise(r => c2.toBlob(r, 'image/jpeg', 0.92)); const [img] = await importFiles([new File([blob], 'Standbild.jpg', { type: 'image/jpeg' })]); if (!img) return;
  commit(); const st = x.in + (t - x._s) * x.speed;
  const fz = { ...JSON.parse(JSON.stringify(x)), id: uid(), src: img.id, in: 0, out: 2, speed: 1, fi: 0, fo: 0, tr: 'none', mo: 'none', kf: [] };
  if (st - x.in > 0.05 && x.out - st > 0.05) { const n = { ...JSON.parse(JSON.stringify(x)), id: uid(), in: st, fi: 0 }; x.out = st; x.fo = 0; P.clips.splice(ai + 1, 0, fz, n); }
  else P.clips.splice(t - x._s < x._l / 2 ? ai : ai + 1, 0, fz);
  rippleAfter(t, 2); sel = { k: 'clips', id: fz.id }; refresh(); toast('Standbild (2 s) eingefügt – Länge an den Griffen ändern');
}
let LOOK = null;
function copyLook() { const x = find(); if (!x) return; LOOK = JSON.parse(JSON.stringify({ fx: x.fx, fit: x.fit, mo: x.mo, tr: x.tr, tx: x.tx, ty: x.ty, s: x.s, rot: x.rot, op: x.op, fh: x.fh, fv: x.fv, z: x.z, px: x.px, py: x.py })); toast('Look & Transform kopiert'); }
function pasteLook() { const x = find(); if (!x || !LOOK) return toast(LOOK ? 'Erst einen Clip wählen' : 'Erst bei einem Clip „Kopieren“'); commit(); Object.assign(x, JSON.parse(JSON.stringify(LOOK))); refresh(); toast('Eingefügt'); }

/* ----- Transform direkt in der Vorschau ----- */
const xfBox = $('#xf');
function xfTarget() {
  if (!P || EX || playing || !sel || (sel.k !== 'clips' && sel.k !== 'overlays')) return null;
  const x = find(); if (!x) return null; const s = SRC[x.src]; if (!s) return null;
  const [st, len] = itemSpan(x, sel.k); if (t < st || t >= st + len) return null; return { x, s };
}
function updXF() {
  const tg = xfTarget(); if (!tg) { xfBox.hidden = true; return; }
  const g = layerGeom(tg.x, tg.s, sel.k), r = cv.getBoundingClientRect(), m = $('#mon').getBoundingClientRect(), k = r.width / cv.width;
  xfBox.hidden = false;
  const bx = $('#xfb'); bx.style.left = (r.left - m.left + (cv.width / 2 + g.cx) * k) + 'px'; bx.style.top = (r.top - m.top + (cv.height / 2 + g.cy) * k) + 'px';
  bx.style.width = Math.max(24, g.w * k) + 'px'; bx.style.height = Math.max(24, g.h * k) + 'px'; bx.style.transform = `translate(-50%,-50%) rotate(${g.rot}deg)`;
  const gv = $('#xgv'), gh = $('#xgh'); gv.style.left = (r.left - m.left + r.width / 2) + 'px'; gv.style.top = (r.top - m.top) + 'px'; gv.style.height = r.height + 'px';
  gh.style.top = (r.top - m.top + r.height / 2) + 'px'; gh.style.left = (r.left - m.left) + 'px'; gh.style.width = r.width + 'px';
  const kb = $('#bKey'); const x = tg.x, lt = itemLT(x); kb.classList.toggle('on', !!(x.kf && x.kf.some(q => Math.abs(q.t - lt) < 0.04))); kb.classList.toggle('has', !!(x.kf && x.kf.length));
}
let xd = null;
xfBox.addEventListener('pointerdown', e => {
  const tg = xfTarget(); if (!tg) return; e.preventDefault(); e.stopPropagation();
  const h = e.target.dataset.h || 'move', r = cv.getBoundingClientRect(), k = r.width / cv.width, g = layerGeom(tg.x, tg.s, sel.k);
  const cx = r.left + (cv.width / 2 + g.cx) * k, cy = r.top + (cv.height / 2 + g.cy) * k;
  xd = { h, x: tg.x, k, cx, cy, sx: e.clientX, sy: e.clientY, T: curTF(tg.x), d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx), snap: snap(), moved: false, id: e.pointerId };
  try { xfBox.setPointerCapture(e.pointerId); } catch (err) {}
});
xfBox.addEventListener('pointermove', e => {
  if (!xd || e.pointerId !== xd.id) return; const W = cv.width, H = cv.height; xd.moved = true; let gx = false, gy = false;
  if (xd.h === 'move') {
    let tx = xd.T.tx + (e.clientX - xd.sx) / xd.k / W, ty = xd.T.ty + (e.clientY - xd.sy) / xd.k / H;
    if (Math.abs(tx) < 0.015) { tx = 0; gx = true; } if (Math.abs(ty) < 0.015) { ty = 0; gy = true; }
    setTF(xd.x, { tx, ty });
  } else if (xd.h === 'rot') {
    let a = xd.T.rot + (Math.atan2(e.clientY - xd.cy, e.clientX - xd.cx) - xd.a0) * 180 / Math.PI; a = ((a + 540) % 360) - 180;
    const sn = Math.round(a / 45) * 45; if (Math.abs(a - sn) < 3) a = sn; setTF(xd.x, { rot: +a.toFixed(1) });
  } else { const sc = clamp(xd.T.s * Math.hypot(e.clientX - xd.cx, e.clientY - xd.cy) / Math.max(10, xd.d0), 0.05, 6); setTF(xd.x, { s: +sc.toFixed(3) }); }
  $('#xgv').hidden = !gx; $('#xgh').hidden = !gy; updXF();
});
const xEnd = () => { if (!xd) return; if (xd.moved) { undoS.push(xd.snap); redoS = []; saveSoon(); $('#bUndo').disabled = false; renderTL(); } xd = null; $('#xgv').hidden = $('#xgh').hidden = true; };
xfBox.addEventListener('pointerup', xEnd); xfBox.addEventListener('pointercancel', xEnd);
let xp = null; // Pinch (2 Finger) = zoomen + drehen
$('#mon').addEventListener('touchstart', e => { const tg = xfTarget(); if (!tg || e.touches.length !== 2) return; const [a, b] = e.touches; xp = { x: tg.x, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), a: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX), T: curTF(tg.x), snap: snap() }; xd = null; }, { passive: true });
$('#mon').addEventListener('touchmove', e => { if (!xp || e.touches.length !== 2) return; e.preventDefault(); const [a, b] = e.touches; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), an = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX); let rot = xp.T.rot + (an - xp.a) * 180 / Math.PI; const sn = Math.round(rot / 45) * 45; if (Math.abs(rot - sn) < 3) rot = sn; setTF(xp.x, { s: clamp(xp.T.s * d / xp.d, 0.05, 6), rot }); updXF(); }, { passive: false });
$('#mon').addEventListener('touchend', e => { if (xp && e.touches.length < 2) { undoS.push(xp.snap); redoS = []; saveSoon(); xp = null; renderTL(); } });

/* ----- KI im Editor ----- */
const AIX = () => window.SOGAgent && window.SOGAgent.ai;
function openAI() {
  const ai = AIX(), on = ai && ai.CFG.provider === 'gemini' && ai.CFG.gKey;
  openSheet('KI-Werkzeuge', `<div class="col">
    <button class="btn red" id="kiSub">${svg('cc')} Untertitel automatisch (Gemini)</button>
    <button class="btn ghost" id="kiSil">${svg('split')} Stille &amp; Pausen rausschneiden</button>
    <button class="btn ghost" id="kiBeat">${svg('beat')} Clips auf den Beat der Musik legen</button>
    <button class="btn ghost" id="kiPunch">${svg('crop')} Zoom-Punch auf jeden 2. Schnitt</button></div>
    <p class="note">${on ? 'Gemini ist verbunden.' : 'Für Untertitel unter „Social & KI“ den Google-Schlüssel eintragen.'} Stille entfernen, Beat-Schnitt und Zoom-Punch laufen ohne KI direkt auf deinem Gerät.</p>`, r => {
    r.querySelector('#kiSub').onclick = () => aiSubtitles();
    r.querySelector('#kiSil').onclick = () => removeSilence();
    r.querySelector('#kiBeat').onclick = () => { const m = P.music[0]; if (!m) return toast('Erst Musik hinzufügen'); sel = { k: 'music', id: m.id }; renderTL(); renderTools(); openBeat(); };
    r.querySelector('#kiPunch').onclick = () => { if (P.clips.length < 2) return toast('Erst mehrere Clips oder Schnitte'); commit(); P.clips.forEach((c, i) => { if (i % 2 === 1) c.mo = 'punch'; }); closeSheet(); refresh(); toast('Zoom-Punch auf jeden zweiten Schnitt'); };
  });
}
async function aiSubtitles() {
  const ai = AIX(); if (!ai || ai.CFG.provider !== 'gemini' || !ai.CFG.gKey) return toast('Untertitel brauchen Gemini: Social & KI → Google-Schlüssel eintragen', 5000);
  if (!P.clips.length) return toast('Erst Clips hinzufügen');
  closeSheet(); busy(true, 'Ton wird vorbereitet …');
  try {
    const buf = await mixOffline(16000, { music: false });
    busy(true, 'Gemini hört zu und schreibt Untertitel …');
    const txt = await ai.gemini([{ inlineData: { mimeType: 'audio/wav', data: ai.b64(ai.wavFromBuffer(buf, D)) } }, { text: `Transkribiere alles Gesprochene in dieser ${D.toFixed(1)} Sekunden langen Tonspur wortgetreu in der Originalsprache. Teile es in kurze Untertitel-Zeilen mit höchstens 6 Wörtern. Zeiten in Sekunden ab 0. Musik und Geräusche nicht beschriften. Antworte nur mit JSON: {"untertitel":[{"start":0,"end":0,"text":""}]}` }], true, 8192);
    const j = ai.parseJSON(txt), list = (j.untertitel || []).filter(u => u.text && isFinite(+u.start) && isFinite(+u.end) && +u.end > +u.start);
    if (!list.length) { busy(false); return toast('Keine Sprache erkannt'); }
    commit(); P.texts = P.texts.filter(x => !x.sub);
    const y = P.aspect === '16:9' ? 84 : 70, size = P.aspect === '16:9' ? 5.5 : 5.2;
    for (const u of list) P.texts.push({ id: uid(), start: +(+u.start).toFixed(2), dur: +Math.max(0.3, Math.min(D, +u.end) - +u.start).toFixed(2), text: String(u.text).slice(0, 90), size, color: '#ffffff', x: 50, y, bold: true, bg: false, st: true, font: 'inter', anim: 'none', sub: true });
    busy(false); refresh(); toast(list.length + ' Untertitel eingefügt – antippen zum Bearbeiten');
  } catch (e) { busy(false); toast(e.message, 5000); }
}
const silCache = new Map();
async function removeSilence() {
  const ai = AIX(); if (!ai) return;
  const vids = P.clips.filter(c => SRC[c.src] && SRC[c.src].kind === 'video'); if (!vids.length) return toast('Keine Videoclips');
  closeSheet(); busy(true, 'Pausen werden gesucht …');
  try {
    const plan = [];
    for (const c of P.clips) {
      const s = SRC[c.src]; if (!s || s.kind !== 'video') { plan.push([c, null]); continue; }
      let b = silCache.get(s.id);
      if (!b) { try { b = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await s.file.arrayBuffer()); } catch (e) { b = null; } silCache.set(s.id, b); }
      plan.push([c, b ? ai.silenceKeep(b, c.in, c.out, 0.5, 0.1) : null]);
    }
    commit(); let removed = 0; const out = [];
    for (const [c, keep] of plan) {
      if (!keep || (keep.length === 1 && keep[0][0] - c.in < 0.05 && c.out - keep[0][1] < 0.05)) { out.push(c); continue; }
      const gaps = []; let prev = c.in; for (const [a, b] of keep) { if (a - prev > 0.01) gaps.push([prev, a]); prev = b; } if (c.out - prev > 0.01) gaps.push([prev, c.out]);
      for (const [a, b] of gaps.slice().reverse()) { const pt = c._s + (b - c.in) / c.speed; rippleAfter(pt, -(b - a) / c.speed); removed += (b - a) / c.speed; }
      keep.forEach(([a, b], i) => { const n = { ...JSON.parse(JSON.stringify(c)), id: i ? uid() : c.id, in: +a.toFixed(3), out: +b.toFixed(3), fi: i ? 0 : c.fi, fo: i === keep.length - 1 ? c.fo : 0, tr: i ? 'none' : c.tr }; out.push(n); });
    }
    P.clips = out; busy(false); refresh(); toast(removed > 0.2 ? `${fmt(removed, 1)} s Pausen rausgeschnitten` : 'Keine längeren Pausen gefunden');
  } catch (e) { busy(false); toast(e.message, 5000); }
}
/* ----- Voiceover ----- */
let vo = null;
function openVO() {
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Aufnahme wird von diesem Browser nicht unterstützt');
  openSheet('Voiceover', `<p class="note">Stell den Playhead an die Startstelle. Beim Aufnehmen läuft das Video mit, damit du passend sprechen kannst. Kopfhörer verhindern Echo.</p>
    <button class="btn red" id="voGo" style="width:100%;min-height:56px;font-size:17px">${svg('mic')} Aufnahme starten</button><p class="note mono" id="voT"></p>`, r => {
    r.querySelector('#voGo').onclick = async () => {
      if (vo) return stopVO();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {}); const chunks = [];
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        vo = { rec, stream, chunks, t0: t, mime: rec.mimeType || mime, started: performance.now() };
        rec.start(500); unlockAll(); if (D) setPlay(true);
        r.querySelector('#voGo').innerHTML = svg('pause') + ' Stopp'; vo.iv = setInterval(() => { const e = $('#voT'); if (e) e.textContent = '● Aufnahme ' + fmt((performance.now() - vo.started) / 1000, 1); }, 200);
      } catch (e) { toast('Kein Mikrofon-Zugriff: ' + e.message, 5000); }
    };
  });
}
async function stopVO() {
  const v = vo; vo = null; clearInterval(v.iv); setPlay(false);
  await new Promise(r => { v.rec.onstop = r; v.rec.stop(); }); v.stream.getTracks().forEach(tr => tr.stop());
  const ext = v.mime.includes('mp4') ? 'm4a' : 'webm', n = P.music.filter(m => m.vo).length + 1;
  const file = new File(v.chunks, `Voiceover ${n}.${ext}`, { type: v.mime.split(';')[0] || 'audio/webm' });
  const [s] = await importFiles([file]); if (!s) return toast('Aufnahme konnte nicht gespeichert werden');
  commit(); P.music.push({ id: uid(), src: s.id, start: v.t0, in: 0, out: s.dur || (performance.now() - v.started) / 1000, vol: 1, fi: 0, fo: 0, vo: true });
  closeSheet(); refresh(); toast('Voiceover eingefügt');
}
function openFormat() {
  openSheet('Format', chips('ar', [['16:9', 'YouTube 16:9'], ['9:16', 'Shorts / Reels 9:16'], ['4:5', 'Instagram 4:5'], ['1:1', 'Quadrat 1:1']], P.aspect) + '<div class="lab">Clips standardmäßig</div>' + chips('fi', [['contain', 'Ganz zeigen (Balken)'], ['cover', 'Bild füllen']], P.fit) + '<div class="lab">Hintergrund bei Balken</div>' + chips('bg', [['black', 'Schwarz'], ['blur', 'Unscharf (wie TikTok)'], ['#ffffff', 'Weiß'], ['#e5243b', 'Rot']], P.bg || 'black') + '<div class="lab">Safe-Zone (nur 9:16, nur Vorschau)</div>' + chips('sz', [['0', 'Aus'], ['1', 'TikTok/Reels-Bereiche zeigen']], P.safe ? '1' : '0'), r => {
    chipPick(r, 'ar', v => { commit(); P.aspect = v; P.autoAspect = false; setPreviewSize(); refresh(); });
    chipPick(r, 'fi', v => { commit(); P.fit = v; refresh(); });
    chipPick(r, 'sz', v => { P.safe = v === '1'; dirty = true; saveSoon(); });
    chipPick(r, 'bg', v => { commit(); P.bg = v; refresh(); });
  });
}

/* ================= EXPORT ================= */
function dims(short) { const [a, b] = P.aspect.split(':').map(Number); const ev = n => Math.round(n / 2) * 2; return a >= b ? { W: ev(short * a / b), H: short } : { W: short, H: ev(short * b / a) }; }
function setPreviewSize() { const { W, H } = dims(SET.prev === 'hd' ? 1080 : 720); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } dirty = true; }
function rtMime() {
  if (!window.MediaRecorder) return null;
  return ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || null;
}
function avcLevel(W, H, fps) {
  const fs = Math.ceil(W / 16) * Math.ceil(H / 16), mbps = fs * fps;
  const L = [[0x28, 8192, 245760], [0x2a, 8704, 522240], [0x32, 22080, 589824], [0x33, 36864, 983040], [0x34, 36864, 2073600], [0x3c, 139264, 4177920]];
  const l = L.find(x => fs <= x[1] && mbps <= x[2]) || L[L.length - 1]; return l[0].toString(16).padStart(2, '0');
}
function hasAudio() { return P.music.some(m => SRC[m.src]) || (P.overlays || []).some(o => o.vol > 0 && SRC[o.src] && SRC[o.src].kind === 'video') || P.clips.some(c => c.vol > 0 && SRC[c.src] && SRC[c.src].kind === 'video'); }
async function planPrecise(W, H, fps) {
  if (!window.VideoEncoder || !window.VideoFrame || !window.MP4Mux) return null;
  const lv = avcLevel(W, H, fps), bitrate = MBPS[EXo.res] * 1e6 * (fps > 30 ? 1.5 : 1) * ({ std: 0.7, high: 1, max: 1.6 }[SET.q] || 1);
  let vcfg = null;
  for (const prof of ['64', '4d', '42']) {
    for (const hw of ['prefer-hardware', 'no-preference']) {
      const cfg = { codec: `avc1.${prof}00${lv}`, width: W, height: H, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality', bitrateMode: 'variable', hardwareAcceleration: hw };
      try { const r = await VideoEncoder.isConfigSupported(cfg); if (r && r.supported) { vcfg = cfg; break; } } catch (e) {}
    }
    if (vcfg) break;
  }
  if (!vcfg) return null;
  if (!hasAudio()) return { vcfg, acfg: null, amode: 'none' };
  if (!window.AudioEncoder || !window.AudioData) return null;
  const used = new Set(); P.music.forEach(m => used.add(m.src)); P.clips.forEach(c => { if (c.vol > 0) used.add(c.src); });
  let bytes = 0; used.forEach(id => { if (SRC[id]) bytes += SRC[id].size; });
  const offline = !!window.OfflineAudioContext && bytes <= (isIOS ? 450 : 2500) * 1048576;
  ensureAC();
  const rate = offline ? 48000 : (ac ? ac.sampleRate : 48000);
  if (!offline && !(ac && ac.createScriptProcessor)) return null;
  for (const codec of ['mp4a.40.2', 'opus']) {
    if (codec === 'opus' && rate !== 48000) continue;
    const cfg = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: codec === 'opus' ? 160000 : 192000 };
    try { const r = await AudioEncoder.isConfigSupported(cfg); if (r && r.supported) return { vcfg, acfg: cfg, amode: offline ? 'offline' : 'live' }; } catch (e) {}
  }
  return null;
}
const EXo = { res: SET.res, fps: SET.fps, rate: 1 };
async function turboOK(plan) { // Turbo = Bilder direkt aus der Datei dekodieren statt abspielen
  if (!plan || plan.amode === 'live' || !gl || !window.SOGDemux || !window.VideoDecoder || SET.engine === 'realtime') return false;
  const srcs = new Set(); for (const c of P.clips) srcs.add(c.src); for (const o of P.overlays || []) srcs.add(o.src);
  for (const id of srcs) { const s = SRC[id]; if (!s || s.kind !== 'video') continue; try { const inf = await SOGDemux.info(s.file, s.id); if (!(await SOGDemux.supported(inf))) return false; } catch (e) { return false; } }
  return true;
}
async function openExport() {
  if (!P.clips.length) return toast('Füg zuerst Clips hinzu');
  setPlay(false); sel = null; renderTL(); renderTools();
  EXo.res = SET.res; EXo.fps = SET.fps;
  const { W, H } = dims(RES[EXo.res]);
  const plan = SET.engine === 'realtime' ? null : await planPrecise(W, H, EXo.fps);
  if (plan) plan.turbo = await turboOK(plan);
  const engine = plan ? 'precise' : (rtMime() ? 'rt' : null);
  const maxRate = plan && plan.amode !== 'live' ? Math.max(1, Math.floor(60 / EXo.fps)) : 1;
  if (EXo.rate > maxRate) EXo.rate = maxRate;
  const rates = plan && !plan.turbo && plan.amode !== 'live' && maxRate >= 2 ? [[1, 'Normal'], [2, 'Schneller (starker PC)']] : [];
  openSheet('Exportieren', `<div class="lab">Auflösung</div>${chips('xr', Object.keys(RES).map(k => { const d = dims(RES[k]); return [k, `${RESNAME[k]} <span class="mono" style="opacity:.7;font-size:12px">${d.W}×${d.H}</span>`]; }), EXo.res)}
    <div class="lab">Bildrate</div>${chips('xf', [[30, '30 fps'], [60, '60 fps']], EXo.fps)}
    <div class="lab">Qualität</div>${chips('xq', [['std', 'Kleinere Datei'], ['high', 'Hoch'], ['max', 'Maximal']], SET.q)}
    ${rates.length ? '<div class="lab">Export-Tempo</div>' + chips('xt', rates, EXo.rate) : ''}
    <p class="note">${engine === 'precise' && plan.turbo ? `<b style="color:var(--ok)">⚡ Turbo-Export</b> · Bilder werden direkt aus deinen Dateien dekodiert – meist deutlich schneller als Echtzeit, Bild für Bild exakt, Ton synchron.` : engine === 'precise' ? `<b style="color:var(--ok)">Beste Qualität</b> · MP4 · gleichmäßige ${EXo.fps} fps · Ton exakt synchron.` : engine === 'rt' ? '<b>Standard-Qualität</b> · ' + (rtMime().includes('mp4') ? 'MP4' : 'WebM') + '. Für beste Qualität Chrome/Edge am PC oder Safari ab iPadOS 26.' : 'Dieser Browser kann nicht exportieren – nimm Safari, Chrome oder Edge.'}
    Video ${fmtShort(D)} lang${plan && plan.turbo ? '' : ', Export dauert etwa genauso lang'}. Der Bildschirm bleibt dabei an – lass SOG Cut offen.</p>
    <details class="note"><summary>Technik</summary>${engine === 'precise' ? `${plan.turbo ? 'Turbo (WebCodecs-Dekoder) · ' : ''}H.264 ${plan.vcfg.codec} · ${Math.round(plan.vcfg.bitrate / 1e6)} Mbit/s${plan.acfg ? ' · ' + (plan.acfg.codec === 'opus' ? 'Opus' : 'AAC') + ' ' + Math.round(plan.acfg.bitrate / 1000) + ' kbit/s' : ''} · ${plan.amode === 'offline' ? 'Ton vorab gemischt' : plan.amode === 'live' ? 'Ton live aufgenommen' : 'ohne Ton'} · WebCodecs` : 'MediaRecorder'}</details>
    <button class="btn red" id="xs" ${engine ? '' : 'disabled'} style="width:100%;min-height:52px;font-size:16px">${svg('exp')} Export starten</button>
    <button class="btn ghost" id="xthumb" style="width:100%;margin-top:8px">Thumbnail (JPG) vom aktuellen Bild</button>
    <div id="xp" hidden><div class="bar"><i id="xbar"></i></div><div class="note mono" id="xlab">0 %</div><button class="btn ghost" id="xc">Abbrechen</button></div><div id="res"></div>`, r => {
    chipPick(r, 'xr', v => { EXo.res = v; SET.res = v; saveSet(); openExport(); });
    chipPick(r, 'xf', v => { EXo.fps = +v; SET.fps = +v; saveSet(); openExport(); });
    chipPick(r, 'xt', v => { EXo.rate = +v; });
    chipPick(r, 'xq', v => { SET.q = v; saveSet(); openExport(); });
    r.querySelector('#xs').onclick = () => startExport(plan, engine);
    r.querySelector('#xc').onclick = cancelExport;
    r.querySelector('#xthumb').onclick = exportThumb;
  });
}
async function startExport(plan, engine) {
  unlockAll(); setPlay(false); sel = null; renderTL();
  const fps = EXo.fps, { W, H } = dims(RES[EXo.res]);
  const r = sheet; r.querySelector('#xs').hidden = true; r.querySelector('#xp').hidden = false; r.querySelector('#res').innerHTML = '';
  r.querySelectorAll('.chips').forEach(c => c.style.pointerEvents = 'none');
  cv.width = W; cv.height = H; texKey = ['', ''];
  EX = { kind: engine, W, H, fps, t0: performance.now(), cancel: false, hold: false, next: 0, N: Math.max(1, Math.ceil(D * fps - 1e-6)) };
  if (speaker) speaker.gain.value = 0;
  try { if (navigator.wakeLock) EX.wl = await navigator.wakeLock.request('screen'); } catch (e) {}
  try {
    if (engine === 'precise') await setupPrecise(plan);
    else await setupRT(fps);
  } catch (e) { console.error(e); failExport('Export konnte nicht starten: ' + (e.message || e)); return; }
  if (!EX || EX.cancel) return;
  EXR = engine === 'precise' && plan.amode !== 'live' ? EXo.rate : 1; EX.maxRate = EXR;
  EX.plan = plan;
  if (engine === 'precise' && plan.turbo) { EX.turbo = true; for (const el of allEls()) el.pause(); EX.t0 = performance.now(); return runTurbo(); }
  t = 0; dirty = true; syncMedia(); await sleep(600); if (!EX || EX.cancel) return;
  if (EX.rec) EX.rec.start(1000);
  if (EX.amode === 'live') { EX.asamples = 0; EX.cap = true; }
  EX.t0 = performance.now(); setPlay(true);
}
let FOVR = null; // Bild-Overrides aus dem Dekoder (Turbo)
async function runTurbo() {
  const readers = new Map(), x = EX, N = x.N, fps = x.fps, tm = { dec: 0, draw: 0, frame: 0, wait: 0 }; let q0;
  const getR = async (key, s) => { if (!readers.has(key)) { const inf = await SOGDemux.info(s.file, s.id); readers.set(key, { r: new SOGDemux.FrameReader(s.file, inf), rot: inf.rot }); } return readers.get(key); };
  try {
    for (let k = 0; k < N; k++) {
      if (!EX || EX !== x || x.cancel) return;
      if (x.err) throw x.err;
      const tt = Math.min(Math.max(0, D - 1e-4), k / fps); t = tt;
      FOVR = new Map(); q0 = performance.now();
      for (const L of activeLayers(tt)) {
        if (L.s.kind !== 'video') continue;
        const R2 = await getR(L.kind === 'clips' ? 'c:' + L.s.id : 'o:' + L.c.id, L.s);
        const st = L.kind === 'clips' ? L.c.in + (tt - L.c._s) * L.c.speed : L.c.in + (tt - L.c.start);
        const f = await R2.r.frameAt(st); if (f) FOVR.set(L.c.id, { f, rot: R2.rot });
      }
      let q1 = performance.now(); tm.dec += q1 - q0;
      const direct = !needs2D(tt); draw(direct); let q2 = performance.now(); tm.draw += q2 - q1; if (direct) tm.direct = (tm.direct || 0) + 1;
      const vf = new VideoFrame(direct ? gc : cv, { timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) });
      x.venc.encode(vf, { keyFrame: k % (fps * 2) === 0 }); vf.close(); x.next = k + 1; let q3 = performance.now(); tm.frame += q3 - q2;
      while (x.venc.encodeQueueSize > 4) await sleep(2); tm.wait += performance.now() - q3;
      if (k % 4 === 0) { const p = k / N, el = (performance.now() - x.t0) / 1000, eta = p > 0.02 ? el / p - el : 0; const b = $('#xbar'); if (b) b.style.width = (p * 100).toFixed(1) + '%'; const l = $('#xlab'); if (l) l.textContent = `⚡ ${Math.round(p * 100)} % · ${x.W}×${x.H} · ${(k / Math.max(0.1, el) / fps).toFixed(1).replace('.', ',')}× Echtzeit · noch ca. ${fmtShort(eta)}`; $('#tc').innerHTML = '<b>' + fmt(tt) + '</b> / ' + fmt(D); await sleep(0); }
    }
  } catch (e) {
    console.error(e); readers.forEach(R2 => R2.r.close()); FOVR = null;
    if (EX === x && x.next < fps * 2) { const plan = { ...x.plan, turbo: false }; resetExport(); toast('Turbo hier nicht möglich – nutze den Standard-Export', 4000); return startExport(plan, 'precise'); }
    return failExport('Turbo-Export fehlgeschlagen: ' + (e.message || e) + ' – in den Einstellungen „Echtzeit“ wählen');
  }
  readers.forEach(R2 => R2.r.close()); FOVR = null;
  console.info('Turbo-Zeiten (ms):', JSON.stringify(Object.fromEntries(Object.entries(tm).map(([k, v]) => [k, Math.round(v)]))), 'Frames', N);
  if (EX === x && !x.cancel) await exEnd();
}
async function setupPrecise(plan) {
  const mux = new MP4Mux({ video: { width: EX.W, height: EX.H, timescale: 90000 }, audio: plan.acfg ? { codec: plan.acfg.codec === 'opus' ? 'opus' : 'aac', sampleRate: plan.acfg.sampleRate, channels: 2 } : null });
  EX.mux = mux; EX.amode = plan.amode; EX.err = null;
  EX.venc = new VideoEncoder({ output: (c, m) => { try { mux.addVideo(c, m); } catch (e) { EX && (EX.err = e); } }, error: e => { if (EX) EX.err = e; } });
  EX.venc.configure(plan.vcfg);
  if (plan.acfg) {
    EX.aenc = new AudioEncoder({ output: (c, m) => { try { mux.addAudio(c, m); } catch (e) { EX && (EX.err = e); } }, error: e => { if (EX) EX.err = e; } });
    EX.aenc.configure(plan.acfg); EX.arate = plan.acfg.sampleRate;
  }
  if (plan.amode === 'offline') {
    $('#xlab').textContent = 'Ton wird gemischt …';
    const buf = await mixOffline(48000);
    if (!EX || EX.cancel) return;
    const n = buf.length, step = 4800, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
    for (let off = 0; off < n; off += step) {
      const len = Math.min(step, n - off), data = new Float32Array(len * 2); data.set(L.subarray(off, off + len), 0); data.set(R.subarray(off, off + len), len);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round(off / 48000 * 1e6), data });
      EX.aenc.encode(ad); ad.close();
      if (EX.aenc.encodeQueueSize > 30) await sleep(1);
    }
    await EX.aenc.flush();
  } else if (plan.amode === 'live') setupCapture();
}
function setupCapture() {
  if (capNode) return;
  capNode = ac.createScriptProcessor(4096, 2, 2); const z = ac.createGain(); z.gain.value = 0;
  master.connect(capNode); capNode.connect(z); z.connect(ac.destination);
  capNode.onaudioprocess = e => {
    if (!EX || !EX.cap || !EX.aenc) return;
    const ib = e.inputBuffer, n = ib.length, data = new Float32Array(n * 2);
    data.set(ib.getChannelData(0), 0); data.set(ib.numberOfChannels > 1 ? ib.getChannelData(1) : ib.getChannelData(0), n);
    try { const ad = new AudioData({ format: 'f32-planar', sampleRate: ib.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(EX.asamples / ib.sampleRate * 1e6), data }); EX.aenc.encode(ad); ad.close(); EX.asamples += n; } catch (err) {}
  };
}
const audioCache = new Map();
async function decodeAudio(s, octx) {
  if (s.noAudio) return null; if (audioCache.has(s.id)) return audioCache.get(s.id);
  try { const ab = await s.file.arrayBuffer(); const b = await octx.decodeAudioData(ab); audioCache.set(s.id, b); return b; } catch (e) { s.noAudio = true; return null; }
}
function rampEnv(param, st, len, vol, fi, fo) {
  param.setValueAtTime(fi > 0 ? 0 : vol, st); if (fi > 0) param.linearRampToValueAtTime(vol, st + fi);
  if (fo > 0) { param.setValueAtTime(vol, Math.max(st + (fi || 0), st + len - fo)); param.linearRampToValueAtTime(0, st + len); }
}
async function mixOffline(sr, opt = {}) {
  const oc = new OfflineAudioContext(2, Math.max(1, Math.ceil(D * sr)), sr);
  for (const c of P.clips) {
    const s = SRC[c.src]; if (!s || s.kind !== 'video' || c.vol <= 0) continue;
    const b = await decodeAudio(s, oc); if (!b) continue;
    const n = oc.createBufferSource(); n.buffer = b; n.playbackRate.value = c.speed; const g = oc.createGain();
    rampEnv(g.gain, c._s, c._l, c.vol, c.fi, c.fo); n.connect(g); g.connect(oc.destination); n.start(c._s, c.in); n.stop(c._s + c._l);
  }
  for (const o of P.overlays || []) {
    const s = SRC[o.src]; if (!s || s.kind !== 'video' || !(o.vol > 0)) continue; const b = await decodeAudio(s, oc); if (!b) continue;
    const len = Math.min(o.out - o.in, D - o.start); if (len <= 0) continue;
    const n = oc.createBufferSource(); n.buffer = b; const g = oc.createGain(); rampEnv(g.gain, o.start, len, o.vol, o.fi, o.fo); n.connect(g); g.connect(oc.destination); n.start(o.start, o.in); n.stop(o.start + len);
  }
  for (const m of (opt.music === false ? [] : P.music)) {
    const s = SRC[m.src]; if (!s) continue; const b = await decodeAudio(s, oc); if (!b) continue;
    const len = Math.min(m.out - m.in, D - m.start); if (len <= 0) continue;
    const n = oc.createBufferSource(); n.buffer = b; const g = oc.createGain();
    rampEnv(g.gain, m.start, len, m.vol, m.fi, m.fo); n.connect(g); g.connect(oc.destination); n.start(m.start, m.in); n.stop(m.start + len);
  }
  return oc.startRendering();
}
function exFrames(final) {
  if (!EX || EX.kind !== 'precise' || EX.err) return;
  const target = final ? EX.N : Math.min(EX.N, Math.floor(t * EX.fps + 1e-6) + 1);
  while (EX.next < target) {
    const vf = new VideoFrame(cv, { timestamp: Math.round(EX.next * 1e6 / EX.fps), duration: Math.round(1e6 / EX.fps) });
    EX.venc.encode(vf, { keyFrame: EX.next % (EX.fps * 2) === 0 }); vf.close(); EX.next++;
  }
  if (!final && EX.venc.encodeQueueSize > 6) { EX.hold = true; playing = false; EX.cap = false; syncMedia(); }
}
function exHoldCheck(now) {
  if (EX.cancel) return;
  if (EX.venc.encodeQueueSize <= 1) { EX.hold = false; playing = true; last = now; if (EX.amode === 'live') EX.cap = true; syncMedia(); }
}
function exProgress() {
  const p = D ? clamp(t / D, 0, 1) : 0, el = (performance.now() - EX.t0) / 1000, eta = p > 0.02 ? el / p - el : 0;
  const b = $('#xbar'); if (b) b.style.width = (p * 100).toFixed(1) + '%';
  const l = $('#xlab'); if (l) l.textContent = `${Math.round(p * 100)} % · ${EX.W}×${EX.H} · noch ca. ${fmtShort(eta)}`;
}
async function setupRT(fps) {
  const mime = rtMime(); const vs = cv.captureStream(fps); ensureAC();
  if (!EX.dest && ac) { EX.dest = ac.createMediaStreamDestination(); master.connect(EX.dest); }
  const ms = new MediaStream([...vs.getVideoTracks(), ...(EX.dest ? EX.dest.stream.getAudioTracks() : [])]);
  const rec = new MediaRecorder(ms, { mimeType: mime, videoBitsPerSecond: MBPS[EXo.res] * 1e6 * (fps > 30 ? 1.5 : 1), audioBitsPerSecond: 192000 });
  EX.rec = rec; EX.mime = mime; EX.chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) EX.chunks.push(e.data); };
  rec.onstop = () => doneRT();
}
async function exEnd() {
  if (!EX) return;
  if (EX.kind === 'rt') { setTimeout(() => EX && EX.rec.state !== 'inactive' && EX.rec.stop(), 300); return; }
  const x = EX; x.cap = false; $('#xlab').textContent = 'Datei wird fertiggestellt …';
  try {
    await x.venc.flush(); if (x.aenc && x.amode === 'live') await x.aenc.flush();
    if (x.err) throw x.err;
    const blob = x.mux.finalize('video/mp4'); x.venc.close(); if (x.aenc) x.aenc.close();
    finishExport(blob, 'mp4', x);
  } catch (e) { console.error(e); failExport('Export-Fehler: ' + (e.message || e)); }
}
function doneRT() { const x = EX; if (!x) return; if (x.cancel) return resetExport(); const blob = new Blob(x.chunks, { type: x.mime.split(';')[0] }); finishExport(blob, x.mime.includes('mp4') ? 'mp4' : 'webm', x); }
function resetExport() {
  const x = EX; EX = null; EXR = 1; if (speaker) speaker.gain.value = 1; if (x && x.wl) x.wl.release().catch(() => {});
  if (x) { try { x.venc && x.venc.state !== 'closed' && x.venc.close(); } catch (e) {} try { x.aenc && x.aenc.state !== 'closed' && x.aenc.close(); } catch (e) {} if (x.dest) try { master.disconnect(x.dest); } catch (e) {} }
  setPreviewSize(); texKey = ['', '']; setPlay(false); renderTools();
  const xp = sheet.querySelector('#xp'), xs = sheet.querySelector('#xs'); if (xp) xp.hidden = true; if (xs) xs.hidden = false;
  sheet.querySelectorAll('.chips').forEach(c => c.style.pointerEvents = '');
}
function cancelExport() { if (!EX) return; EX.cancel = true; playing = false; syncMedia(); FOVR = null; if (EX.rec && EX.rec.state !== 'inactive') EX.rec.stop(); else resetExport(); toast('Export abgebrochen'); }
function failExport(msg) { resetExport(); toast(msg, 6000); }
let lastResultURL = null;
function finishExport(blob, ext, x) {
  const secs = ((performance.now() - x.t0) / 1000).toFixed(0);
  resetExport();
  const fn = (P.name || 'Video').replace(/[\\/:*?"<>|]+/g, '').trim() + ' ' + (EXo.res === '1080' ? '1080p' : EXo.res) + (x.fps === 60 ? ' 60fps' : '') + '.' + ext;
  const box = sheet.querySelector('#res'); if (!box) return;
  if (lastResultURL) URL.revokeObjectURL(lastResultURL); lastResultURL = URL.createObjectURL(blob);
  const file = new File([blob], fn, { type: blob.type });
  const canShare = navigator.canShare && (() => { try { return navigator.canShare({ files: [file] }); } catch (e) { return false; } })();
  box.innerHTML = `<p class="note"><b style="color:var(--ok)">Fertig</b> · ${x.W}×${x.H} · ${fmtMB(blob.size)} · in ${secs} s</p>
    <div class="col"><button class="btn red" id="xsave">${svg('exp')} Video speichern</button>${canShare ? `<button class="btn ghost" id="xshare">${svg('share')} ${isIOS ? 'In Fotos sichern / Teilen' : 'Teilen'}</button>` : ''}</div><video controls playsinline src="${lastResultURL}"></video>`;
  box.querySelector('#xsave').onclick = () => saveBlob(blob, fn);
  const sb = box.querySelector('#xshare'); if (sb) sb.onclick = () => navigator.share({ files: [file], title: P.name }).catch(() => {});
}
function exportThumb() {
  const { W, H } = dims(1080); cv.width = W; cv.height = H; texKey = ['', ''];
  const go = () => { draw(); cv.toBlob(b => { setPreviewSize(); dirty = true; if (b) saveBlob(b, (P.name || 'Thumbnail').replace(/[\\/:*?"<>|]+/g, '') + ' Thumbnail.jpg'); }, 'image/jpeg', 0.92); };
  const ai = clipIdx(t), c = P.clips[ai], s = c && SRC[c.src];
  if (s && s.kind === 'video') { const el = srcFrame(s, c, ai); el.addEventListener('seeked', go, { once: true }); el.currentTime = c.in + (t - c._s) * c.speed + 0.0001; } else go();
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); }

/* ================= PROJECTS / HOME ================= */
const MOBILE_HIDE = ['settings'];
const NAV = [['start', 'Start', 'home'], ['projects', 'Projekte', 'folder'], ['social', 'Social & KI', 'spark'], ['kanal', 'Kanal', 'chart'], ['music', 'Musik', 'music'], ['connect', 'Verbinden', 'link'], ['settings', 'Einstellungen', 'gear']];
const FMT = [['16:9', 'YouTube', 'Querformat'], ['9:16', 'Shorts / Reels', 'Hochformat'], ['4:5', 'Instagram', 'Feed 4:5'], ['1:1', 'Quadrat', '1:1']];
let page = 'start';
function renderNav() {
  const h = NAV.map(([k, l, ic]) => `<button class="nav${k === page ? ' on' : ''}" data-go="${k}">${svg(ic)}<span>${l}</span></button>`).join('');
  $('#sideNav').innerHTML = `<div class="brand"><div class="mark"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div><b>SOG<i>.</i>CUT</b></div>${h}<div class="foot mono">v${VERSION}</div>`;
  $('#tabNav').innerHTML = NAV.filter(n => !MOBILE_HIDE.includes(n[0]) || n[0] === page).map(([k, l, ic]) => `<button class="nav${k === page ? ' on' : ''}" data-go="${k}">${svg(ic)}<span>${l.replace(' & KI', '')}</span></button>`).join('');
}
function go(p) { page = p; $$('.page').forEach(s => s.hidden = s.dataset.page !== p); renderNav(); $('.hmain').scrollTop = 0; renderPage(); }
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (!g) return; if (g.dataset.mode && window.SOGAgent) window.SOGAgent.setMode(g.dataset.mode); if (!$('#editor').hidden) closeEditor(); go(g.dataset.go); });
async function renderPage() {
  if (page === 'start' || page === 'projects') {
    const list = (await dbAll('projects')).sort((a, b) => b.updated - a.updated);
    const card = p => `<div class="card"><button class="th" data-open="${esc(p.id)}" style="width:100%;${p.thumb ? `background-image:url(${p.thumb})` : ''}" aria-label="${esc(p.name)} öffnen">${p.thumb ? '' : svg('play')}</button>
      <div class="meta"><div><b>${esc(p.name)}</b><small class="mono">${esc(p.aspect)} · ${fmtShort(p.dur)} · ${new Date(p.updated).toLocaleDateString('de-DE')}</small></div><button class="more" data-pm="${esc(p.id)}" aria-label="Optionen">${svg('dots')}</button></div></div>`;
    const empty = '<div class="empty">Noch keine Projekte. Tipp oben auf „Neues Video“.</div>';
    if (page === 'start') { $('#recent').innerHTML = list.length ? `<div class="grid">${list.slice(0, 6).map(card).join('')}</div>` : empty; renderStrip(list.length); }
    else $('#allp').innerHTML = list.length ? `<div class="grid">${list.map(card).join('')}</div>` : empty;
  }
  if (page === 'music') renderLib();
  if (page === 'connect' && window.SOGSync) window.SOGSync.render();
  if (page === 'social' && window.SOGAgent) window.SOGAgent.render();
  if (page === 'kanal' && window.SOGStats) window.SOGStats.render();
  if (page === 'start') { const sn = $('#snap'); if (sn) sn.innerHTML = window.SOGStats ? window.SOGStats.snapshot() : ''; }
  if (page === 'settings') renderSettings();
}
async function renderStrip(n) {
  let used = ''; try { const e = await navigator.storage.estimate(); used = fmtMB(e.usage || 0) + ' belegt'; } catch (e) {}
  const caps = 'Bereit für Export bis 4K';
  $('#strip').innerHTML = `<span class="pill"><i></i>${caps}</span><span class="pill mono">Export ${RESNAME[SET.res]} · ${SET.fps} fps</span><span class="pill">${n} Projekt${n === 1 ? '' : 'e'}</span>${used ? `<span class="pill">${used}</span>` : ''}`;
}
$('#fmts').innerHTML = FMT.map(([a, n, d]) => { const [w, h] = a.split(':').map(Number), k = 50 / Math.max(w, h) * (w > h ? 1.7 : 1); return `<button class="fmt" data-new="${a}"><div class="fr"><i style="width:${Math.round(w * k)}px;height:${Math.round(h * k)}px"></i></div><div><b>${n}</b><small>${d}</small></div></button>`; }).join('');
document.addEventListener('click', e => {
  const n = e.target.closest('[data-new]'); if (n) createProject(n.dataset.new);
  const o = e.target.closest('[data-open]'); if (o) openProject(o.dataset.open);
  const m = e.target.closest('[data-pm]'); if (m) projectMenu(m.dataset.pm);
});
$('#newMain').onclick = () => createProject(null);
$('#newProj2').onclick = () => createProject(null);
async function createProject(aspect) {
  ensureAC();
  const p = newProject(aspect); await dbPut('projects', p);
  await openProject(p.id, true);
}
async function openProject(id, pick) {
  const p = await dbGet('projects', id); if (!p) return toast('Projekt nicht gefunden');
  busy(true, 'Projekt wird geladen …');
  P = p; P.overlays = P.overlays || []; undoS = []; redoS = []; sel = null; t = 0; pps = 60;
  const ids = new Set([...P.clips.map(c => c.src), ...P.overlays.map(o => o.src), ...P.music.map(m => m.src)]);
  for (const id2 of ids) await ensureSource(id2);
  for (const x of P.texts) loadFont(x.font);
  busy(false);
  P.music.forEach(m => audioInfo(SRC[m.src]));
  $('#home').hidden = true; $('#editor').hidden = false;
  try { history.replaceState(null, '', '#edit-' + id); } catch (e) {}
  setPreviewSize(); refresh(); requestAnimationFrame(_renderTL);
  const missing = [...ids].filter(x => !SRC[x]).length; if (missing) toast(missing + ' Datei(en) fehlen auf diesem Gerät', 4000);
  if (pick) setTimeout(addMedia, 50);
}
function closeEditor() {
  if (EX) return toast('Erst den Export abwarten oder abbrechen');
  setPlay(false); closeSheet(); for (const el of allEls()) el.pause();
  if (P) { P.updated = Date.now(); P.dur = D; dbPut('projects', strip(P)); grabThumb(); }
  P = null; $('#editor').hidden = true; $('#home').hidden = false;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  setTimeout(renderPage, 120);
}
$('#eBack').onclick = closeEditor;
$('#eName').onclick = () => modalInput('Projekt umbenennen', P.name, v => { commit(); P.name = v; refresh(); });

/* ----- modal ----- */
function modal(html, bind) { $('#mbox').innerHTML = html; $('#modal').classList.add('on'); bind && bind($('#mbox')); }
function closeModal() { $('#modal').classList.remove('on'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function modalInput(title, val, fn) {
  modal(`<h3>${title}</h3><input type="text" id="mi" value="${esc(val)}" maxlength="80"><div class="acts"><button class="btn ghost" id="mc">Abbrechen</button><button class="btn red" id="mo">Speichern</button></div>`, b => {
    const i = b.querySelector('#mi'); setTimeout(() => { i.focus(); i.select(); }, 50);
    const ok = () => { const v = i.value.trim(); if (v) fn(v); closeModal(); };
    b.querySelector('#mo').onclick = ok; b.querySelector('#mc').onclick = closeModal; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
  });
}
async function projectMenu(id) {
  const p = await dbGet('projects', id); if (!p) return;
  modal(`<h3>${esc(p.name)}</h3><div class="menu"><button data-a="open">${svg('play')} Öffnen</button><button data-a="ren">${svg('edit')} Umbenennen</button><button data-a="dup">${svg('dup')} Duplizieren</button><button data-a="pkg">${svg('pkg')} Als Paket speichern (für PC/iPad)</button><button data-a="del" class="dng">${svg('del')} Löschen</button></div>`, b => {
    b.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'open') { closeModal(); openProject(id); }
      if (k === 'ren') modalInput('Umbenennen', p.name, async v => { p.name = v; await dbPut('projects', p); renderPage(); });
      if (k === 'dup') { const n = { ...JSON.parse(JSON.stringify(p)), id: uid(), name: p.name + ' (Kopie)', created: Date.now(), updated: Date.now() }; await dbPut('projects', n); closeModal(); renderPage(); toast('Kopie erstellt'); }
      if (k === 'pkg') { closeModal(); exportPackage(p); }
      if (k === 'del') { if (!a._c) { a._c = 1; a.innerHTML = svg('del') + ' Wirklich löschen? Nochmal tippen'; return; } await dbDel('projects', id); await gcMedia(); closeModal(); renderPage(); toast('Projekt gelöscht'); }
    };
  });
}
async function gcMedia() {
  const projects = await dbAll('projects'), used = new Set();
  for (const p of projects) { p.clips.forEach(c => used.add(c.src)); (p.overlays || []).forEach(o => used.add(o.src)); p.music.forEach(m => used.add(m.src)); }
  for (const m of await dbMeta('media')) if (!m.lib && !used.has(m.id)) { await dbDel('media', m.id); await dbDel('thumbs', m.id); const s = SRC[m.id]; if (s) { URL.revokeObjectURL(s.url); delete SRC[m.id]; } }
}

/* ----- package (.sogcut) ----- */
const MAGIC = 'SOGCUT02';
async function exportPackage(p) {
  busy(true, 'Paket wird gebaut …');
  try {
    const ids = [...new Set([...p.clips.map(c => c.src), ...(p.overlays || []).map(o => o.src), ...p.music.map(m => m.src)])], media = [], blobs = [];
    for (const id of ids) { const r = await dbGet('media', id); if (r && r.blob) { media.push({ id: r.id, name: r.name, type: r.type, kind: r.kind, size: r.blob.size, lib: !!r.lib, dur: r.dur || 0 }); blobs.push(r.blob); } }
    const head = new TextEncoder().encode(JSON.stringify({ app: 'sogcut', v: 2, project: p, media }));
    const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length, true);
    const blob = new Blob([MAGIC, len, head, ...blobs], { type: 'application/octet-stream' });
    const fn = p.name.replace(/[\\/:*?"<>|]+/g, '').trim() + '.sogcut';
    busy(false);
    const file = new File([blob], fn, { type: 'application/octet-stream' });
    const canShare = navigator.canShare && (() => { try { return navigator.canShare({ files: [file] }); } catch (e) { return false; } })();
    modal(`<h3>Paket bereit</h3><p class="muted">${esc(fn)} · ${fmtMB(blob.size)} · ${media.length} Datei(en)</p><p class="note">Speicher es in iCloud Drive oder Google Drive und öffne es am anderen Gerät unter Projekte → „Paket öffnen“.</p>
      <div class="acts">${canShare ? '<button class="btn ghost" id="psh">Teilen</button>' : ''}<button class="btn red" id="psv">Speichern</button></div>`, b => {
      b.querySelector('#psv').onclick = () => { saveBlob(blob, fn); closeModal(); };
      const s = b.querySelector('#psh'); if (s) s.onclick = () => navigator.share({ files: [file] }).catch(() => {});
    });
  } catch (e) { busy(false); toast('Paket fehlgeschlagen: ' + e.message); }
}
async function importPackage(file) {
  busy(true, 'Paket wird geöffnet …');
  try {
    const magic = await file.slice(0, 8).text(); if (magic !== MAGIC) throw new Error('Keine SOG-Cut-Paketdatei');
    const len = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0, true);
    const head = JSON.parse(await file.slice(12, 12 + len).text()); let off = 12 + len;
    for (const m of head.media) {
      const part = file.slice(off, off + m.size, m.type); off += m.size;
      if (!(await dbGet('media', m.id))) await dbPut('media', { id: m.id, name: m.name, type: m.type, kind: m.kind, size: m.size, lib: !!m.lib, dur: m.dur, added: Date.now(), blob: new File([part], m.name, { type: m.type }) });
    }
    const p = head.project; if (await dbGet('projects', p.id)) { p.id = uid(); p.name += ' (importiert)'; }
    p.updated = Date.now(); await dbPut('projects', p);
    busy(false); toast('Paket geöffnet'); openProject(p.id);
  } catch (e) { busy(false); toast(e.message || 'Paket konnte nicht geöffnet werden', 5000); }
}
$('#pkgOpen1').onclick = $('#pkgOpen2').onclick = () => $('#fPkg').click();
$('#syncNow').onclick = () => { if (window.SOGSync && window.SOGSync.ready) window.SOGSync.sync(true); else go('connect'); };
$('#fPkg').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importPackage(f); };

/* ----- music library ----- */
let libAudio = null;
async function renderLib() {
  const lib = (await dbMeta('media')).filter(m => m.lib).sort((a, b) => b.added - a.added);
  $('#lib').innerHTML = lib.length ? lib.map(m => `<div class="lrow"><button class="ico" data-lp="${esc(m.id)}" aria-label="Vorhören">${svg('play')}</button><span class="nm">${esc(m.name.replace(/\.\w+$/, ''))}</span><span class="muted mono" style="font-size:12px">${fmtShort(m.dur)}</span><button class="ico" data-ld="${esc(m.id)}" aria-label="Entfernen">${svg('del')}</button></div>`).join('') : '<div class="empty">Noch keine Sounds. Importier MP3, M4A oder WAV – oder den Ton aus einem Video.</div>';
}
$('#lib').addEventListener('click', async e => {
  const p = e.target.closest('[data-lp]'), d = e.target.closest('[data-ld]');
  if (p) { const s = await ensureSource(p.dataset.lp); if (!s) return; if (libAudio && libAudio.dataset.id === s.id && !libAudio.paused) { libAudio.pause(); return; } if (libAudio) libAudio.pause(); libAudio = new Audio(s.url); libAudio.dataset.id = s.id; libAudio.play().catch(() => {}); }
  if (d) { const r = await dbGet('media', d.dataset.ld); if (r) { r.lib = false; await dbPut('media', r); await gcMedia(); renderLib(); } }
});
$('#libAdd').onclick = () => { ensureAC(); $('#fAudio').dataset.mode = 'lib'; $('#fAudio').click(); };

/* ----- settings ----- */
function renderSettings() {
  const setChips = (id, name, opts, cur, fn) => { const el = $(id); el.innerHTML = opts.map(([v, l]) => `<button class="chip${String(v) === String(cur) ? ' on' : ''}" data-${name}="${v}">${l}</button>`).join(''); el.onclick = e => { const b = e.target.closest(`[data-${name}]`); if (!b) return; fn(b.dataset[name]); saveSet(); renderSettings(); }; };
  setChips('#sRes', 'v', Object.keys(RES).map(k => [k, RESNAME[k]]), SET.res, v => SET.res = v);
  setChips('#sFps', 'v', [[30, '30 fps'], [60, '60 fps']], SET.fps, v => SET.fps = +v);
  setChips('#sEng', 'v', [['auto', 'Automatisch'], ['realtime', 'Echtzeit']], SET.engine, v => SET.engine = v);
  setChips('#sPrev', 'v', [['std', 'Schnell (720p)'], ['hd', 'HD (1080p)']], SET.prev, v => SET.prev = v);
  $('#engInfo').textContent = window.VideoEncoder ? 'Automatisch nutzt die präzise Engine (H.264 über WebCodecs, konstante Bildrate, hohe Bitrate) und fällt nur zurück, wenn dein Browser sie nicht kann.' : 'Dein Browser hat kein WebCodecs – Export läuft über die Echtzeit-Engine. Für 4K am besten Chrome oder Edge am PC.';
  (async () => { try { const e = await navigator.storage.estimate(); const pers = navigator.storage.persisted ? await navigator.storage.persisted() : false; $('#stor').textContent = `${fmtMB(e.usage || 0)} von ${fmtMB(e.quota || 0)} belegt${pers ? ' · gesichert' : ''}.`; } catch (err) { $('#stor').textContent = 'Speicherinfo nicht verfügbar.'; } })();
  $('#ver').textContent = 'SOG Cut v' + VERSION + (window.VideoEncoder ? ' · WebCodecs' : '') + (gl ? ' · WebGL' : '');
}
$('#persist').onclick = async () => { try { const ok = await navigator.storage.persist(); toast(ok ? 'Speicher gesichert – der Browser löscht nichts automatisch' : 'Browser hat abgelehnt. Als App installieren hilft.'); renderSettings(); } catch (e) { toast('Nicht unterstützt'); } };
$('#wipe').onclick = async function () {
  if (!this._c) { this._c = 1; this.textContent = 'Wirklich alles? Nochmal tippen'; this.classList.add('red'); return; }
  for (const s of ['projects', 'media', 'thumbs', 'kv']) for (const r of await dbMeta(s)) await dbDel(s, r.id);
  for (const id in SRC) { URL.revokeObjectURL(SRC[id].url); delete SRC[id]; }
  this._c = 0; this.textContent = 'Alles löschen'; this.classList.remove('red'); toast('Alles gelöscht'); renderSettings();
};

/* ================= INPUTS ================= */
$('#fMedia').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = ''; const mode = e.target.dataset.mode; e.target.dataset.mode = ''; if (!fs.length || !P) return;
  if (mode === 'overlay' || mode === 'replace') {
    busy(true, 'Lädt …'); const added = await importFiles(fs.slice(0, mode === 'replace' ? 1 : 6)); busy(false); if (!added.length) return;
    if (mode === 'replace') return doReplace(added[0]);
    commit(); let first = null; for (const s2 of added) { if (s2.kind === 'audio') continue; const o = newOverlay(s2); if (s2.kind !== 'image' && P.aspect === '9:16') { o.s = .5; } P.overlays.push(o); first = first || o; }
    if (first) { sel = { k: 'overlays', id: first.id }; t = first.start + 0.01; } refresh(); toast('Overlay eingefügt – in der Vorschau verschieben, skalieren, drehen'); return;
  }
  busy(true, fs.length + ' Datei' + (fs.length > 1 ? 'en werden' : ' wird') + ' geladen …');
  const added = await importFiles(fs); busy(false); if (!added.length) return;
  addToProject(added);
};
function addToProject(added) {
  commit(); const wasEmpty = !P.clips.length; const ai = clipIdx(t);
  let at = wasEmpty ? 0 : (ai >= 0 ? ai + 1 : P.clips.length);
  const music = [];
  const insAt = wasEmpty ? 0 : (P.clips[at - 1] ? P.clips[at - 1]._s + P.clips[at - 1]._l : 0); let insLen = 0;
  for (const s of added) { if (s.kind === 'audio') { music.push(s); continue; } const c = newClip(s); insLen += (c.out - c.in); P.clips.splice(at++, 0, c); }
  if (!wasEmpty) rippleAfter(insAt, insLen);
  if (wasEmpty && P.autoAspect) { const s = added.find(a => a.kind !== 'audio'); if (s) { P.aspect = s.w >= s.h ? '16:9' : '9:16'; P.autoAspect = false; } }
  setPreviewSize(); refresh(); if (music.length) addMusic(music);
}
$('#fAudio').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return;
  const mode = e.target.dataset.mode || 'lib';
  busy(true, 'Audio wird geladen …'); const add = await importFiles(fs, { lib: true, audioOnly: true }); busy(false);
  if (mode === 'project' && P) addMusic(add.filter(s => s.dur)); else { renderLib(); toast(add.length + ' Sound(s) in der Bibliothek'); }
};
$('#eAdd').onclick = addMedia;
const mon = $('#mon');
['dragenter', 'dragover'].forEach(ev => mon.addEventListener(ev, e => { if (EX || !P) return; e.preventDefault(); $('#drop').classList.add('on'); }));
['dragleave', 'drop'].forEach(ev => mon.addEventListener(ev, e => { $('#drop').classList.remove('on'); }));
mon.addEventListener('drop', async e => {
  e.preventDefault(); if (EX || !P) return; const fs = [...(e.dataTransfer.files || [])]; if (!fs.length) return;
  busy(true, 'Dateien werden geladen …'); const added = await importFiles(fs); busy(false); if (added.length) addToProject(added);
});

/* ================= BUTTONS & KEYS ================= */
$('#bPlay').onclick = () => { if (EX) return; unlockAll(); setPlay(!playing); };
$('#bStart').onclick = () => { setPlay(false); t = 0; dirty = true; };
$('#bEnd').onclick = () => { setPlay(false); t = Math.max(0, D - 0.02); dirty = true; };
$('#bPrevF').onclick = () => { setPlay(false); t = Math.max(0, t - 1 / 30); dirty = true; };
$('#bNextF').onclick = () => { setPlay(false); t = Math.min(Math.max(0, D - 0.001), t + 1 / 30); dirty = true; };
$('#bKey').onclick = () => toggleKF(false);
$('#bZi').onclick = () => zoom(1.5); $('#bZo').onclick = () => zoom(1 / 1.5);
$('#bUndo').onclick = () => { if (!undoS.length || EX) return; redoS.push(snap()); restore(undoS.pop()); setPreviewSize(); refresh(); closeSheet(); };
$('#bRedo').onclick = () => { if (!redoS.length || EX) return; undoS.push(snap()); restore(redoS.pop()); setPreviewSize(); refresh(); closeSheet(); };
$('#bExp').onclick = () => { if (!EX) openExport(); };
window.addEventListener('keydown', e => {
  if (!P || $('#editor').hidden || e.target.matches('input,textarea,select') || $('#modal').classList.contains('on')) return;
  const k = e.key;
  if (e.code === 'Space') { e.preventDefault(); $('#bPlay').click(); }
  else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? '#bRedo' : '#bUndo').click(); }
  else if (EX) return;
  else if (k === 's' || k === 'S') { if (find()) split(); else { const i = clipIdx(t); if (i >= 0) { sel = { k: 'clips', id: P.clips[i].id }; split(); } } }
  else if (k === 'Delete' || k === 'Backspace') { if (find()) { e.preventDefault(); del(); } }
  else if (k === 'ArrowLeft') { e.preventDefault(); $('#bPrevF').click(); }
  else if (k === 'ArrowRight') { e.preventDefault(); $('#bNextF').click(); }
  else if (k === '+' || k === '=') zoom(1.5); else if (k === '-') zoom(1 / 1.5);
  else if (k === 't' || k === 'T') addText();
  else if (k === 'k' || k === 'K') toggleKF(false);
  else if (k === 'Escape') desel();
});
window.addEventListener('resize', () => { if (P) renderTL(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && EX) toast('Export braucht den Bildschirm – bitte SOG Cut offen lassen', 5000); if (document.hidden && P) saveSoon(); });
window.addEventListener('pagehide', () => { if (P) dbPut('projects', strip(P)); });

/* ================= PWA ================= */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('#instBtn').hidden = false; });
$('#instBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; $('#instBtn').hidden = true; };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ================= API for agent.js ================= */
window.SOG = { get gl() { return gl; }, $, esc, uid, clamp, fmt, fmtShort, fmtMB, sleep, isIOS, toast, busy, svg, I, SRC, dbPut, dbGet, dbDel, dbAll, dbMeta, importFiles, ensureSource, makeSource,
  newProject, newClip, openProject, ensureAC, audioInfo, saveBlob, modal, closeModal, go, renderPage, get P() { return P; } };

/* ================= BOOT ================= */
(async () => {
  initGL(); renderNav();
  await openDB();
  if (!db) toast('Speicher nicht verfügbar – Projekte werden nicht gesichert (privates Fenster?)', 6000);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
  ['inter', 'anton', 'bebas'].forEach(loadFont);
  const m = location.hash.match(/^#edit-(.+)$/);
  if (m && await dbGet('projects', m[1])) openProject(m[1]); else go('start');
  requestAnimationFrame(tick);
})();
})();
