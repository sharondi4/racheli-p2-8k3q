/* ציורי פירות ב-SVG (viewBox 120x120). כל פרי מחזיר מחרוזת SVG. */
let _gid = 0;
function _rg(c1, c2, cx = 0.35, cy = 0.3, r = 0.85) {
  const id = 'fg' + (++_gid);
  return { def: `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`, ref: `url(#${id})` };
}
function _lg(c1, c2, x1 = 0, y1 = 0, x2 = 1, y2 = 1) {
  const id = 'fg' + (++_gid);
  return { def: `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`, ref: `url(#${id})` };
}
const _shine = (cx, cy, rx = 9, ry = 6, rot = -30, op = 0.45) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${op}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const _leaf = (x, y, rot = 0, s = 1, col = '#5fa84a') =>
  `<path d="M0 0 C 8 -14 24 -14 30 -4 C 22 8 8 8 0 0 Z" fill="${col}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
const _stem = (x, y, h = 12, col = '#6b4a2a') =>
  `<path d="M${x} ${y} q 2 -${h / 2} ${h / 3} -${h}" stroke="${col}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;

function _round({ c1, c2, rx = 40, ry = 40, cy = 66, stem = true, leaf = true, extra = '', blush = '', cx = 60 }) {
  const g = _rg(c1, c2);
  return `<defs>${g.def}</defs>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${g.ref}"/>${blush}${extra}
    ${_shine(cx - rx * 0.42, cy - ry * 0.42, rx * 0.22, ry * 0.14)}
    ${stem ? _stem(cx, cy - ry + 3, 14) : ''}${leaf ? _leaf(cx + 2, cy - ry - 8, -15, 0.8) : ''}`;
}

