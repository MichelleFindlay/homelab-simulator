// The Volt Face XL. It is not a real car, and neither is anything it says about its range.

const winter = (season) => Math.max(0, -season);
const meals = (h) => h === 7 || h === 18;
const evening = (h) => h >= 17 && h < 23;
// What the house can be asked to do without. watts(hour of the day, season from -1 to 1): what it uses. The rack's own figure is live.
export const CIRCUITS = [
  { id: 'rack', name: 'The rack', hint: 'Everything in the garage', watts: null },
  { id: 'cold', name: 'Fridge and freezer', hint: 'Mostly peas', watts: () => 160 },
  { id: 'lights', name: 'Lights and sockets', hint: 'Including the one Robin needs', watts: (h) => (evening(h) ? 420 : h < 6 ? 60 : 180) },
  { id: 'heating', name: 'Heating and hot water', hint: 'Most of it in January', watts: (h, season) => Math.round((h === 6 || h === 7 || evening(h) ? 700 : 150) + winter(season) * 1500) },
  { id: 'kitchen', name: 'Cooker and kettle', hint: 'Nothing, and then everything', watts: (h) => (meals(h) ? 3400 : h > 8 && h < 22 ? 220 : 30) },
  { id: 'telly', name: 'The telly, and Sam\'s desk', hint: 'Two people who will tell you', watts: (h) => (evening(h) ? 340 : h >= 9 && h < 17 ? 190 : 15) },
];

// kind: power is something the car can do for the house. needs is what has to come first.
// needs: other parts. permit: whether the network operator has to agree. hours: how long until the installer has been.
export const PARTS = [
  { id: 'socket', kind: 'power', name: 'Appliance Socket', price: 120, hours: 0, desc: 'A socket in the boot, and a long orange lead. In a power cut it keeps the fridge and freezer going, and nothing else. It has never heard of the rack.' },
  { id: 'charger', kind: 'needs', name: 'Two-Way Charger', price: 950, hours: 48, desc: 'Electricity can come back out of it. An installer has to visit, look at your fuse board, and breathe in.' },
  { id: 'house', kind: 'power', name: 'Whole-House Supply', price: 820, hours: 48, needs: ['charger'], permit: true, desc: 'The car runs the rack and the house while the mains is on, so that you can buy cheap and use it dear. It goes off in a power cut, for safety, and the brochure says so on page 41.' },
  { id: 'export', kind: 'power', name: 'Grid Export', price: 260, hours: 24, needs: ['house'], desc: 'Sells what is left over to the street, at the price the street pays at teatime.' },
  { id: 'backup', kind: 'needs', name: 'Backup Switch', price: 690, hours: 48, needs: ['house'], desc: 'Cuts the house off from the street, so that the car can carry on in a power cut. Without it the house goes dark, beside a full battery.' },
  { id: 'butler', kind: 'needs', name: 'Home Butler Hub', price: 140, hours: 0, desc: 'A small round box that would like to help. The car talks to it, and it follows your rules. It has already asked what your evenings are like.' },
];

// wants: charge or give. Two rules that want different things at once will both get what they want.
export const RULES = [
  { id: 'cheap', name: 'Charge while it is cheap', uses: 'price', wants: 'charge', hint: 'Midnight until five, up to 90%' },
  { id: 'solar', name: 'Drink spare sunshine', uses: 'solar', wants: 'sun', hint: 'Whatever the panels would have sold for next to nothing' },
  { id: 'peak', name: 'Run the house while it is dear', uses: 'price', wants: 'give', needs: 'house', hint: 'Four until eight, down to your minimum' },
  { id: 'sell', name: 'Sell while it is dear', uses: 'price', wants: 'give', needs: 'export', hint: 'Whatever the house does not use goes to the street' },
  { id: 'always', name: 'Always run the rack from the car', uses: 'house load', wants: 'give', needs: 'house', hint: 'Day and night. It feels free. It does not read the other rules' },
  { id: 'storm', name: 'Fill up before a storm', uses: 'weather', wants: 'charge', hint: 'To the top, at any price, for as long as the storm lasts' },
  { id: 'cut', name: 'Take over in a power cut', uses: 'power-cut status', wants: 'backup', needs: 'backup', hint: 'By itself. If not, somebody has to go out and press the button' },
];

export const LINKS = [
  { id: 'cloud', name: 'Through the Cloud', price: 0, hours: 0, desc: 'Four minutes, one account and your mother\'s maiden name. Goes away whenever the internet does, and now and then for reasons of its own. The street\'s internet goes off with the street\'s electricity.' },
  { id: 'local', name: 'Local Control', price: 60, hours: 96, desc: 'Four days, a cable, and a forum thread with 212 pages. After that it needs nobody. Sanity −4.' },
];

// Who has it, on an ordinary weekday. days: 0 is Monday. kwh: what the trip uses.
export const TRIPS = [
  { id: 'work', who: 'robin', name: 'work', days: [1, 3], hours: 9, kwh: 26, says: 'Robin has gone to work in it.' },
  { id: 'school', who: 'robin', name: 'the school run', days: [0, 2, 4], hours: 2, kwh: 7, says: 'Robin is taking Kit to school. Kit is in the third row, to be further away.' },
];
/** Nobody asked. */
export const ERRANDS = [
  { who: 'pat', why: 'gone to look at a sofa. There is nothing wrong with the sofa' },
  { who: 'robin', why: 'gone to the tip. It was only going to be for a second' },
  { who: 'sam', why: 'gone to sit in it, somewhere quiet, on a call' },
  { who: 'kit', why: 'being driven to a friend\'s. The friend is in another county. This was mentioned, apparently' },
  { who: 'pat', why: 'gone for milk. The good milk' },
  { who: 'robin', why: 'collecting a wardrobe that somebody was giving away' },
];
export const CUT_ERRANDS = [
  { who: 'pat', why: 'gone to find somewhere with a telly' },
  { who: 'kit', why: 'gone to find a signal. The car was the last thing in the house with one' },
  { who: 'robin', why: 'gone to buy candles, in the thing that was running the lights' },
];
