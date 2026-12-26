import { LINES, BUSES } from '/src/feeder.js';
import { operate, LIMITS, MODES } from '/src/hosting.js';

const $ = (s) => document.querySelector(s), NS = 'http://www.w3.org/2000/svg';
const el = (tag, at = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text !== undefined) n.textContent = text; return n; };
const state = { pv: new Array(BUSES).fill(0), sel: 18, load: 0.3, mode: 'unity' };
Object.assign(state.pv, { 17: 0.45, 24: 0.5, 32: 0.5 });

// Bus positions as (step along the feeder, side). Side 0 is the main line.
const place = (bus) => (bus <= 18 ? [bus - 1, 0] : bus <= 22 ? [bus - 18, -1] : bus <= 25 ? [bus - 21, 1] : [bus - 21, 1]);
function drawFeeder(r) {
  const box = $('#feeder'), W = Math.max(280, box.clientWidth), tall = W < 620, step = tall ? 36 : (W - 48) / 17, H = tall ? 36 * 17 + 40 : 250;
  const xy = (bus) => { const [a, s] = place(bus); return tall ? [W / 2 + s * W * 0.3, 20 + a * step] : [24 + a * step, H / 2 + s * 78]; };
  const root = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': 'Feeder diagram' }), focus = document.activeElement?.dataset?.bus;
  LINES.forEach(([f, t], i) => { const [a, b] = xy(f), [c, d] = xy(t); root.append(el('path', { d: `M${a} ${b}L${c} ${d}`, class: `wire${r.loading[i] > LIMITS.loading ? ' bad' : ''}` })); });
  for (let bus = 1; bus <= BUSES; bus++) {
    const [x, y] = xy(bus), v = r.v[bus - 1], bad = v > LIMITS.vMax || v < LIMITS.vMin, mw = state.pv[bus - 1], src = bus === 1;
    const g = el('g', { class: `node${mw ? ' pv' : ''}${bad ? ' bad' : ''}${bus === state.sel ? ' sel' : ''}`, ...(src ? {} : { role: 'button', tabindex: 0, 'data-bus': bus, 'aria-pressed': bus === state.sel }), 'aria-label': `Bus ${bus}${src ? ', substation' : ''}, ${v.toFixed(3)} per unit${mw ? `, ${mw} megawatts solar` : ''}${bad ? ', outside limits' : ''}` });
    g.append(el('circle', { class: 'hit', cx: x, cy: y, r: 18 }), src ? el('rect', { class: 'dot', x: x - 9, y: y - 9, width: 18, height: 18 }) : el('circle', { class: 'dot', cx: x, cy: y, r: 9 }), el('circle', { class: 'ring', cx: x, cy: y, r: 15 }),
      el('text', { x: x + 9, y: y + 23 }, bus));
    if (!src) { const pick = () => { state.sel = bus; render(); }; g.addEventListener('click', pick); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }); }
    root.append(g);
  }
  box.replaceChildren(root);
  if (focus) box.querySelector(`[data-bus="${focus}"]`)?.focus();
}
function drawProfile(r) {
  const box = $('#profile'), W = Math.max(280, box.clientWidth), H = 230, L = 42, R = 10, T = 14, B = 40;
  const lo = Math.min(0.94, Math.floor(Math.min(...r.v) * 50) / 50), hi = Math.max(1.06, Math.ceil(Math.max(...r.v) * 50) / 50);
  const px = (b) => L + ((b - 1) / 32) * (W - L - R), py = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const root = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Voltage at each bus. Values are in the table below.' });
  for (let v = lo; v <= hi + 1e-9; v += 0.02) root.append(el('line', { class: 'grid', x1: L, x2: W - R, y1: py(v), y2: py(v) }), el('text', { x: L - 6, y: py(v) + 4, 'text-anchor': 'end' }, v.toFixed(2)));
  for (const v of [LIMITS.vMax, LIMITS.vMin]) root.append(el('line', { class: 'limit', x1: L, x2: W - R, y1: py(v), y2: py(v) }), el('text', { x: W - R, y: py(v) - 5, 'text-anchor': 'end' }, `Limit ${v}`));
  for (const [a, b] of [[1, 18], [19, 22], [23, 25], [26, 33]]) root.append(el('path', { class: 'prof', d: Array.from({ length: b - a + 1 }, (_, i) => `${i ? 'L' : 'M'}${px(a + i)} ${py(r.v[a + i - 1])}`).join('') }));
  r.v.forEach((v, i) => { const c = el('circle', { cx: px(i + 1), cy: py(v), r: 4, class: `pt${state.pv[i] ? ' pv' : ''}${v > LIMITS.vMax || v < LIMITS.vMin ? ' bad' : ''}` }); c.append(el('title', {}, `Bus ${i + 1}: ${v.toFixed(3)} p.u.`)); root.append(c); });
  for (const b of [1, 6, 12, 18, 22, 25, 33]) root.append(el('text', { x: px(b), y: H - 20, 'text-anchor': 'middle' }, b));
  root.append(el('text', { x: (L + W) / 2, y: H - 3, 'text-anchor': 'middle' }, 'Bus number'));
  box.replaceChildren(root);
}
function render() {
  const r = operate(state.pv, { loadFactor: state.load, mode: state.mode }), hi = Math.max(...r.v), lo = Math.min(...r.v), worst = Math.max(...r.loading), total = state.pv.reduce((a, b) => a + b);
  const s = $('#status'), line = LINES[r.loading.indexOf(worst)], at = (v) => `bus ${r.v.indexOf(v) + 1}: ${v.toFixed(3)} p.u.`;
  const text = !r.converged ? 'No stable solution at this setting' : hi > LIMITS.vMax ? `Voltage too high at ${at(hi)}` : lo < LIMITS.vMin ? `Voltage too low at ${at(lo)}` : worst > 1 ? `Line ${line[0]} to ${line[1]} overloaded: ${(worst * 100).toFixed(0)}%` : null;
  s.className = text ? 'bad' : ''; const msg = text ?? `Within limits with ${total.toFixed(2)} MW of solar`; if (s.textContent !== msg) s.textContent = msg;
  $('#pvName').textContent = `Solar at bus ${state.sel}`; $('#pv').value = state.pv[state.sel - 1]; $('#pvOut').textContent = `${state.pv[state.sel - 1].toFixed(2)} MW`; $('#loadOut').textContent = `${Math.round(state.load * 100)}%`;
  drawFeeder(r); drawProfile(r); drawFit();
  $('#rows').replaceChildren(...r.v.map((v, i) => { const tr = document.createElement('tr'); for (const c of [i + 1, v.toFixed(3), state.pv[i].toFixed(2)]) tr.insertCell().textContent = c; return tr; }));
}
let fit, id = 0, timer;
const worker = new Worker('/public/worker.js', { type: 'module' });
worker.onmessage = ({ data }) => { if (data.id === id) { fit = data.fit; drawFit(); } };
const askFit = () => { clearTimeout(timer); timer = setTimeout(() => worker.postMessage({ id: ++id, loadFactor: state.load }), 200); };
function drawFit() {
  if (!fit) { $('#fit').textContent = 'Calculating…'; return; }
  const max = Math.max(...Object.values(fit), 0.1);
  $('#fit').replaceChildren(...Object.entries(fit).map(([m, v]) => { const d = document.createElement('div'); d.className = `fitrow${m === state.mode ? ' on' : ''}`; const p = document.createElement('p'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = MODES[m].name; b.textContent = `${v.toFixed(1)} MW`; p.append(a, b); const bar = document.createElement('div'), f = document.createElement('i'); bar.className = 'barbox'; f.style.width = `${(v / max) * 100}%`; bar.append(f); d.append(p, bar); return d; }));
}
$('#pv').addEventListener('input', (e) => { state.pv[state.sel - 1] = +e.target.value; render(); });
$('#load').addEventListener('input', (e) => { state.load = e.target.value / 100; render(); askFit(); });
document.querySelectorAll('[name=mode]').forEach((n) => n.addEventListener('change', () => { state.mode = n.value; render(); }));
$('#clear').addEventListener('click', () => { state.pv.fill(0); render(); });
new ResizeObserver(() => render()).observe(document.querySelector('main'));
render(); askFit();