const FRUITS = {
  poppy() {
    const g = _rg('#5b5f86', '#15172b', 0.35, 0.3);
    return `<defs>${g.def}</defs>
      <circle cx="58" cy="62" r="13" fill="${g.ref}"/>
      <circle cx="82" cy="78" r="8" fill="${g.ref}"/><circle cx="38" cy="82" r="7" fill="${g.ref}"/>
      <circle cx="80" cy="44" r="6" fill="${g.ref}"/><circle cx="36" cy="48" r="5" fill="${g.ref}"/>
      ${_shine(54, 57, 4, 2.5)}`;
  },
  sesame() {
    const g = _lg('#f6e8c6', '#d9bd86', 0, 0, 1, 1);
    const seed = (x, y, r) => `<path d="M0 -16 C 12 -10 12 10 0 18 C -12 10 -12 -10 0 -16 Z" fill="${g.ref}" stroke="#c9a96a" stroke-width="1" transform="translate(${x} ${y}) rotate(${r})"/>`;
    return `<defs>${g.def}</defs>${seed(48, 54, -25)}${seed(78, 70, 40)}${seed(52, 86, 70)}`;
  },
  lentil() {
    const g = _rg('#e3a456', '#8d5a1f');
    const l = (x, y, r, s) => `<ellipse cx="${x}" cy="${y}" rx="${26 * s}" ry="${20 * s}" fill="${g.ref}" transform="rotate(${r} ${x} ${y})"/>`;
    return `<defs>${g.def}</defs>${l(46, 58, -20, 1)}${l(80, 76, 25, 0.85)}${l(70, 38, 10, 0.6)}${_shine(36, 50, 7, 4)}`;
  },
  blueberry() {
    const g = _rg('#6d86e0', '#1c2570');
    return `<defs>${g.def}</defs>
      <circle cx="60" cy="64" r="40" fill="${g.ref}"/>
      <circle cx="60" cy="64" r="40" fill="#fff" opacity="0.12"/>
      <path d="M60 40 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#141b57" opacity="0.8"/>
      ${_shine(42, 46, 9, 5)}`;
  },
  raspberry() {
    const g = _rg('#ff6a88', '#b81238');
    let dots = '';
    const rows = [[60, 40, 3], [60, 54, 4], [60, 68, 4], [60, 82, 3], [60, 94, 2]];
    rows.forEach(([x, y, n], ri) => {
      for (let i = 0; i < n; i++) {
        const dx = (i - (n - 1) / 2) * 17;
        dots += `<circle cx="${x + dx}" cy="${y}" r="9" fill="${g.ref}" stroke="#a40f30" stroke-width="1"/><circle cx="${x + dx - 3}" cy="${y - 3}" r="2.5" fill="#fff" opacity="0.5"/>`;
      }
    });
    return `<defs>${g.def}</defs>${dots}
      <path d="M60 36 l-16 -10 10 -3 6 -10 6 10 10 3 z" fill="#4f9a3c"/>`;
  },
  cherry() {
    const g = _rg('#ff5a5a', '#9d0f1f');
    return `<defs>${g.def}</defs>
      <path d="M40 78 C 40 50 52 30 66 18" stroke="#5a7a2e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M84 82 C 82 52 74 32 66 18" stroke="#5a7a2e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      ${_leaf(66, 20, -20, 0.9)}
      <circle cx="40" cy="88" r="22" fill="${g.ref}"/><circle cx="84" cy="92" r="22" fill="${g.ref}"/>
      ${_shine(32, 80, 5, 3.5)}${_shine(76, 84, 5, 3.5)}`;
  },
  strawberry() {
    const g = _rg('#ff6b6b', '#c2162e', 0.35, 0.3, 0.9);
    const seeds = [[44, 54], [60, 50], [76, 54], [38, 68], [54, 64], [70, 64], [84, 68], [46, 80], [62, 78], [78, 80], [54, 92], [70, 92], [62, 104]]
      .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3.2" fill="#ffe27a" transform="rotate(${(x - 60) / 3} ${x} ${y})"/>`).join('');
    return `<defs>${g.def}</defs>
      <path d="M60 112 C 26 92 12 62 20 46 C 28 32 48 36 60 40 C 72 36 92 32 100 46 C 108 62 94 92 60 112 Z" fill="${g.ref}"/>
      ${seeds}${_shine(38, 48, 8, 4, -35, 0.4)}
      <path d="M60 42 L36 36 L46 46 L28 50 L46 54 L40 62 L60 52 L80 62 L74 54 L92 50 L74 46 L84 36 Z" fill="#4fa13d"/>
      <path d="M60 42 q 1 -10 4 -18" stroke="#3d7f2e" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  },
  fig() {
    const g = _rg('#a066b8', '#3b1c55');
    return `<defs>${g.def}</defs>
      <path d="M60 16 C 52 20 50 34 42 48 C 26 70 28 108 60 108 C 92 108 94 70 78 48 C 70 34 68 20 60 16 Z" fill="${g.ref}"/>
      <path d="M60 30 C 54 52 48 80 60 104 M60 30 C 66 52 72 80 60 104" stroke="#2c1240" stroke-width="1.6" fill="none" opacity="0.35"/>
      ${_shine(46, 66, 6, 14, 12, 0.3)}
      <path d="M60 18 q 0 -8 4 -12" stroke="#6b4a2a" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  },
  lime() {
    return _round({ c1: '#c8e85a', c2: '#5b9a1c', rx: 41, ry: 34, cy: 68, extra: '<circle cx="60" cy="103" r="3" fill="#4e8618"/>' });
  },
  peach() {
    const blush = '<ellipse cx="78" cy="78" rx="26" ry="28" fill="#ff7a73" opacity="0.45"/>';
    return _round({ c1: '#ffe0a8', c2: '#ff9266', rx: 41, ry: 40, cy: 68, blush, extra: '<path d="M60 36 C 52 60 54 84 62 106" stroke="#d96a4e" stroke-width="2" fill="none" opacity="0.5"/>' });
  },
  lemon() {
    const g = _rg('#fff27a', '#e5b800');
    return `<defs>${g.def}</defs>
      <path d="M12 62 C 12 62 20 58 24 50 C 38 28 82 28 96 50 C 100 58 108 62 108 62 C 108 62 100 66 96 74 C 82 98 38 98 24 74 C 20 66 12 62 12 62 Z" fill="${g.ref}"/>
      ${_shine(44, 48, 12, 6, -15, 0.5)}${_leaf(66, 38, -25, 0.7)}`;
  },
  apple() {
    const g = _rg('#ff7a6b', '#c21b2c', 0.35, 0.3);
    return `<defs>${g.def}</defs>
      <path d="M60 38 C 42 24 14 36 16 68 C 18 96 40 112 60 104 C 80 112 102 96 104 68 C 106 36 78 24 60 38 Z" fill="${g.ref}"/>
      <path d="M60 38 C 56 52 58 60 60 64" stroke="#8c1220" stroke-width="2" fill="none" opacity="0.3"/>
      ${_shine(36, 56, 9, 14, 20, 0.4)}${_stem(60, 40, 16)}${_leaf(64, 22, -15, 0.8)}`;
  },
  avocado() {
    const g = _rg('#5e8a2a', '#243a0b');
    const g2 = _rg('#f3f2a0', '#b5cd4a', 0.5, 0.55);
    const gp = _rg('#a2683c', '#5b3318', 0.35, 0.3);
    return `<defs>${g.def}${g2.def}${gp.def}</defs>
      <path d="M60 10 C 40 10 40 44 28 62 C 14 84 28 112 60 112 C 92 112 106 84 92 62 C 80 44 80 10 60 10 Z" fill="${g.ref}"/>
      <path d="M60 18 C 46 18 46 46 35 63 C 24 82 36 106 60 106 C 84 106 96 82 85 63 C 74 46 74 18 60 18 Z" fill="${g2.ref}"/>
      <circle cx="60" cy="78" r="19" fill="${gp.ref}"/>${_shine(53, 71, 6, 3.5, -30, 0.5)}`;
  },
  pear() {
    const g = _rg('#d9e86a', '#7aa02a');
    return `<defs>${g.def}</defs>
      <path d="M60 14 C 46 14 46 40 38 54 C 22 72 24 108 60 108 C 96 108 98 72 82 54 C 74 40 74 14 60 14 Z" fill="${g.ref}"/>
      <circle cx="46" cy="90" r="1.6" fill="#7a8a2c" opacity="0.7"/><circle cx="70" cy="84" r="1.6" fill="#7a8a2c" opacity="0.7"/><circle cx="58" cy="98" r="1.6" fill="#7a8a2c" opacity="0.7"/>
      ${_shine(42, 78, 7, 13, 12, 0.4)}${_stem(60, 18, 16)}${_leaf(64, 14, -20, 0.8)}`;
  },
  pepper() {
    const g = _rg('#ff5a4a', '#b3150f');
    return `<defs>${g.def}</defs>
      <path d="M60 34 C 30 26 18 46 22 70 C 24 94 38 108 48 108 C 54 108 56 104 60 104 C 64 104 66 108 72 108 C 82 108 96 94 98 70 C 102 46 90 26 60 34 Z" fill="${g.ref}"/>
      <path d="M44 40 C 36 62 38 90 48 106 M76 40 C 84 62 82 90 72 106" stroke="#9a110c" stroke-width="2" fill="none" opacity="0.3"/>
      ${_shine(36, 58, 6, 14, 15, 0.4)}
      <path d="M50 34 C 50 24 70 24 70 34 Z" fill="#4c8f2e"/><path d="M60 28 q 0 -10 6 -16" stroke="#4c8f2e" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  },
  mango() {
    const g = _lg('#ffd54a', '#f0543a', 0.1, 0.1, 0.9, 0.95);
    return `<defs>${g.def}</defs>
      <path d="M32 30 C 60 12 108 30 108 66 C 108 98 76 112 50 104 C 24 96 8 70 20 46 C 22 40 26 34 32 30 Z" fill="${g.ref}"/>
      ${_shine(44, 40, 12, 6, -25, 0.45)}${_stem(34, 32, 12)}${_leaf(36, 22, -50, 0.8)}`;
  },
  banana() {
    const g = _lg('#ffe566', '#e8b400', 0, 0, 1, 1);
    return `<defs>${g.def}</defs>
      <path d="M26 18 C 14 62 40 108 100 96 C 108 94 108 84 100 84 C 58 90 40 54 46 18 Z" fill="${g.ref}"/>
      <path d="M46 18 C 44 36 48 54 58 68" stroke="#b88a00" stroke-width="2" fill="none" opacity="0.4"/>
      <rect x="24" y="10" width="24" height="12" rx="3" fill="#6b5a2a"/>
      <path d="M100 84 C 108 84 108 96 100 96" fill="#4a3a14"/>`;
  },
  carrot() {
    const g = _lg('#ffa23a', '#e5651b', 0.2, 0, 0.8, 1);
    return `<defs>${g.def}</defs>
      <path d="M52 34 L68 34 C 76 40 82 56 78 70 C 74 86 64 104 58 112 C 52 104 42 86 40 70 C 38 56 44 40 52 34 Z" fill="${g.ref}" transform="rotate(25 60 70)"/>
      <g transform="rotate(25 60 70)" stroke="#b84a10" stroke-width="1.6" opacity="0.35"><path d="M48 52 l10 2 M66 66 l10 2 M46 74 l10 2 M62 86 l8 2"/></g>
      <g transform="translate(40 36)">
        <path d="M0 4 C -12 -2 -16 -16 -10 -24 C -2 -16 2 -6 4 2 Z" fill="#4f9a3a"/>
        <path d="M4 2 C -2 -10 2 -26 10 -30 C 14 -20 12 -8 8 2 Z" fill="#62ad45"/>
        <path d="M8 4 C 14 -6 24 -14 32 -12 C 30 -2 20 6 10 8 Z" fill="#4f9a3a"/>
      </g>`;
  },
  papaya() {
    const g = _lg('#ffd36a', '#ec8a1e', 0.1, 0, 0.9, 1);
    const g2 = _rg('#ffa55c', '#e35d1b', 0.5, 0.5);
    return `<defs>${g.def}${g2.def}</defs>
      <path d="M30 40 C 40 14 92 18 100 50 C 110 82 84 112 56 108 C 30 104 18 66 30 40 Z" fill="${g.ref}" transform="rotate(-15 60 62)"/>
      <path d="M44 42 C 54 28 84 32 90 52 C 96 74 78 96 58 94 C 40 92 36 58 44 42 Z" fill="${g2.ref}" transform="rotate(-15 60 62)"/>
      <g fill="#241a14" transform="rotate(-15 60 62)"><circle cx="60" cy="56" r="3.2"/><circle cx="72" cy="60" r="3.2"/><circle cx="64" cy="70" r="3.2"/><circle cx="54" cy="68" r="3.2"/><circle cx="74" cy="74" r="3.2"/></g>`;
  },
  grapefruit() {
    return _round({ c1: '#ffd1a0', c2: '#f0743c', rx: 42, ry: 41, cy: 68, blush: '<ellipse cx="78" cy="82" rx="24" ry="26" fill="#ff5f6f" opacity="0.4"/>', stem: false });
  },
  corn() {
    const g = _lg('#ffe66a', '#e5b100', 0, 0, 1, 1);
    let k = '';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
      k += `<rect x="${47 + c * 8 - (r % 2) * 3}" y="${16 + r * 9}" width="7" height="8" rx="2.5" fill="#fff3a8" opacity="0.75"/>`;
    }
    return `<defs>${g.def}</defs>
      <path d="M60 8 C 82 10 86 44 84 70 C 82 90 74 96 60 96 C 46 96 38 90 36 70 C 34 44 38 10 60 8 Z" fill="${g.ref}"/>${k}
      <path d="M60 112 C 30 108 28 76 40 54 C 44 76 54 92 60 96 C 66 92 76 76 80 54 C 92 76 90 108 60 112 Z" fill="#6fb04a"/>
      <path d="M60 112 C 52 98 52 84 60 78 C 68 84 68 98 60 112 Z" fill="#8fce5f"/>`;
  },
  sweetpotato() {
    const g = _lg('#c0678a', '#7c2f56', 0, 0, 1, 1);
    return `<defs>${g.def}</defs>
      <path d="M14 70 C 18 38 56 30 86 40 C 100 44 108 52 108 52 C 108 52 100 62 90 70 C 64 94 20 104 14 70 Z" fill="${g.ref}" transform="rotate(-12 60 66)"/>
      <path d="M30 60 q 14 -6 28 -4 M46 78 q 18 -4 32 -14" stroke="#5a1f3e" stroke-width="2" fill="none" opacity="0.35" stroke-linecap="round" transform="rotate(-12 60 66)"/>
      ${_shine(38, 56, 12, 4, -20, 0.35)}`;
  },
  lettuce() {
    const g = _rg('#c4ec7a', '#5fa83a', 0.5, 0.35);
    const g2 = _rg('#9bd45c', '#3f8a2a', 0.5, 0.4);
    return `<defs>${g.def}${g2.def}</defs>
      <path d="M12 74 C 4 48 28 26 40 40 C 44 18 76 18 80 40 C 92 26 116 48 108 74 C 112 100 80 112 60 108 C 40 112 8 100 12 74 Z" fill="${g2.ref}"/>
      <path d="M26 76 C 20 54 38 40 48 52 C 54 36 70 36 74 52 C 84 40 100 54 94 76 C 96 94 76 100 60 98 C 44 100 24 94 26 76 Z" fill="${g.ref}"/>
      <path d="M60 98 L60 56 M60 84 L44 66 M60 84 L76 66" stroke="#4a8a2a" stroke-width="2" opacity="0.4" fill="none"/>`;
  },
  cauliflower() {
    const g = _rg('#fffdf4', '#dcd5b6', 0.4, 0.3);
    const b = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${g.ref}" stroke="#cfc8a6" stroke-width="1"/>`;
    return `<defs>${g.def}</defs>
      <path d="M16 70 C 8 96 40 112 60 108 C 80 112 112 96 104 70 Z" fill="#6aa947"/>
      <path d="M28 84 C 34 98 48 104 60 104 M92 84 C 86 98 72 104 60 104" stroke="#4f8a34" stroke-width="2.5" fill="none"/>
      ${b(32, 62, 16)}${b(88, 62, 16)}${b(46, 44, 18)}${b(74, 44, 18)}${b(60, 62, 20)}${b(60, 34, 14)}${b(40, 72, 12)}${b(80, 72, 12)}`;
  },
  eggplant() {
    const g = _lg('#9a58c6', '#2b0e46', 0.1, 0, 0.9, 1);
    return `<defs>${g.def}</defs>
      <path d="M54 22 C 50 40 18 52 18 84 C 18 108 42 116 58 106 C 84 94 108 60 92 40 C 84 30 70 30 62 24 Z" fill="${g.ref}" transform="rotate(-12 60 64)"/>
      ${_shine(42, 80, 5, 16, 25, 0.35)}
      <path d="M46 28 C 50 20 70 18 76 28 C 70 36 52 38 46 28 Z" fill="#4c8f2e" transform="rotate(-12 60 64)"/>
      <path d="M60 24 q 2 -10 8 -14" stroke="#4c8f2e" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  },
  butternut() {
    const g = _lg('#f5cf8a', '#d99a42', 0, 0, 1, 1);
    return `<defs>${g.def}</defs>
      <path d="M48 12 L72 12 C 78 30 80 46 84 56 C 104 62 108 108 60 110 C 12 108 16 62 36 56 C 40 46 42 30 48 12 Z" fill="${g.ref}"/>
      <path d="M52 56 C 50 74 52 94 60 108 M68 56 C 70 74 68 94 60 108" stroke="#b9772a" stroke-width="1.8" fill="none" opacity="0.35"/>
      ${_shine(44, 78, 8, 14, 15, 0.35)}<rect x="52" y="6" width="16" height="10" rx="3" fill="#7a5a2a"/>`;
  },
  cabbage() {
    const g = _rg('#c4e68a', '#4f9a3a', 0.4, 0.3);
    return `<defs>${g.def}</defs>
      <circle cx="60" cy="64" r="44" fill="${g.ref}"/>
      <path d="M60 20 C 40 40 40 80 60 108 M60 20 C 80 40 80 80 60 108 M20 62 C 40 52 80 52 100 62 M26 84 C 46 74 74 74 94 84" stroke="#3f8a2a" stroke-width="2" fill="none" opacity="0.4"/>
      ${_shine(40, 42, 12, 7, -30, 0.4)}`;
  },
  coconut() {
    const g = _rg('#a2754a', '#4a2f19', 0.35, 0.3);
    return `<defs>${g.def}</defs>
      <circle cx="60" cy="64" r="44" fill="${g.ref}"/>
      <g stroke="#3a2412" stroke-width="1.2" opacity="0.35" fill="none"><path d="M30 40 l8 6 M80 30 l-4 10 M92 60 l-10 4 M24 70 l10 -2 M50 98 l4 -10 M82 90 l-6 -8 M60 24 l2 10 M44 56 l8 4"/></g>
      <circle cx="46" cy="52" r="5" fill="#2a170a"/><circle cx="64" cy="48" r="5" fill="#2a170a"/><circle cx="55" cy="66" r="5" fill="#2a170a"/>
      ${_shine(36, 38, 10, 6, -30, 0.3)}`;
  },
  zucchini() {
    const g = _lg('#6faa48', '#1f5a1b', 0, 0, 1, 1);
    return `<defs>${g.def}</defs>
      <g transform="rotate(-35 60 60)"><rect x="12" y="38" width="96" height="44" rx="22" fill="${g.ref}"/>
      <path d="M22 52 h76 M22 62 h76 M22 72 h70" stroke="#a6d37a" stroke-width="2" opacity="0.45" stroke-linecap="round"/>
      <path d="M104 52 l10 -4 -2 10 -4 6 z" fill="#3a6a22"/></g>`;
  },
  pineapple() {
    const g = _lg('#ffd24a', '#d98a14', 0.1, 0, 0.9, 1);
    let net = '';
    for (let i = -4; i <= 8; i++) net += `<path d="M${20 + i * 14} 30 l 40 80 M${100 + i * 14 - 60} 30 l -40 80" stroke="#a8620c" stroke-width="1.6" opacity="0.45"/>`;
    return `<defs>${g.def}<clipPath id="pcl"><ellipse cx="60" cy="76" rx="32" ry="38"/></clipPath></defs>
      <ellipse cx="60" cy="76" rx="32" ry="38" fill="${g.ref}"/>
      <g clip-path="url(#pcl)">${net}</g>
      <path d="M60 40 C 50 30 36 24 28 8 C 42 14 52 22 58 30 C 56 18 58 8 60 2 C 62 8 64 18 62 30 C 68 22 78 14 92 8 C 84 24 70 30 60 40 Z" fill="#4f9a3a"/>`;
  },
  cantaloupe() {
    let net = '';
    for (let i = 0; i < 6; i++) net += `<path d="M${22 + i * 15} 26 C ${32 + i * 15} 50 ${32 + i * 15} 84 ${22 + i * 15} 108" stroke="#fff" stroke-width="1.5" fill="none" opacity="0.5"/>`;
    for (let j = 0; j < 4; j++) net += `<path d="M18 ${44 + j * 16} C 50 ${38 + j * 16} 70 ${50 + j * 16} 102 ${44 + j * 16}" stroke="#fff" stroke-width="1.5" fill="none" opacity="0.5"/>`;
    return _round({ c1: '#ffcb80', c2: '#e08a3c', rx: 42, ry: 42, cy: 66, stem: false, leaf: false, extra: net });
  },
  honeydew() {
    return _round({ c1: '#f0f8b8', c2: '#9cc860', rx: 42, ry: 40, cy: 66, stem: true, leaf: false });
  },
  romaine() {
    const g = _lg('#cdeb86', '#3f8a2a', 0, 0, 0, 1);
    return `<defs>${g.def}</defs>
      <path d="M60 112 C 18 100 10 50 36 14 C 44 36 54 48 60 56 C 66 48 76 36 84 14 C 110 50 102 100 60 112 Z" fill="${g.ref}"/>
      <path d="M60 112 C 40 96 42 60 60 28 C 78 60 80 96 60 112 Z" fill="#b6e068" opacity="0.8"/>
      <path d="M60 110 L60 40 M60 90 L48 72 M60 90 L72 72" stroke="#6aa63a" stroke-width="2" fill="none" opacity="0.5"/>`;
  },
  leek() {
    const g = _lg('#f6fbe6', '#d4e7b0', 0, 0, 1, 0);
    const g2 = _lg('#4f9a3a', '#2f6a1f', 0, 0, 1, 1);
    return `<defs>${g.def}${g2.def}</defs>
      <g transform="rotate(20 60 60)">
      <path d="M50 108 L50 62 L70 62 L70 108 C 66 112 54 112 50 108 Z" fill="${g.ref}"/>
      <path d="M50 64 C 40 40 34 20 38 6 C 50 20 56 40 56 62 Z" fill="${g2.ref}"/>
      <path d="M70 64 C 80 40 86 20 82 6 C 70 20 64 40 64 62 Z" fill="${g2.ref}"/>
      <path d="M52 64 C 54 40 58 24 60 8 C 62 24 66 40 68 64 Z" fill="#6aaf48"/>
      <path d="M52 108 l-4 6 M60 110 v6 M68 108 l4 6" stroke="#bda58a" stroke-width="1.6"/></g>`;
  },
  pumpkin() {
    const g = _rg('#ffa23a', '#d9560f', 0.4, 0.3);
    return `<defs>${g.def}</defs>
      <ellipse cx="60" cy="70" rx="46" ry="38" fill="${g.ref}"/>
      <path d="M60 32 C 46 50 46 90 60 108 M60 32 C 74 50 74 90 60 108" stroke="#b8470a" stroke-width="2" fill="none" opacity="0.4"/>
      <ellipse cx="36" cy="70" rx="14" ry="34" fill="#ffb862" opacity="0.35"/><ellipse cx="84" cy="70" rx="14" ry="34" fill="#c94f0e" opacity="0.2"/>
      <path d="M54 34 C 54 22 66 22 66 34 Z" fill="#5a7a2e"/><path d="M62 28 q 6 -6 10 -2" stroke="#5a7a2e" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  },
  minimelon() {
    return FRUITS.watermelon(0.86);
  },
  watermelon(s = 1) {
    const g = _rg('#7cc45a', '#1f6a2a', 0.4, 0.3);
    return `<defs>${g.def}</defs><g transform="translate(${60 - 60 * s} ${64 - 64 * s}) scale(${s})">
      <ellipse cx="60" cy="64" rx="48" ry="42" fill="${g.ref}"/>
      <path d="M60 22 C 46 42 46 86 60 106 M60 22 C 74 42 74 86 60 106 M32 32 C 24 52 26 80 38 98 M88 32 C 96 52 94 80 82 98" stroke="#1b5a22" stroke-width="5" fill="none" opacity="0.5" stroke-linecap="round"/>
      ${_shine(38, 42, 12, 6, -30, 0.35)}</g>`;
  }
};

function fruitSVG(key, cls = '') {
  const fn = FRUITS[key] || FRUITS.apple;
  return `<svg viewBox="0 0 120 120" class="fruit-svg ${cls}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${fn()}</svg>`;
}
