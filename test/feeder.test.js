import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, PEAK_KW } from '../src/feeder.js';
import { solve } from '../src/loadflow.js';
import { operate, capacity, single, voltVar, violation, randomLayout, rng } from '../src/hosting.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const none = new Array(33).fill(0);

test('base case matches the published 33-bus results', () => {
  const r = operate(none, { loadFactor: 1, vSource: 1 });
  assert.equal(PEAK_KW, 3715);
  near(r.loss * 1000, 202.7, 0.5);
  near(Math.min(...r.v), 0.9131, 0.0005);
  assert.equal(r.v.indexOf(Math.min(...r.v)) + 1, 18);
});
test('power balances: source = load + losses - solar', () => {
  const pv = none.map((_, b) => (b % 5 === 4 ? 0.4 : 0)), r = operate(pv, { loadFactor: 0.5 });
  near(r.sourceP, PEAK_KW * 0.5 / 1000 + r.loss - pv.reduce((a, b) => a + b), 1e-6);
});
test('solar raises voltage and a remote bus hosts less than a near one', () => {
  assert.ok(operate(single(18).map((s) => s)).v[17] > operate(none).v[17]);
  assert.ok(capacity(single(18)).mw < capacity(single(4)).mw);
});
test('capacity is the edge of the safe region', () => {
  const share = randomLayout(rng(4)), { mw } = capacity(share);
  assert.equal(violation(operate(share.map((s) => s * mw))), null);
  assert.ok(violation(operate(share.map((s) => s * (mw + 0.02)))));
});
test('volt-var follows the IEEE 1547 curve and helps the weakest bus', () => {
  near(voltVar(1), 0, 1e-12); near(voltVar(1.05), -0.22, 1e-9); near(voltVar(1.2), -0.44, 1e-12);
  assert.ok(capacity(single(18), { mode: 'voltvar' }).mw > capacity(single(18)).mw);
});
