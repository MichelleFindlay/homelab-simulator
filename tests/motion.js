// Motion settings: what each switch stops, and that the main one leaves the others as they were.
import { MOTION, edgesAfter, motionOf } from '../js/world/motion.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const same = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

export const MOVES = {
  'motion: nothing changes until you ask': () => {
    same(motionOf(MOTION), { still: false, bob: true, drift: true, gentle: false, edges: false });
  },
  'motion: sickness mode stops the view moving, whatever else is chosen, and forgets nothing': () => {
    for (const mine of [{}, { bob: false }, { gentle: true, edges: true }]) {
      const settings = { ...MOTION, ...mine, comfort: true };
      same(motionOf(settings), { still: false, bob: false, drift: false, gentle: true, edges: true });
      same(motionOf({ ...settings, comfort: false }), motionOf({ ...MOTION, ...mine }));
    }
  },
  'motion: less movement, or a computer that asks for it, also steadies the view': () => {
    for (const now of [motionOf({ ...MOTION, reduceMotion: true }), motionOf(MOTION, true)]) same(now, { still: true, bob: false, drift: false, gentle: false, edges: false });
  },
  'motion: the edges fade in as you move, and all the way out when you stop': () => {
    let dark = edgesAfter(0, 0.05, 0, 1 / 60);
    assert(dark > 0 && dark < 0.2, `a blink: ${dark}`);
    for (let i = 0; i < 60; i++) dark = edgesAfter(dark, 2.9 / 60, 0, 1 / 60);
    assert(dark > 0.9 && dark <= 1, `walking: ${dark}`);
    assert(edgesAfter(0, 0, -0.05, 1 / 60) > 0, 'turning counts, either way');
    assert(edgesAfter(0.5, 9, 9, 0) === 0.5, 'no time, no change');
    for (let i = 0; i < 90; i++) dark = edgesAfter(dark, 0, 0, 1 / 60);
    assert(dark === 0, `still dark: ${dark}`);
  },
};
