/* SOG Cut – MP4/MOV-Leser + Bild-Dekoder (WebCodecs) für Turbo-Export, schnelle Vorschaubilder und KI-Scan.
   Liest die Sample-Tabellen direkt aus der Datei (H.264/HEVC), dekodiert mit der Hardware des Geräts. */
(function (root) {
  'use strict';
  const td = new TextDecoder('latin1');
  const typeAt = (dv, o) => td.decode(new Uint8Array(dv.buffer, dv.byteOffset + o, 4));
  function* boxes(dv, start, end) {
    let o = start;
    while (o + 8 <= end) {
      let size = dv.getUint32(o), hs = 8; const type = typeAt(dv, o + 4);
      if (size === 1) { size = Number(dv.getBigUint64(o + 8)); hs = 16; } else if (size === 0) size = end - o;
      if (size < hs || o + size > end) return;
      yield { type, start: o + hs, end: o + size }; o += size;
    }
  }
  const child = (dv, b, t) => { for (const c of boxes(dv, b.start, b.end)) if (c.type === t) return c; return null; };
  const path = (dv, b, ...ts) => { let c = b; for (const t of ts) { c = c && child(dv, c, t); } return c; };
  const hex2 = n => n.toString(16).padStart(2, '0');
  function hevcCodec(cfg, type) {
    const b1 = cfg[1], space = ['', 'A', 'B', 'C'][b1 >> 6], tier = (b1 >> 5) & 1, prof = b1 & 31;
    let comp = ((cfg[2] << 24) | (cfg[3] << 16) | (cfg[4] << 8) | cfg[5]) >>> 0, rev = 0; for (let i = 0; i < 32; i++) { rev = (rev << 1) | (comp & 1); comp >>>= 1; } rev >>>= 0;
    const cons = Array.from(cfg.slice(6, 12)); while (cons.length && cons[cons.length - 1] === 0) cons.pop();
    return `${type}.${space}${prof}.${rev.toString(16)}.${tier ? 'H' : 'L'}${cfg[12]}${cons.length ? '.' + cons.map(x => x.toString(16)).join('.') : ''}`;
  }
  async function readMoov(file) {
    let off = 0; const size = file.size;
    for (let guard = 0; off < size && guard < 10000; guard++) {
      const h = new DataView(await file.slice(off, off + 16).arrayBuffer()); if (h.byteLength < 8) break;
      let bs = h.getUint32(0); const type = typeAt(h, 4);
      if (bs === 1) bs = Number(h.getBigUint64(8)); else if (bs === 0) bs = size - off;
      if (bs < 8) break;
      if (type === 'moov') return new DataView(await file.slice(off, off + bs).arrayBuffer());
      if (type === 'moof') throw new Error('Fragmentierte MP4 nicht unterstützt');
      off += bs;
    }
    throw new Error('Keine moov-Box gefunden');
  }
  async function parse(file) {
    const dv = await readMoov(file), moov = { start: 8, end: dv.byteLength };
    for (const trak of boxes(dv, moov.start, moov.end)) {
      if (trak.type !== 'trak') continue;
      const tr = trak, mdia = child(dv, tr, 'mdia'), hdlr = mdia && child(dv, mdia, 'hdlr');
      if (!hdlr || typeAt(dv, hdlr.start + 8) !== 'vide') continue;
      const mdhd = child(dv, mdia, 'mdhd'), v = dv.getUint8(mdhd.start), ts = v === 1 ? dv.getUint32(mdhd.start + 20) : dv.getUint32(mdhd.start + 12);
      const tkhd = child(dv, tr, 'tkhd'), tv = dv.getUint8(tkhd.start), mo = tkhd.start + (tv === 1 ? 52 : 40);
      const a = dv.getInt32(mo) / 65536, b = dv.getInt32(mo + 4) / 65536;
      const rot = ((Math.round(Math.atan2(b, a) * 180 / Math.PI) % 360) + 360) % 360;
      let mediaTime = 0; const elst = path(dv, tr, 'edts', 'elst');
      if (elst) { const ev = dv.getUint8(elst.start), n = dv.getUint32(elst.start + 4); let p = elst.start + 8;
        for (let i = 0; i < n; i++) { const mt = ev === 1 ? Number(dv.getBigInt64(p + 8)) : dv.getInt32(p + 4); p += ev === 1 ? 20 : 12; if (mt >= 0) { mediaTime = mt; break; } } }
      const stbl = path(dv, mdia, 'minf', 'stbl'), stsd = child(dv, stbl, 'stsd');
      const ent = boxes(dv, stsd.start + 8, stsd.end).next().value; const fmt = ent.type;
      const width = dv.getUint16(ent.start + 24), height = dv.getUint16(ent.start + 26);
      let codec, desc = null;
      for (const c of boxes(dv, ent.start + 78, ent.end)) {
        if (c.type === 'avcC') { desc = new Uint8Array(dv.buffer.slice(c.start, c.end)); codec = `avc1.${hex2(desc[1])}${hex2(desc[2])}${hex2(desc[3])}`; }
        if (c.type === 'hvcC') { desc = new Uint8Array(dv.buffer.slice(c.start, c.end)); codec = hevcCodec(desc, fmt === 'hev1' ? 'hev1' : 'hvc1'); }
      }
      if (!codec) throw new Error('Video-Codec ' + fmt + ' nicht unterstützt');
      // Sample-Tabellen
      const u32 = (bx, i) => dv.getUint32(bx.start + i);
      const stsz = child(dv, stbl, 'stsz'), cnt = u32(stsz, 8), fixed = u32(stsz, 4), sizes = new Uint32Array(cnt);
      for (let i = 0; i < cnt; i++) sizes[i] = fixed || u32(stsz, 12 + i * 4);
      const stco = child(dv, stbl, 'stco'), co64 = child(dv, stbl, 'co64'), chunks = [];
      if (stco) { const n = u32(stco, 4); for (let i = 0; i < n; i++) chunks.push(u32(stco, 8 + i * 4)); }
      else { const n = u32(co64, 4); for (let i = 0; i < n; i++) chunks.push(Number(dv.getBigUint64(co64.start + 8 + i * 8))); }
      const stsc = child(dv, stbl, 'stsc'), sn = u32(stsc, 4), sc = [];
      for (let i = 0; i < sn; i++) sc.push([u32(stsc, 8 + i * 12), u32(stsc, 12 + i * 12)]);
      const offs = new Float64Array(cnt); let si = 0;
      for (let ci = 0; ci < chunks.length && si < cnt; ci++) {
        let per = sc[0][1]; for (const [first, n] of sc) if (ci + 1 >= first) per = n; else break;
        let o = chunks[ci]; for (let k = 0; k < per && si < cnt; k++) { offs[si] = o; o += sizes[si]; si++; }
      }
      const stts = child(dv, stbl, 'stts'), dts = new Float64Array(cnt); { const n = u32(stts, 4); let s2 = 0, d = 0; for (let i = 0; i < n; i++) { const c2 = u32(stts, 8 + i * 8), dl = u32(stts, 12 + i * 8); for (let k = 0; k < c2 && s2 < cnt; k++) { dts[s2++] = d; d += dl; } } }
      const cts = new Float64Array(cnt), ctts = child(dv, stbl, 'ctts');
      if (ctts) { const cv = dv.getUint8(ctts.start), n = u32(ctts, 4); let s2 = 0; for (let i = 0; i < n; i++) { const c2 = u32(ctts, 8 + i * 8), off = cv === 1 ? dv.getInt32(ctts.start + 12 + i * 8) : u32(ctts, 12 + i * 8); for (let k = 0; k < c2 && s2 < cnt; k++) cts[s2++] = off; } }
      const key = new Uint8Array(cnt), stss = child(dv, stbl, 'stss');
      if (stss) { const n = u32(stss, 4); for (let i = 0; i < n; i++) key[u32(stss, 8 + i * 4) - 1] = 1; } else key.fill(1);
      const samples = new Array(cnt);
      for (let i = 0; i < cnt; i++) samples[i] = { off: offs[i], size: sizes[i], dts: (dts[i] - mediaTime) / ts, pts: (dts[i] + cts[i] - mediaTime) / ts, key: !!key[i] };
      const keys = []; for (let i = 0; i < cnt; i++) if (samples[i].key) keys.push(i);
      return { codec, desc, width, height, rot, samples, keys, timescale: ts };
    }
    throw new Error('Keine Videospur gefunden');
  }
  const cache = new Map();
  async function info(file, id) { if (id && cache.has(id)) return cache.get(id); const p = parse(file); if (id) cache.set(id, p); return p; }
  async function supported(inf) {
    if (!root.VideoDecoder) return false;
    try { const r = await VideoDecoder.isConfigSupported({ codec: inf.codec, description: inf.desc, codedWidth: inf.width, codedHeight: inf.height }); return !!r.supported; } catch (e) { return false; }
  }
  class ByteReader {
    constructor(file) { this.file = file; this.ws = 0; this.we = 0; this.buf = null; }
    async get(off, size) {
      if (!this.buf || off < this.ws || off + size > this.we) { const len = Math.max(size, 6 * 1048576); this.buf = await this.file.slice(off, off + len).arrayBuffer(); this.ws = off; this.we = off + this.buf.byteLength; }
      return new Uint8Array(this.buf, off - this.ws, size);
    }
  }
  /* Liefert zu jeder Zeit das passende Bild; sequentielles Lesen ist am schnellsten */
  class FrameReader {
    constructor(file, inf) { this.inf = inf; this.br = new ByteReader(file); this.frames = []; this.next = 0; this.eof = false; this.err = null; this.dec = null; this.waiters = []; }
    _make() {
      if (this.dec && this.dec.state !== 'closed') try { this.dec.close(); } catch (e) {}
      this.dec = new VideoDecoder({ output: f => { const fr = this.frames; let i = fr.length; while (i > 0 && fr[i - 1].timestamp > f.timestamp) i--; fr.splice(i, 0, f); this._wake(); }, error: e => { this.err = e; this._wake(); } });
      this.dec.configure({ codec: this.inf.codec, description: this.inf.desc, codedWidth: this.inf.width, codedHeight: this.inf.height, optimizeForLatency: false });
    }
    _wake() { const w = this.waiters; this.waiters = []; w.forEach(f => f()); }
    _wait() { return new Promise(r => { this.waiters.push(r); setTimeout(r, 50); }); }
    _keyBefore(t) { const S = this.inf.samples, K = this.inf.keys; let best = K[0]; for (const k of K) { if (S[k].pts <= t + 1e-4) best = k; else break; } return best; }
    _seek(t) { this.frames.forEach(f => f.close()); this.frames = []; this._make(); this.next = this._keyBefore(t); this.eof = false; this.cur = null; }
    async frameAt(t) {
      if (this.err) throw this.err;
      const S = this.inf.samples, us = t * 1e6;
      if (!this.dec || (this.cur && us < this.cur.timestamp - 1000) || this._keyBefore(t) > this.next + 1) this._seek(t);
      for (;;) {
        if (this.err) throw this.err;
        const lastTs = this.frames.length ? this.frames[this.frames.length - 1].timestamp : (this.cur ? this.cur.timestamp : -Infinity);
        if (lastTs > us || this.eof) break;
        if (this.next < S.length) {
          const end = Math.min(S.length, this.next + 8);
          for (; this.next < end; this.next++) { const s = S[this.next]; const data = await this.br.get(s.off, s.size); this.dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: Math.round(s.pts * 1e6), data })); }
          while (this.dec.decodeQueueSize > 6) await this._wait();
          await new Promise(r => setTimeout(r, 0));
        } else { await this.dec.flush(); this.eof = true; }
      }
      let idx = -1; for (let i = 0; i < this.frames.length; i++) if (this.frames[i].timestamp <= us + 2000) idx = i;
      if (idx >= 0) {
        const old = this.frames.splice(0, idx + 1), nc = old.pop(); old.forEach(f => f.close());
        if (this.cur) try { this.cur.close(); } catch (e) {}
        this.cur = nc;
      } else if (!this.cur && this.frames.length) this.cur = this.frames.shift();
      return this.cur;
    }
    close() { try { this.dec && this.dec.state !== 'closed' && this.dec.close(); } catch (e) {} this.frames.forEach(f => f.close()); this.frames = []; try { this.cur && this.cur.close(); } catch (e) {} this.cur = null; }
  }
  /* Nur Keyframes dekodieren: blitzschnelle Vorschaubilder und Scans */
  async function keyframes(file, inf, times, onFrame) {
    const br = new ByteReader(file), S = inf.samples, K = inf.keys, got = [];
    const dec = new VideoDecoder({ output: f => got.push(f), error: e => { throw e; } });
    dec.configure({ codec: inf.codec, description: inf.desc, codedWidth: inf.width, codedHeight: inf.height });
    const wanted = times.map(t => { let best = K[0]; for (const k of K) { if (S[k].pts <= t + 1e-4) best = k; else break; } return best; });
    for (let i = 0; i < times.length; i++) {
      const s = S[wanted[i]];
      dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: Math.round(s.pts * 1e6), data: await br.get(s.off, s.size) }));
      await dec.flush();
      const f = got.pop(); got.forEach(x => x.close()); got.length = 0;
      if (f) { try { await onFrame(f, i, s.pts); } finally { f.close(); } }
    }
    dec.close();
  }
  root.SOGDemux = { info, supported, FrameReader, keyframes };
})(typeof self !== 'undefined' ? self : this);
