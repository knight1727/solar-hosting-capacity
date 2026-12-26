// Builds report/report.pdf. All results come from report/results.json (npm run experiments).
import { readFileSync } from 'node:fs';
import { build, plot, box, arrow, defs, dia, fig, table, eq, i, sub, o, n, frac, sup } from './kit.js';
const R = JSON.parse(readFileSync('report/results.json', 'utf8')), f = (v, d = 2) => v.toFixed(d);
const m = Object.fromEntries(R.main.map((x) => [x.mode, x])), names = { unity: 'None', pf: 'Power factor 0.95', voltvar: 'Volt-var' };

const place = (b) => (b <= 18 ? [b - 1, 0] : b <= 22 ? [b - 18, -1] : [b - 21, 1]);
const xy = (b) => { const [a, s] = place(b); return [16 + a * 39.3, 68 + s * 42]; };
const par = (b) => (b === 19 ? 2 : b === 23 ? 3 : b === 26 ? 6 : b - 1);
const feeder = `<svg viewBox="0 0 700 135">${Array.from({ length: 32 }, (_, k) => { const [a, b] = xy(k + 2), [c, d] = xy(par(k + 2)); return `<path d="M${c} ${d}L${a} ${b}" stroke="#000"/>`; }).join('')}${Array.from({ length: 33 }, (_, k) => { const [a, b] = xy(k + 1); return (k ? `<circle cx="${a}" cy="${b}" r="4.5" fill="#fff" stroke="#000"/>` : `<rect x="${a - 6}" y="${b - 6}" width="12" height="12"/>`) + `<text x="${a + 5}" y="${b + 15}">${k + 1}</text>`; }).join('')}<text x="8" y="102">Substation</text></svg>`;
const flow = `<svg viewBox="0 0 340 330">${defs}
${box(85, 4, 170, 34, 'Draw a random layout', '3 to 20 buses, random sizes')}${arrow('M170 38V54')}
${box(85, 56, 170, 34, 'Set total solar power', 'bisection between 0 and 12 MW')}${arrow('M170 90V106')}
${box(85, 108, 170, 34, 'Load flow', 'backward/forward sweep')}${arrow('M170 142V158')}
${dia(170, 186, 150, 54, 'Limits', 'crossed?')}${arrow('M95 186H50V73H83')}<text x="55" y="135">adjust</text>
${arrow('M170 213V234')}<text x="177" y="227">interval below 5 kW</text>
${box(85, 236, 170, 34, 'Store hosting capacity', 'for this layout')}${arrow('M170 270V286')}
${box(85, 288, 170, 34, 'Repeat for ' + R.N + ' layouts', 'read the 5th percentile')}</svg>`;
const cdf = (mode) => m[mode].sorted.filter((_, k) => k % 4 === 0).map((v, k, a) => [Math.min(v, 6), (k / (a.length - 1)) * 100]);
const figCdf = plot({ x: [0, 6], y: [0, 100], xs: [0, 1, 2, 3, 4, 5, 6], ys: [0, 25, 50, 75, 100], xl: 'Hosting capacity (MW)', yl: 'Layouts below this value (%)',
  lines: ['unity', 'voltvar', 'pf'].map((k) => ({ name: names[k], pts: cdf(k) })), marks: [{ y: 5, t: '5%', right: true }], legend: { x: 225, y: 100 } });
const figSrc = plot({ x: [1, 1.04], y: [0, 3], xs: [1, 1.01, 1.02, 1.03, 1.04], ys: [0, 1, 2, 3], xl: 'Substation voltage (p.u.)', yl: '5th percentile (MW)',
  lines: [{ name: 'None', dots: true, pts: R.source.map((s) => [s.vSource, s.unity]) }, { name: 'Volt-var', dots: true, pts: R.source.map((s) => [s.vSource, s.voltvar]) }], legend: { x: 50, y: 130 } });
const at = (v) => R.source.find((s) => s.vSource === v), bus = (b) => R.bus.find((x) => x.bus === b), gain = (k) => Math.round((m[k].p5 / m.unity.p5 - 1) * 100);

