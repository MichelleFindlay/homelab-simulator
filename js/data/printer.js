// The Spaghettron 3000. It is not a real printer, and neither is anything it prints.

// ease: added to the odds. heat: when it goes soft, in °C. damp: how much it minds the air. swing: how far the quality wanders.
export const MATERIALS = [
  { id: 'basic', name: 'Basic', price: 14, ease: 0.04, heat: 52, damp: 0.12, swing: 0.1, watts: 110, colour: '#52b9a2', hint: 'Easy. Goes soft if it is warm, or if you are cross with it' },
  { id: 'tough', name: 'Tough', price: 19, ease: -0.02, heat: 74, damp: 0.2, swing: 0.1, watts: 140, colour: '#d9822b', hint: 'Balanced. Good at most things, like a Labrador' },
  { id: 'heatproof', name: 'Heatproof', price: 27, ease: -0.08, heat: 102, damp: 0.24, swing: 0.12, watts: 210, needs: 'enclosure', colour: '#4a5a86', hint: 'Laughs at a hot rack. Needs an enclosure, and air' },
  { id: 'flexible', name: 'Flexible', price: 29, ease: -0.14, heat: 64, damp: 0.42, swing: 0.32, watts: 130, colour: '#c94f8a', hint: 'Chaotic. Nobody knows how long, or how good, including it' },
];
export const SPOOL = 1000; // grams

// base: the odds on a good day. near: how much hotter than the garage it is where the part lives. buy: what a proper one costs.
export const PRINTS = [
  { id: 'clip', name: 'Cable Clips', grams: 20, hours: 2, base: 0.93, near: 6, buy: 9, effects: { tidy: 0.05 }, does: 'Chaos builds a little slower', desc: 'Everybody\'s first print. Everybody\'s last useful one.' },
  { id: 'duct', name: 'Fan Duct', grams: 90, hours: 7, base: 0.84, near: 24, buy: 32, effects: { heatMul: 0.95 }, does: 'The rack gives off 5% less heat', desc: 'Points the hot air away from the thing that made it. Lives in the hot air.' },
  { id: 'grommet', name: 'Anti-Rattle Grommets', grams: 30, hours: 3, base: 0.88, near: 16, buy: 18, wants: 'flexible', effects: { noiseMul: 0.94 }, does: 'Everything is 6% quieter', desc: 'Small rubbery rings. Printed in anything stiff, they are small rattling rings.' },
  { id: 'filter', name: 'Dust Filter Frame', grams: 70, hours: 6, base: 0.88, near: 14, buy: 24, effects: { dustMul: 0.86 }, does: 'Dust builds up 14% slower', desc: 'Holds a square of old tights in front of a fan. Pat has asked which tights.' },
  { id: 'labels', name: 'Label Holders', grams: 35, hours: 3, base: 0.92, near: 10, buy: 16, effects: { fixTimeMul: 0.95 }, does: 'Fixes take 5% less time', desc: 'Forty small frames that say what things are. Three of them are right.' },
  { id: 'hook', name: 'Headphone Hook', grams: 45, hours: 4, base: 0.92, near: 0, buy: 14, effects: { sanity: 1.5 }, does: 'Sanity settles higher', desc: 'It holds a pair of headphones, and nothing heavier than a pair of headphones.' },
  { id: 'soap', name: 'Soap Dish', grams: 60, hours: 5, base: 0.9, near: 4, buy: 12, effects: { approval: 2 }, does: 'Approval settles higher', desc: 'The household asked for one thing. This is the thing.' },
  { id: 'dragon', name: 'Wobbly Dragon', grams: 110, hours: 11, base: 0.78, near: 0, gift: { mood: { kit: 12 }, approval: 2 }, does: 'A present. Kit is delighted, once a month', desc: 'Thirty-one joints, no purpose. By law, every printer must make one.' },
];
/** Not in the list until it is needed. */
export const GEAR = { id: 'gear', name: 'Its Own Drive Gear', grams: 25, hours: 4, base: 0.86, near: 0, does: 'Mends the printer', desc: 'The printer will print the part that is missing from the printer. Do not think about it for long.' };

// kind: upgrade makes it better at printing. safety makes it better at not doing the other thing.
export const FITTINGS = [
  { id: 'probe', kind: 'upgrade', name: 'Levelling Probe', price: 45, desc: 'Prods the bed before every print, like a doctor. Calibration never falls far.' },
  { id: 'bed', kind: 'upgrade', name: 'Textured Bed', price: 28, desc: 'Prints stick to it until they are finished, which was the idea all along. Better odds on everything.' },
  { id: 'dryer', kind: 'upgrade', name: 'Filament Dryer', price: 36, desc: 'A warm box for string. Damp hardly matters any more. Do not dry food in it. You will think about it.' },
  { id: 'enclosure', kind: 'upgrade', name: 'Enclosure', price: 75, desc: 'A see-through cupboard. Quieter, no draughts, and Heatproof becomes possible. Needs somewhere for the air to go: the garage door open, a Vented Door, or a heat pump.' },
  { id: 'alarm', kind: 'safety', name: 'Smoke Alarm, for the Garage', price: 12, desc: 'Tells you early. Halves the risk of leaving it alone, and most of the damage.' },
  { id: 'cutoff', kind: 'safety', name: 'Automatic Cut-Off', price: 22, desc: 'Pulls the plug when it gets too hot. Cuts the risk by four fifths, and there is no fire, only a sulk.' },
];

/** Things people ask for, and the answer. The engine says no to these as well as the window. */
export const NEVER = [
  { id: 'socket', name: 'A mains socket cover', why: 'Mains wiring. It is plastic, it melts, and the electricity knows' },
  { id: 'bracket', name: 'A shelf bracket for the big battery', why: 'It would be holding 60 kilos over somebody\'s head' },
  { id: 'jack', name: 'An axle stand', why: 'There would be a car on it, and then a person under it' },
  { id: 'helmet', name: 'A bicycle helmet', why: 'It has one job, and it would fail at it once' },
];

export const ART_AT = 500; // grams of failure
export const QUEST_AFTER = 5; // good prints before the gear goes
