// Reproduces every number in the report. Output: report/results.json
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { capacity, randomLayout, rng, single, quantile, MODES } from '../src/hosting.js';

if (!isMainThread) {
  parentPort.postMessage(workerData.map((j) => ({ ...j, ...capacity(j.bus ? single(j.bus) : randomLayout(rng(j.seed)), j.opt) })));
  process.exit();
}
async function runAll(jobs) {
  const n = Math.max(1, Math.min(6, availableParallelism() - 2));
  return (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, bad) =>
    new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k) }).once('message', ok).once('error', bad))))).flat();
}
const N = 500, modes = Object.keys(MODES), seeds = Array.from({ length: N }, (_, i) => i + 1);
const sources = [1.0, 1.01, 1.02, 1.03, 1.04], loads = [0.1, 0.2, 0.3, 0.4, 0.5];
const all = await runAll([
  ...modes.flatMap((mode) => seeds.map((seed) => ({ set: 'main', seed, opt: { mode } }))),
  ...sources.flatMap((vSource) => ['unity', 'voltvar'].flatMap((mode) => seeds.slice(0, 200).map((seed) => ({ set: 'source', seed, opt: { mode, vSource } })))),
  ...loads.flatMap((loadFactor) => seeds.slice(0, 200).map((seed) => ({ set: 'load', seed, opt: { loadFactor } }))),
  ...modes.flatMap((mode) => Array.from({ length: 32 }, (_, i) => ({ set: 'bus', bus: i + 2, opt: { mode } }))),
]);
const pick = (f) => all.filter(f), mws = (a) => a.map((x) => x.mw);
const main = modes.map((mode) => {
  const a = pick((x) => x.set === 'main' && x.opt.mode === mode), v = mws(a);
  return { mode, p5: quantile(v, 0.05), median: quantile(v, 0.5), p95: quantile(v, 0.95), voltageLimited: a.filter((x) => x.limit === 'voltage').length / N, sorted: v.sort((x, y) => x - y) };
});
const source = sources.map((s) => ({ vSource: s, ...Object.fromEntries(['unity', 'voltvar'].map((m) => [m, quantile(mws(pick((x) => x.set === 'source' && x.opt.vSource === s && x.opt.mode === m)), 0.05)])) }));
const load = loads.map((l) => ({ loadFactor: l, p5: quantile(mws(pick((x) => x.set === 'load' && x.opt.loadFactor === l)), 0.05) }));
const bus = Array.from({ length: 32 }, (_, i) => ({ bus: i + 2, ...Object.fromEntries(modes.map((m) => [m, pick((x) => x.set === 'bus' && x.bus === i + 2 && x.opt.mode === m)[0].mw])) }));
writeFileSync('report/results.json', JSON.stringify({ N, main, source, load, bus }));
console.table(main.map(({ sorted, ...m }) => m)); console.table(source); console.table(load); console.table(bus.filter((b) => [2, 6, 12, 18, 22, 25, 30, 33].includes(b.bus)));
