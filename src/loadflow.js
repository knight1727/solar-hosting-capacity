import { LINES, KV, BUSES, rating } from './feeder.js';

const ZB = (KV * KV) / 1; // ohm on a 1 MVA base
const IB = 1000 / (Math.sqrt(3) * KV); // A
const branch = LINES.map(([f, t, r, x]) => ({ f: f - 1, t: t - 1, r: r / ZB, x: x / ZB, rate: rating(f, t) / IB }));
// Every branch feeds a higher-numbered bus, so the list is already ordered from the source outwards.

// Backward/forward sweep. p and q are net injections in MW and Mvar per bus (load negative).
export function solve(p, q, vSource = 1, guess) {
  const vr = guess ? guess.vr.slice() : new Float64Array(BUSES).fill(vSource), vi = guess ? guess.vi.slice() : new Float64Array(BUSES);
  vr[0] = vSource; vi[0] = 0;
  const ir = new Float64Array(BUSES), ii = new Float64Array(BUSES);
  let iterations = 0, change = 1;
  while (change > 1e-8 && iterations < 100) {
    iterations++;
    for (let b = 0; b < BUSES; b++) { // current drawn at each bus = -conj(S/V)
      const d = vr[b] ** 2 + vi[b] ** 2;
      ir[b] = -(p[b] * vr[b] + q[b] * vi[b]) / d;
      ii[b] = -(p[b] * vi[b] - q[b] * vr[b]) / d;
    }
    for (let k = branch.length - 1; k >= 0; k--) { ir[branch[k].f] += ir[branch[k].t]; ii[branch[k].f] += ii[branch[k].t]; }
    change = 0;
    for (const { f, t, r, x } of branch) {
      const a = vr[f] - (r * ir[t] - x * ii[t]), c = vi[f] - (r * ii[t] + x * ir[t]);
      change = Math.max(change, Math.abs(a - vr[t]) + Math.abs(c - vi[t]));
      vr[t] = a; vi[t] = c;
    }
  }
  const v = Array.from(vr, (a, b) => Math.hypot(a, vi[b]));
  const loading = branch.map(({ t, rate }) => Math.hypot(ir[t], ii[t]) / rate);
  const loss = branch.reduce((s, { t, r }) => s + r * (ir[t] ** 2 + ii[t] ** 2), 0);
  return { v, vr, vi, loading, loss, iterations, converged: change <= 1e-8, sourceP: vSource * ir[1], sourceQ: -vSource * ii[1] };
}
