/* SOG Cut – minimal MP4 muxer for WebCodecs output.
   H.264 (avcC) video + AAC or Opus audio, moov in front (fast start), 64-bit offsets.
   Media data is kept as Blob batches so long 4K exports do not have to live in one ArrayBuffer. */
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  function u8(n) { return new Uint8Array(n); }
  function cat(list) {
    let n = 0; for (const a of list) n += a.length;
    const o = u8(n); let p = 0; for (const a of list) { o.set(a, p); p += a.length; } return o;
  }
  function be(bytes, v) { // big-endian unsigned
    const o = u8(bytes); for (let i = bytes - 1; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); } return o;
  }
  const U8 = v => be(1, v), U16 = v => be(2, v), U24 = v => be(3, v), U32 = v => be(4, v), U64 = v => be(8, v);
  const str = s => enc.encode(s);
  function box(type, ...parts) { const body = cat(parts.flat()); return cat([U32(body.length + 8), str(type), body]); }
  function full(type, ver, flags, ...parts) { return box(type, U8(ver), U24(flags), ...parts); }
  const MATRIX = cat([U32(0x00010000), U32(0), U32(0), U32(0), U32(0x00010000), U32(0), U32(0), U32(0), U32(0x40000000)]);

  function descLen(n) { return n < 128 ? U8(n) : cat([U8(0x80 | (n >> 21 & 127)), U8(0x80 | (n >> 14 & 127)), U8(0x80 | (n >> 7 & 127)), U8(n & 127)]); }
  function desc(tag, body) { return cat([U8(tag), descLen(body.length), body]); }
  const FREQS = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  function aacASC(rate, ch) { const fi = Math.max(0, FREQS.indexOf(rate)); return new Uint8Array([(2 << 3) | (fi >> 1), ((fi & 1) << 7) | (ch << 3)]); }

  class Track {
    constructor(id, timescale) { this.id = id; this.ts = timescale; this.s = []; this.desc = null; }
    // sample: {off,size,pts (timescale units),dur,key}
  }

  class MP4Mux {
    constructor(opt) {
      this.parts = []; this.batch = []; this.batchBytes = 0; this.bytes = 0; this.tracks = [];
      if (opt.video) {
        this.v = new Track(1, opt.video.timescale || 90000); this.v.w = opt.video.width; this.v.h = opt.video.height; this.tracks.push(this.v);
      }
      if (opt.audio) {
        this.a = new Track(this.v ? 2 : 1, opt.audio.sampleRate); this.a.codec = opt.audio.codec || 'aac';
        this.a.ch = opt.audio.channels || 2; this.a.rate = opt.audio.sampleRate; this.tracks.push(this.a);
      }
    }
    _push(data) {
      const off = this.bytes; this.batch.push(data); this.batchBytes += data.length; this.bytes += data.length;
      if (this.batchBytes > 48 * 1048576) this._flush();
      return off;
    }
    _flush() { if (this.batch.length) { this.parts.push(new Blob(this.batch)); this.batch = []; this.batchBytes = 0; } }
    _bytes(chunk) {
      if (chunk instanceof Uint8Array) return chunk;
      const b = u8(chunk.byteLength); chunk.copyTo(b); return b;
    }
    // chunk: EncodedVideoChunk or Uint8Array; tsUs/durUs in microseconds
    addVideo(chunk, meta, tsUs, durUs, key) {
      const t = this.v; if (meta && meta.decoderConfig && meta.decoderConfig.description && !t.desc) t.desc = new Uint8Array(ArrayBuffer.isView(meta.decoderConfig.description) ? meta.decoderConfig.description.buffer.slice(meta.decoderConfig.description.byteOffset, meta.decoderConfig.description.byteOffset + meta.decoderConfig.description.byteLength) : meta.decoderConfig.description);
      const data = this._bytes(chunk);
      const ts = tsUs != null ? tsUs : chunk.timestamp, du = durUs != null ? durUs : (chunk.duration || 0);
      t.s.push({ off: this._push(data), size: data.length, pts: Math.round(ts * t.ts / 1e6), dur: Math.round(du * t.ts / 1e6), key: key != null ? key : chunk.type === 'key' });
    }
    addAudio(chunk, meta, tsUs, durUs) {
      const t = this.a; if (meta && meta.decoderConfig && meta.decoderConfig.description && !t.desc) { const d = meta.decoderConfig.description; t.desc = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d); }
      const data = this._bytes(chunk);
      const ts = tsUs != null ? tsUs : chunk.timestamp, du = durUs != null ? durUs : (chunk.duration || 0);
      t.s.push({ off: this._push(data), size: data.length, pts: Math.round(ts * t.ts / 1e6), dur: Math.round(du * t.ts / 1e6), key: true });
    }
    _stbl(t) {
      const s = t.s, n = s.length;
      // decode timestamps: sorted pts shifted so composition offsets are never negative
      const sorted = s.map(x => x.pts).sort((a, b) => a - b);
      let delta = 0; for (let i = 0; i < n; i++) delta = Math.max(delta, sorted[i] - s[i].pts);
      const dts = sorted.map(p => p - delta);
      const durs = []; for (let i = 0; i < n; i++) durs.push(i < n - 1 ? Math.max(1, dts[i + 1] - dts[i]) : Math.max(1, s[i].dur || (n > 1 ? durs[i - 1] : 1)));
      t.delta = delta; t.dur = dts.length ? dts[n - 1] - dts[0] + durs[n - 1] : 0;
      const stts = []; for (let i = 0; i < n;) { let j = i; while (j < n && durs[j] === durs[i]) j++; stts.push(U32(j - i), U32(durs[i])); i = j; }
      const parts = [full('stsd', 0, 0, U32(1), this._entry(t)), full('stts', 0, 0, U32(stts.length / 2), stts)];
      const cts = s.map((x, i) => x.pts - dts[i]);
      if (cts.some(c => c !== 0)) { const e = []; for (let i = 0; i < n;) { let j = i; while (j < n && cts[j] === cts[i]) j++; e.push(U32(j - i), U32(cts[i])); i = j; } parts.push(full('ctts', 0, 0, U32(e.length / 2), e)); }
      if (t === this.v) { const keys = []; s.forEach((x, i) => { if (x.key) keys.push(U32(i + 1)); }); if (keys.length < n) parts.push(full('stss', 0, 0, U32(keys.length), keys)); }
      parts.push(full('stsc', 0, 0, U32(1), U32(1), U32(1), U32(1)));
      parts.push(full('stsz', 0, 0, U32(0), U32(n), s.map(x => U32(x.size))));
      parts.push(full('co64', 0, 0, U32(n), s.map(x => U64(this.base + x.off))));
      return box('stbl', parts);
    }
    _entry(t) {
      if (t === this.v) {
        if (!t.desc) throw new Error('Kein avcC vom Encoder');
        return box('avc1', u8(6), U16(1), u8(16), U16(t.w), U16(t.h), U32(0x00480000), U32(0x00480000), U32(0), U16(1), u8(32), U16(0x18), U16(0xffff),
          box('avcC', t.desc), box('pasp', U32(1), U32(1)));
      }
      const head = [u8(6), U16(1), u8(8), U16(t.ch), U16(16), U16(0), U16(0), U32(Math.min(t.rate, 65535) * 65536)];
      if (t.codec === 'opus') {
        let pre = 312, gain = 0;
        if (t.desc && t.desc.length >= 19) { pre = t.desc[10] | (t.desc[11] << 8); gain = t.desc[16] | (t.desc[17] << 8); }
        return box('Opus', head, box('dOps', U8(0), U8(t.ch), U16(pre), U32(t.rate), U16(gain), U8(0)));
      }
      // Always build our own AudioSpecificConfig: Safari 26 hands out a full esds as description (WebKit bug 302253) -> silent audio
      const asc = aacASC(t.rate, t.ch);
      const dcd = desc(0x04, cat([U8(0x40), U8(0x15), U24(0), U32(256000), U32(192000), desc(0x05, asc)]));
      const es = desc(0x03, cat([U16(t.id), U8(0), dcd, desc(0x06, U8(2))]));
      return box('mp4a', head, full('esds', 0, 0, es));
    }
    _trak(t) {
      const stbl = this._stbl(t);
      const movDur = Math.round(t.dur / t.ts * 1000);
      const isV = t === this.v;
      const tkhd = full('tkhd', 0, 3, U32(0), U32(0), U32(t.id), U32(0), U32(movDur), u8(8), U16(0), U16(isV ? 0 : 1), U16(isV ? 0 : 0x0100), U16(0), MATRIX,
        U32(isV ? t.w * 65536 : 0), U32(isV ? t.h * 65536 : 0));
      const edts = t.delta ? box('edts', full('elst', 0, 0, U32(1), U32(movDur), U32(t.delta), U32(0x00010000))) : u8(0);
      const mdhd = full('mdhd', 0, 0, U32(0), U32(0), U32(t.ts), U32(t.dur), U16(0x55c4), U16(0));
      const hdlr = full('hdlr', 0, 0, U32(0), str(isV ? 'vide' : 'soun'), u8(12), str(isV ? 'SOG Video\0' : 'SOG Audio\0'));
      const xmhd = isV ? full('vmhd', 0, 1, u8(8)) : full('smhd', 0, 0, u8(4));
      const dinf = box('dinf', full('dref', 0, 0, U32(1), full('url ', 0, 1)));
      return box('trak', tkhd, edts, box('mdia', mdhd, hdlr, box('minf', xmhd, dinf, stbl)));
    }
    _moov() {
      const traks = this.tracks.filter(t => t.s.length).map(t => this._trak(t));
      const dur = Math.max(0, ...this.tracks.filter(t => t.s.length).map(t => Math.round(t.dur / t.ts * 1000)));
      const mvhd = full('mvhd', 0, 0, U32(0), U32(0), U32(1000), U32(dur), U32(0x00010000), U16(0x0100), u8(10), MATRIX, u8(24), U32(this.tracks.length + 1));
      return box('moov', mvhd, traks);
    }
    finalize(type) {
      this._flush();
      const ftyp = box('ftyp', str('isom'), U32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
      this.base = 0; const probe = this._moov();
      this.base = ftyp.length + probe.length + 16;
      const moov = this._moov();
      const mdatHead = cat([U32(1), str('mdat'), U64(this.bytes + 16)]);
      return new Blob([ftyp, moov, mdatHead, ...this.parts], { type: type || 'video/mp4' });
    }
  }
  MP4Mux.aacASC = aacASC;
  if (typeof module !== 'undefined' && module.exports) module.exports = MP4Mux; else root.MP4Mux = MP4Mux;
})(typeof self !== 'undefined' ? self : this);
