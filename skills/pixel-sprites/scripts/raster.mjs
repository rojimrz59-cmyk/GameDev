// Minimal raster toolkit with no dependencies: RGBA images, PNG encode/decode, a 3×5 bitmap font.
// The same file ships in several skills; keep the copies identical (a test checks it).
import { deflateSync, inflateSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** An RGBA image: { width, height, data } with 4 bytes per pixel, rows top to bottom. */
export function createImage(width, height, rgba = [0, 0, 0, 0]) {
  const data = new Uint8Array(width * height * 4);
  if (rgba[3] || rgba[0] || rgba[1] || rgba[2]) for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
  return { width, height, data };
}

/** '#rgb', '#rgba', '#rrggbb' or '#rrggbbaa' to [r, g, b, a]; throws on anything else. */
export function parseColor(text) {
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(text).trim());
  if (!m) throw new Error(`invalid colour "${text}" (expected #rgb or #rrggbb)`);
  let h = m[1];
  if (h.length <= 4) h = [...h].map((c) => c + c).join('');
  const v = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) : 255));
  return v;
}

export function toHex([r, g, b, a = 255]) {
  const hex = (v) => v.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}${a === 255 ? '' : hex(a)}`;
}

export function fillRect(img, x, y, w, h, rgba) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(img.width, x + w), y1 = Math.min(img.height, y + h);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) blend(img, xx, yy, rgba);
}

/** Source-over blend of one pixel. */
export function blend(img, x, y, [r, g, b, a]) {
  if (a === 0 || x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  const i = (y * img.width + x) * 4;
  const d = img.data;
  if (a === 255 || d[i + 3] === 0) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; return; }
  const sa = a / 255, da = d[i + 3] / 255, oa = sa + da * (1 - sa);
  d[i] = Math.round((r * sa + d[i] * da * (1 - sa)) / oa);
  d[i + 1] = Math.round((g * sa + d[i + 1] * da * (1 - sa)) / oa);
  d[i + 2] = Math.round((b * sa + d[i + 2] * da * (1 - sa)) / oa);
  d[i + 3] = Math.round(oa * 255);
}

/** Draws `src` onto `dst` at (dx, dy), scaled by an integer factor with nearest-neighbour sampling. */
export function blit(dst, src, dx, dy, scale = 1) {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i + 3] === 0) continue;
      const px = [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]];
      if (scale === 1) blend(dst, dx + x, dy + y, px);
      else fillRect(dst, dx + x * scale, dy + y * scale, scale, scale, px);
    }
  }
}

export function checker(img, x, y, w, h, size, c1, c2) {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const odd = (Math.floor(xx / size) + Math.floor(yy / size)) & 1;
      blend(img, x + xx, y + yy, odd ? c2 : c1);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 3×5 bitmap font, upper and lower case; accents are dropped (é → e).

const GLYPHS = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  ':': '000010000010000', '.': '000000000000010', '!': '010010010000010', '?': '110001010000010',
  '-': '000000111000000', '/': '001001010100100', ',': '000000000010100', '(': '010100100100010',
  ')': '010001001001010', '+': '000010111010000', "'": '010010000000000', '%': '101001010100101',
  '#': '101111101111101', '=': '000111000111000', '_': '000000000000111', '<': '001010100010001',
  '>': '100010001010100', '[': '110100100100110', ']': '011001001001011', '*': '000101010101000',
  '"': '101101000000000', '@': '111101111100011', '&': '010101010101011', '~': '000011110000000',
  ' ': '000000000000000',
  a: '000011101101011', b: '100110101101110', c: '000011100100011', d: '001011101101011',
  e: '000011111100011', f: '011010111010010', g: '011101011001110', h: '100100110101101',
  i: '010000010010010', j: '001000001101010', k: '100101110110101', l: '010010010010011',
  m: '000111111101101', n: '000110101101101', o: '000010101101010', p: '000110101110100',
  q: '000011101011001', r: '000011100100100', s: '000011110011110', t: '010111010010011',
  u: '000101101101011', v: '000101101101010', w: '000101101111101', x: '000101010010101',
  y: '101101011001110', z: '000111001010111',
};

function normalizeText(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function textWidth(text, scale = 1) {
  const n = normalizeText(text).length;
  return n === 0 ? 0 : (n * 4 - 1) * scale;
}

export function drawText(img, text, x, y, scale, rgba) {
  let px = Math.round(x);
  for (const ch of normalizeText(text)) {
    const g = GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()] ?? GLYPHS['?'];
    for (let i = 0; i < 15; i++) {
      if (g[i] === '1') fillRect(img, px + (i % 3) * scale, Math.round(y) + Math.floor(i / 3) * scale, scale, scale, rgba);
    }
    px += 4 * scale;
  }
}

// ---------------------------------------------------------------------------------------------
// PNG

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  Buffer.from(data.buffer, data.byteOffset, data.length).copy(out, 8);
  out.writeUInt32BE(crc32(out, 4, 8 + data.length), 8 + data.length);
  return out;
}

/** Encodes an RGBA image as an 8-bit RGBA PNG, choosing the row filter that compresses best. */
export function encodePng(img) {
  const { width: w, height: h, data } = img;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  const cand = Array.from({ length: 5 }, () => new Uint8Array(stride));
  for (let y = 0; y < h; y++) {
    const row = data.subarray(y * stride, (y + 1) * stride);
    const up = y > 0 ? data.subarray((y - 1) * stride, y * stride) : null;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const out = cand[f];
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= 4 ? row[i - 4] : 0, b = up ? up[i] : 0, c = up && i >= 4 ? up[i - 4] : 0;
        const p = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);
        const v = (row[i] - p) & 0xff;
        out[i] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) { bestSum = sum; best = f; }
    }
    raw[y * (stride + 1)] = best;
    raw.set(cand[best], y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from(SIGNATURE),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Decodes any standard PNG (all colour types, bit depths and interlacing) to an RGBA image. */
export function decodePng(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  for (let i = 0; i < 8; i++) if (buf[i] !== SIGNATURE[i]) throw new Error('not a PNG file');
  let off = 8;
  let w = 0, h = 0, depth = 8, ctype = 6, interlace = 0;
  let plte = null, trns = null;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    off += 12 + len;
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      depth = data[8]; ctype = data[9]; interlace = data[12];
    } else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
  }
  const channels = CHANNELS[ctype];
  if (!channels || !w || !h) throw new Error(`unsupported PNG (colour type ${ctype})`);
  if (ctype === 3 && !plte) throw new Error('indexed PNG without a palette');
  const raw = inflateSync(Buffer.concat(idat));
  const img = createImage(w, h);
  const out = img.data;
  const bits = channels * depth;
  const bpp = Math.max(1, bits >> 3);
  const maxv = (1 << depth) - 1;
  const sample = (line, idx) => {
    if (depth === 8) return line[idx];
    if (depth === 16) return (line[idx * 2] << 8) | line[idx * 2 + 1];
    const bit = idx * depth;
    return (line[bit >> 3] >> (8 - depth - (bit & 7))) & maxv;
  };
  const to8 = (v) => (depth === 16 ? v >> 8 : depth === 8 ? v : Math.round((v * 255) / maxv));
  let pos = 0;
  for (const [x0, y0, dx, dy] of interlace ? ADAM7 : [[0, 0, 1, 1]]) {
    const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy);
    if (pw <= 0 || ph <= 0) continue;
    const stride = Math.ceil((pw * bits) / 8);
    let prev = new Uint8Array(stride);
    for (let y = 0; y < ph; y++) {
      const ft = raw[pos++];
      const cur = new Uint8Array(stride);
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        let v = raw[pos + i];
        if (ft === 1) v += a;
        else if (ft === 2) v += b;
        else if (ft === 3) v += (a + b) >> 1;
        else if (ft === 4) v += paeth(a, b, c);
        else if (ft !== 0) throw new Error(`corrupt PNG (filter ${ft})`);
        cur[i] = v & 0xff;
      }
      pos += stride;
      prev = cur;
      for (let x = 0; x < pw; x++) {
        const o = ((y0 + y * dy) * w + x0 + x * dx) * 4;
        let r, g, b, a = 255;
        if (ctype === 3) {
          const k = sample(cur, x);
          r = plte[k * 3]; g = plte[k * 3 + 1]; b = plte[k * 3 + 2];
          if (trns && k < trns.length) a = trns[k];
        } else if (ctype === 0 || ctype === 4) {
          const v = sample(cur, x * channels);
          r = g = b = to8(v);
          if (ctype === 4) a = to8(sample(cur, x * 2 + 1));
          else if (trns && v === trns.readUInt16BE(0)) a = 0;
        } else {
          const rv = sample(cur, x * channels), gv = sample(cur, x * channels + 1), bv = sample(cur, x * channels + 2);
          r = to8(rv); g = to8(gv); b = to8(bv);
          if (ctype === 6) a = to8(sample(cur, x * 4 + 3));
          else if (trns && rv === trns.readUInt16BE(0) && gv === trns.readUInt16BE(2) && bv === trns.readUInt16BE(4)) a = 0;
        }
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a;
      }
    }
  }
  return img;
}
