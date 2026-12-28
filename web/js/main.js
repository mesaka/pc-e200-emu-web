import { Machine } from './machine.js';
import { BasicMachine } from './basic/machine.js';
import { fmtNum, fmtBase } from './basic/interp.js';
import { KEY_ROWS, KEY_MATRIX, CODE_MAP, CHAR_KEY } from './keymap.js';
import { SAMPLES } from './samples.js';
import { parseHex, parseBin, looksLikeHex } from './hex.js';
import { AudioRenderer } from './audio.js';
import { buildDevice, fitDevice } from './device.js';

const $ = id => document.getElementById(id);
const canvas = $('lcd'), ctx = canvas.getContext('2d');
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---- audio
let actx = null;
function ensureAudio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 }); } catch { actx = new (window.AudioContext || window.webkitAudioContext)(); } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(freq = 2700, ms = 100) {
  try {
    ensureAudio();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square'; o.frequency.value = freq; g.gain.value = 0.05;
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + ms / 1000);
  } catch {}
}

let mode = store.get('mode') || 'basic';
let z80Prog = null, audio = null, audioNext = 0;
let m, romData = null;
$('mode').value = mode;

function makeMachine() {
  mode = $('mode').value; store.set('mode', mode);
  const rom = mode === 'rom', z80 = mode === 'z80', basic = mode === 'basic';
  $('modelWrap').hidden = !rom; $('romWrap').hidden = !rom; $('speedWrap').hidden = !basic; $('progPane').hidden = !basic;
  $('z80Pane').hidden = !z80;
  if (rom) { m = new Machine($('model').value); if (romData) m.loadROM(romData); }
  else if (z80) {
    const clock = Math.max(100, Number($('z80Clock').value) || 8000) * 1000;
    m = new Machine('pcg850v', { flat: true, clock, lcdScales: Number($('z80Scales').value) || 4, refresh: Math.max(30, Number($('z80Refresh').value) || 120) });
    audio = new AudioRenderer(clock, actx ? actx.sampleRate : 44100, $('z80Audio').value === 'stereo' ? 'stereo' : 'mono');
    audioNext = 0;
    if (z80Prog) m.setProgram(z80Prog.segs, parseInt($('z80Entry').value, 16) || z80Prog.start);
  }
  else m = new BasicMachine({ speed: Number($('speed').value), onBeep: beep });
  canvas.width = m.lcd.W; canvas.height = m.lcd.H;
  canvas.style.aspectRatio = `${m.lcd.W}/${m.lcd.H}`;
  applyLayout(); buildCalc(); status();
}
function status() {
  $('status').textContent = mode === 'basic' ? 'BASIC 稼働中'
    : mode === 'z80' ? (z80Prog ? (m.cpu.halted ? '停止 (HALT)' : '実行中') : 'プログラム未読み込み')
    : (m.romLoaded ? `${m.model.name} 稼働中` : 'ROM未読み込み');
}

