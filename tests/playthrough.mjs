// Prints how long scripted players take. Usage: node tests/playthrough.mjs [runs] [style]
// Styles: careful, bodger, ignorer. Leave the style out for all three.
import { autoplay } from './bot.js';
import { BALANCE } from '../js/data/balance.js';
import { goalProgress } from '../js/engine/actions.js';
import { STAGES } from '../js/data/stages.js';
import { derive, uptime } from '../js/engine/derive.js';

const runs = Number(process.argv[2]) || 30;
const minutes = (hours) => hours / BALANCE.hoursPerSecond / 3600;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const fmt = (list) => (list.length ? `median ${median(list).toFixed(2)} (${Math.min(...list).toFixed(2)} to ${Math.max(...list).toFixed(2)}), ${list.length}/${runs} runs` : 'never');

const styles = process.argv[3] ? [process.argv[3]] : ['careful', 'bodger', 'ignorer'];
for (const style of styles) {
  const reached = STAGES.map(() => []);
  const done = [];
  const endings = {};
  const samples = [];
  for (let i = 0; i < runs; i++) {
    const result = autoplay(`run${i}`, 45000, style, { stopWhenDone: true });
    const { state, clicks } = result;
    state.stageHours.forEach((h, n) => reached[n].push(minutes(h)));
    if (state.ending) endings[state.ending.id] = (endings[state.ending.id] ?? 0) + 1;
    else if (goalProgress(state).met) { done.push(minutes(state.hour)); endings.finished = (endings.finished ?? 0) + 1; }
    else endings.stuck = (endings.stuck ?? 0) + 1;
    const d = derive(state);
    samples.push({ clicks, incidents: state.stats.incidents, repairs: state.stats.jobs, upgrades: state.upgrades.length, money: state.money, rep: state.rep, sanity: state.sanity, approval: state.approval, chaos: state.chaos, uptime: uptime(state) ?? 0, net: d.net, temp: d.temp, watts: d.power.load });
  }
  console.log(`\n${style.toUpperCase()}: real hours at 1x`);
  STAGES.slice(1).forEach((s, i) => console.log(`  reach ${s.name.padEnd(14)} ${fmt(reached[i + 1])}`));
  console.log(`  finish The Rack      ${fmt(done)}`);
  console.log('  outcomes', endings);
  console.log('  at the end, medians:', Object.fromEntries(Object.keys(samples[0]).map((k) => [k, Math.round(median(samples.map((s) => s[k])))])));
}
