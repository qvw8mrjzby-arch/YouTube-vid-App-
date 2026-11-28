/* SOG Cut – Kanal-Statistik: YouTube Data API + YouTube Analytics API (mit Google-Login) oder öffentlich per API-Schlüssel. */
(() => {
'use strict';
const S = window.SOG; if (!S) return;
const { $, esc, toast, fmtShort, svg } = S;
const KEY = 'sogcut.stats';
let D = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
let sortBy = 'date', sortDir = -1, loading = false;
const nf = n => (n == null || isNaN(n)) ? '–' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mio.' : n >= 1e4 ? Math.round(n / 1e3) + ' Tsd.' : Math.round(n).toLocaleString('de-DE');
const pct = n => n == null ? '–' : n.toFixed(0) + ' %';
const median = a => { const b = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); if (!b.length) return 0; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const isoDur = d => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '') || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const AI = () => window.SOGAgent && window.SOGAgent.ai;

async function gget(url, auth) {
  const opt = {}; let u = url;
  if (auth) opt.headers = { Authorization: 'Bearer ' + auth };
  else { const k = AI() && (AI().CFG.ytKey || AI().CFG.gKey); if (!k) throw new Error('Kein Google-Schlüssel – in Social & KI eintragen oder mit Google anmelden'); u += (u.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(k); }
  const r = await fetch(u, opt); const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = j.error && j.error.message || r.statusText; if (/has not been used|disabled/i.test(m)) throw new Error('API im Google-Projekt noch nicht aktiviert: ' + m.split('.')[0]); throw new Error(m); }
  return j;
}
async function load(mode) {
  if (loading) return; loading = true; render();
  try {
    let tok = null;
    if (mode === 'oauth') tok = await window.SOGGoogle.getToken(['yt'], true);
    const Y = 'https://www.googleapis.com/youtube/v3/';
    let ch;
    if (tok) ch = await gget(Y + 'channels?part=snippet,statistics,contentDetails&mine=true', tok);
    else { let h = ($('#stH') && $('#stH').value.trim()) || (D && D.handle) || ''; const m = h.match(/@[\w.\-]+/); h = m ? m[0] : (h ? '@' + h.replace(/^@/, '') : ''); if (!h) throw new Error('Kanal-Handle eintragen, z. B. @deinkanal'); ch = await gget(Y + 'channels?part=snippet,statistics,contentDetails&forHandle=' + encodeURIComponent(h)); if (D) D.handle = h; else D = { handle: h }; }
    const c = ch.items && ch.items[0]; if (!c) throw new Error('Kanal nicht gefunden');
    const up = c.contentDetails.relatedPlaylists.uploads; let ids = [], page = '';
    for (let i = 0; i < 2; i++) { const pl = await gget(Y + `playlistItems?part=contentDetails&maxResults=50&playlistId=${up}${page ? '&pageToken=' + page : ''}`, tok); ids.push(...pl.items.map(x => x.contentDetails.videoId)); page = pl.nextPageToken; if (!page) break; }
    const vids = [];
    for (let i = 0; i < ids.length; i += 50) { const vs = await gget(Y + 'videos?part=snippet,statistics,contentDetails&id=' + ids.slice(i, i + 50).join(','), tok); vids.push(...vs.items); }
    const list = vids.map(v => { const dur = isoDur(v.contentDetails.duration); return { id: v.id, title: v.snippet.title, date: v.snippet.publishedAt, views: +v.statistics.viewCount || 0, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0, dur, short: dur <= 180, thumb: (v.snippet.thumbnails.medium || v.snippet.thumbnails.default || {}).url || '' }; });
    let days = null;
    if (tok) {
      const today = new Date().toISOString().slice(0, 10), A = 'https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE';
      for (let i = 0; i < list.length; i += 10) {
        const part = list.slice(i, i + 10);
        try {
          const r = await gget(`${A}&startDate=2005-01-01&endDate=${today}&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained&dimensions=video&filters=video==${part.map(v => v.id).join(',')}&sort=-views&maxResults=10`, tok);
          for (const row of r.rows || []) { const v = list.find(x => x.id === row[0]); if (v) Object.assign(v, { minutes: row[2], avd: row[3], ret: row[4], subs: row[5] }); }
        } catch (e) { console.warn(e); }
      }
      try {
        const from = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10);
        const r = await gget(`${A}&startDate=${from}&endDate=${today}&metrics=views,estimatedMinutesWatched,subscribersGained&dimensions=day&sort=day`, tok);
        days = (r.rows || []).map(x => ({ d: x[0], views: x[1], min: x[2], subs: x[3] }));
      } catch (e) { console.warn(e); }
    }
    D = { ...(D || {}), mode: tok ? 'oauth' : 'public', fetched: Date.now(), channel: { id: c.id, title: c.snippet.title, thumb: (c.snippet.thumbnails.default || {}).url || '', subs: +c.statistics.subscriberCount || 0, views: +c.statistics.viewCount || 0, videos: +c.statistics.videoCount || 0 }, list, days, coach: D && D.channel && D.channel.id === c.id ? D.coach : '' };
    score(); save(); toast(`${list.length} Videos von ${c.snippet.title} geladen`);
  } catch (e) { toast(e.message, 6000); }
  loading = false; render();
}
function score() {
  const L = D.list, now = Date.now();
  const med = { s: median(L.filter(v => v.short).map(v => v.views)) || 1, l: median(L.filter(v => !v.short).map(v => v.views)) || 1 };
  const medRet = { s: median(L.filter(v => v.short).map(v => v.ret)), l: median(L.filter(v => !v.short).map(v => v.ret)) };
  for (const v of L) {
    const k = v.short ? 's' : 'l', age = (now - new Date(v.date)) / 864e5;
    v.rel = v.views / med[k]; v.young = age < 3; v.likeRate = v.views ? v.likes / v.views * 100 : 0;
    v.score = Math.log2(Math.max(0.05, v.rel)) + (v.ret != null && medRet[k] ? Math.max(-1.2, Math.min(1.2, (v.ret - medRet[k]) / 15)) : 0) + Math.max(-0.6, Math.min(0.6, (v.likeRate - 3) / 6));
  }
  D.med = med; D.medRet = medRet;
}
function why(v, good) {
  const parts = [];
  if (v.rel >= 1.5 || v.rel <= 0.6) parts.push(`${v.rel >= 1 ? v.rel.toFixed(1).replace('.', ',') + '× über' : Math.round((1 - v.rel) * 100) + ' % unter'} deinem Median (${v.short ? 'Shorts' : 'Videos'})`);
  if (v.ret != null && D.medRet[v.short ? 's' : 'l']) { const d = v.ret - D.medRet[v.short ? 's' : 'l']; if (Math.abs(d) >= 5) parts.push(`Bindung ${pct(v.ret)} (${d > 0 ? '+' : ''}${d.toFixed(0)} Punkte)`); }
  if (v.subs) parts.push(`+${v.subs} Abos`);
  if (!parts.length) parts.push(good ? 'solide über dem Schnitt' : 'knapp unter dem Schnitt');
  return parts.join(' · ');
}
function weekdayStats() {
  const W = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], b = W.map(() => []);
  for (const v of D.list) if (!v.young) b[new Date(v.date).getDay()].push(v.rel);
  return W.map((n, i) => ({ n, c: b[i].length, m: b[i].length ? median(b[i]) : null }));
}
function summary() { // für den SOG Agent
  if (!D || !D.list) return '';
  const L = D.list.filter(v => !v.young), best = L.slice().sort((a, b) => b.score - a.score).slice(0, 5), worst = L.slice().sort((a, b) => a.score - b.score).slice(0, 3);
  return [`Kanal ${D.channel.title}, ${D.channel.subs} Abos.`, 'Beste Videos: ' + best.map(v => `"${v.title}" (${v.views} Aufrufe${v.ret != null ? ', Bindung ' + v.ret.toFixed(0) + '%' : ''})`).join('; '),
    'Schwächste: ' + worst.map(v => `"${v.title}"`).join('; '), D.coach ? 'Coach-Analyse:\n' + D.coach : ''].filter(Boolean).join('\n');
}
async function coach() {
  const ai = AI(); if (!ai || !ai.aiOn()) return toast('Erst Gemini oder Claude in Social & KI verbinden');
  const btn = $('#stCoach'); if (btn) { btn.disabled = true; btn.textContent = 'KI analysiert …'; }
  try {
    const L = D.list.filter(v => !v.young);
    const rows = L.slice(0, 60).map(v => `${v.date.slice(0, 10)} | ${v.short ? 'Short' : 'Video ' + fmtShort(v.dur)} | ${v.views} Aufrufe (${v.rel.toFixed(2)}× Median) | Likes ${v.likes} | Kommentare ${v.comments}${v.ret != null ? ` | Bindung ${v.ret.toFixed(0)}% | Ø ${Math.round(v.avd)}s | +${v.subs} Abos` : ''} | ${v.title}`).join('\n');
    const txt = await ai.askText(`Du bist ein ehrlicher YouTube-Coach. Kanal "${D.channel.title}" (${D.channel.subs} Abos). Daten der letzten Uploads (neueste zuerst):\n${rows}\n\nAnalysiere nur aus diesen Daten, erfinde nichts. Antworte auf Deutsch in genau diesen Abschnitten mit kurzen Stichpunkten:\nWAS FUNKTIONIERT: (3 Punkte, mit Beispiel-Titeln)\nWAS NICHT FUNKTIONIERT: (3 Punkte, mit Beispiel-Titeln)\nNÄCHSTE 3 VIDEOS: (konkrete Ideen mit Titelvorschlag)\nFÜR SHORTS SCHNEIDEN: (welche Art Momente aus langen Videos als Short am besten laufen dürften)\nTITEL & THUMBNAIL: (2 Punkte)`);
    D.coach = txt.trim(); save(); render();
  } catch (e) { toast(e.message, 5000); if (btn) { btn.disabled = false; btn.textContent = 'KI-Coach starten'; } }
}
function chart(list) {
  const L = list.slice().sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-40); if (!L.length) return '';
  const W = 1000, H = 220, mx = Math.max(...L.map(v => v.views)) || 1, bw = W / L.length;
  return `<svg viewBox="0 0 ${W} ${H + 24}" class="stc" preserveAspectRatio="none" role="img" aria-label="Aufrufe pro Upload">
    ${[0.25, 0.5, 0.75, 1].map(f => `<line x1="0" x2="${W}" y1="${H - H * f}" y2="${H - H * f}" stroke="#ffffff10"/>`).join('')}
    ${L.map((v, i) => { const h = Math.max(2, Math.sqrt(v.views / mx) * H); return `<a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener"><rect x="${i * bw + bw * .15}" y="${H - h}" width="${bw * .7}" height="${h}" rx="3" fill="${v.short ? 'var(--acc)' : '#e9e9ee'}" opacity="${v.young ? .45 : .95}"><title>${esc(v.title)} – ${nf(v.views)} Aufrufe</title></rect></a>`; }).join('')}
    <text x="0" y="${H + 18}" fill="#8d8d99" font-size="13">${new Date(L[0].date).toLocaleDateString('de-DE')}</text><text x="${W}" y="${H + 18}" fill="#8d8d99" font-size="13" text-anchor="end">${new Date(L[L.length - 1].date).toLocaleDateString('de-DE')}</text></svg>
    <div class="leg"><span><i style="background:var(--acc)"></i>Shorts</span><span><i style="background:#e9e9ee"></i>Videos</span><span class="muted">Höhe = Aufrufe (Wurzel-Skala), blass = jünger als 3 Tage</span></div>`;
}
function row(v, i, good) {
  return `<a class="vr" href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener"><b class="rk ${good ? 'g' : 'b'}">${i + 1}</b><img src="${esc(v.thumb)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span><b>${esc(v.title)}</b><small>${nf(v.views)} Aufrufe · ${v.short ? 'Short' : fmtShort(v.dur)} · ${new Date(v.date).toLocaleDateString('de-DE')}</small><small class="${good ? 'ok' : 'bad'}">${esc(why(v, good))}</small></span></a>`;
}
function render() {
  const root = $('#stats'); if (!root) return;
  const hasKey = AI() && (AI().CFG.gKey || AI().CFG.ytKey), hasClient = window.SOGGoogle && window.SOGGoogle.clientId;
  if (!D || !D.list) {
    root.innerHTML = `<div class="ph"><div><h1>Kanal</h1><p>Wie laufen deine Videos? Beste und schwächste Uploads, Zuschauerbindung, Abos pro Video und ein KI-Coach, der dir sagt, was du als Nächstes machen solltest.</p></div></div>
      <div class="cols"><div class="panel"><h3>${svg('play')} Mit YouTube anmelden <span class="tag">empfohlen</span></h3><p>Echte Analytics: Zuschauerbindung, Ø Wiedergabedauer, gewonnene Abos pro Video, letzte 28 Tage.</p>
        <button class="btn red" id="stO" ${hasClient ? '' : 'disabled'}>${loading ? 'Lädt …' : 'Mit Google anmelden'}</button>${hasClient ? '' : '<p class="note">Braucht die Google-Client-ID (einmalig unter Verbinden → Google Drive Sync einrichten). Dort auch „YouTube Data API v3“ und „YouTube Analytics API“ aktivieren.</p>'}</div>
      <div class="panel"><h3>Öffentliche Daten</h3><p>Ohne Login nur Aufrufe, Likes und Kommentare – über deinen Google-Schlüssel.</p><input type="text" id="stH" placeholder="@deinkanal" value="${esc(D && D.handle || '')}"><button class="btn ghost" id="stP" style="margin-top:8px" ${hasKey ? '' : 'disabled'}>${loading ? 'Lädt …' : 'Kanal laden'}</button>${hasKey ? '' : '<p class="note">Erst in Social & KI den Google-Schlüssel eintragen.</p>'}</div></div>`;
  } else {
    const L = D.list, rated = L.filter(v => !v.young), best = rated.slice().sort((a, b) => b.score - a.score).slice(0, 5), worst = rated.slice().sort((a, b) => a.score - b.score).slice(0, 5);
    const d28 = D.days ? D.days.reduce((a, x) => ({ v: a.v + x.views, s: a.s + x.subs, m: a.m + x.min }), { v: 0, s: 0, m: 0 }) : null;
    const wd = weekdayStats(), bestWd = wd.filter(x => x.c >= 2 && x.m != null).sort((a, b) => b.m - a.m)[0];
    const shortsMed = D.med.s, longMed = D.med.l;
    const sorted = L.slice().sort((a, b) => { const k = sortBy; const va = k === 'date' ? new Date(a.date) : a[k], vb = k === 'date' ? new Date(b.date) : b[k]; return ((va ?? -1) > (vb ?? -1) ? 1 : -1) * sortDir; });
    root.innerHTML = `<div class="ph"><div style="display:flex;align-items:center;gap:14px">${D.channel.thumb ? `<img src="${esc(D.channel.thumb)}" alt="" class="chav">` : ''}<div><h1>${esc(D.channel.title)}</h1><p class="mono">${nf(D.channel.subs)} Abos · ${nf(D.channel.views)} Aufrufe gesamt · ${D.channel.videos} Videos · Stand ${new Date(D.fetched).toLocaleString('de-DE')}</p></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="stR">${loading ? 'Lädt …' : 'Aktualisieren'}</button><button class="btn red" id="stCoach">${svg('spark')} KI-Coach starten</button></div></div>
      <div class="kpis">
        <div class="kpi"><small>Aufrufe 28 Tage</small><b>${d28 ? nf(d28.v) : '–'}</b><span>${d28 ? '+' + nf(d28.s) + ' Abos · ' + nf(d28.m / 60) + ' Std. Watchtime' : 'nur mit YouTube-Login'}</span></div>
        <div class="kpi"><small>Median Shorts</small><b>${nf(shortsMed)}</b><span>${L.filter(v => v.short).length} Shorts geprüft${D.medRet.s ? ' · Bindung ' + pct(D.medRet.s) : ''}</span></div>
        <div class="kpi"><small>Median Videos</small><b>${nf(longMed)}</b><span>${L.filter(v => !v.short).length} Videos geprüft${D.medRet.l ? ' · Bindung ' + pct(D.medRet.l) : ''}</span></div>
        <div class="kpi"><small>Bester Upload-Tag</small><b>${bestWd ? bestWd.n : '–'}</b><span>${bestWd ? bestWd.m.toFixed(1).replace('.', ',') + '× Median bei ' + bestWd.c + ' Uploads' : 'zu wenige Daten'}</span></div>
      </div>
      <div class="panel">${chart(L)}</div>
      ${D.coach ? `<div class="panel coach"><h3>${svg('spark')} KI-Coach</h3><div class="ct">${esc(D.coach).replace(/^(WAS FUNKTIONIERT|WAS NICHT FUNKTIONIERT|NÄCHSTE 3 VIDEOS|FÜR SHORTS SCHNEIDEN|TITEL &amp; THUMBNAIL):?\n?/gm, '<h4>$1</h4>')}</div><p class="note">Der SOG Agent nutzt diese Analyse automatisch bei der Clip-Auswahl.</p></div>` : ''}
      <div class="cols"><div class="panel"><h3 class="ok">▲ Deine besten Uploads</h3>${best.map((v, i) => row(v, i, true)).join('')}</div><div class="panel"><h3 class="bad">▼ Schwächste Uploads</h3>${worst.map((v, i) => row(v, i, false)).join('')}</div></div>
      <div class="panel"><h3>Alle Uploads</h3><div class="scroll"><table class="vt"><thead><tr>${[['title', 'Video'], ['date', 'Datum'], ['views', 'Aufrufe'], ['rel', '× Median'], ['ret', 'Bindung'], ['avd', 'Ø Dauer'], ['likeRate', 'Like-Rate'], ['subs', 'Abos+']].map(([k, l]) => `<th data-s="${k}" class="${sortBy === k ? 'on' : ''}">${l}${sortBy === k ? (sortDir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
      <tbody>${sorted.map(v => `<tr><td><a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">${esc(v.title)}</a> <span class="pilltag">${v.short ? 'Short' : fmtShort(v.dur)}</span></td><td>${new Date(v.date).toLocaleDateString('de-DE')}</td><td>${nf(v.views)}</td><td class="${v.rel >= 1.3 ? 'ok' : v.rel <= 0.7 ? 'bad' : ''}">${v.rel.toFixed(2).replace('.', ',')}</td><td>${pct(v.ret)}</td><td>${v.avd != null ? fmtShort(v.avd) : '–'}</td><td>${v.likeRate.toFixed(1).replace('.', ',')} %</td><td>${v.subs != null ? '+' + v.subs : '–'}</td></tr>`).join('')}</tbody></table></div>
      ${D.mode === 'public' ? '<p class="note">Bindung, Ø Dauer und Abos+ gibt es nur mit YouTube-Login.</p>' : ''}<button class="btn sm ghost" id="stX" style="margin-top:10px">Kanal trennen</button></div>`;
  }
  const b = (id, fn) => { const e = root.querySelector(id); if (e) e.onclick = fn; };
  b('#stO', () => load('oauth')); b('#stP', () => load('public')); b('#stR', () => load(D && D.mode === 'oauth' ? 'oauth' : 'public')); b('#stCoach', coach);
  b('#stX', () => { D = null; localStorage.removeItem(KEY); render(); });
  root.querySelectorAll('th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; if (sortBy === k) sortDir *= -1; else { sortBy = k; sortDir = -1; } render(); });
}
function snapshot() { // kleines Widget für die Startseite
  if (!D || !D.list) return '';
  const last = D.list.slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  return `<button class="snap" data-go="kanal"><img src="${esc(D.channel.thumb || '')}" alt=""><span><small>Dein Kanal</small><b>${esc(D.channel.title)} · ${nf(D.channel.subs)} Abos</b><small>Letzter Upload: ${esc(last ? last.title : '–')} · ${last ? nf(last.views) + ' Aufrufe (' + last.rel.toFixed(1).replace('.', ',') + '× Median)' : ''}</small></span>${svg('right')}</button>`;
}
window.SOGStats = { render, summary, snapshot };
})();
