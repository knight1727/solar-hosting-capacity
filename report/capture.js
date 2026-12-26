// Screenshots for the report (needs npm start).
import { shoot } from './shot.js';
const wait = "document.querySelectorAll('.fitrow').length===3", url = 'http://127.0.0.1:4320/';
const prepare = "{const p=document.querySelector('#pv');p.value=0.75;p.dispatchEvent(new Event('input'))}";
await shoot([
  { file: 'report/figures/tool.png', url, width: 1400, height: 940, scale: 3, wait, prepare, grey: true },
  { file: 'report/figures/phone.png', url, width: 375, height: 812, scale: 3, wait, prepare, grey: true },
]);