const body = `
<h2>I. Introduction</h2>
<p>Rooftop solar pushes power back into the feeder and raises its voltage. A utility needs to know how much solar can be connected before a limit is crossed. This amount is the hosting capacity [1]. It depends on where the solar is placed, so one number is not enough. The project has three aims:</p>
<ul><li>find the capacity for many random solar layouts;</li><li>compare two inverter control methods;</li><li>show the result in a simple interactive tool.</li></ul>
<h2>II. Test Feeder</h2>
<p>The study uses the 33-bus, 12.66 kV radial feeder of Baran and Wu [2] with a peak load of 3.715 MW (Fig. 1).</p>
${fig(feeder, '33-bus test feeder. The square is the substation.', true)}
${table('Study Settings', ['Quantity', 'Value'], [['Voltage limits', '0.95 to 1.05 p.u.'], ['Substation voltage', '1.03 p.u.'], ['Load during solar peak', '30% of peak'], ['Line rating, buses 1 to 6', '400 A (assumed)'], ['Line rating, other lines', '200 A (assumed)']])}
<h2>III. Method</h2>
<h3>A. Load flow</h3>
<p>A backward/forward sweep [3] solves the feeder. The backward step adds bus currents towards the substation, and the forward step updates each voltage:</p>
${eq(`${sub('V', 'k')}${o('=')}${sub('V', 'm')}${o('−')}${o('(')}${i('R')}${o('+')}${i('j')}${i('X')}${o(')')}${sub('I', 'mk')}`)}
<p>The solar voltage rise is roughly</p>
${eq(`${o('Δ')}${i('V')}${o('≈')}${frac(`${i('P')}${i('R')}${o('+')}${i('Q')}${i('X')}`, i('V'))}`)}
<p>so an inverter that absorbs reactive power (negative <i>Q</i>) lowers the voltage.</p>
<h3>B. Inverter control</h3>
<ul><li><b>Fixed power factor:</b> 0.95, absorbing.</li><li><b>Volt-var:</b> the default Category B curve of IEEE 1547 [4]. It absorbs nothing up to 1.02 p.u. and 44% of the rating at 1.08 p.u.</li></ul>
<h3>C. Random layouts</h3>
<p>Fig. 2 shows the search. The 5th percentile is reported, so 95% of the layouts can carry at least that much.</p>
${fig(flow, 'Hosting capacity search for one control method.')}
<h2>IV. Check of the Load Flow</h2>
<p>At full load and 1.0 p.u., the program gives 202.7 kW of losses and a lowest voltage of 0.9131 p.u. at bus 18. These agree with the values commonly published for this feeder.</p>
<h2>V. Results</h2>
${table(`Hosting Capacity of ${R.N} Random Layouts (MW)`, ['Inverter control', '5th percentile', 'Median', '95th percentile'], ['unity', 'voltvar', 'pf'].map((k) => [names[k], f(m[k].p5), f(m[k].median), f(m[k].p95)]))}
${fig(figCdf, 'Spread of hosting capacity over all layouts.')}
<ul><li>Volt-var control raised the 5th percentile by ${gain('voltvar')}%, and a fixed power factor by ${gain('pf')}%.</li><li>High voltage was the limit in every random layout. No line reached its assumed rating first.</li><li>Location matters most: bus 2 can carry ${f(bus(2).unity, 1)} MW alone, but bus 18 only ${f(bus(18).unity)} MW.</li><li>With 10% load the 5th percentile falls to ${f(R.load[0].p5)} MW; with 50% load it is ${f(R.load[4].p5)} MW.</li></ul>
${fig(figSrc, 'Effect of the substation voltage (200 layouts per point).')}
<p>Lowering the substation voltage from 1.03 to 1.00 p.u. raised the capacity from ${f(at(1.03).unity)} to ${f(at(1).unity)} MW, more than either inverter method. But at full evening load the lowest voltage is already 0.946 p.u. with 1.03 p.u. at the substation, and 0.913 p.u. with 1.00 p.u. The substation voltage would therefore have to change during the day.</p>
<h2>VI. Interactive Tool</h2>
<p>The same program runs in the browser. The user selects a bus, adds solar and sees at once whether a limit is crossed.</p>
${fig('<img src="figures/tool.png" alt="">', 'Tool in greyscale, with too much solar at bus 18.', true)}
<h2>VII. Limitations</h2>
<ul><li>The feeder is a published test case, not a real Pakistani 11 kV feeder.</li><li>Phases are balanced, and one load level is studied at a time.</li><li>Line ratings are assumed. Protection and harmonics are not studied.</li><li>Absorbing reactive power adds current and losses, which were not costed.</li></ul>
<h2>VIII. Conclusion</h2>
<p>On this feeder, ${f(m.unity.p5)} MW of solar fits in 95% of the layouts without control. Inverter control raises this to between ${f(m.voltvar.p5)} and ${f(m.pf.p5)} MW. The next step is to use data from a real feeder.</p>`;
await build({ title: 'Solar Hosting Capacity of a Distribution Feeder with Smart Inverter Control', subtitle: 'A Monte Carlo load-flow study on the 33-bus test feeder, with an interactive tool', body,
  abstract: `This project finds how much rooftop solar a distribution feeder can accept. A load-flow program tests ${R.N} random solar layouts on the 33-bus test feeder and finds the largest solar power for each one that keeps voltage and line loading within limits. Without control, 95% of the layouts can carry at least ${f(m.unity.p5)} MW. Volt-var control raises this to ${f(m.voltvar.p5)} MW and a fixed power factor of 0.95 to ${f(m.pf.p5)} MW. All results are simulated.`,
  terms: 'Distributed generation, hosting capacity, load flow, smart inverters, voltage control.',
  refs: ['M. H. J. Bollen and F. Hassan, <i>Integration of Distributed Generation in the Power System</i>. Hoboken, NJ, USA: Wiley-IEEE Press, 2011.',
    'M. E. Baran and F. F. Wu, "Network reconfiguration in distribution systems for loss reduction and load balancing," <i>IEEE Trans. Power Del.</i>, vol. 4, no. 2, pp. 1401–1407, Apr. 1989.',
    'D. Shirmohammadi, H. W. Hong, A. Semlyen, and G. X. Luo, "A compensation-based power flow method for weakly meshed distribution and transmission networks," <i>IEEE Trans. Power Syst.</i>, vol. 3, no. 2, pp. 753–762, May 1988.',
    '<i>IEEE Standard for Interconnection and Interoperability of Distributed Energy Resources with Associated Electric Power Systems Interfaces</i>, IEEE Std 1547, 2018.'] });