// ---- soft keyboard
// key colours follow the real machine: black number keys, dark grey letters, grey system keys,
// teal BASIC/TEXT, orange 2ndF, pink ON
function keyClass(l) {
  const u = String(l).toUpperCase();
  if (u === 'ON') return 'k-on';
  if (u === 'OFF') return 'k-off';
  if (u === 'BASIC' || u === 'TEXT') return 'k-teal';
  if (u === '2ND' || u === '2NDF') return 'k-second';
  if (u === 'ENTER' || u === 'RETURN') return 'k-enter';
  if (/^[0-9]$/.test(u) || u === '.' || u === '=') return 'k-num';
  if (/^[A-Z]$/.test(u)) return 'k-alpha';
  if (u.length === 1 && !/[A-Z0-9]/.test(u)) return 'k-sym';
  if (['SHIFT', 'CAPS', 'KANA', 'TAB', 'SPACE', 'BS', 'DEL', 'INS', 'CONS', 'CCE', 'FSE', 'BREAK', 'DOWN', 'UP', 'LEFT', 'RIGHT', '←', '→', '↑', '↓'].includes(u)) return 'k-sys';
  return 'k-fn';
}
const keysEl = $('keys');
// ---- tabbed layout (all screen sizes, no page scrolling): left tabs (実機/コード/電卓) + right keyboard tabs (機能/通常/数字/ゲーム)
const portraitMQ = matchMedia('(orientation: portrait) and (max-width: 900px)');
const press = (name, d) => { if (name === 'SHIFT') m.setShift(d); else if (name === 'ON') m.setOn(d); else { const k = KEY_MATRIX[name]; if (k) m.setKey(k[0], k[1], d); } };
function makeKey(parent, label, down, up, cls, area) {
  const b = document.createElement('button'); b.textContent = label; b.className = 'key ' + keyClass(label) + (cls ? ' ' + cls : '') + (label.length > 5 ? ' l6' : label.length === 5 ? ' l5' : '');
  if (area) b.style.gridArea = area;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); down(); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (b.classList.contains('down')) { b.classList.remove('down'); up(); } });
  b.addEventListener('contextmenu', e => e.preventDefault());
  parent.appendChild(b); return b;
}
// spec: string (label = key) or {l: label, k: BASIC key, n: matrix key name, t: text to type (BASIC), w: column span, a: grid-area}
function specKey(parent, sp) {
  const o = typeof sp === 'string' ? { l: sp } : sp, cls = o.w ? 'w' + o.w : '';
  if (mode === 'basic') {
    const act = o.t !== undefined ? () => m.type(o.t) : () => m.key(o.k ?? o.n ?? o.l);
    return makeKey(parent, o.l, act, () => {}, cls, o.a);
  }
  const n = o.n ?? o.k ?? o.l;
  return makeKey(parent, o.l, () => press(n, true), () => press(n, false), cls, o.a);
}
const dir = (l, k, a) => ({ l, k, n: k, a });
const GAME_KEYS = [
  dir('↑', 'UP', '1/2'), dir('←', 'LEFT', '2/1'), dir('→', 'RIGHT', '2/3'), dir('↓', 'DOWN', '3/2'),
  { l: 'Z', a: '1/5' }, { l: 'X', a: '1/6' }, mode_brk('1/7'),
  { l: 'SPACE', k: ' ', n: 'SPACE', a: '2/5/3/8' }, { l: 'ENTER', a: '3/5/4/8' },
];
function mode_brk(a) { return mode === 'basic' ? { l: 'BREAK', k: 'BREAK', a } : { l: 'ON', a }; }
// Each tab: columns + keys. Matrix modes (Z80/ROM) use the real key names; BASIC mode types characters/keywords.
function keyTabs() {
  const basic = mode === 'basic';
  const kw = ['PRINT', 'INPUT', 'IF', 'THEN', 'ELSE', 'FOR', 'TO', 'STEP', 'NEXT', 'GOTO', 'GOSUB', 'RETURN', 'END', 'DATA', 'READ', 'DIM', 'REM']
    .map(t => ({ l: t, t: t + ' ' }));
  const run = ['RUN', 'LIST', 'NEW', 'CONT', 'CLS'].map(t => ({ l: t, t: t + '\r' }));
  return {
    main: basic
      ? { cols: 7, keys: [{ l: 'BREAK', k: 'BREAK' }, { l: 'BS', k: 'BS' }, { l: 'ENTER', k: 'ENTER', w: 2 }, { l: 'SPACE', k: ' ', w: 2 }, ...run, ...kw] }
      : { cols: 8, keys: ['ON', 'OFF', 'SHIFT', '2ND', 'BASIC', 'TEXT', 'CAPS', 'KANA', 'TAB', 'CONS', 'INS', 'DEL', 'CCE', 'FSE', 'BS', 'ENTER',
          'M+', 'RM', 'SIN', 'COS', 'TAN', 'LN', 'LOG', 'PI', 'NPR', 'DEG', 'SQR', 'SQU', '^', '1/X', 'MDF', 'SPACE'] },
    abc: basic
      ? { cols: 10, keys: [...'QWERTYUIOP', ...'ASDFGHJKL;', ...'ZXCVBNM,.:', ...'"\'$?!@#%&_', { l: 'SPACE', k: ' ', w: 6 }, { l: 'BS', k: 'BS', w: 2 }, { l: 'ENTER', k: 'ENTER', w: 2 }] }
      : { cols: 10, keys: [...'QWERTYUIOP', ...'ASDFGHJKL;', 'SHIFT', ...'ZXCVBNM', ',', 'BS', 'CAPS', 'KANA', { l: 'SPACE', w: 6 }, { l: 'ENTER', w: 2 }] },
    num: {
      cols: 6, keys: basic
        ? [...'789+-', 'BS', ...'456*/,', ...'123()^', ...'0.=<>', 'ENTER']
        : [...'789+-', 'BS', ...'456*/', 'DEL', ...'123()^', ...'0.=,', 'SPACE', 'ENTER'],
    },
    game: { cols: 7, rows: 3, keys: GAME_KEYS, cls: 'game' },
  };
}
function buildKeys() {
  keysEl.textContent = '';
  {
    keysEl.className = 'tabbed';
    const tabs = keyTabs();
    for (const [name, t] of Object.entries(tabs)) {
      const panel = document.createElement('div');
      panel.className = 'kpanel ' + (t.cls || ''); panel.dataset.p = name;
      panel.style.setProperty('--cols', t.cols); if (t.rows) panel.style.setProperty('--rows', t.rows);
      for (const k of t.keys.filter(Boolean)) specKey(panel, k);
      keysEl.appendChild(panel);
    }
    setRTab(rtab);
    return;
  }
}

