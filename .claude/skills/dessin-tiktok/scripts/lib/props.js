/* props.js : objets (h.prop), décors complets (h.bg + briques h.sky, h.ground, h.hills...), effets (h.fx).
   Tout passe par h.shape/h.line/h.tube : le style choisi s'applique automatiquement. */
(function () {
  const h = window.h, R2 = h.n, P = h.P;
  const rad = (d) => (d * Math.PI) / 180;
  const W = () => h.W, H = () => h.H;

  // ====================================================================== OBJETS
  // Chaque objet est dessiné centré sur (0,0), taille nominale ~200 px. h.prop(nom, {x,y,s,r,flip,o,color,color2,t,...})
  const PR = {};
  const sh = (d, c, o) => h.shape(d, c, o);
  const ln = (d, o) => h.line(d, o);
  PR.phone = (o) => sh(P.rect(-58, -105, 116, 210, 22), o.color2 || '#2b2b38') + sh(P.rect(-48, -90, 96, 168, 10), o.color || '#7fd3ff', { shade: false, lw: 0.6 }) + (o.screen || '') + h.flat(P.rect(-16, -99, 32, 6, 3), '#111') + h.flat(P.circle(0, 90, 7), '#55556a');
  PR.laptop = (o) => sh(P.trap(0, 60, 250, 290, 22, 8), o.color2 || '#c9ccd6') + sh(P.rect(-115, -110, 230, 170, 12), o.color2 || '#c9ccd6') + sh(P.rect(-102, -98, 204, 146, 6), o.color || '#7fd3ff', { shade: false, lw: 0.6 }) + (o.screen || '');
  PR.tv = (o) => ln('M-40,-150 L0,-105 L45,-160', { w: 1.2 }) + sh(P.rect(-140, -105, 280, 200, 26), o.color2 || '#8a5a3c') + sh(P.rect(-118, -86, 200, 162, 20), o.color || '#9fe3ff', { shade: false }) + h.dot(108, -50, 11, '#ffd23f', { shade: false }) + h.dot(108, -10, 11, '#ff6b6b', { shade: false }) + ln('M-90,95 L-110,125 M90,95 L110,125', { w: 1.4 }) + (o.screen || '');
  PR.coffee = (o) => { const t = o.t || 0; let st = ''; for (let i = 0; i < 3; i++) { const k = h.loop(t + i * 0.45, 1.4), x = -30 + i * 30, y = -95 - k * 50, w = h.osc(t + i, 0.8, 8); st += ln(`M${x},${R2(y)} Q${R2(x - 16 + w)},${R2(y - 22)} ${x},${R2(y - 44)} Q${R2(x + 16 + w)},${R2(y - 66)} ${x},${R2(y - 88)}`, { w: 0.9, opacity: R2(Math.sin(k * Math.PI)) }); } return st + h.tube('M60,-40 C120,-40 120,40 55,40', o.color || 'white', 16) + sh(P.trap(0, -80, 150, 120, 160, 18), o.color || 'white') + sh(P.rect(-62, -62, 124, 30, 6), o.color2 || '#8a5a3c', { shade: false, lw: 0.5 }); };
  PR.cup = (o) => sh(P.poly([[-10, -100], [40, -190], [52, -184], [5, -100]]), 'white') + sh(P.trap(0, -100, 150, 110, 200, 12), o.color || 'red') + sh(P.rect(-82, -112, 164, 26, 12), 'white') + h.flat(P.rect(-50, -30, 100, 50, 10), 'white', { opacity: 0.85 });
  PR.burger = () => sh('M-110,-10 Q-110,-110 0,-112 Q110,-110 110,-10 Z', '#f2a65a') + sh(P.wave(-118, 118, 0, 9, 40, 0) + 'L118,22 L-118,22Z', '#5cc95c', { shade: false }) + sh(P.poly([[-105, 8], [105, 8], [70, 40], [0, 20], [-60, 42]]), '#ffd23f', { shade: false }) + sh(P.rect(-112, 12, 224, 40, 20), '#6b3e2e') + sh(P.rect(-108, 50, 216, 46, 20), '#f2a65a') + [[-50, -70], [-10, -85], [30, -72], [60, -50], [-75, -40]].map(([x, y]) => h.flat(P.ell(x, y, 7, 4), '#fff3c4')).join('');
  PR.pizza = () => sh('M0,120 L-100,-90 Q0,-130 100,-90 Z', '#ffcf5a') + sh('M-100,-90 Q0,-130 100,-90 L108,-108 Q0,-150 -108,-108 Z', '#e0913c') + [[-30, -60], [35, -50], [0, 10], [-10, 60]].map(([x, y]) => h.dot(x, y, 18, '#d8432f', { shade: false, lw: 0.6 })).join('');
  PR.fries = () => [-55, -30, -5, 20, 45].map((x, i) => sh(P.rect(x - 9, -130 + (i % 2) * 18, 18, 120, 4), '#ffd84d', { lw: 0.8, shade: false })).join('') + sh('M-80,-40 L80,-40 L62,110 L-62,110 Z', 'red') + h.flat(P.circle(0, 30, 26), '#ffd23f');
  PR.donut = () => sh(P.circle(0, 0, 110) + P.circle(0, 0, 34), '#e8b06a', { evenodd: true }) + sh(P.blob(0, -4, 96, 12, 0.09, 4) + P.circle(0, -2, 40), '#ff8fc8', { evenodd: true, shade: false }) + [[-60, -40, 30], [30, -70, -20], [65, 10, 60], [-40, 50, 10], [10, 70, -40], [-75, 5, 80]].map(([x, y, a], i) => h.g(h.flat(P.rect(-10, -3.5, 20, 7, 3.5), ['#ffd23f', '#7fd3ff', '#ffffff', '#5cc95c'][i % 4]), { x, y, r: a })).join('');
  PR.cake = (o) => { const t = o.t || 0, f = 1 + 0.15 * Math.sin(t * 20); return sh(P.rect(-110, -10, 220, 110, 16), o.color || '#ff9fc8') + sh(P.rect(-80, -90, 160, 84, 14), o.color2 || '#fff3c4') + sh(P.wave(-80, 80, -84, 8, 40, 1) + 'L80,-96 L-80,-96Z', 'white', { shade: false, lw: 0.6 }) + sh(P.rect(-8, -150, 16, 62, 4), '#7fd3ff', { shade: false }) + h.g(sh(P.drop(0, 0, 12), '#ffb12b', { shade: false, lw: 0.6 }), { x: 0, y: -165, sy: f }); };
  PR.icecream = (o) => sh('M-60,-20 L60,-20 L0,140 Z', '#e8b06a') + ln('M-40,10 L20,-20 M-25,50 L35,10 M-10,90 L45,30 M40,10 L-20,-20 M25,50 L-35,10', { w: 0.6, opacity: 0.6 }) + sh(P.circle(0, -60, 62), o.color || '#ff9fc8') + sh(P.circle(0, -120, 48), o.color2 || '#fff3c4') + h.dot(0, -172, 14, 'red');
  PR.apple = (o) => sh('M0,-60 C60,-110 120,-40 95,30 C80,90 40,110 0,90 C-40,110 -80,90 -95,30 C-120,-40 -60,-110 0,-60Z', o.color || 'red', { shine: true }) + h.tube('M0,-60 Q-5,-90 8,-112', '#6b3e2e', 10) + sh('M10,-95 Q45,-130 75,-100 Q40,-80 10,-95Z', 'green', { shade: false });
  PR.banana = () => sh('M-110,-40 Q-60,90 110,50 Q120,40 112,30 Q-30,50 -90,-60 Z', '#ffe14d') + sh(P.circle(-104, -52, 10), '#6b3e2e', { shade: false });
  PR.carrot = () => sh('M-30,-60 Q0,-75 30,-60 L5,120 Q0,128 -5,120 Z', 'orange') + ln('M-18,-20 L0,-16 M-10,30 L8,32 M-5,75 L4,77', { w: 0.7 }) + sh('M0,-62 Q-40,-120 -20,-140 Q0,-100 0,-62 Q10,-130 35,-130 Q25,-90 0,-62Z', 'green', { shade: false });
  PR.bottle = (o) => sh(P.rect(-20, -150, 40, 30, 8), o.color2 || '#3b82f6') + sh('M-20,-120 Q-60,-90 -60,-40 L-60,120 Q-60,140 -40,140 L40,140 Q60,140 60,120 L60,-40 Q60,-90 20,-120Z', o.color || '#bfe8ff', { shine: true }) + h.flat(P.rect(-60, -10, 120, 60, 0), o.color2 || '#3b82f6', { opacity: 0.9 });
  PR.book = (o) => sh(P.rect(-90, -120, 180, 240, 10), o.color || 'blue') + sh(P.rect(-90, -120, 28, 240, 8), h.darken(h.c(o.color || 'blue'), 0.2), { shade: false }) + sh(P.rect(-40, -80, 100, 40, 6), 'white', { shade: false, lw: 0.6 }) + (o.text ? `<text x="10" y="-52" font-family="${h.ff(h.S.fonts.title)}" font-size="22" text-anchor="middle" fill="${h.S.ink}">${h.esc(o.text)}</text>` : '');
  PR.openbook = (o) => sh('M0,-70 Q-60,-95 -130,-80 L-130,90 Q-60,75 0,100 Q60,75 130,90 L130,-80 Q60,-95 0,-70Z', 'white') + ln('M0,-70 L0,100', { w: 0.8 }) + [-50, -25, 0, 25].map((y) => ln(`M-105,${y} Q-55,${y - 12} -20,${y} M20,${y} Q55,${y - 12} 105,${y}`, { w: 0.5, opacity: 0.6 })).join('') + (o.color ? sh('M-130,90 Q-60,75 0,100 Q60,75 130,90 L130,105 Q60,92 0,118 Q-60,92 -130,105Z', o.color) : '');
  PR.pencil = () => h.g(sh(P.rect(-110, -16, 170, 32, 4), '#ffd23f') + sh('M60,-16 L110,0 L60,16Z', '#f2c38b') + sh('M95,-5 L110,0 L95,5Z', '#2b2b33', { shade: false, lw: 0.5 }) + sh(P.rect(-140, -16, 34, 32, 8), '#ff8fa8') + sh(P.rect(-112, -17, 12, 34, 0), '#c0c4cc', { shade: false }), { r: -30 });
  PR.money = (o) => sh(P.rect(-140, -70, 280, 140, 10), '#7fd67f') + ln(P.rect(-122, -54, 244, 108, 8), { w: 0.6, opacity: 0.7 }) + sh(P.circle(0, 0, 44), '#a8ecb0', { shade: false, lw: 0.7 }) + `<text x="0" y="24" font-family="${h.ff(h.S.fonts.title)}" font-size="64" text-anchor="middle" fill="#2c7a3b">${o.symbol || '$'}</text>`;
  PR.coin = (o) => sh(P.circle(0, 0, 80), '#ffcf3a', { shine: true }) + ln(P.circle(0, 0, 60), { w: 0.6, opacity: 0.5 }) + `<text x="0" y="30" font-family="${h.ff(h.S.fonts.title)}" font-size="86" text-anchor="middle" fill="#c98a12">${o.symbol || '$'}</text>`;
  PR.moneybag = (o) => sh('M-35,-95 Q0,-75 35,-95 L20,-60 Q110,-20 100,60 Q90,120 0,120 Q-90,120 -100,60 Q-110,-20 -20,-60Z', '#d9b37a') + h.tube('M-28,-62 Q0,-52 28,-62', '#a87b4a', 12) + `<text x="0" y="65" font-family="${h.ff(h.S.fonts.title)}" font-size="92" text-anchor="middle" fill="#2c7a3b">${o.symbol || '$'}</text>`;
  PR.gift = (o) => sh(P.rect(-100, -40, 200, 150, 10), o.color || 'red') + sh(P.rect(-112, -78, 224, 46, 10), o.color || 'red') + sh(P.rect(-18, -78, 36, 188, 0), o.color2 || 'yellow', { shade: false }) + sh('M0,-78 Q-70,-150 -60,-95 Q-50,-80 0,-78 Q50,-80 60,-95 Q70,-150 0,-78Z', o.color2 || 'yellow', { shade: false });
  PR.balloon = (o) => { const t = o.t || 0, a = h.osc(t, 0.5, 5, o.seed || 0); return h.g(ln(`M0,95 Q${R2(-15 + a)},160 ${R2(5 + a)},230`, { w: 0.6 }) + sh(P.ell(0, -10, 80, 100), o.color || 'red', { shine: true }) + sh('M-10,88 L10,88 L0,100Z', o.color || 'red', { shade: false }), { r: a }); };
  PR.heart = (o) => sh(P.heart(0, 0, 95), o.color || '#ff3b6b', { shine: true });
  PR.star = (o) => sh(P.roundPoly(Array.from({ length: 10 }, (_, i) => { const a = rad(-90 + i * 36), r = i % 2 ? 48 : 110; return [Math.cos(a) * r, Math.sin(a) * r]; }), 10), o.color || '#ffd23f', { shine: true });
  PR.lightbulb = (o) => { const on = o.on !== false, t = o.t || 0; let s = ''; if (on) for (let i = 0; i < 8; i++) { const a = rad(-180 + i * 25.7), k = 1 + 0.08 * Math.sin(t * 8 + i); s += ln(`M${R2(Math.cos(a) * 115 * k)},${R2(-30 + Math.sin(a) * 115 * k)} L${R2(Math.cos(a) * 150 * k)},${R2(-30 + Math.sin(a) * 150 * k)}`, { w: 1.2, color: '#ffc83d' }); } return s + sh('M-70,-40 C-70,-120 70,-120 70,-40 C70,10 40,30 35,60 L-35,60 C-40,30 -70,10 -70,-40Z', on ? '#ffe66b' : '#e8ecf2', { shine: true }) + sh(P.rect(-36, 60, 72, 54, 10), '#a9afbd') + ln('M-36,78 L36,78 M-36,96 L36,96', { w: 0.6 }); };
  PR.bomb = (o) => { const t = o.t || 0; return sh(P.circle(0, 20, 95), '#2b2b38', { shine: true }) + sh(P.rect(-28, -92, 56, 30, 6), '#55556a') + h.tube('M0,-92 Q30,-140 70,-130', '#c9a26b', 9) + h.g(sh(P.star(0, 0, 26 + 6 * Math.sin(t * 30), 10, 8), '#ffb12b', { shade: false, lw: 0.6 }), { x: 72, y: -132, r: t * 400 }); };
  PR.fire = (o) => { const t = o.t || 0, f = (k) => 1 + 0.12 * Math.sin(t * 14 + k); return h.g(sh(`M0,-150 C40,-90 110,-60 90,20 C80,90 -80,90 -90,20 C-100,-40 -40,-60 -30,-110 C-10,-80 -5,-90 0,-150Z`, '#ff6a2b', { shade: false }), { sy: f(0) }) + h.g(sh(`M0,-80 C30,-40 60,-20 50,30 C40,70 -40,70 -50,30 C-55,-10 -10,-30 0,-80Z`, '#ffd23f', { shade: false, lw: 0.6 }), { sy: f(2), y: 20 }); };
  PR.trophy = (o) => h.tube('M-75,-90 C-150,-90 -130,10 -55,0 M75,-90 C150,-90 130,10 55,0', o.color || '#ffcf3a', 16) + sh('M-80,-110 L80,-110 L70,-30 Q50,40 0,45 Q-50,40 -70,-30Z', o.color || '#ffcf3a', { shine: true }) + sh(P.rect(-14, 40, 28, 50, 4), o.color || '#ffcf3a') + sh(P.rect(-70, 88, 140, 36, 8), '#6b3e2e') + sh(P.star(0, -50, 30, 13), 'white', { shade: false, lw: 0.5 });
  PR.medal = (o) => sh('M-50,-140 L-10,-30 L10,-30 L-20,-140Z', 'red', { shade: false }) + sh('M50,-140 L10,-30 L-10,-30 L20,-140Z', 'blue', { shade: false }) + sh(P.circle(0, 30, 70), o.color || '#ffcf3a', { shine: true }) + sh(P.star(0, 30, 38, 17), h.darken(h.c(o.color || '#ffcf3a'), 0.15), { shade: false, lw: 0.5 });
  PR.key = (o) => sh(P.circle(-70, 0, 50) + P.circle(-70, 0, 20), o.color || '#ffcf3a', { evenodd: true }) + sh('M-25,-14 L120,-14 L120,14 L100,14 L100,40 L80,40 L80,14 L60,14 L60,34 L40,34 L40,14 L-25,14Z', o.color || '#ffcf3a');
  PR.lock = (o) => h.tube(`M-50,-10 L-50,${o.open ? -110 : -70} C-50,-150 50,-150 50,-70 L50,-40`, '#a9afbd', 22) + sh(P.rect(-80, -20, 160, 140, 18), o.color || '#ffcf3a') + sh(P.circle(0, 40, 16) + 'M-8,45 L8,45 L6,80 L-6,80Z', '#2b2b38', { shade: false });
  PR.clock = (o) => { const t = o.t || 0, sp = o.speed || 1; return sh(P.circle(0, 0, 110), o.color || 'white') + Array.from({ length: 12 }, (_, i) => { const a = rad(i * 30); return ln(`M${R2(Math.cos(a) * 88)},${R2(Math.sin(a) * 88)} L${R2(Math.cos(a) * 98)},${R2(Math.sin(a) * 98)}`, { w: 0.7 }); }).join('') + ln(`M0,0 L${R2(Math.sin(rad(t * 30 * sp)) * 50)},${R2(-Math.cos(rad(t * 30 * sp)) * 50)}`, { w: 1.6 }) + ln(`M0,0 L${R2(Math.sin(rad(t * 360 * sp)) * 78)},${R2(-Math.cos(rad(t * 360 * sp)) * 78)}`, { w: 1.1 }) + h.dot(0, 0, 9, '#2b2b38', { shade: false }); };
  PR.alarm = (o) => { const t = o.t || 0, ring = o.ring !== false, a = ring ? Math.sin(t * 60) * 8 : 0; return h.g(ln('M-60,95 L-80,125 M60,95 L80,125', { w: 1.4 }) + sh(P.circle(-70, -85, 34), '#ff6b6b') + sh(P.circle(70, -85, 34), '#ff6b6b') + PR.clock(Object.assign({}, o, { color: 'white' })).replace('r="110"', 'r="105"') + (ring ? ln('M-150,-60 l-25,-10 M-150,-20 l-30,0 M150,-60 l25,-10 M150,-20 l30,0', { w: 1 }) : ''), { r: a }); };
  PR.umbrella = (o) => h.tube('M0,-100 L0,110 Q0,140 -28,135', '#6b3e2e', 12) + sh('M-150,-20 Q-150,-150 0,-150 Q150,-150 150,-20 Q125,-40 100,-20 Q75,-40 50,-20 Q25,-40 0,-20 Q-25,-40 -50,-20 Q-75,-40 -100,-20 Q-125,-40 -150,-20Z', o.color || 'red');
  PR.car = (o) => { const t = o.t || 0, sp = o.spin ?? (o.moving ? t * 720 : 0); const wheel = (x) => h.g(sh(P.circle(0, 0, 38), '#2b2b38') + sh(P.circle(0, 0, 16), '#c0c4cc', { shade: false }) + ln('M-14,0 L14,0 M0,-14 L0,14', { w: 0.6 }), { x, y: 50, r: sp }); return sh('M-190,40 L-190,-10 Q-190,-40 -150,-45 L-100,-50 L-60,-110 Q-50,-120 -30,-120 L70,-120 Q90,-120 100,-105 L135,-50 L175,-40 Q200,-35 200,0 L200,40 Q200,55 185,55 L-175,55 Q-190,55 -190,40Z', o.color || 'red', { shine: true }) + sh('M-75,-50 L-45,-102 L0,-102 L0,-50Z', '#bfe8ff', { shade: false, lw: 0.7 }) + sh('M15,-50 L15,-102 L75,-102 L105,-50Z', '#bfe8ff', { shade: false, lw: 0.7 }) + h.dot(190, -15, 10, '#ffe66b', { shade: false }) + wheel(-110) + wheel(120); };
  PR.rocket = (o) => { const t = o.t || 0, f = 1 + 0.2 * Math.sin(t * 25); return h.g(sh('M-30,0 Q0,90 30,0Z', '#ff6a2b', { shade: false }) + sh('M-16,0 Q0,50 16,0Z', '#ffd23f', { shade: false, lw: 0.5 }), { y: 110, sy: f }) + sh('M-50,40 L-90,110 L-40,100Z M50,40 L90,110 L40,100Z', o.color2 || 'red') + sh('M0,-150 C60,-100 60,40 45,110 L-45,110 C-60,40 -60,-100 0,-150Z', o.color || 'white', { shine: true }) + sh(P.circle(0, -30, 26), '#7fd3ff', { lw: 1 }) + sh('M0,-150 C30,-125 40,-105 42,-90 L-42,-90 C-40,-105 -30,-125 0,-150Z', o.color2 || 'red'); };
  PR.plane = (o) => sh('M-160,0 Q-160,-30 -120,-30 L130,-30 Q175,-30 180,0 Q175,30 130,30 L-120,30 Q-160,30 -160,0Z', o.color || 'white') + sh('M-20,-25 L60,-140 L90,-140 L50,-25Z', o.color2 || '#3b82f6') + sh('M-20,25 L60,120 L90,120 L50,25Z', o.color2 || '#3b82f6') + sh('M-150,-25 L-170,-90 L-140,-90 L-110,-25Z', o.color2 || '#3b82f6') + [0, 35, 70, 105].map((x) => h.flat(P.circle(x - 40, -4, 9), '#7fd3ff')).join('');
  PR.house = (o) => sh(P.rect(-120, -60, 240, 180, 6), o.color || '#ffe6b0') + sh(P.roundPoly([[-150, -50], [0, -170], [150, -50]], 10), o.color2 || '#d8432f') + sh(P.rect(-30, 30, 60, 90, 6), '#8a5a3c') + h.dot(18, 75, 5, '#ffd23f', { shade: false }) + sh(P.rect(-100, -20, 50, 44, 4), '#bfe8ff', { shade: false }) + sh(P.rect(50, -20, 50, 44, 4), '#bfe8ff', { shade: false }) + sh(P.rect(60, -170, 34, 70, 2), '#a85a3c');
  PR.tree = (o) => { const t = o.t || 0, sw = h.osc(t, 0.25, 2, o.seed || 0); return h.tube('M0,160 Q-6,80 0,0', '#8a5a3c', 36) + h.g(sh(P.circle(-55, -40, 70) + P.circle(50, -45, 72) + P.circle(0, -105, 78) + P.circle(-10, -20, 70) + P.circle(60, -100, 50) + P.circle(-65, -95, 52), o.color || 'green', { union: true }), { r: sw, origin: [0, 60] }); };
  PR.pine = (o) => h.tube('M0,170 L0,120', '#8a5a3c', 30) + [0, 1, 2].map((i) => sh(P.roundPoly([[-110 + i * 22, 130 - i * 85], [0, -10 - i * 85], [110 - i * 22, 130 - i * 85]], 10), o.color || 'darkgreen')).join('');
  PR.palm = (o) => { const t = o.t || 0, sw = h.osc(t, 0.3, 3); let s = h.tube('M0,220 Q10,80 30,-60', '#b07a4a', 30); for (let i = 0; i < 6; i++) { const a = -160 + i * 30 + sw; s += h.g(sh('M0,0 Q60,-40 130,10 Q60,-10 0,0Z', 'green', { shade: false }), { x: 30, y: -60, r: a }); } return s + h.dot(20, -45, 16, '#8a5a3c') + h.dot(44, -50, 16, '#8a5a3c'); };
  PR.flower = (o) => h.tube('M0,150 Q-10,60 0,0', 'green', 12) + sh('M0,90 Q-60,40 -70,70 Q-40,100 0,90Z', 'green', { shade: false }) + [0, 72, 144, 216, 288].map((a) => sh(P.ell(Math.cos(rad(a - 90)) * 42, Math.sin(rad(a - 90)) * 42, 34, 34), o.color || 'pink', { shade: false })).join('') + sh(P.circle(0, 0, 28), o.color2 || 'yellow');
  PR.cactus = () => h.tube('M-50,20 L-50,-30 Q-50,-50 -70,-50 L-70,-80', '#4caf50', 38) + h.tube('M50,40 L50,-10 Q50,-30 70,-30 L70,-60', '#4caf50', 38) + sh(P.rect(-40, -130, 80, 230, 40), '#5cc95c') + sh(P.trap(0, 90, 140, 110, 70, 8), '#d8784a');
  PR.sign = (o) => { const txt = o.text || 'HELLO', fs = o.size || 46, w = Math.max(200, h.textWidth(txt, fs, h.S.fonts.title, 400) + 70); return h.tube('M0,200 L0,0', '#8a5a3c', 22) + sh(P.rect(-w / 2, -70, w, 120, 12), o.color || '#e0b07a') + `<text x="0" y="${R2(fs * 0.35 - 10)}" font-family="${h.ff(h.S.fonts.title)}" font-size="${fs}" text-anchor="middle" fill="${h.S.ink}">${h.esc(txt)}</text>`; };
  PR.arrow = (o) => h.g(sh('M-120,-30 L30,-30 L30,-75 L130,0 L30,75 L30,30 L-120,30Z', o.color || 'red', { shine: false }), { r: o.dir || 0 });
  PR.table = (o) => sh(P.rect(-200, -20, 400, 34, 8), o.color || '#c98a5a') + sh(P.rect(-180, 14, 26, 150, 6), o.color2 || '#a86a3a') + sh(P.rect(154, 14, 26, 150, 6), o.color2 || '#a86a3a');
  PR.chair = (o) => sh(P.rect(-60, -150, 24, 270, 6), o.color2 || '#a86a3a') + sh(P.rect(-60, 0, 140, 26, 6), o.color || '#c98a5a') + sh(P.rect(56, 26, 22, 94, 6), o.color2 || '#a86a3a');
  PR.mic = (o) => h.tube('M0,30 L0,200', '#55556a', 16) + sh(P.rect(-40, -10, 80, 50, 14), '#2b2b38') + sh(P.circle(0, -60, 62), o.color || '#c0c4cc') + ln('M-40,-90 L40,-30 M-50,-60 L20,-10 M-20,-110 L50,-50 M40,-90 L-40,-30 M50,-60 L-20,-10 M20,-110 L-50,-50', { w: 0.5, opacity: 0.5 });
  PR.guitar = (o) => h.g(sh(P.rect(-14, -230, 28, 190, 4), '#6b3e2e') + sh(P.rect(-24, -270, 48, 50, 10), '#6b3e2e') + sh('M0,-60 C70,-70 70,0 40,20 C100,40 100,140 0,140 C-100,140 -100,40 -40,20 C-70,0 -70,-70 0,-60Z', o.color || 'red') + sh(P.circle(0, 30, 24), '#2b2b33', { shade: false }) + ln('M-6,-230 L-6,110 M6,-230 L6,110', { w: 0.3 }), { r: o.r0 ?? 30 });
  PR.camera = (o) => sh(P.rect(-140, -70, 280, 170, 22), o.color || '#3b3b48') + sh(P.rect(-60, -110, 90, 46, 10), o.color || '#3b3b48') + sh(P.circle(0, 15, 62), '#c0c4cc') + sh(P.circle(0, 15, 40), '#2b2b38', { shade: false }) + h.flat(P.circle(-12, 2, 12), 'white', { opacity: 0.7 }) + h.dot(100, -40, 12, 'red', { shade: false });
  PR.gamepad = (o) => sh('M-150,-40 Q-150,-90 -100,-90 L100,-90 Q150,-90 150,-40 L170,60 Q180,110 130,110 Q100,110 80,60 L-80,60 Q-100,110 -130,110 Q-180,110 -170,60Z', o.color || '#3b3b48') + sh('M-110,-35 h20 v-20 h20 v20 h20 v20 h-20 v20 h-20 v-20 h-20Z', '#c0c4cc', { shade: false, lw: 0.6 }) + [[85, -45, 'red'], [115, -15, 'blue'], [85, 15, 'green'], [55, -15, 'yellow']].map(([x, y, c]) => h.dot(x, y, 13, c, { shade: false, lw: 0.6 })).join('');
  PR.sword = (o) => h.g(sh('M-14,-260 L0,-290 L14,-260 L14,0 L-14,0Z', '#dfe4ee', { shine: true }) + sh(P.rect(-60, 0, 120, 22, 8), o.color || '#ffcf3a') + sh(P.rect(-12, 22, 24, 70, 6), '#6b3e2e') + h.dot(0, 100, 16, o.color || '#ffcf3a'), { r: o.r0 ?? 0 });
  PR.potion = (o) => sh(P.rect(-22, -130, 44, 30, 6), '#a87b4a') + sh('M-28,-100 L28,-100 L28,-60 Q100,-30 100,40 Q100,120 0,120 Q-100,120 -100,40 Q-100,-30 -28,-60Z', '#e8f4ff', { shine: true }) + h.flat('M-95,30 Q-95,115 0,115 Q95,115 95,30 Q50,45 0,30 Q-50,15 -95,30Z', o.color || '#b45cff');
  PR.skull = () => sh('M-90,-20 C-90,-130 90,-130 90,-20 C90,30 60,40 55,70 L-55,70 C-60,40 -90,30 -90,-20Z', '#f4f0e6') + sh(P.circle(-38, -15, 26), '#2b2b33', { shade: false }) + sh(P.circle(38, -15, 26), '#2b2b33', { shade: false }) + sh('M0,20 L-12,42 L12,42Z', '#2b2b33', { shade: false }) + ln('M-30,70 L-30,95 M0,70 L0,98 M30,70 L30,95 M-50,95 L50,95', { w: 0.8 });
  PR.poop = (o) => sh('M-110,80 Q-120,30 -70,25 Q-90,-20 -40,-30 Q-50,-80 0,-80 Q25,-110 20,-140 Q70,-100 45,-35 Q95,-25 75,25 Q125,30 110,80Z', '#8a5a3c', { shine: true }) + h.face({ R: 60, x: 0, y: 25, expr: o.expr || 'happy', t: o.t, blink: false });
  PR.dice = (o) => { const pips = { 1: [[0, 0]], 2: [[-40, -40], [40, 40]], 3: [[-40, -40], [0, 0], [40, 40]], 4: [[-40, -40], [40, -40], [-40, 40], [40, 40]], 5: [[-40, -40], [40, -40], [0, 0], [-40, 40], [40, 40]], 6: [[-40, -45], [40, -45], [-40, 0], [40, 0], [-40, 45], [40, 45]] }[o.n || 5]; return sh(P.rect(-90, -90, 180, 180, 28), o.color || 'white') + pips.map(([x, y]) => h.flat(P.circle(x, y, 15), '#2b2b33')).join(''); };
  PR.ball = (o) => sh(P.circle(0, 0, 100), 'white') + sh(P.poly(Array.from({ length: 5 }, (_, i) => [Math.cos(rad(-90 + i * 72)) * 34, Math.sin(rad(-90 + i * 72)) * 34])), '#2b2b33', { shade: false, lw: 0.6 }) + Array.from({ length: 5 }, (_, i) => { const a = rad(-90 + i * 72); return ln(`M${R2(Math.cos(a) * 34)},${R2(Math.sin(a) * 34)} L${R2(Math.cos(a) * 72)},${R2(Math.sin(a) * 72)}`, { w: 0.7 }) + h.flat(P.circle(Math.cos(a) * 92, Math.sin(a) * 92, 16), '#2b2b33'); }).join('');
  PR.basketball = () => sh(P.circle(0, 0, 100), 'orange', { shine: true }) + ln('M-100,0 L100,0 M0,-100 L0,100 M-70,-72 Q-30,0 -70,72 M70,-72 Q30,0 70,72', { w: 0.9 });
  PR.envelope = (o) => sh(P.rect(-140, -90, 280, 180, 12), o.color || 'white') + ln('M-140,-88 L0,15 L140,-88 M-140,88 L-45,-20 M140,88 L45,-20', { w: 0.9 }) + (o.badge ? h.dot(130, -85, 30, 'red') + `<text x="130" y="-73" font-family="${h.ff(h.S.fonts.text)}" font-weight="700" font-size="34" text-anchor="middle" fill="#fff">${h.esc(o.badge)}</text>` : '');
  PR.check = (o) => sh(P.circle(0, 0, 100), o.color || '#22c55e') + h.line('M-48,4 L-12,40 L52,-36', { w: 3.2, color: 'white', noSketch: true });
  PR.cross = (o) => sh(P.circle(0, 0, 100), o.color || '#ef4444') + h.line('M-40,-40 L40,40 M40,-40 L-40,40', { w: 3.2, color: 'white', noSketch: true });
  PR.question = (o) => `<text x="0" y="70" font-family="${h.ff(h.S.fonts.title)}" font-size="240" text-anchor="middle" fill="${h.c(o.color || '#ffd23f')}" stroke="${h.S.ink}" stroke-width="${R2(h.S.lineW * 1.6)}" paint-order="stroke" stroke-linejoin="round">?</text>`;
  PR.exclaim = (o) => `<text x="0" y="80" font-family="${h.ff(h.S.fonts.title)}" font-size="240" text-anchor="middle" fill="${h.c(o.color || '#ff3b3b')}" stroke="${h.S.ink}" stroke-width="${R2(h.S.lineW * 1.6)}" paint-order="stroke" stroke-linejoin="round">!</text>`;
  PR.magnifier = (o) => h.tube('M55,55 L140,140', '#6b3e2e', 30) + sh(P.circle(0, 0, 80) + P.circle(0, 0, 60), o.color || '#3b3b48', { evenodd: true }) + h.flat(P.circle(0, 0, 60), '#bfe8ff', { opacity: 0.55 }) + h.flat(P.ell(-22, -22, 16, 10), 'white', { opacity: 0.8 });
  PR.battery = (o) => { const lv = h.clamp(o.level ?? 0.7), c = lv > 0.5 ? '#22c55e' : lv > 0.2 ? '#f59e0b' : '#ef4444'; return sh(P.rect(-110, -55, 210, 110, 16), 'white') + sh(P.rect(100, -22, 20, 44, 6), 'white') + h.flat(P.rect(-96, -41, R2(182 * lv), 82, 8), c); };
  PR.cloud = (o) => sh(P.cloud(0, 40, o.w || 300, o.hh || 130, o.seed || 2), o.color || 'white');
  PR.sun = (o) => { const t = o.t || 0; let s = ''; for (let i = 0; i < 12; i++) { const a = rad(i * 30 + t * 20); s += sh(P.poly([[Math.cos(a - 0.12) * 95, Math.sin(a - 0.12) * 95], [Math.cos(a) * 150, Math.sin(a) * 150], [Math.cos(a + 0.12) * 95, Math.sin(a + 0.12) * 95]]), '#ffc83d', { shade: false, lw: 0.7 }); } return s + sh(P.circle(0, 0, 88), '#ffe14d') + (o.face ? h.face({ R: 70, expr: o.expr || 'happy', t, blink: false }) : ''); };
  PR.moon = (o) => (o.full ? sh(P.circle(0, 0, 100), o.color || '#fff3b0') + h.flat(P.circle(-30, -25, 18) + P.circle(35, 20, 12) + P.circle(-10, 45, 9), '#e8d98a') : sh(P.moon(0, 0, 100, 0.22), o.color || '#fff3b0') + h.flat(P.circle(-72, -30, 10) + P.circle(-70, 35, 7), '#e8d98a'));
  PR.snowflake = (o) => { let v = ''; for (let i = 0; i < 6; i++) { const a = rad(i * 60); v += `M0,0 L${R2(Math.cos(a) * 100)},${R2(Math.sin(a) * 100)} M${R2(Math.cos(a) * 60)},${R2(Math.sin(a) * 60)} L${R2(Math.cos(a + 0.5) * 85)},${R2(Math.sin(a + 0.5) * 85)} M${R2(Math.cos(a) * 60)},${R2(Math.sin(a) * 60)} L${R2(Math.cos(a - 0.5) * 85)},${R2(Math.sin(a - 0.5) * 85)}`; } return h.line(v, { w: 2.4, color: o.color || '#bfe8ff' }); };
  PR.rainbow = () => ['red', 'orange', 'yellow', 'green', 'blue', 'purple'].map((c, i) => h.tube(P.arc(0, 100, 220 - i * 26, 180, 360), c, 26, { lw: 0.4 })).join('') + sh(P.cloud(-200, 130, 160, 70, 3), 'white') + sh(P.cloud(200, 130, 160, 70, 5), 'white');
  PR.lightning = (o) => sh('M30,-160 L-70,20 L-5,20 L-40,160 L80,-40 L10,-40 L60,-160Z', o.color || '#ffe14d');
  PR.diamond = (o) => sh('M-110,-40 L-60,-100 L60,-100 L110,-40 L0,110Z', o.color || '#7fe8ff', { shine: true }) + ln('M-110,-40 L110,-40 M-60,-100 L-30,-40 L0,110 L30,-40 L60,-100 M-30,-40 L0,-100 L30,-40', { w: 0.6, opacity: 0.6 });
  PR.crown = (o) => sh(P.roundPoly([[-110, 70], [-125, -70], [-55, -10], [0, -100], [55, -10], [125, -70], [110, 70]], 8), o.color || '#ffcf3a', { shine: true }) + h.dot(0, 30, 16, 'red', { shade: false }) + h.dot(-60, 35, 12, 'blue', { shade: false }) + h.dot(60, 35, 12, 'green', { shade: false });
  PR.paper = (o) => sh('M-100,-140 L60,-140 L100,-100 L100,140 L-100,140Z', 'white') + sh('M60,-140 L60,-100 L100,-100Z', '#dfe4ee', { shade: false, lw: 0.6 }) + [-80, -40, 0, 40, 80].map((y, i) => ln(`M-70,${y} L${i === 4 ? 10 : 70},${y}`, { w: 0.7, opacity: 0.55 })).join('');
  PR.chart = (o) => { const k = o.k ?? 1, up = o.down ? -1 : 1, bars = [0.3, 0.5, 0.42, 0.75, 1].map((v) => (up > 0 ? v : 1.3 - v)); return sh(P.rect(-150, -150, 300, 300, 18), 'white') + bars.map((v, i) => { const hh = 230 * v * h.clamp(k * 1.2 - i * 0.05); return sh(P.rect(-125 + i * 52, 125 - hh, 40, hh, 6), up > 0 ? '#22c55e' : '#ef4444', { shade: false, lw: 0.6 }); }).join('') + h.line(up > 0 ? 'M-120,60 L-60,10 L-10,30 L50,-60 L120,-110' : 'M-120,-110 L-60,-60 L-10,-80 L50,10 L120,60', { w: 2, color: up > 0 ? '#15803d' : '#b91c1c' }); };
  PR.emoji = (o) => sh(P.circle(0, 0, 100), o.color || '#ffd23f') + h.face({ R: 92, expr: o.expr || 'happy', t: o.t, eyes: o.eyes || 'cartoon', blink: o.blink ?? false, talk: o.talk, nose: 'none' });
  PR.speaker = (o) => { const t = o.t || 0; return sh('M-80,-40 L-30,-40 L30,-100 L30,100 L-30,40 L-80,40Z', o.color || '#3b3b48') + [0, 1, 2].map((i) => ln(P.arc(40, 0, 40 + i * 30, -50, 50), { w: 1.2, opacity: R2(0.4 + 0.6 * Math.abs(Math.sin(t * 6 - i))) })).join(''); };
  PR.bed = (o) => sh(P.rect(-220, -10, 440, 90, 14), o.color || '#7fa8ff') + sh(P.rect(-240, -120, 34, 240, 10), '#a86a3a') + sh(P.rect(206, -40, 34, 160, 10), '#a86a3a') + sh(P.ell(-150, -20, 60, 30), 'white');
  PR.door = (o) => sh(P.rect(-100, -220, 200, 440, 10), o.color || '#a86a3a') + ln(P.rect(-75, -190, 150, 160, 6) + P.rect(-75, -5, 150, 190, 6), { w: 0.6, opacity: 0.6 }) + h.dot(70, 10, 12, '#ffcf3a');
  PR.window = (o) => sh(P.rect(-130, -160, 260, 320, 10), 'white') + h.flat(P.rect(-112, -142, 224, 284, 4), h.grad(o.sky || '#8fd4ff', o.sky2 || '#d8f2ff')) + ln('M0,-142 L0,142 M-112,0 L112,0', { w: 1.2 }) + ln(P.rect(-112, -142, 224, 284, 4), { w: 0.8 });
  PR.frame = (o) => sh(P.rect(-110, -85, 220, 170, 6), o.color || '#c98a5a') + h.flat(P.rect(-90, -65, 180, 130, 2), h.grad('#8fd4ff', '#d8f2ff')) + h.flat('M-90,65 L-30,0 L10,40 L40,15 L90,65Z', '#5cc95c');
  PR.plant = (o) => [-50, -20, 10, 40].map((x, i) => h.g(sh(P.ell(0, -60, 22, 62), 'green', { shade: false }), { x: x * 0.6, y: -40, r: -40 + i * 27 })).join('') + sh(P.trap(0, -40, 120, 90, 110, 10), o.color || '#d8784a');
  PR.lamp = (o) => h.tube('M0,-60 L0,150', '#55556a', 12) + sh(P.ell(0, 160, 70, 18), '#55556a') + sh(P.trap(0, -150, 80, 180, 100, 10), o.color || '#ffd8a8');
  PR.board = (o) => sh(P.rect(-260, -170, 520, 340, 12), '#8a5a3c') + sh(P.rect(-240, -150, 480, 300, 6), '#2f5d4a', { shade: false }) + (o.text ? `<text x="0" y="10" font-family="Patrick Hand" font-size="${o.size || 70}" text-anchor="middle" fill="#f2efe6">${h.esc(o.text)}</text>` : '');
  PR.ufo = (o) => { const t = o.t || 0; return h.flat(`M-60,40 L60,40 L${R2(120 + 10 * Math.sin(t * 9))},260 L${R2(-120 - 10 * Math.sin(t * 9))},260Z`, '#fff7a8', { opacity: 0.35 }) + sh(P.ell(0, -20, 70, 60), '#bfe8ff') + sh(P.ell(0, 20, 170, 45), o.color || '#c0c4cc') + [-110, -55, 0, 55, 110].map((x, i) => h.dot(x, 25, 9, Math.sin(t * 8 + i) > 0 ? '#ffd23f' : '#ff6b6b', { shade: false, lw: 0.5 })).join(''); };
  PR.ghostprop = (o) => h.char({ kind: 'ghost', t: o.t, expr: o.expr || 'happy', shadow: false });
  h.PROPS = PR; h.PROP_NAMES = Object.keys(PR);
  const PROP_ALIAS = { telephone: 'phone', 'téléphone': 'phone', portable: 'phone', ordi: 'laptop', ordinateur: 'laptop', tele: 'tv', 'télé': 'tv', cafe: 'coffee', 'café': 'coffee', gobelet: 'cup', soda: 'cup', frites: 'fries', gateau: 'cake', 'gâteau': 'cake', glace: 'icecream', pomme: 'apple', banane: 'banana', carotte: 'carrot', bouteille: 'bottle', livre: 'book', crayon: 'pencil', billet: 'money', argent: 'money', piece: 'coin', 'pièce': 'coin', sac: 'moneybag', cadeau: 'gift', ballon: 'balloon', coeur: 'heart', 'cœur': 'heart', etoile: 'star', 'étoile': 'star', ampoule: 'lightbulb', idee: 'lightbulb', 'idée': 'lightbulb', bombe: 'bomb', feu: 'fire', trophee: 'trophy', 'trophée': 'trophy', medaille: 'medal', 'médaille': 'medal', cle: 'key', 'clé': 'key', cadenas: 'lock', horloge: 'clock', reveil: 'alarm', 'réveil': 'alarm', parapluie: 'umbrella', voiture: 'car', fusee: 'rocket', 'fusée': 'rocket', avion: 'plane', maison: 'house', arbre: 'tree', sapin: 'pine', palmier: 'palm', fleur: 'flower', panneau: 'sign', fleche: 'arrow', 'flèche': 'arrow', chaise: 'chair', micro: 'mic', guitare: 'guitar', appareil: 'camera', manette: 'gamepad', epee: 'sword', 'épée': 'sword', fiole: 'potion', crane: 'skull', 'crâne': 'skull', caca: 'poop', de: 'dice', 'dé': 'dice', foot: 'ball', basket: 'basketball', lettre: 'envelope', mail: 'envelope', valide: 'check', loupe: 'magnifier', batterie: 'battery', nuage: 'cloud', soleil: 'sun', lune: 'moon', flocon: 'snowflake', 'arc-en-ciel': 'rainbow', eclair: 'lightning', 'éclair': 'lightning', diamant: 'diamond', couronne: 'crown', feuille: 'paper', graphique: 'chart', haut_parleur: 'speaker', lit: 'bed', porte: 'door', fenetre: 'window', 'fenêtre': 'window', cadre: 'frame', plante: 'plant', lampe: 'lamp', tableau: 'board', ovni: 'ufo' };
  h.prop = function (name, o = {}) {
    const f = PR[PROP_ALIAS[name] || name];
    if (!f) { console.warn('Objet inconnu : ' + name + ' (objets : ' + h.PROP_NAMES.join(', ') + ')'); return ''; }
    const t = o.t ?? h.T ?? 0;
    let m = f(Object.assign({}, o, { t }));
    if (o.wobble) m = h.g(m, { r: h.osc(t, o.wobble, 6) });
    let out = h.g(m, { x: o.x, y: o.y, s: o.s, r: o.r, flip: o.flip, o: o.o });
    if (h.S.sticker && o.sticker !== false) out = h.sticker(out, { w: 9 });
    return out;
  };

  // ====================================================================== DÉCORS
  const M = 420; // marge autour du cadre pour les mouvements de caméra
  const SKIES = {
    day: ['#5ab8ff', '#cdeeff'], morning: ['#7cc8ff', '#fff1c9'], sunset: ['#3a2368', '#ff7a59', '#ffcf7a'], night: ['#070b26', '#24306b'], dawn: ['#7f8fd8', '#ffc2b0'],
    storm: ['#3d4652', '#8a96a2'], synth: ['#0d0026', '#4a0b7a', '#ff3fa4'], bokashi: ['#1f3460', '#8fb2c9', '#efe3c8'], space: ['#04010d', '#1b0f3d'], underwater: ['#063a63', '#3cb7e0'],
    studio: ['#ffe7c2', '#ffb48a'], pink: ['#ff9ac8', '#ffe1ef'], mint: ['#7fe0c4', '#e6fff6'], lilac: ['#a78bfa', '#efe7ff'], white: ['#ffffff', '#f1f1f1'],
  };
  h.SKIES = Object.keys(SKIES);
  h.sky = function (kind = 'day', o = {}) { // ciel plein cadre (dégradé) : h.sky('sunset') ou h.sky(['#000','#fff'])
    const S = h.S;
    if (S.bgMode === 'outline') return '';
    if (S.sky && (kind === 'day' || o.styleSky)) kind = S.sky;
    let cols = Array.isArray(kind) ? kind : SKIES[kind] || SKIES.day;
    const x = -M, y = -M, w = h.W + 2 * M, hh = h.H + 2 * M;
    if (S.fillMode === 'tone' || S.fillMode === 'wash' || S.fillMode === 'paper') return `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${S.paper}"/>` + (S.fillMode === 'wash' && S.wash ? `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${h.cmix(S.paper, h.c(cols[0]), S.wash * 0.5)}"/>` : '');
    if (S.fillMode === 'neon' && !Array.isArray(kind) && kind !== 'synth') cols = cols.map((c) => h.cmix(c, '#05010f', 0.75));
    cols = cols.map((c) => h.c(c, { bg: true, depth: 0 }));
    const id = `sky${h.uid('')}`, n = cols.length;
    h._defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${cols.map((c, i) => `<stop offset="${R2(i / (n - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`);
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="url(#${id})"/>`;
    if (S.fillMode === 'scribble') s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${h.pat.scribble('#ffffff')}" opacity="0.35"/>`;
    return s;
  };
  h.ground = function (y = 1450, color = 'grass', o = {}) { // sol jusqu'en bas (bord légèrement ondulé)
    const pts = []; const n = 8, x0 = -M, x1 = h.W + M;
    for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y + (o.flat ? 0 : Math.sin(i * 1.7 + (o.seed || 0)) * (o.amp ?? 10))]);
    const d = P.smooth(pts, false) + `L${x1},${h.H + M}L${x0},${h.H + M}Z`;
    return h.shape(d, color, { bg: true, depth: o.depth ?? 0.95, lw: o.lw });
  };
  h.hills = function (y = 1300, color = 'green', o = {}) { // collines lisses
    const rnd = h.rand(o.seed ?? 3), n = o.n ?? 5, amp = o.amp ?? 120, x0 = -M, x1 = h.W + M, pts = [];
    for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y - rnd() * amp]);
    return h.shape(P.smooth(pts, false) + `L${x1},${h.H + M}L${x0},${h.H + M}Z`, color, { bg: true, depth: o.depth ?? 0.5 });
  };
  h.mountains = function (y = 1250, color = '#7d8fb3', o = {}) {
    const rnd = h.rand(o.seed ?? 5), n = o.n ?? 6, hh = o.height ?? 420, x0 = -M, x1 = h.W + M, step = (x1 - x0) / n; let s = '';
    for (let i = 0; i < n; i++) {
      const cx = x0 + step * (i + 0.5) + (rnd() - 0.5) * step * 0.4, ph = hh * (0.55 + rnd() * 0.45), w = step * (0.9 + rnd() * 0.5);
      const d = P.roundPoly([[cx - w, y + 20], [cx, y - ph], [cx + w, y + 20]], 18);
      s += h.shape(d, color, { bg: true, depth: o.depth ?? 0.3 });
      if (o.snow !== false && h.S.bgMode !== 'outline') { const k = 0.3; s += h.shape(P.roundPoly([[cx - w * k, y - ph * (1 - k) + 2], [cx, y - ph], [cx + w * k, y - ph * (1 - k) + 2], [cx + w * k * 0.4, y - ph * (1 - k) + 22], [cx, y - ph * (1 - k) + 2], [cx - w * k * 0.4, y - ph * (1 - k) + 22]], 6), 'white', { bg: true, depth: o.depth ?? 0.3, lw: 0.5 }); }
    }
    return s + h.shape(P.rect(x0, y + 10, x1 - x0, h.H + M - y, 0), color, { bg: true, depth: o.depth ?? 0.3, line: false });
  };
  h.city = function (y = 1400, o = {}) { // immeubles (fenêtres allumées la nuit)
    const rnd = h.rand(o.seed ?? 7), night = o.night, cols = o.colors || (night ? ['#2a2f5a', '#343a6e', '#232850'] : ['#8fa3c7', '#a9b8d8', '#7b8fb8', '#c2cde3']);
    let s = '', x = -M; const depth = o.depth ?? 0.35, scale = o.scale ?? 1;
    while (x < h.W + M) {
      const w = (120 + rnd() * 140) * scale, hh = (260 + rnd() * 520) * scale, c = cols[Math.floor(rnd() * cols.length)];
      s += h.shape(P.rect(x, y - hh, w, hh + 40, 4), c, { bg: true, depth, lw: o.lw });
      if (o.windows !== false && h.S.bgMode !== 'outline') {
        const ww = 18 * scale, gap = 34 * scale; let win = '';
        for (let wy = y - hh + 30 * scale; wy < y - 40 * scale; wy += gap * 1.25) for (let wx = x + 18 * scale; wx < x + w - 24 * scale; wx += gap) { const lit = night ? rnd() > 0.45 : rnd() > 0.15; if (lit) win += P.rect(wx, wy, ww, ww * 1.3, 2); }
        if (win) s += h.flat(win, night ? '#ffd86b' : '#dff1ff', { opacity: night ? 0.9 : 0.75, bg: true });
      }
      x += w + rnd() * 20 * scale;
    }
    return s;
  };
  h.trees = function (y = 1420, o = {}) { const rnd = h.rand(o.seed ?? 9), n = o.n ?? 6; let s = ''; for (let i = 0; i < n; i++) { const x = -200 + ((h.W + 400) * (i + 0.5)) / n + (rnd() - 0.5) * 120, sc = (o.s ?? 0.9) * (0.75 + rnd() * 0.5); s += h.prop(o.kind || (rnd() > 0.5 ? 'tree' : 'pine'), { x, y: y - 160 * sc, s: sc, seed: i, color: o.color, sticker: false }); } return s; };
  h.clouds = function (t = 0, o = {}) { const rnd = h.rand(o.seed ?? 4), n = o.n ?? 4, sp = o.speed ?? 18; let s = ''; for (let i = 0; i < n; i++) { const w = 220 + rnd() * 220, y = (o.y ?? 260) + rnd() * (o.spread ?? 420), x = ((rnd() * (h.W + 600) + t * sp * (0.6 + rnd() * 0.8)) % (h.W + 600)) - 300; s += h.shape(P.cloud(x, y, w, w * 0.42, i + 2), o.color || 'white', { bg: true, depth: 0.1, sky: true, lw: 0.8 }); } return s; };
  h.stars = function (t = 0, o = {}) { const rnd = h.rand(o.seed ?? 12), n = o.n ?? 80, ymax = o.ymax ?? h.H * 0.65; let s = ''; for (let i = 0; i < n; i++) { const x = -M / 2 + rnd() * (h.W + M), y = -M / 2 + rnd() * (ymax + M / 2), r = 1.5 + rnd() * 3.5, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + rnd() * 3) + i)); s += r > 4 ? h.flat(P.star(x, y, r * 2.4, r * 0.7, 4), '#fff8d6', { opacity: R2(tw) }) : `<circle cx="${R2(x)}" cy="${R2(y)}" r="${R2(r)}" fill="#fff8d6" opacity="${R2(tw)}"/>`; } return s; };
  h.sunDisk = (x = 800, y = 420, r = 130, o = {}) => (h.S.bgMode === 'outline' ? h.line(P.circle(x, y, r)) : `<circle cx="${x}" cy="${y}" r="${R2(r * 1.6)}" fill="${h.radial(o.color || '#fff3b0', o.color || '#fff3b0', { a: 0 })}" opacity="0.7"/>` + h.shape(P.circle(x, y, r), o.color || '#ffe37a', { bg: true, depth: 0, lw: 0 }));
  h.rain = function (t = 0, o = {}) { const rnd = h.rand(o.seed ?? 21), n = o.n ?? 120, sp = o.speed ?? 1900; let v = ''; for (let i = 0; i < n; i++) { const x = rnd() * (h.W + 300) - 150, y0 = rnd() * h.H, y = ((y0 + t * sp) % (h.H + 200)) - 100, l = 40 + rnd() * 40; v += `M${R2(x)},${R2(y)} l-8,${R2(l)}`; } return `<path d="${v}" stroke="${h.c(o.color || '#bfe3ff')}" stroke-width="3" stroke-linecap="round" opacity="0.7"/>`; };
  h.snow = function (t = 0, o = {}) { const rnd = h.rand(o.seed ?? 22), n = o.n ?? 90; let s = ''; for (let i = 0; i < n; i++) { const x0 = rnd() * (h.W + 200) - 100, y0 = rnd() * h.H, r = 4 + rnd() * 8, y = ((y0 + t * (90 + r * 12)) % (h.H + 100)) - 50, x = x0 + Math.sin(t * 1.3 + i) * 30; s += `<circle cx="${R2(x)}" cy="${R2(y)}" r="${R2(r)}" fill="#fff" opacity="0.9"/>`; } return s; };
  h.water = function (y = 1300, t = 0, o = {}) { const c = o.color || 'water'; let s = h.shape(P.wave(-M, h.W + M, y, 14, 220, t * 2) + `L${h.W + M},${h.H + M}L${-M},${h.H + M}Z`, c, { bg: true, depth: 0.6 }); if (h.S.bgMode !== 'outline') for (let i = 0; i < 3; i++) s += h.line(P.wave(-M, h.W + M, y + 60 + i * 70, 8, 160, t * 3 + i), { color: '#ffffff', w: 0.8, opacity: 0.45, noSketch: true }); return s; };
  h.burst = function (t = 0, o = {}) { // fond rayonnant façon comics / jeu télé
    const n = o.n ?? 18, cx = o.x ?? h.W / 2, cy = o.y ?? h.H * 0.42, c1 = h.c(o.color || '#ffd23f', { bg: true, depth: 0 }), c2 = h.c(o.color2 || '#ffb12b', { bg: true, depth: 0.15 }), R = 2600, a0 = t * (o.speed ?? 12);
    let s = `<rect x="${-M}" y="${-M}" width="${h.W + 2 * M}" height="${h.H + 2 * M}" fill="${c2}"/>`, d = '';
    for (let i = 0; i < n; i++) { const a = rad(a0 + (i * 360) / n), b = rad(a0 + ((i + 0.5) * 360) / n); d += `M${cx},${cy} L${R2(cx + Math.cos(a) * R)},${R2(cy + Math.sin(a) * R)} L${R2(cx + Math.cos(b) * R)},${R2(cy + Math.sin(b) * R)}Z`; }
    s += `<path d="${d}" fill="${c1}"/>`;
    if (h.S.fillMode === 'tone') s = `<rect x="${-M}" y="${-M}" width="${h.W + 2 * M}" height="${h.H + 2 * M}" fill="#fff"/><path d="${d}" fill="${h.pat.tone(1)}"/>`;
    return s;
  };
  h.floorRoom = function (o = {}) { // intérieur : mur + plinthe + parquet
    const WB = { bg: true, depth: 0.2 };
    const y = o.floor ?? 1350, wall = o.wall || '#f6d7b0', floor = o.floorColor || '#c98a5a';
    let s = h.shape(P.rect(-M, -M, h.W + 2 * M, y + M, 0), wall, { bg: true, depth: 0.2, line: false });
    if (o.wallpaper !== false && h.S.bgMode !== 'outline' && h.S.fillMode !== 'tone') s += `<rect x="${-M}" y="${-M}" width="${h.W + 2 * M}" height="${y + M}" fill="${h.pat.stripes(h.darken(h.c(wall, WB), 0.05), h.c(wall, WB), Object.assign({ w: 40, angle: 90 }, WB))}" opacity="0.6"/>`;
    s += h.shape(P.rect(-M, y, h.W + 2 * M, h.H + M - y, 0), floor, { bg: true, depth: 0.9 });
    if (h.S.bgMode !== 'outline') { let v = ''; for (let i = 1; i < 7; i++) { const yy = y + i * i * 14; v += `M${-M},${yy} L${h.W + M},${yy}`; } s += h.line(v, { w: 0.5, opacity: 0.35, noSketch: true }); }
    s += h.shape(P.rect(-M, y - 26, h.W + 2 * M, 30, 0), '#ffffff', { bg: true, depth: 0.5 });
    return s;
  };

  const BG = {};
  BG.park = (t, o) => h.sky(o.sky || 'day') + h.sunDisk(860, 330, 110) + h.clouds(t, { n: 4, y: 180, spread: 380 }) + h.hills(1150, '#8fd17a', { seed: 2, amp: 180, depth: 0.35 }) + h.hills(1260, '#6cc35a', { seed: 5, amp: 120, depth: 0.55 }) + h.trees(1330, { n: 5, s: 0.85, seed: o.seed }) + h.ground(1420, '#7fd36a', { depth: 0.95 }) + (h.S.bgMode === 'outline' ? '' : h.flat('M300,1420 Q560,1560 380,' + (h.H + M) + ' L860,' + (h.H + M) + ' Q900,1560 620,1420Z', '#e8d3a0', { bg: true }));
  BG.city = (t, o) => { const night = o.night || o.time === 'night'; return h.sky(night ? 'night' : o.sky || 'day') + (night ? h.stars(t, { n: 60, ymax: 900 }) + h.prop('moon', { x: 820, y: 300, s: 0.8, sticker: false }) : h.clouds(t, { n: 3, y: 150, spread: 300 })) + h.city(1180, { seed: 3, scale: 0.8, depth: 0.25, night, colors: night ? ['#1d2148', '#262b5c'] : ['#b8c6e3', '#c9d4ec', '#a8b8da'], lw: 0.6 }) + h.city(1330, { seed: 8, depth: 0.5, night }) + h.shape(P.rect(-M, 1400, h.W + 2 * M, 80, 0), night ? '#4a4f6a' : '#cfd3dc', { bg: true, depth: 0.8 }) + h.ground(1470, night ? '#2b2f45' : '#565b6e', { flat: true, depth: 0.95 }) + (h.S.bgMode === 'outline' ? '' : h.flat(Array.from({ length: 8 }, (_, i) => P.rect(-300 + i * 220 - ((t * 0) % 220), 1680, 120, 16, 4)).join(''), '#ffffff', { opacity: 0.8, bg: true })); };
  BG.night = (t, o) => h.sky('night') + h.stars(t, { n: 110 }) + h.prop('moon', { x: 800, y: 330, s: 1, sticker: false }) + h.hills(1250, '#1e2a5a', { seed: 4, amp: 200, depth: 0.3 }) + h.hills(1350, '#16204a', { seed: 9, amp: 120, depth: 0.6 }) + h.ground(1440, '#121a3c', { depth: 0.95 });
  BG.beach = (t, o) => h.sky(o.sky || 'day') + h.sunDisk(820, 360, 120) + h.clouds(t, { n: 3, y: 160, spread: 260 }) + h.water(1180, t, { color: '#2ba8e0' }) + h.shape(P.smooth([[-M, 1400], [300, 1370], [700, 1395], [h.W + M, 1360]], false) + `L${h.W + M},${h.H + M}L${-M},${h.H + M}Z`, 'sand', { bg: true, depth: 0.95 }) + h.prop('palm', { x: 120, y: 1170, s: 1.2, t, sticker: false });
  BG.room = (t, o) => h.floorRoom(o) + h.prop('window', { x: 300, y: 700, s: 1.05, sticker: false }) + h.prop('frame', { x: 820, y: 650, s: 1.1, sticker: false }) + h.prop('plant', { x: 930, y: 1300, s: 0.9, sticker: false }) + (o.bed ? h.prop('bed', { x: 760, y: 1250, s: 1.1, sticker: false }) : '');
  BG.bedroom = (t, o) => BG.room(t, Object.assign({ bed: true, wall: '#c9d8ff' }, o));
  BG.classroom = (t, o) => h.floorRoom(Object.assign({ wall: '#e9e2c8', floorColor: '#b98d5f' }, o)) + h.prop('board', { x: 540, y: 640, s: 1.6, text: o.text || '', sticker: false }) + h.prop('clock', { x: 940, y: 280, s: 0.6, t, sticker: false });
  BG.kitchen = (t, o) => { let s = h.floorRoom(Object.assign({ wall: '#e9f4f2', floorColor: '#d9d2c5', wallpaper: false }, o)); if (h.S.bgMode !== 'outline' && h.S.fillMode !== 'tone') s += `<rect x="${-M}" y="700" width="${h.W + 2 * M}" height="420" fill="${h.pat.checker ? h.pat.checker('#ffffff', '#d6ecea', { size: 60 }) : '#d6ecea'}" opacity="0.8"/>`; return s + h.shape(P.rect(-M, 1110, h.W + 2 * M, 60, 6), '#8a5a3c', { bg: true, depth: 0.6 }) + h.shape(P.rect(-M, 1170, h.W + 2 * M, 200, 0), '#7fb3ad', { bg: true, depth: 0.7 }) + h.prop('window', { x: 540, y: 420, s: 0.9, sticker: false }); };
  BG.office = (t, o) => h.floorRoom(Object.assign({ wall: '#dfe6ee', floorColor: '#8f9bb0', wallpaper: false }, o)) + h.prop('window', { x: 280, y: 640, s: 1.1, sky: '#9fd0ff', sticker: false }) + h.prop('chart', { x: 800, y: 620, s: 0.9, sticker: false }) + h.prop('plant', { x: 960, y: 1300, s: 0.8, sticker: false });
  BG.space = (t, o) => h.sky('space') + h.stars(t, { n: 160, ymax: h.H }) + `<circle cx="820" cy="420" r="160" fill="${h.c('#ff8a5c', { bg: true, depth: 0.1 })}"/>` + `<ellipse cx="820" cy="420" rx="250" ry="46" fill="none" stroke="${h.c('#ffd8a8', { bg: true, depth: 0.05 })}" stroke-width="16" transform="rotate(-18 820 420)"/>` + h.shape(P.circle(200, 1500, 520), '#8a8fa8', { bg: true, depth: 0.8 }) + h.flat(P.circle(80, 1180, 50) + P.circle(380, 1300, 70) + P.circle(160, 1500, 40), '#6f7590', { bg: true });
  BG.forest = (t, o) => h.sky(o.sky || 'morning') + h.trees(1150, { n: 9, s: 1.0, seed: 31, kind: 'pine', color: '#3f7f5a' }) + h.trees(1300, { n: 6, s: 1.2, seed: 32, color: '#2f8a4a' }) + h.ground(1430, '#5fae4c', { depth: 0.95 });
  BG.desert = (t, o) => h.sky(o.sky || 'morning') + h.sunDisk(780, 380, 140, { color: '#fff0a0' }) + h.hills(1250, '#f2c27a', { seed: 14, amp: 160, depth: 0.4 }) + h.hills(1360, '#e8b060', { seed: 15, amp: 90, depth: 0.7 }) + h.prop('cactus', { x: 160, y: 1320, s: 1, sticker: false }) + h.ground(1460, '#f0c080', { depth: 0.95 });
  BG.snow = (t, o) => h.sky('dawn') + h.mountains(1150, '#9fb0d8', { seed: 4, depth: 0.3 }) + h.trees(1320, { n: 6, kind: 'pine', color: '#2f6f5a', seed: 40 }) + h.ground(1430, '#f4f8ff', { depth: 0.95 }) + h.snow(t);
  BG.underwater = (t, o) => { let s = h.sky('underwater'); for (let i = 0; i < 14; i++) { const k = h.loop(t * 0.3 + i * 0.07, 1), x = 80 + ((i * 137) % 920) + Math.sin(t * 2 + i) * 20, y = h.H * (1 - k) - 100; s += `<circle cx="${R2(x)}" cy="${R2(y)}" r="${8 + (i % 4) * 5}" fill="none" stroke="#e8fbff" stroke-width="3" opacity="0.7"/>`; } for (let i = 0; i < 6; i++) s += h.tube(P.smooth([[60 + i * 190, 1700], [40 + i * 190 + h.osc(t + i, 0.4, 20), 1500], [70 + i * 190 + h.osc(t + i, 0.5, 30), 1300]], false), '#2f9a6a', 26); return s + h.ground(1600, 'sand', { depth: 0.95 }); };
  BG.stage = (t, o) => { const c = o.color || '#b3122e'; let s = h.shape(P.rect(-M, -M, h.W + 2 * M, h.H + 2 * M, 0), '#1a1020', { bg: true, depth: 0.1, line: false }); s += `<path d="M540,-50 L${R2(200 + Math.sin(t) * 40)},1500 L${R2(880 + Math.sin(t) * 40)},1500Z" fill="#fff6c8" opacity="0.18"/>`; s += h.shape(P.rect(-M, 1430, h.W + 2 * M, h.H, 0), '#7a4a2a', { bg: true, depth: 0.9 }); for (const sd of [-1, 1]) { const x0 = sd < 0 ? -M : h.W + M, x1 = sd < 0 ? 170 : h.W - 170; s += h.shape(`M${x0},-50 L${x1},-50 Q${x1 + sd * 60},800 ${x1 - sd * 10},1480 L${x0},1480Z`, c, { bg: true, depth: 0.5 }); } return s + h.shape(`M-50,-50 L${h.W + 50},-50 L${h.W + 50},170 Q${h.W * 0.75},230 ${h.W / 2},170 Q${h.W * 0.25},230 -50,170Z`, c, { bg: true, depth: 0.5 }); };
  BG.studio = (t, o) => { const S = h.S; if (S.bgMode === 'outline') return ''; const c1 = h.c(o.color || '#fff0d6', { bg: true }), c2 = h.c(o.color2 || '#ffc59e', { bg: true }); return `<rect x="${-M}" y="${-M}" width="${h.W + 2 * M}" height="${h.H + 2 * M}" fill="${c2}"/><ellipse cx="${h.W / 2}" cy="${h.H * 0.42}" rx="${h.W * 0.9}" ry="${h.H * 0.55}" fill="${h.radial(c1, c2, { a: 0 })}"/>`; };
  BG.burst = (t, o) => h.burst(t, o);
  BG.gradient = (t, o) => h.sky(o.colors || ['#7f5af0', '#2cb67d']);
  BG.mountains = (t, o) => h.sky(o.sky || 'morning') + h.sunDisk(760, 460, 120) + h.mountains(1150, '#8a9cc8', { seed: 4, depth: 0.25 }) + h.mountains(1280, '#6f86b8', { seed: 9, height: 300, depth: 0.5, snow: false }) + h.hills(1380, '#6cbf6a', { seed: 3, amp: 60, depth: 0.75 }) + h.ground(1450, '#5fb35a', { depth: 0.95 });
  BG.sunset = (t, o) => h.sky('sunset') + h.sunDisk(540, 1080, 190, { color: '#ffd27a' }) + h.hills(1150, '#7a3f6b', { seed: 6, amp: 160, depth: 0.25 }) + h.hills(1280, '#57305c', { seed: 2, amp: 120, depth: 0.55 }) + h.ground(1420, '#3a1f45', { depth: 0.95 });
  BG.street = (t, o) => BG.city(t, o);
  BG.plain = (t, o) => (h.S.bgMode === 'outline' ? '' : `<rect x="${-M}" y="${-M}" width="${h.W + 2 * M}" height="${h.H + 2 * M}" fill="${h.c(o.color || '#fff7e8', { bg: true })}"/>`);
  h.BACKGROUNDS = Object.keys(BG);
  const BG_ALIAS = { parc: 'park', ville: 'city', nuit: 'night', plage: 'beach', chambre: 'bedroom', salon: 'room', piece: 'room', 'pièce': 'room', classe: 'classroom', ecole: 'classroom', 'école': 'classroom', cuisine: 'kitchen', bureau: 'office', espace: 'space', foret: 'forest', 'forêt': 'forest', desert: 'desert', 'désert': 'desert', neige: 'snow', 'sous-marin': 'underwater', mer: 'underwater', scene: 'stage', 'scène': 'stage', studio: 'studio', rayons: 'burst', degrade: 'gradient', 'dégradé': 'gradient', montagne: 'mountains', montagnes: 'mountains', coucher: 'sunset', rue: 'street', uni: 'plain' };
  h.bg = function (name = 'park', t, o = {}) { // décor complet. Sol (pieds des personnages) vers y≈1420-1470.
    t = t ?? h.T ?? 0; const f = BG[BG_ALIAS[name] || name];
    if ((h.opts.transparent || h.opts.greenscreen) && !o.keep) return ''; // --transparent / --greenscreen : décor retiré (o.keep pour le garder)
    if (!f) { console.warn('Décor inconnu : ' + name + ' (décors : ' + h.BACKGROUNDS.join(', ') + ')'); return BG.plain(t, o); }
    return f(t, o);
  };
  h.GROUND_Y = 1440;

  // ====================================================================== EFFETS
  const fx = (h.fx = {});
  fx.speedLines = function (t = 0, o = {}) { // lignes de concentration (manga) autour d'un point
    const cx = o.x ?? h.W / 2, cy = o.y ?? h.H / 2, n = o.n ?? 48, r0 = o.r ?? 330, rnd = h.rand(Math.floor(t * (o.fps ?? 12)) + 1), c = h.c(o.color || h.S.ink);
    let d = '';
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.08, w = 0.012 + rnd() * 0.02, r1 = r0 * (0.8 + rnd() * 0.6), R = 2400; d += `M${R2(cx + Math.cos(a) * r1)},${R2(cy + Math.sin(a) * r1)} L${R2(cx + Math.cos(a - w) * R)},${R2(cy + Math.sin(a - w) * R)} L${R2(cx + Math.cos(a + w) * R)},${R2(cy + Math.sin(a + w) * R)}Z`; }
    return `<path d="${d}" fill="${c}" opacity="${o.opacity ?? 0.85}"/>`;
  };
  fx.actionLines = function (t = 0, o = {}) { // traits de vitesse horizontaux (mouvement)
    const rnd = h.rand(Math.floor(t * 15) + 3), n = o.n ?? 16, y0 = o.y ?? h.H / 2, sp = o.spread ?? 700, dir = o.dir ?? -1; let d = '';
    for (let i = 0; i < n; i++) { const y = y0 + (rnd() - 0.5) * sp, x = o.x ?? h.W / 2, l = 200 + rnd() * 400, off = (rnd() - 0.5) * 400; d += `M${R2(x + off)},${R2(y)} l${R2(-dir * l)},0`; }
    return h.line(d, { w: o.w ?? 1.1, color: o.color, opacity: o.opacity ?? 0.8, noSketch: true });
  };
  fx.boom = function (t, t0 = 0, o = {}) { // explosion cartoon
    const k = (t - t0) / (o.dur ?? 0.7); if (k < 0 || k > 1) return '';
    const x = o.x ?? h.W / 2, y = o.y ?? h.H / 2, sz = (o.size ?? 300) * h.ease.out(Math.min(1, k * 2.2)), op = R2(1 - Math.max(0, k - 0.6) / 0.4);
    return h.g(h.shape(P.burst(0, 0, sz, sz * 0.6, 12, 5), '#ff5a2b', { shade: false }) + h.shape(P.burst(0, 0, sz * 0.7, sz * 0.42, 10, 8), '#ffb12b', { shade: false, lw: 0.6 }) + h.shape(P.burst(0, 0, sz * 0.4, sz * 0.25, 8, 2), '#fff3a0', { shade: false, lw: 0.4 }), { x, y, r: k * 20, o: op });
  };
  fx.poof = function (t, t0 = 0, o = {}) { // nuage de fumée (apparition/disparition)
    const k = (t - t0) / (o.dur ?? 0.6); if (k < 0 || k > 1) return '';
    const x = o.x ?? h.W / 2, y = o.y ?? h.H / 2, sz = o.size ?? 160; let s = '';
    for (let i = 0; i < 7; i++) { const a = rad(i * 51 + 10), r = sz * (0.3 + h.ease.out(k) * 0.8); s += h.shape(P.circle(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, sz * 0.42 * (1 - k * 0.6)), o.color || '#f2f2f2', { shade: false, lw: 0.6 }); }
    return h.g(s, { o: R2(1 - k * k) });
  };
  fx.impact = function (t, t0 = 0, o = {}) { // étoile d'impact « POW »
    const k = (t - t0) / (o.dur ?? 0.45); if (k < 0 || k > 1) return '';
    const x = o.x ?? h.W / 2, y = o.y ?? h.H / 2, sz = (o.size ?? 180) * h.ease.back(Math.min(1, k * 3));
    return h.g(h.shape(P.star(0, 0, sz, sz * 0.45, 8), o.color || '#fff36b', { shade: false }) + h.line(Array.from({ length: 8 }, (_, i) => { const a = rad(i * 45 + 22); return `M${R2(Math.cos(a) * sz * 1.15)},${R2(Math.sin(a) * sz * 1.15)} L${R2(Math.cos(a) * sz * 1.5)},${R2(Math.sin(a) * sz * 1.5)}`; }).join(''), { w: 1.2 }), { x, y, o: R2(1 - Math.max(0, k - 0.7) / 0.3) });
  };
  fx.ring = function (t, t0 = 0, o = {}) { const k = (t - t0) / (o.dur ?? 0.5); if (k < 0 || k > 1) return ''; const r = (o.size ?? 300) * h.ease.out(k); return `<circle cx="${o.x ?? h.W / 2}" cy="${o.y ?? h.H / 2}" r="${R2(r)}" fill="none" stroke="${h.c(o.color || '#ffffff')}" stroke-width="${R2(24 * (1 - k) + 2)}" opacity="${R2(1 - k)}"/>`; };
  fx.sparkle = function (t = 0, o = {}) { // scintillements autour d'un point
    const x = o.x ?? h.W / 2, y = o.y ?? h.H / 2, n = o.n ?? 6, r = o.r ?? 160, rnd = h.rand(o.seed ?? 5); let s = '';
    for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, d = r * (0.5 + rnd() * 0.6), k = Math.abs(Math.sin(t * (2 + rnd() * 3) + i * 1.7)); s += h.shape(P.star(x + Math.cos(a) * d, y + Math.sin(a) * d, 26 * k + 4, 7 * k + 1, 4), o.color || '#ffe14d', { shade: false, lw: 0.4 }); }
    return s;
  };
  fx.confetti = function (t = 0, o = {}) { // confettis qui tombent (t0 = début)
    const t0 = o.t0 ?? 0, rnd = h.rand(o.seed ?? 8), n = o.n ?? 70, cols = o.colors || ['#ff4f6d', '#ffd23f', '#3ec6ff', '#5ce17a', '#b46bff', '#ff9f43']; let s = '';
    if (t < t0) return '';
    for (let i = 0; i < n; i++) { const x0 = rnd() * h.W, vy = 380 + rnd() * 420, delay = rnd() * 0.5, tt = t - t0 - delay; if (tt < 0) continue; const y = -60 + vy * tt + (o.burst ? -900 * Math.max(0, 0.4 - tt) : 0), x = x0 + Math.sin(tt * 3 + i) * 50, rot = tt * (200 + rnd() * 400); if (y > h.H + 60) continue; s += `<rect x="-11" y="-6" width="22" height="12" rx="2" fill="${h.c(cols[i % cols.length])}" transform="translate(${R2(x)} ${R2(y)}) rotate(${R2(rot)}) scale(1 ${R2(Math.cos(tt * 7 + i))})"/>`; }
    return s;
  };
  fx.rainOf = function (t = 0, name = 'money', o = {}) { // pluie d'objets : h.fx.rainOf(t, 'money')
    const t0 = o.t0 ?? 0, rnd = h.rand(o.seed ?? 13), n = o.n ?? 14; let s = '';
    if (t < t0) return '';
    for (let i = 0; i < n; i++) { const x = 60 + rnd() * (h.W - 120), vy = 300 + rnd() * 300, delay = rnd() * 1.5, tt = t - t0 - delay; if (tt < 0) continue; const y = -150 + ((vy * tt) % (h.H + 300)); s += h.prop(name, { x, y, s: (o.s ?? 0.45) * (0.7 + rnd() * 0.5), r: Math.sin(tt * 2 + i) * 30, t, sticker: false }); }
    return s;
  };
  fx.hearts = (t = 0, o = {}) => { let s = ''; const x = o.x ?? h.W / 2, y = o.y ?? h.H / 2; for (let i = 0; i < (o.n ?? 5); i++) { const k = h.loop(t + i * 0.37, 1.8), xx = x + Math.sin(k * 7 + i) * 60 + (i - 2) * 30, yy = y - k * 420; s += h.shape(P.heart(xx, yy, 34 * (0.6 + 0.6 * (1 - k))), o.color || '#ff3b6b', { shade: false, lw: 0.6, opacity: R2(1 - k) }); } return s; };
  fx.dust = function (t, t0 = 0, o = {}) { const k = (t - t0) / (o.dur ?? 0.5); if (k < 0 || k > 1) return ''; const x = o.x ?? h.W / 2, y = o.y ?? 1440; let s = ''; for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) s += h.shape(P.circle(x + sd * (40 + k * 140 + i * 30), y - 20 - i * 12 - k * 30, 28 * (1 - k) + 6), '#e9e1d2', { shade: false, lw: 0.5 }); return h.g(s, { o: R2(1 - k) }); };
  fx.splash = function (t, t0 = 0, o = {}) { const k = (t - t0) / (o.dur ?? 0.6); if (k < 0 || k > 1) return ''; const x = o.x ?? h.W / 2, y = o.y ?? 1440; let s = ''; for (let i = 0; i < 9; i++) { const a = rad(-160 + i * 17.5), v = 420, xx = x + Math.cos(a) * v * k, yy = y + Math.sin(a) * v * k + 900 * k * k; s += h.shape(P.drop(xx, yy, 16 * (1 - k * 0.5)), o.color || '#7fd3ff', { shade: false, lw: 0.5 }); } return s; };
  fx.fire = (t = 0, o = {}) => h.prop('fire', Object.assign({ t, sticker: false }, o));
  fx.glow = (x, y, r = 200, color = '#fff3a0', a = 0.8) => `<circle cx="${R2(x)}" cy="${R2(y)}" r="${R2(r)}" fill="${h.radial(color, color, { a: 0 })}" opacity="${a}"/>`;
  fx.flash = (t, t0 = 0, dur = 0.25, color = '#ffffff') => { const k = (t - t0) / dur; if (k < 0 || k > 1) return ''; return `<rect x="-500" y="-500" width="${h.W + 1000}" height="${h.H + 1000}" fill="${color}" opacity="${R2(1 - k)}"/>`; };
  fx.shadowOverlay = (a = 0.5) => `<rect x="-500" y="-500" width="${h.W + 1000}" height="${h.H + 1000}" fill="#000" opacity="${a}"/>`;
  fx.spotlight = (x, y, r = 360, a = 0.75) => { const id = h.uid('spot'); h._defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r * 1.6}"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${a}"/></radialGradient>`); return `<rect x="-500" y="-500" width="${h.W + 1000}" height="${h.H + 1000}" fill="url(#${id})"/>`; };
  fx.motion = (m, t, o = {}) => { let s = ''; const n = o.n ?? 3, dx = o.dx ?? -40, dy = o.dy ?? 0; for (let i = n; i >= 1; i--) s += h.g(m, { x: dx * i, y: dy * i, o: 0.18 * (n - i + 1) / n }); return s + m; }; // traînée de mouvement
  fx.zzz = (t = 0, o = {}) => { let s = ''; for (let i = 0; i < 3; i++) { const k = h.loop(t + i * 0.7, 2.1); s += `<text x="${R2((o.x ?? 600) + k * 80)}" y="${R2((o.y ?? 600) - k * 160)}" font-family="${h.ff(h.S.fonts.title)}" font-size="${R2(40 + k * 50)}" fill="${h.c('#7f8cff')}" stroke="${h.S.ink}" stroke-width="4" paint-order="stroke" opacity="${R2(1 - k)}">Z</text>`; } return s; };
})();
