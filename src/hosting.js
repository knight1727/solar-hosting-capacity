import { LINES, BUSES } from './feeder.js';
import { solve } from './loadflow.js';

export const LIMITS = { vMax: 1.05, vMin: 0.95, loading: 1 };
export const DEFAULTS = { loadFactor: 0.3, vSource: 1.03, mode: 'unity' };

// Inverter reactive power at each bus, in per unit of its rating (positive = supplying).
// Volt-var follows the default Category B curve of IEEE 1547-2018.
export const CURVE = [[0.92, 0.44], [0.98, 0], [1.02, 0], [1.08, -0.44]];
export function voltVar(v) {
  if (v <= CURVE[0][0]) return CURVE[0][1];
  for (let i = 1; i < CURVE.length; i++) {
    const [a, qa] = CURVE[i - 1], [b, qb] = CURVE[i];
    if (v <= b) return qa + ((v - a) / (b - a)) * (qb - qa);
  }
  return CURVE.at(-1)[1];
}
export const MODES = {
  unity: { name: 'No control' },
  pf: { name: 'Fixed power factor 0.95' },
  voltvar: { name: 'Volt-var control' },
};

// pv: MW per bus. Inverters are sized 1.12 times the panels, so 0.44 p.u. of reactive power fits at full sun.
export function operate(pv, opt = {}) {
  const { loadFactor, vSource, mode } = { ...DEFAULTS, ...opt };
  const p = new Float64Array(BUSES), q0 = new Float64Array(BUSES);
  for (const [, t, , , kw, kvar] of LINES) { p[t - 1] = pv[t - 1] - (kw * loadFactor) / 1000; q0[t - 1] = -(kvar * loadFactor) / 1000; }
  if (mode === 'pf') return solve(p, q0.map((q, b) => q - pv[b] * Math.tan(Math.acos(0.95))), vSource);
  if (mode === 'unity') return solve(p, q0, vSource);
  // Volt-var: damped fixed point between inverter output and voltage
  let u = new Float64Array(BUSES), r = solve(p, q0, vSource);
  for (let k = 0; k < 60; k++) {
    let move = 0;
    u = u.map((old, b) => { if (!pv[b]) return 0; const next = old + 0.4 * (voltVar(r.v[b]) - old); move = Math.max(move, Math.abs(next - old)); return next; });
    r = solve(p, q0.map((q, b) => q + u[b] * pv[b] * 1.12), vSource, r);
    if (move < 1e-5) break;
  }
  return r;
}

export function violation(r) {
  if (!r.converged) return 'no solution';
  if (Math.max(...r.v) > LIMITS.vMax) return 'voltage';
  if (Math.max(...r.loading) > LIMITS.loading) return 'line loading';
  return null;
}

// Largest scale of a given layout with no violation. share: fraction of the total PV at each bus.
export function capacity(share, opt, max = 12) {
  const at = (mw) => violation(operate(share.map((s) => s * mw), opt));
  if (at(0)) return { mw: 0, limit: at(0) };
  let lo = 0, hi = max, limit = at(max);
  if (!limit) return { mw: max, limit: null };
  while (hi - lo > 0.005) { const mid = (lo + hi) / 2, bad = at(mid); if (bad) { hi = mid; limit = bad; } else lo = mid; }
  return { mw: lo, limit };
}

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// A random future: between 3 and 20 buses get solar, with sizes that vary by a factor of about ten.
export function randomLayout(r) {
  const share = new Array(BUSES).fill(0), sites = 3 + Math.floor(r() * 18), buses = Array.from({ length: BUSES - 1 }, (_, i) => i + 1);
  for (let i = 0; i < sites; i++) share[buses.splice(Math.floor(r() * buses.length), 1)[0]] = 10 ** r();
  const total = share.reduce((a, b) => a + b);
  return share.map((s) => s / total);
}
export const single = (bus) => Array.from({ length: BUSES }, (_, b) => (b === bus - 1 ? 1 : 0));
export const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y), k = (s.length - 1) * q, i = Math.floor(k); return s[i] + (k - i) * ((s[i + 1] ?? s[i]) - s[i]); };