// tabs
let ltab = store.get('ltab') || 'real', rtab = store.get('rtab') || 'abc';
function setRTab(t) {
  if (!['main', 'abc', 'num', 'game'].includes(t)) t = 'abc';
  rtab = t; store.set('rtab', t); document.body.dataset.rtab = t;
  $('rtabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  keysEl.querySelectorAll('.kpanel').forEach(p => p.classList.toggle('on', p.dataset.p === t));
}
function setLTab(t) {
  const avail = { real: true, code: mode === 'basic' || mode === 'z80', calc: mode === 'basic' };
  if (!avail[t]) t = 'real';
  ltab = t; store.set('ltab', t); document.body.dataset.ltab = t;
  $('ltabs').querySelectorAll('button').forEach(b => { b.hidden = !avail[b.dataset.t]; b.classList.toggle('on', b.dataset.t === t); });
}
$('ltabs').addEventListener('click', e => { const t = e.target.closest('button'); if (t) setLTab(t.dataset.t); });
$('rtabs').addEventListener('click', e => { const t = e.target.closest('button'); if (t) setRTab(t.dataset.t); });
// layout: real (the machine's front panel) / tabbed: auto (follows the window shape), portrait (stacked), landscape (side by side)
let layoutPref = store.get('view'); if (!['real', 'auto', 'portrait', 'landscape'].includes(layoutPref)) layoutPref = 'real';
$('layout').value = layoutPref;
const wantPortrait = () => layoutPref === 'portrait' || (layoutPref === 'auto' && portraitMQ.matches);
const lcdHome = document.querySelector('.lcdwrap'), stage = $('stage'), panel = $('panel');
function applyLayout() {
  const real = layoutPref === 'real', cl = document.body.classList;
  releaseSticky(); lcdOff = false;
  cl.toggle('real', real); cl.toggle('compact', !real); cl.toggle('portrait', !real && wantPortrait());
  if (real) {
    lcdHome.appendChild(canvas);   // keep the canvas while the panel is rebuilt
    const glass = buildDevice(panel, bindDeviceKey);
    glass.appendChild(canvas);
    for (const [id, text, x, y] of [['indShift', 'SHIFT', 75, 2], ['indCaps', 'CAPS', 200, 2], ['ind2nd', '2ndF', 330, 2], ['indHyp', 'hyp', 430, 2], ['indBase', 'HEX', 520, 2], ['indAngle', 'DEG', 640, 2], ['indRun', 'RUN', 170, 275], ['indBusy', 'BUSY', 75, 275]]) {
      const i = document.createElement('span'); i.id = id; i.className = 'ind'; i.textContent = text; i.style.left = x + 'px'; i.style.top = y + 'px'; glass.appendChild(i);
    }
    fitDevice(stage, panel);
  } else {
    lcdHome.appendChild(canvas); panel.textContent = '';
    setDrawer(false); setExt(false);
  }
  $('codeBtn').hidden = mode === 'rom'; $('extBtn').hidden = mode !== 'basic';
  if (mode === 'rom') setDrawer(false);
  if (mode !== 'basic') setExt(false);
  setLTab(ltab); buildKeys(); if (mode === 'basic' && calcEl.children.length) refreshCalc();
}
portraitMQ.addEventListener('change', applyLayout);
new ResizeObserver(() => fitDevice(stage, panel)).observe(stage);
$('layout').onchange = e => { layoutPref = e.target.value; store.set('view', layoutPref); applyLayout(); e.target.blur(); };
function setDrawer(on) { document.body.classList.toggle('drawer', on); $('codeBtn').classList.toggle('on', on); }
function setExt(on) { document.body.classList.toggle('ext', on); $('extBtn').classList.toggle('on', on); }
$('codeBtn').onclick = e => { setDrawer(!document.body.classList.contains('drawer')); e.target.blur(); };
$('extBtn').onclick = e => { setExt(!document.body.classList.contains('ext')); e.target.blur(); };

// ---- real-machine keys
// SHIFT / 2nd F are sticky: tap once and they apply to the next key.
const sticky = { shift: false, caps: true };
let lcdOff = false, lastRM = false;
function showSticky() {
  panel.querySelector('[data-key="SHIFT"]')?.classList.toggle('latched', sticky.shift);
  panel.querySelector('[data-key="2ND"]')?.classList.toggle('latched', calc.second && mode === 'basic');
}
function releaseSticky() { if (sticky.shift && m) m.setShift(false); sticky.shift = calc.second = calc.hyp = false; showSticky(); }

// BASIC mode: what each key types. [normal, with SHIFT] and [normal, with 2nd F]
const SHIFTED = {
  Q: '!', W: '"', E: '#', R: '$', T: '%', Y: '&', U: "'", I: '<', O: '>', P: '@', A: '[', S: ']', D: '{', F: '}', H: '|', J: '~', K: '_', L: '=',
  Z: 'INPUT ', X: 'PRINT ', C: 'CONT', V: 'RUN', B: 'LIST', ',': '?', ';': ':',
};
const SCIENCE = {
  SIN: ['SIN ', 'ASN '], COS: ['COS ', 'ACS '], TAN: ['TAN ', 'ATN '], NPR: [' NPR ', ' NCR '], DEG: ['DEG ', 'DMS '], LN: ['LN ', 'EXP '],
  LOG: ['LOG ', '10^'], '1/X': ['1/', '!'], MDF: ['MDF ', null], PI: ['PI', 'RND '], SQR: ['SQR ', '^(1/3)'], SQU: ['^2', '^3'],
  '^': ['^', null], '(': ['(', null], ')': [')', null], FSE: [null, null], '-': ['-', '-'], '=': ['E', 'E'],
};
const HYPER = { SIN: ['SINH ', 'ASNH '], COS: ['COSH ', 'ACSH '], TAN: ['TANH ', 'ATNH '] };
function todo(name) { $('status').textContent = `「${name}」は未実装です`; }
function basicKey(id) {
  const sh = sticky.shift, f2 = calc.second, again = lastRM;
  lastRM = false;
  if (id === 'ON') { if (lcdOff) lcdOff = false; else m.key('BREAK'); return; }
  if (lcdOff) return;
  if (id === 'OFF') { m.key('BREAK'); lcdOff = true; return; }
  if (id === 'CAPS') { sticky.caps = !sticky.caps; return; }
  if (id === 'BASIC') { setDrawer(false); return; }
  if (id === 'TEXT') { setDrawer(true); return; }
  if (sh && id === 'N') { $('saveFile').click(); return; }
  if (sh && id === 'M') { $('openFile').click(); return; }
  if (sh && id === 'INS') { todo('DEL'); return; }
  if (sh && SHIFTED[id]) { m.type(SHIFTED[id]); return; }
  if (/^[A-Z]$/.test(id)) { m.key(sticky.caps ? id : id.toLowerCase()); return; }
  if (calc.hyp && id in HYPER) { m.type(HYPER[id][f2 ? 1 : 0]); calc.hyp = false; return; }
  if (id in SCIENCE) { const t = SCIENCE[id][f2 ? 1 : 0]; if (t === null) todo(id === 'FSE' ? 'F↔E' : '2nd F の機能'); else m.type(t); return; }
  if (id === '.' && f2) { m.cycleAngle(); return; }
  if (id === 'CCE') { m.clearScreen(); if (f2) m.memClear(); return; }
  if (id === 'M+') { m.memAdd(f2 ? -1 : 1); return; }
  if (id === 'RM') { if (again) m.memClear(); else { m.type(m.memRecallText()); lastRM = true; } return; }
  if (id === 'ANS') { m.type('ANS'); return; }
  if (id === 'SPACE' || id === 'TAB') { m.key(' '); return; }
  if (id === 'KANA' || id === 'CONS' || id === 'INS') { todo(id === 'KANA' ? 'カナ' : id === 'CONS' ? 'CONST' : 'INS'); return; }
  m.key(id);   // digits, operators, ENTER, BS, cursor keys
}
function bindDeviceKey(b, id) {
  let held = false;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); held = true; b.classList.add('down');
    if (mode === 'z80') ensureAudio();
    if (id === 'RESET') { releaseSticky(); lcdOff = false; $('reset').click(); return; }
    if (id === 'SHIFT') { sticky.shift = !sticky.shift; if (mode !== 'basic') m.setShift(sticky.shift); showSticky(); return; }
    if (mode !== 'basic') { press(id, true); return; }
    if (id === '2ND') { calc.second = !calc.second; refreshCalc(); return; }
    basicKey(id); sticky.shift = calc.second = false; refreshCalc();
  });
  const up = () => {
    if (!held) return;
    held = false; b.classList.remove('down');
    if (mode === 'basic' || id === 'SHIFT' || id === 'RESET') return;
    press(id, false); if (sticky.shift) releaseSticky();
  };
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, up);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
function updateIndicators() {
  if (layoutPref !== 'real') return;
  const basic = mode === 'basic', on = (id, v) => $(id)?.classList.toggle('on', !!v && !lcdOff);
  on('indShift', sticky.shift); on('ind2nd', basic && calc.second); on('indHyp', basic && calc.hyp); on('indBase', basic && m.base !== 10);
  const n = $('indBase'); if (n && basic && n.textContent !== m.baseName) n.textContent = m.baseName; on('indCaps', basic && sticky.caps);
  on('indRun', basic); on('indBusy', basic && m.interp.state === 'running'); on('indAngle', basic);
  const a = $('indAngle'); if (a && basic && a.textContent !== m.angleName) a.textContent = m.angleName;
}

