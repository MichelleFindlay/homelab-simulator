// The tutorial: it moves on when you do, copes with things going backwards, and gets to the end.
import { FINISHED, STEPS, guideAt } from '../js/ui/guide.js';
import { OPS } from '../js/engine/ops.js';
import { newGame } from '../js/engine/state.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { tick } from '../js/engine/sim.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b) => { if (a !== b) throw new Error(`expected ${b}, got ${a}`); };
const must = (r) => { assert(r.ok, r.text); return r; };
const idAt = (from, state, ctx) => STEPS[guideAt(from, state, ctx)]?.id;
const by = (id) => STEPS.findIndex((x) => x.id === id);
const wait = (s) => { for (let i = 0; i < 24 * 7 && !s.parcels.some((p) => p.where === 'drive'); i++) tick(s); };

export const GUIDE = {
  'tutorial: a new player can do every step, on foot': () => {
    const s = newGame('guide');
    const ctx = { walk: true, at: 'garage', moved: 0 };
    const fetch = () => STEPS[by('fetch')].words(s, ctx)[1];
    equal(idAt(0, s, ctx), 'walk');
    ctx.moved = 3; equal(idAt(0, s, ctx), 'laptop');
    ctx.at = 'laptop'; equal(idAt(1, s, ctx), 'install');
    must(OPS.deploy(s, 'adblock')); equal(idAt(2, s, ctx), 'order');
    must(OPS.order(s, 'sd32')); equal(idAt(3, s, ctx), 'fetch');
    ctx.at = 'garage'; equal(fetch(), null);
    wait(s); equal(fetch(), 'doorbutton');
    s.doorOpen = true; equal(fetch(), 'parcel');
    must(OPS.pickUp(s, s.parcels.find((p) => p.where === 'drive').uid)); equal(fetch(), 'lab');
    must(OPS.fit(s)); equal(idAt(4, s, ctx), 'mend');
    must(OPS.practise(s)); assert(!OPS.practise(s).ok, 'only once'); equal(idAt(4, s, ctx), 'mend');
    const [inc] = s.active; equal(inc.target, s.hw.at(-1).uid); assert(!inc.unclear);
    equal(exportSave(importSave(exportSave(s))), exportSave(s));
    must(OPS.decideIncident(s, inc.uid, 'fix', true)); equal(idAt(4, s, ctx), 'mend');
    for (let i = 0; i < 8; i++) tick(s);
    equal(idAt(4, s, ctx), 'trouble');
    equal(guideAt(STEPS.length, s, ctx), FINISHED);
  },
  'tutorial: playing from the laptop never asks anybody to walk': () => {
    const s = newGame('guide');
    const ctx = { walk: false, at: 'laptop', moved: 0 };
    equal(idAt(0, s, ctx), 'install');
    must(OPS.deploy(s, 'adblock')); must(OPS.order(s, 'sd32')); wait(s);
    equal(STEPS[by('fetch')].words(s, ctx)[2], 'trent');
    must(OPS.bringIn(s, s.parcels[0].uid)); equal(idAt(0, s, ctx), 'mend');
    must(OPS.practise(s)); equal(STEPS[by('mend')].words(s, ctx)[2], 'incidents');
    must(OPS.decideIncident(s, s.active[0].uid, 'bodge')); equal(idAt(0, s, ctx), 'trouble');
  },
  'tutorial: every step has words for every way of playing, and changes nothing': () => {
    const s = newGame('guide');
    const before = JSON.stringify(s);
    for (const step of STEPS) for (const at of ['garage', 'laptop']) for (const walk of [true, false]) for (const how of [{}, { pad: true }, { touch: true }]) {
      const [words] = step.words(s, { walk, at, moved: 0, ...how });
      assert(words.length > 20 && !/undefined|NaN/.test(words), `${step.id}: ${words}`);
    }
    equal(JSON.stringify(s), before);
  },
};
