// How hard it is, by personality. every: days between incidents, against the usual. fix: what putting things right costs.
// score: what the final score is multiplied by. dns: how much more often it is DNS. effects work like an upgrade's.
export const MODES = [
  { id: 'hobby', name: 'It\'s Just a Hobby', desc: 'Fewer incidents, cheaper repairs, and a household that has decided to find it endearing.', every: 1.45, fix: 0.8, active: 2, dns: 1, score: 0.8, effects: { approval: 6, sanity: 6 } },
  { id: 'users', name: 'I Have Users', desc: 'How it is meant to be. People rely on you, and they have your number.', every: 1, fix: 1, active: 2, dns: 1, score: 1, effects: {} },
  { id: 'dns', name: 'I Have Opinions About DNS', desc: 'Everything breaks sooner, up to three at a time, and costs more. It is usually DNS. You knew it was. You said.', every: 0.68, fix: 1.25, active: 3, dns: 5, score: 1.35, effects: { sanity: -4, approval: -3, fixTimeMul: 1.1 } },
];
export const USUAL = 'users';
const by = new Map(MODES.map((m) => [m.id, m]));
export const modeOf = (state) => by.get(state.mode) ?? by.get(USUAL);