// ---- scientific calculator keys (BASIC mode)
// l/t: normal label & text typed; l2/t2: with 2nd; lh/th: with hyp; lh2/th2: hyp + 2nd.
const calc = { second: false, hyp: false };
const CALC_KEYS = [
  { l: '2nd', toggle: 'second' }, { l: 'hyp', toggle: 'hyp' }, { l: 'DEG', angle: true }, { l: 'ANS', t: 'ANS' }, { l: 'M+', mem: 1, l2: 'M-', mem2: -1 }, { l: 'RM', rm: true, l2: 'MC', mc: true },
  { l: 'sin', t: 'SIN ', l2: 'sin⁻¹', t2: 'ASN ', lh: 'sinh', th: 'SINH ', lh2: 'sinh⁻¹', th2: 'ASNH ' },
  { l: 'cos', t: 'COS ', l2: 'cos⁻¹', t2: 'ACS ', lh: 'cosh', th: 'COSH ', lh2: 'cosh⁻¹', th2: 'ACSH ' },
  { l: 'tan', t: 'TAN ', l2: 'tan⁻¹', t2: 'ATN ', lh: 'tanh', th: 'TANH ', lh2: 'tanh⁻¹', th2: 'ATNH ' },
  { l: 'log', t: 'LOG ', l2: '10ˣ', t2: '10^' },
  { l: 'ln', t: 'LN ', l2: 'eˣ', t2: 'EXP ' },
  { l: '√', t: 'SQR ', l2: 'x²', t2: '^2' },
  { l: '1/x', t: '1/', l2: 'xʸ', t2: '^' },
  { l: 'n!', t: '!', l2: 'π', t2: 'PI' },
  { l: 'nPr', t: ' NPR ', l2: 'nCr', t2: ' NCR ' },
  { l: 'ABS', t: 'ABS ', l2: 'INT', t2: 'INT ' },
  { l: '→DEG', t: 'DEG ', l2: '→DMS', t2: 'DMS ' },
  { l: 'FIX', t: 'FIX ', l2: 'SGN', t2: 'SGN ' },
  { l: 'MDF', t: 'MDF ', l2: 'RND', t2: 'RND ' },
  { l: 'DEC', base: true },
  // A-F: only shown in HEX mode
  ...[...'ABCDEF'].map(c => ({ l: c, hex: c })),
];
const calcEl = $('calcKeys');
function refreshCalc() {
  calcEl.querySelectorAll('button').forEach(b => {
    const k = b._k, on = k.toggle && calc[k.toggle];
    b.classList.toggle('active', !!on);
    const useH = calc.hyp && k.lh, s2 = calc.second;
    let label = k.l;
    if (k.angle) label = m.angleName || 'DEG';
    else if (k.base) label = m.baseName || 'DEC';
    else if (useH) label = s2 ? k.lh2 : k.lh;
    else if (s2 && k.l2) label = k.l2;
    b.textContent = label; b.classList.toggle('alt', !!(s2 && (k.l2 || useH) && !k.toggle));
    if (k.hex) b.hidden = m.base !== 16;
    if (k.base) b.classList.toggle('baseon', m.base !== 10);
  });
  // third key row only while the A-F keys are shown (the CSS shrinks the LCD to make room)
  document.body.style.setProperty('--calch', m.base === 16 ? '114px' : '78px');
  // dim keyboard digits that are not valid in the current base
  document.querySelectorAll('#keys .key, #panel .dkey').forEach(b => { if (/^[0-9]$/.test(b.textContent)) b.classList.toggle('dim', m.base !== 10 && Number(b.textContent) >= m.base); });
  showSticky();
}
function buildCalc() {
  calcEl.textContent = '';
  calcEl.hidden = $('calcInfo').hidden = mode !== 'basic';
  if (mode !== 'basic') return;
  for (const k of CALC_KEYS) {
    const b = document.createElement('button'); b._k = k; b.className = 'key ' + (k.toggle === 'second' ? 'k-second' : k.toggle || k.base ? 'k-teal' : k.angle ? 'k-sys' : k.hex ? 'k-alpha' : 'k-fn');
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (k.toggle) { calc[k.toggle] = !calc[k.toggle]; refreshCalc(); return; }
      if (k.angle) { m.cycleAngle(); refreshCalc(); return; }
      if (k.base) { m.cycleBase(); refreshCalc(); return; }
      if (k.hex) { m.inputDigit(k.hex); return; }
      const s2 = calc.second;
      if (k.mem !== undefined) { m.memAdd(s2 ? (k.mem2 ?? k.mem) : k.mem); }
      else if (k.rm) { if (s2) m.memClear(); else m.type(m.memRecallText()); }
      else {
        const useH = calc.hyp && k.th;
        const t = useH ? (s2 ? k.th2 : k.th) : (s2 && k.t2 !== undefined ? k.t2 : k.t);
        if (t) m.type(t);
      }
      calc.second = false; if (k.th) calc.hyp = false; refreshCalc();
    });
    calcEl.appendChild(b);
  }
  refreshCalc();
}
let lastInfo = '';
function updateInfo() {
  if (mode !== 'basic') return;
  const s = `ANS = ${fmtBase(m.ans, m.base)}   M = ${fmtBase(m.calcMem, m.base)}   角度: ${m.angleName}   進数: ${m.baseName}`;
  if (s !== lastInfo) { lastInfo = s; $('calcInfo').textContent = s; }
}

