/* אנימציית עובר ב-SVG, משתנה לפי שבוע הריון (4–40). */
let _fid = 0;
const _clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function fetusStage(w) {
  if (w <= 5) return { key: 'tiny', label: w <= 4 ? 'שק הריון ודיסקה עוברית' : 'עובר קטנטן בצורת פסיק' };
  if (w <= 9) return { key: 'embryo', label: 'שלב עוברי מוקדם' };
  if (w <= 13) return { key: 'early', label: 'עובר צעיר' };
  if (w <= 27) return { key: 'mid', label: 'עובר בשליש השני' };
  return { key: 'late', label: 'עובר בשליש השלישי' };
}

function fetusSVG(week, opts) {
  opts = opts || {};
  const id = 'ft' + (++_fid);
  const w = _clamp(week, MIN_WEEK, MAX_WEEK);
  const bpm = fetalHR(w);
  const beat = bpm ? (60 / bpm).toFixed(3) : 1;
  const skin1 = '#fdd2bf', skin2 = '#eca58f', line = '#d98b77';

  const sh = (d, wd) =>
    `<path d="${d}" fill="none" stroke="${line}" stroke-width="${(wd + 3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="url(#${id}s)" stroke-width="${wd.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const circ = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="url(#${id}s)" stroke="${line}" stroke-width="1.6"/>`;
  const ell = (x, y, rx, ry, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="url(#${id}s)" stroke="${line}" stroke-width="1.6" transform="rotate(${rot} ${x} ${y})"/>`;

  const heart = (x, y, sc, op) => bpm ? `
    <g transform="translate(${x} ${y})" opacity="${op}">
      <circle r="6" fill="none" stroke="#ff5c7a" stroke-width="1.5">
        <animate attributeName="r" values="4;22" dur="${beat}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.7;0" dur="${beat}s" repeatCount="indefinite"/>
      </circle>
      <g><animateTransform attributeName="transform" type="scale" values="1;1.4;1;1.18;1" keyTimes="0;0.14;0.3;0.44;1" dur="${beat}s" repeatCount="indefinite"/>
        <path d="M0 ${5 * sc} C ${-9 * sc} ${-1 * sc} ${-6 * sc} ${-9 * sc} 0 ${-4 * sc} C ${6 * sc} ${-9 * sc} ${9 * sc} ${-1 * sc} 0 ${5 * sc} Z" fill="#ff3d63"/>
      </g></g>` : '';

  let fig = '';
  let P = {}; // מיקומי סימונים: [x, y, הזזת-סימון-x, הזזת-סימון-y]
  let scale = 1;
  const st = fetusStage(w).key;

  if (st === 'tiny') {
    scale = 2.0;
    if (w <= 4) {
      fig = `
        <circle cx="0" cy="0" r="34" fill="#fff6e2" opacity="0.7" stroke="#f0c9a8" stroke-width="2" stroke-dasharray="3 3"/>
        <circle cx="12" cy="-10" r="11" fill="#ffe08a" stroke="#e5b85a" stroke-width="1.6"/>
        <ellipse cx="-8" cy="6" rx="17" ry="7" fill="url(#${id}s)" stroke="${line}" stroke-width="1.5" transform="rotate(-18 -8 6)"/>`;
    } else {
      P = { heart: [-4, -4, 24, -20], brain: [-20, -14, -22, -12], tail: [12, 26, 22, 10] };
      fig = `
        <circle cx="26" cy="-24" r="14" fill="#ffe08a" stroke="#e5b85a" stroke-width="1.6"/>
        <path d="M14 -16 C 8 -8 6 -2 4 2" stroke="#e5b85a" stroke-width="2.5" fill="none"/>
        ${sh('M-16,-6 C 6,-22 28,2 10,26', 15)}
        ${circ(-18, -10, 12)}
        <circle cx="-22" cy="-13" r="2.2" fill="#4a2c28"/>
        ${heart(-4, -4, 0.45, 0.95)}`;
    }
  } else if (st === 'embryo') {
    const u = (w - 6) / 3;
    scale = lerp(0.95, 1.3, u);
    const hr = lerp(30, 32, u), bw = lerp(30, 34, u);
    const armL = lerp(5, 15, u), armW = lerp(6, 9, u);
    P = {
      brain: [-6, -34 - hr * 0.55, 18, -22],
      eyes: [-12 - hr * 0.5, -38, -22, -10],
      ears: [-12 + hr * 0.4, -30, 26, -6],
      face: [-12 - hr * 0.7, -26, -22, 14],
      hands: [14 - armL * 0.2, -6 + armL, -24, 14],
      feet: [34 + armL * 0.7, 38 + armL * 0.7, 20, 8],
      heart: [10, 8, 26, -12],
      tail: [-6, 58, -22, 8]
    };
    fig = `
      ${sh('M26,50 C 18,60 6,62 -8,56', lerp(16, 6, u))}
      ${sh('M-6,-12 C 30,-14 46,26 26,50', bw)}
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 36 38; 8 36 38; 0 36 38" dur="7s" repeatCount="indefinite"/>
        ${sh(`M34,38 L${34 + armL * 0.7},${38 + armL * 0.7}`, armW)}
      </g>
      ${circ(-12, -34, hr)}
      <circle cx="${-12 - hr * 0.5}" cy="-38" r="3.6" fill="#3b2220"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 14 -6; -10 14 -6; 0 14 -6" dur="5.5s" repeatCount="indefinite"/>
        ${sh(`M14,-6 L${14 - armL * 0.2},${-6 + armL}`, armW)}
      </g>
      ${heart(10, 8, 0.8, 0.9)}`;
  } else {
    const t = _clamp((w - 10) / 30);
    scale = lerp(0.9, 1.55, Math.pow(_clamp((w - 10) / 26), 0.8));
    const rh = lerp(31, 34, t), tw = lerp(28, 58, t), aw = lerp(8, 17, t), lw = aw * 1.15;
    const hx = -34, hy = -34;
    const fingers = w >= 11;
    const kicking = w >= 12;
    P = {
      brain: [hx + rh * 0.35, hy - rh * 0.7, 20, -20],
      eyes: [hx - rh * 0.55, hy - 3, -24, -14],
      face: [hx - rh * 0.8, hy + rh * 0.5, -30, 2],
      ears: [hx + rh * 0.18, hy + 2, 12, -30],
      hands: [-52, -8, -22, 28],
      feet: [-34, 36, -2, 36],
      heart: [8, 4, 30, -22],
      lungs: [26, -12, 34, -6],
      gut: [30, 34, 34, 14],
      skin: [46, 14, 26, 0]
    };
    const hand = fingers ? [[-9, -11], [-3, -14], [4, -12]].map(([dx, dy]) =>
      `<line x1="-52" y1="-8" x2="${-52 + dx * (0.55 + t * 0.45)}" y2="${-8 + dy * (0.55 + t * 0.45)}" stroke="${line}" stroke-width="${(aw * 0.42 + 2.4).toFixed(1)}" stroke-linecap="round"/><line x1="-52" y1="-8" x2="${-52 + dx * (0.55 + t * 0.45)}" y2="${-8 + dy * (0.55 + t * 0.45)}" stroke="url(#${id}s)" stroke-width="${(aw * 0.42).toFixed(1)}" stroke-linecap="round"/>`).join('') : '';
    const toes = fingers ? [[-5, -6], [-7, -1], [-6, 5]].map(([dx, dy], i) =>
      `<circle cx="${-34 + dx * (0.8 + t * 0.4)}" cy="${36 + dy * (0.8 + t * 0.4)}" r="${(lw * 0.2 + 0.5).toFixed(1)}" fill="url(#${id}s)" stroke="${line}" stroke-width="1"/>`).join('') : '';
    const hair = w >= 19 ? [0, 1, 2, 3, 4, 5].map(i => {
      const a = (-150 + i * 26) * Math.PI / 180;
      const x1 = hx + Math.cos(a) * rh * 0.96, y1 = hy + Math.sin(a) * rh * 0.96;
      const x2 = hx + Math.cos(a) * rh * 1.14, y2 = hy + Math.sin(a) * rh * 1.14;
      return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q ${((x1 + x2) / 2 + 2).toFixed(1)} ${((y1 + y2) / 2 - 2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#a46a4a" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.8"/>`;
    }).join('') : '';
    const cord = `
      <path d="M6,20 C -4,80 40,112 86,100" stroke="#d9929e" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M6,20 C -4,80 40,112 86,100" stroke="#f6c4cb" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="5 7"/>`;
    const animLeg = (kickId) => kicking ? `
      <animateTransform attributeName="transform" type="rotate" values="0 28 44; -7 28 44; 0 28 44; 5 28 44; 0 28 44" dur="8s" repeatCount="indefinite"/>` : '';
    const kickLeg = (n) => kicking ? `<animateTransform id="${id}legK${n}" attributeName="transform" type="rotate" additive="sum" values="0 28 44; -22 28 44; 6 28 44; -14 28 44; 0 28 44" dur="0.9s" begin="indefinite" fill="remove"/>` : '';
    const kickArm = kicking ? `<animateTransform id="${id}armK" attributeName="transform" type="rotate" additive="sum" values="0 -2 -6; 16 -2 -6; -6 -2 -6; 10 -2 -6; 0 -2 -6" dur="0.9s" begin="indefinite" fill="remove"/>` : '';
    fig = `
      ${cord}
      <g>${animLeg()}<g>${kickLeg(1)}${sh('M34,38 C 20,54 -4,52 -18,32', lw * 0.92)}</g></g>
      ${sh('M-14,-24 C 22,-34 50,0 38,32 C 34,44 26,52 18,56', tw)}
      <ellipse cx="30" cy="8" rx="${(tw * 0.22).toFixed(1)}" ry="${(tw * 0.55).toFixed(1)}" fill="#fff" opacity="0.2" transform="rotate(12 30 8)"/>
      ${heart(8, 4, 0.7, w < 20 ? 0.75 : 0.5)}
      <g>${animLeg()}<g>${kickLeg(2)}
        ${sh('M28,46 C 8,66 -22,60 -34,36', lw)}
        ${ell(-34, 36, lw * 0.85, lw * 0.62, -30)}${toes}
      </g></g>
      ${circ(hx, hy, rh)}
      ${hair}
      ${ell(hx + rh * 0.18, hy + 2, rh * 0.13, rh * 0.2, 10)}
      <circle cx="${(hx - rh * 0.55).toFixed(1)}" cy="${(hy + rh * 0.28).toFixed(1)}" r="${(rh * 0.2).toFixed(1)}" fill="#f07f80" opacity="0.32"/>
      <path d="M${(hx - rh * 0.62).toFixed(1)} ${(hy - 3).toFixed(1)} q ${(rh * 0.17).toFixed(1)} ${(rh * 0.17).toFixed(1)} ${(rh * 0.34).toFixed(1)} 0" stroke="#6b3f38" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${circ((hx - rh + 1.5).toFixed(1) * 1, hy + 4, 3.4)}
      <path d="M${(hx - rh * 0.8).toFixed(1)} ${(hy + rh * 0.5).toFixed(1)} q ${(rh * 0.14).toFixed(1)} ${(rh * 0.1).toFixed(1)} ${(rh * 0.28).toFixed(1)} 0" stroke="#b5584d" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g><animateTransform attributeName="transform" type="rotate" values="0 -2 -6; 4 -2 -6; 0 -2 -6; -3 -2 -6; 0 -2 -6" dur="6s" repeatCount="indefinite"/>
        <g>${kickArm}
          ${sh('M-2,-6 C -20,10 -44,10 -52,-8', aw)}
          ${circ(-52, -8, aw * 0.85)}${hand}
        </g></g>`;
  }

  const sc = scale;
  const pinList = opts.pins === false ? [] : featuresFor(w).filter(f => P[f.id]);
  const pinsSvg = pinList.length ? `<g class="pins">` + pinList.map(f => {
    const [x, y, dx, dy] = P[f.id];
    const mx = x + dx / sc, my = y + dy / sc, r = 9 / sc;
    return `<g class="pin" data-pin="${f.id}">
      <line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#fff" stroke-width="${(1.6 / sc).toFixed(2)}" stroke-linecap="round"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.6 / sc).toFixed(2)}" fill="#fff" stroke="#b8445f" stroke-width="${(1.2 / sc).toFixed(2)}"/>
      ${f.isNew ? `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="#f2b24c" stroke-width="${(2 / sc).toFixed(2)}"><animate attributeName="r" values="${r.toFixed(1)};${(r * 1.9).toFixed(1)}" dur="1.8s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.9;0" dur="1.8s" repeatCount="indefinite"/></circle>` : ''}
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${r.toFixed(1)}" fill="${f.isNew ? '#e0932b' : '#b8445f'}" stroke="#fff" stroke-width="${(1.6 / sc).toFixed(2)}"/>
      <text x="${mx.toFixed(1)}" y="${(my + 0.5 / sc).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${(10 / sc).toFixed(1)}" font-weight="700" fill="#fff" font-family="Heebo, Arial, sans-serif">${f.n}</text>
    </g>`;
  }).join('') + '</g>' : '';

  const bubbles = [[60, 220, 5, 11], [95, 250, 3, 8], [205, 235, 4, 13], [235, 200, 6, 10], [180, 262, 3, 9], [120, 270, 4, 12]]
    .map(([x, y, r, d]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.4"><animateTransform attributeName="transform" type="translate" values="0 0; ${(x % 7) - 3} -190" dur="${d}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.5;0" dur="${d}s" repeatCount="indefinite"/></circle>`).join('');

  const breathe = w >= 12 ? `<animateTransform attributeName="transform" type="scale" values="1;1.018;1" dur="4.2s" repeatCount="indefinite"/>` : '';

  return `<svg viewBox="0 0 300 300" class="fetus-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="איור עובר בשבוע ${w}" data-kick="${id}">
    <defs>
      <radialGradient id="${id}f" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#fff3ec"/><stop offset="0.65" stop-color="#ffd9cb"/><stop offset="1" stop-color="#f5aa9c"/></radialGradient>
      <linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="-60" y1="-60" x2="70" y2="70"><stop offset="0" stop-color="${skin1}"/><stop offset="1" stop-color="${skin2}"/></linearGradient>
      <clipPath id="${id}c"><circle cx="150" cy="150" r="136"/></clipPath>
    </defs>
    <circle cx="150" cy="150" r="140" fill="#f5b3a6" opacity="0.5"/>
    <circle cx="150" cy="150" r="136" fill="url(#${id}f)"/>
    <g clip-path="url(#${id}c)">
      <ellipse cx="105" cy="82" rx="70" ry="28" fill="#fff" opacity="0.28" transform="rotate(-28 105 82)"/>
      ${bubbles}
      <g transform="translate(150 150)">
        <g><animateTransform attributeName="transform" type="translate" values="0 0; 5 -7; -4 -3; 0 0" dur="10s" repeatCount="indefinite"/>
          <g><animateTransform attributeName="transform" type="rotate" values="-4 0 0; 4 0 0; -4 0 0" dur="12s" repeatCount="indefinite"/>
            <g class="fetus-body" transform="scale(${scale.toFixed(3)})">
              <g>${breathe}${fig}</g>
              ${pinsSvg}
            </g>
          </g>
        </g>
      </g>
    </g>
    <circle cx="150" cy="150" r="136" fill="none" stroke="#ec9a8c" stroke-width="3" opacity="0.6"/>
  </svg>`;
}

function fetusKick(svgEl) {
  if (!svgEl) return;
  const id = svgEl.getAttribute('data-kick');
  ['legK1', 'legK2', 'armK'].forEach(k => {
    const el = svgEl.querySelector('#' + id + k);
    if (el && el.beginElement) { try { el.beginElement(); } catch (e) { /* ignore */ } }
  });
}
