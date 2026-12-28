// Real-machine view: the PC-E200 front panel, laid out in the coordinate system of a 1900x890 drawing
// and scaled to fit the window (rotated 90° in a portrait window).
export const DEVICE_W = 1900, DEVICE_H = 890;

// key: [id, label, x, y, w, h, class]   (x, y = centre)
const row = (y, list) => list.map(([id, label, x, w = 68, h = 52, cls = '']) => [id, label, x, y, w, h, cls]);
export const DEVICE_KEYS = [
  ...row(570, [['ON', 'ON', 163], ['Q', 'Q', 280], ['W', 'W', 372], ['E', 'E', 464], ['R', 'R', 556], ['T', 'T', 648], ['Y', 'Y', 740], ['U', 'U', 832],
    ['I', 'I', 924], ['O', 'O', 1016], ['P', 'P', 1108], ['BS', 'BS', 1192, 68, 50, 'small']]),
  ...row(656, [['OFF', 'OFF', 163, 68, 52, 'small'], ['A', 'A', 300], ['S', 'S', 392], ['D', 'D', 484], ['F', 'F', 576], ['G', 'G', 668], ['H', 'H', 760],
    ['J', 'J', 852], ['K', 'K', 944], ['L', 'L', 1036], ['INS', 'INS', 1180, 86, 48, 'small']]),
  ...row(742, [['BASIC', 'BASIC', 156, 70, 48, 'green'], ['TEXT', 'TEXT', 248, 70, 48, 'green'], ['Z', 'Z', 340], ['X', 'X', 432], ['C', 'C', 524],
    ['V', 'V', 616], ['B', 'B', 708], ['N', 'N', 800], ['M', 'M', 892], [',', ',', 984], [';', ';', 1074], ['CONS', 'CONST', 1180, 86, 48, 'small']]),
  ...row(826, [['SHIFT', 'SHIFT', 172, 112, 48, 'tan small'], ['CAPS', 'CAPS', 290, 68, 50, 'small'], ['KANA', 'カナ', 384, 70, 50, 'small'],
    ['TAB', 'TAB', 504, 100, 48, 'small'], ['SPACE', 'SPACE', 664, 146, 50], ['DOWN', '↓', 800], ['UP', '↑', 892], ['LEFT', '◀', 984], ['RIGHT', '▶', 1074],
    ['ANS', 'ANS', 1180, 86, 48, 'small']]),
  ...row(270, [['2ND', '2nd F', 1314, 66, 44, 'tan small'], ['SIN', 'sin', 1403], ['COS', 'cos', 1492], ['TAN', 'tan', 1581], ['FSE', 'F↔E', 1670], ['CCE', 'CLS', 1759, 68, 44, 'red']]
    .map(([id, l, x, w = 68, h = 44, c = '']) => [id, l, x, w, h, 'sci ' + c])),
  ...row(350, [['NPR', '<i>n</i>P<i>r</i>'], ['DEG', '➝DEG'], ['LN', 'ln'], ['LOG', 'log'], ['1/X', '1/<i>x</i>'], ['MDF', 'MDF']].map(([id, l], i) => [id, l, 1314 + 89 * i, 68, 44, 'sci'])),
  ...row(430, [['PI', 'π'], ['SQR', '√‾'], ['SQU', '<i>x</i>²'], ['^', '<i>y</i><sup><i>x</i></sup><sub>∧</sub>'], ['(', '('], [')', ')']].map(([id, l], i) => [id, l, 1314 + 89 * i, 68, 44, 'sci'])),
  ...row(532, [['7', '7'], ['8', '8'], ['9', '9'], ['/', '/']].map(([id, l], i) => [id, l, 1324 + 109 * i, 82, 64, 'num'])),
  ...row(628, [['4', '4'], ['5', '5'], ['6', '6'], ['*', '∗']].map(([id, l], i) => [id, l, 1324 + 109 * i, 82, 64, 'num'])),
  ...row(724, [['1', '1'], ['2', '2'], ['3', '3'], ['-', '−']].map(([id, l], i) => [id, l, 1324 + 109 * i, 82, 64, 'num'])),
  ...row(820, [['0', '0'], ['.', '•'], ['=', 'E<i>x</i>p'], ['+', '+']].map(([id, l], i) => [id, l, 1324 + 109 * i, 82, 64, 'num'])),
  ['RM', 'R·CM', 1760, 532, 76, 58, 'blue'], ['M+', 'M+', 1760, 628, 76, 58, 'blue'], ['ENTER', '↵', 1760, 772, 76, 160, 'num enter'],
];