// ---- PC keyboard
const held = new Map();
addEventListener('keydown', e => {
  if (/^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'basic') {
    let k = null;
    if (e.key === 'Enter') k = 'ENTER'; else if (e.key === 'Backspace') k = 'BS'; else if (e.key === 'Escape') k = 'BREAK';
    else if (e.key.startsWith('Arrow')) k = e.key.slice(5).toUpperCase();
    else if (e.key.length === 1) k = e.key;
    if (k) { e.preventDefault(); m.key(k); }
    return;
  }
  if (e.code === 'Escape' || e.code === 'Pause') { e.preventDefault(); m.setOn(true); return; }
  if (e.repeat && held.has(e.code)) { e.preventDefault(); return; }
  let target = null;
  if (e.key.length === 1 && CHAR_KEY[e.key]) { const [k, sh] = CHAR_KEY[e.key]; target = { k, sh }; }
  else if (CODE_MAP[e.code]) target = { k: CODE_MAP[e.code], sh: false };
  else if (e.code.startsWith('Shift')) { m.setShift(true); return; }
  if (!target) return;
  e.preventDefault(); held.set(e.code, target);
  if (target.sh) m.setShift(true);
  const k = KEY_MATRIX[target.k]; if (k) m.setKey(k[0], k[1], true);
});
addEventListener('keyup', e => {
  if (mode === 'basic') return;
  if (e.code === 'Escape' || e.code === 'Pause') { m.setOn(false); return; }
  if (e.code.startsWith('Shift')) { m.setShift(false); return; }
  const t = held.get(e.code); if (!t) return;
  held.delete(e.code); const k = KEY_MATRIX[t.k]; if (k) m.setKey(k[0], k[1], false); if (t.sh) m.setShift(false);
});

