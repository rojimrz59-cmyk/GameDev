// Built-in palettes. Keys are single characters used in sprite rows; '.' is always transparent.
//
// "forge": mnemonic keys, lower case = base colour, upper case = its shadow tone.
//   k ink   w white  a ash    r red     o orange  y yellow  g green  l lime
//   c cyan  b blue   p purple m pink    s skin    t wood
export const PALETTES = {
  forge: {
    '.': null,
    k: '#16151b',
    w: '#f4f1e8', W: '#bdb7ab',
    a: '#7d7b89', A: '#4a4956',
    r: '#ff5a3c', R: '#b02e2e',
    o: '#ff9a3c', O: '#c0602a',
    y: '#ffd23f', Y: '#d1962a',
    g: '#57c459', G: '#2d7d46',
    l: '#b6e35a',
    c: '#5fd7e8', C: '#2a9bb0',
    b: '#3e7fea', B: '#2a3f9b',
    p: '#9b5de5', P: '#5b3591',
    m: '#ff7eb6', M: '#c04a85',
    s: '#ffcfa0', S: '#e09a6c',
    t: '#a8693e', T: '#6b3f27',
  },
  // Four greens, for a handheld look: 0 lightest to 3 darkest.
  dmg: { '.': null, '0': '#e0f0c8', '1': '#88c070', '2': '#346856', '3': '#081820' },
  // Greyscale ramp 0 (black) to 7 (white), handy for masks and lighting tests.
  grey: {
    '.': null, '0': '#000000', '1': '#242424', '2': '#494949', '3': '#6d6d6d',
    '4': '#929292', '5': '#b6b6b6', '6': '#dbdbdb', '7': '#ffffff',
  },
};
