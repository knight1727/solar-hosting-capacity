import { capacity, randomLayout, rng, quantile, MODES } from '/src/hosting.js';
const layouts = Array.from({ length: 200 }, (_, i) => randomLayout(rng(i + 1)));
onmessage = ({ data }) => postMessage({ id: data.id, fit: Object.fromEntries(Object.keys(MODES).map((mode) => [mode, quantile(layouts.map((s) => capacity(s, { loadFactor: data.loadFactor, mode }).mw), 0.05)])) });