// ---- controls
$('mode').onchange = makeMachine;
$('model').onchange = makeMachine;
$('speed').onchange = () => { if (mode === 'basic') m.speed = Number($('speed').value); };
$('reset').onclick = () => { m.reset(); if (audio) audio.reset(0); audioNext = 0; };
$('rom').onchange = async e => {
  const files = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const bufs = await Promise.all(files.map(f => f.arrayBuffer()));
  romData = new Uint8Array(bufs.reduce((n, b) => n + b.byteLength, 0));
  let o = 0; for (const b of bufs) { romData.set(new Uint8Array(b), o); o += b.byteLength; }
  m.loadROM(romData); status();
};

// program pane
const prog = $('prog');
// the sample box shows which sample is loaded; it falls back to "選択…" once the text no longer matches any sample
const sampleSel = $('sample');
for (const k of Object.keys(SAMPLES)) { const o = document.createElement('option'); o.textContent = k; o.value = k; sampleSel.appendChild(o); }
function syncSample() { sampleSel.value = Object.keys(SAMPLES).find(k => SAMPLES[k] === prog.value) || ''; }
function setProg(text) { prog.value = text; store.set('prog', text); syncSample(); }
setProg(store.get('prog') || SAMPLES['HELLO']);
prog.addEventListener('input', () => { store.set('prog', prog.value); syncSample(); });
sampleSel.onchange = e => { if (SAMPLES[e.target.value]) setProg(SAMPLES[e.target.value]); else syncSample(); };
$('toMem').onclick = () => { if (mode === 'basic') { m.interp.clearAll(); m.load(prog.value); m.type('\r'); } };
$('fromMem').onclick = () => { if (mode === 'basic') setProg(m.listing()); };
$('runBtn').onclick = () => { if (mode !== 'basic') return; lcdOff = false; m.interp.clearAll(); m.load(prog.value); m.type('RUN\r'); setLTab('real'); setDrawer(false); };
$('breakBtn').onclick = () => m.key('BREAK');
$('saveFile').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([prog.value], { type: 'text/plain' }));
  a.download = 'program.bas'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('openFile').onchange = async e => { const f = e.target.files[0]; if (f) setProg(await f.text()); e.target.value = ''; };