// legends printed on the body above a key: id -> text (orange)
export const LEGENDS = {
  Q: '!', W: '"', E: '#', R: '$', T: '%', Y: '&amp;', U: "'", I: '&lt;', O: '&gt;', P: '@',
  A: '[', S: ']', D: '{', F: '}', G: '¥', H: '¦', J: '~', K: '⌸', L: '=', INS: 'DEL',
  Z: 'INPUT', X: 'PRINT', C: 'CONT', V: 'RUN', B: 'LIST', N: 'SAVE', M: 'LOAD', ',': '?', ';': ':',
  SIN: 'sin<sup>-1</sup>', COS: 'cos<sup>-1</sup>', TAN: 'tan<sup>-1</sup>', FSE: 'DIGIT', CCE: 'CA',
  NPR: '<i>n</i>C<i>r</i>', DEG: '➝D.MS', LN: '<i>e<sup>x</sup></i>', LOG: '10<sup><i>x</i></sup>', '1/X': '<i>n</i>!', MDF: 'STAT',
  PI: 'RND', SQR: '³√‾', SQU: '<i>x</i>³', '^': '➝<i>rθ</i>', '(': '➝<i>xy</i>',
  '-': '(−)', '.': 'DRG', 'M+': 'M−', ENTER: 'P↔NP',
};

const el = (parent, cls, html, x, y, w, h) => {
  const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html;
  Object.assign(d.style, { left: x + 'px', top: y + 'px' });
  if (w !== undefined) d.style.width = w + 'px';
  if (h !== undefined) d.style.height = h + 'px';
  parent.appendChild(d); return d;
};

/** Builds the panel into `root`. `bind(button, id)` attaches the key behaviour. Returns the LCD slot element. */
export function buildDevice(root, bind) {
  root.textContent = '';
  el(root, 'd-ridge', '', 150, 6, 1700, 46);
  el(root, 'd-plate', '', 150, 52, 1700, 112);
  el(root, 'd-sharp', 'SHARP', 212, 72);
  el(root, 'd-model', 'POCKET COMPUTER&emsp;PC-E200', 500, 100);
  el(root, 'd-pfile', 'PROGRAM FILE', 1285, 112);
  el(root, 'd-bezel', '', 130, 176, 1086, 340);
  for (const y of [300, 345, 390]) el(root, 'd-dot', '', 80, y, 16, 16);
  // LCD: 24 columns x 6 rows (31.5 x 42 units per character); the marks around it follow that grid
  const scale = el(root, 'd-scale', '', 295, 185, 756, 24);
  for (let i = 0; i < 24; i++) { const s = document.createElement('span'); s.textContent = i % 5 ? '·' : String(i); s.style.left = (i * 31.5 + 16) + 'px'; scale.appendChild(s); }
  for (const x of [182, 1140]) for (let i = 0; i < 6; i++) el(root, 'd-tick', '', x, 245 + 42 * i, 24, 3);
  const slot = el(root, 'd-glass', '', 224, 210, 898, 294);
  el(root, 'd-lcdline', '', 60, 522, 1180, 3);
  el(root, 'd-onbar', '', 129, 595, 68, 36);
  el(root, 'd-white', 'BREAK', 129, 516, 68);
  el(root, 'd-white', 'RESET', 196, 612, 80);
  el(root, 'd-casl', 'CASL', 213, 692, 70);
  el(root, 'd-playback', '<span>PLAY&nbsp;BACK</span>', 944, 794, 170, 62);
  el(root, 'd-stat', '', 1721, 305, 76, 76);
  for (const [id, label, x, y, w, h, cls] of [...DEVICE_KEYS, ['RESET', '', 236, 656, 34, 34, 'hole']]) {
    const b = document.createElement('button');
    b.className = 'dkey ' + cls; b.innerHTML = label; b.dataset.key = id; b.setAttribute('aria-label', id);
    Object.assign(b.style, { left: (x - w / 2) + 'px', top: (y - h / 2) + 'px', width: w + 'px', height: h + 'px' });
    root.appendChild(b); bind(b, id);
    if (LEGENDS[id]) el(root, 'd-legend' + (id === 'MDF' ? ' stat' : ''), LEGENDS[id], x - 60, y - h / 2 - 30, 120);
  }
  return slot;
}

/** Scales (and in a tall stage rotates) the panel to fill `stage`. */
export function fitDevice(stage, root) {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const rot = h > w;
  const s = rot ? Math.min(w / DEVICE_H, h / DEVICE_W) : Math.min(w / DEVICE_W, h / DEVICE_H);
  root.style.transform = `translate(-50%,-50%) ${rot ? 'rotate(-90deg) ' : ''}scale(${s})`;
}
