// Who you can be. effects work like an upgrade's, for the whole run. start is added to the opening numbers.
// Each has a model in assets/models/people and a picture in assets/portraits, both named after its id.
export const CHARACTERS = [
  { id: 'sysadmin', name: 'The Sysadmin', desc: 'Has seen things. Most of them were DNS.', effects: { fixTimeMul: 0.85, sanity: -4 } },
  { id: 'retired', name: 'The Retired Engineer', desc: 'Built telephone exchanges for thirty years, and considers the internet a phase.', effects: { jobMul: 1.25, carryMul: 0.85 } },
  { id: 'student', name: 'The Student', desc: 'Runs on noodles and other people\'s electricity. This is the first bill.', effects: { repMul: 1.1 }, start: { money: -25 } },
  { id: 'electrician', name: 'The Electrician', desc: 'Has looked at your consumer unit and made the noise.', effects: { circuitMul: 1.15, approval: -3 } },
  { id: 'scientist', name: 'The Scientist', desc: 'Changes one thing at a time and writes it down. Nobody else has ever tried this.', effects: { heatMul: 0.88, incomeMul: 0.96 } },
  { id: 'manager', name: 'The Project Manager', desc: 'Has a plan. The plan is a spreadsheet. The spreadsheet has a colour for this.', effects: { approval: 5, fixTimeMul: 1.15 } },
  { id: 'tinkerer', name: 'The Tinkerer', desc: 'Owns every adaptor except the one that is needed.', effects: { dustMul: 0.7, deliveryMul: 0.85 }, start: { chaos: 8 } },
  { id: 'contractor', name: 'The Contractor', desc: 'Charges by the day. It is always the day.', effects: { incomeMul: 1.07, sanity: -5 } },
];