// ---- machine-language (ROM-less Z80) pane
function setZ80Program(parsed, label) {
  z80Prog = parsed;
  $('z80Entry').value = parsed.start.toString(16);
  $('z80Info').textContent = `${label}: 0x${parsed.start.toString(16).toUpperCase()}-0x${(parsed.end - 1).toString(16).toUpperCase()} (${parsed.end - parsed.start} bytes) を読み込みました。「実行」で開始します。`;
}
$('z80File').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const buf = new Uint8Array(await f.arrayBuffer());
    const parsed = looksLikeHex(buf) ? parseHex(new TextDecoder().decode(buf)) : parseBin(buf, parseInt($('z80Entry').value, 16) || 0x100);
    setZ80Program(parsed, f.name);
  } catch (err) { $('z80Info').textContent = 'エラー: ' + err.message; }
  e.target.value = '';
};
$('z80Run').onclick = () => {
  if (!z80Prog) { $('z80Info').textContent = '先にHEX/BINを読み込んでください。'; return; }
  ensureAudio(); makeMachine(); setLTab('real'); setDrawer(false);
};
$('z80Audio').onchange = () => { if (audio) audio.mode = $('z80Audio').value === 'stereo' ? 'stereo' : 'mono'; };

function pumpAudio() {
  if (mode !== 'z80' || !audio) return;
  if ($('z80Audio').value === 'off' || !actx) { m.audioEvents.length = 0; audio.reset(m.cpu.t); return; }
  audio.rate = actx.sampleRate;
  const { L, R } = audio.render(m.audioEvents, m.cpu.t);
  if (!L.length) return;
  const buf = actx.createBuffer(2, L.length, actx.sampleRate);
  buf.copyToChannel(L, 0); buf.copyToChannel(R, 1);
  const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination);
  if (audioNext < actx.currentTime + 0.01) audioNext = actx.currentTime + 0.08; // underrun: re-buffer
  src.start(audioNext); audioNext += L.length / actx.sampleRate;
}

