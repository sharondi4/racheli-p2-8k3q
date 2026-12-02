/* סט אייקונים קווי (SVG) – במקום אימוג'ים */
const ICONS = {
  home: '<path d="M3.5 11 12 3.5l8.5 7.5"/><path d="M5.5 9.8V20h4.5v-5.5h4V20h4.5V9.8"/>',
  list: '<rect x="5" y="4" width="14" height="17" rx="2.2"/><path d="M9 3h6v3H9z"/><path d="M8.5 11.5h7M8.5 15.5h5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15.5" rx="2.2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="M8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.2h.01M12 17.2h.01"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  heart: '<path d="M12 20.2S4.5 15.6 4.5 9.9A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.7c0 5.700-7.500 10.300-7.500 10.300z"/>',
  drop: '<path d="M12 3.2s6 6.300 6 10.800a6 6 0 0 1-12 0C6 9.500 12 3.200 12 3.200z"/>',
  dna: '<path d="M7 3.5c0 4.500 10 4.500 10 8.500s-10 4-10 8.500"/><path d="M17 3.5c0 4.500-10 4.500-10 8.500s10 4 10 8.500"/><path d="M8.600 7h6.800M8.600 17h6.800"/>',
  syringe: '<path d="m18 2.500 3.500 3.500M16 4.500l3.500 3.500M17.800 6.200 8.500 15.500l-3 .5.500-3 9.300-9.300M5.500 18.500 3 21M9.500 11.500l3 3"/>',
  pulse: '<path d="M3 12h4l2.500-6 4.500 12 2.500-6H21"/>',
  scan: '<path d="M12 20.500 3.800 8.200a14.500 14.500 0 0 1 16.400 0z"/><path d="M7.800 12.800a7 7 0 0 1 8.400 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  edit: '<path d="M4 20h4L19.200 8.800a2 2 0 0 0 0-2.800l-1.200-1.200a2 2 0 0 0-2.800 0L4 16z"/><path d="m13.500 6.500 4 4"/>',
  trash: '<path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l.9 13h9.200l.9-13"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.800h.01"/>',
  alert: '<path d="M12 3.500 2.800 19.500h18.400z"/><path d="M12 10v4.500M12 17.200h.01"/>',
  spark: '<path d="M12 3.500 13.900 9l5.600 1.900-5.600 1.900L12 18.300l-1.900-5.500L4.500 10.900 10.100 9z"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 8.500V6a1.500 1.500 0 0 0-1.500-1.500H6A1.500 1.500 0 0 0 4.500 6v8A1.500 1.500 0 0 0 6 15.500h2.500"/>',
  upload: '<path d="M12 16V4.500M7.500 9 12 4.500 16.500 9M4.500 19.500h15"/>',
  chevL: '<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>',
  chevR: '<path d="m9.500 5.500 6.500 6.500-6.500 6.500"/>',
  cloud: '<path d="M7 18.500a4.500 4.500 0 0 1-.6-8.960A6 6 0 0 1 18 10.500a4 4 0 0 1-.5 8z"/>',
  phone: '<rect x="7" y="2.800" width="10" height="18.400" rx="2.400"/><path d="M11 18.500h2"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-5 6-8 10-10"/>',
  baby: '<circle cx="12" cy="12" r="8.500"/><path d="M9 10.300h.01M15 10.300h.01"/><path d="M9.500 14.500c1.500 1.400 3.500 1.400 5 0"/><path d="M11 3.700c.2-1 1.300-1.500 2-1"/>',
  book: '<path d="M5 4.500h8a3 3 0 0 1 3 3v13a2.500 2.500 0 0 0-2.500-2.500H5z"/><path d="M16 7.500h3v13h-3.500"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.500l3.500 2"/>',
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.200"/><circle cx="9" cy="10" r="1.700"/><path d="m4.500 18 5-4.500 3.500 3 3-2.500 3.500 3"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
  ruler: '<path d="m4 15.500 11.500-11.500 4.500 4.500L8.500 20z"/><path d="m8 12 2.200 2.200M11 9l1.600 1.600M14 6l2.200 2.200"/>',
  download: '<path d="M12 4v11.500M7.500 11 12 15.500 16.500 11M4.500 19.500h15"/>'
};
function ic(name, size) {
  size = size || 20;
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
const KIND_ICON_NAME = { us: 'scan', blood: 'drop', genetic: 'dna', vax: 'syringe', visit: 'pulse', custom: 'list' };
const kindIc = (k, s) => ic(KIND_ICON_NAME[k] || 'list', s);
