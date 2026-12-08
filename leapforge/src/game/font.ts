/** A 3×5 bitmap font drawn with rectangles, so the game needs no font files at all. */
const GLYPHS: Record<string, string> = {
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
  '-': '000000111000000', '/': '001001010100100', '×': '000101010101000', ',': '000000000010100',
  '(': '010100100100010', ')': '010001001001010', '+': '000010111010000', "'": '010010000000000',
  ' ': '000000000000000',
};

export function textWidth(text: string, scale: number): number {
  const n = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').length;
  return n === 0 ? 0 : (n * 4 - 1) * scale;
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: string,
  align: 'left' | 'center' | 'right' = 'left',
  shadow?: string,
): void {
  // Accented letters fall back to their base letter (É → E), so French titles stay readable.
  const upper = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  let cx = align === 'left' ? x : align === 'center' ? x - textWidth(upper, scale) / 2 : x - textWidth(upper, scale);
  cx = Math.round(cx);
  y = Math.round(y);
  const pass = (ox: number, oy: number, fill: string): void => {
    ctx.fillStyle = fill;
    let px = cx;
    for (const ch of upper) {
      const g = GLYPHS[ch] ?? GLYPHS['?'];
      for (let i = 0; i < 15; i++) {
        if (g[i] === '1') ctx.fillRect(px + (i % 3) * scale + ox, y + Math.floor(i / 3) * scale + oy, scale, scale);
      }
      px += 4 * scale;
    }
  };
  if (shadow) {
    const o = Math.max(1, Math.round(scale / 3));
    pass(o, o, shadow);
  }
  pass(0, 0, color);
}