// drag & drop a HEX/BIN file onto the page (machine-language mode)
addEventListener('dragover', e => { if (mode === 'z80') e.preventDefault(); });
addEventListener('drop', async e => {
  if (mode !== 'z80') return;
  e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return;
  try {
    const buf = new Uint8Array(await f.arrayBuffer());
    setZ80Program(looksLikeHex(buf) ? parseHex(new TextDecoder().decode(buf)) : parseBin(buf, parseInt($('z80Entry').value, 16) || 0x100), f.name);
    ensureAudio(); makeMachine();
  } catch (err) { $('z80Info').textContent = 'エラー: ' + err.message; }
});
let lastUnknown = '';
function checkIocs() {
  if (mode !== 'z80' || !m.iocsUnknown) return;
  const s = [...m.iocsUnknown].map(a => '0x' + a.toString(16).toUpperCase()).join(', ');
  if (s !== lastUnknown) { lastUnknown = s; if (s) $('z80Info').textContent += ` ⚠ 未実装のシステムコール: ${s}`; }
}
setInterval(() => { checkIocs(); if (mode === 'z80') status(); }, 1000);

// ---- main loop
let last = performance.now(), frame = null;
function loop(now) {
  const dt = Math.min(now - last, 50); last = now;
  m.runMs(dt); updateInfo(); pumpAudio();
  if (!frame || frame.width !== m.lcd.W || frame.height !== m.lcd.H) frame = ctx.createImageData(m.lcd.W, m.lcd.H);
  // LCD colours taken from the real machine: blue-grey dots on yellow-green glass (the glass is the CSS background);
  // grey levels come from averaged frames
  const gray = m.lcd.renderGray ? m.lcd.renderGray() : null, px = gray || m.lcd.render(), d = frame.data, scale = gray ? 255 : 1;
  for (let i = 0; i < px.length; i++) {
    const o = i * 4, t = lcdOff ? 0 : px[i] / scale;
    d[o] = 28; d[o + 1] = 82; d[o + 2] = 108; d[o + 3] = 10 + 235 * t;
  }
  updateIndicators();
  ctx.putImageData(frame, 0, 0);
  requestAnimationFrame(loop);
}
makeMachine();
requestAnimationFrame(loop);
