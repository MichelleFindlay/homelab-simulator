// Places to stop and look back, part of the way through a long stage. They are reached by themselves, and pay once.
// needs: the same as a stage's goal. effects: for good, like an upgrade's.
export const MILESTONES = [
  { id: 'openevening', stage: 4, name: 'The Open Evening', line: 'Let people come and look at it.', needs: { services: 68, rep: 7000 },
    reward: { money: 1800, approval: 4 }, effects: { repMul: 1.04 },
    text: 'Nineteen people came to look at the rack. Two of them asked what it does. One of them has asked again, by letter, with a cheque in it.' },
  { id: 'quietweek', stage: 4, name: 'A Quiet Week', line: 'Seven days in which nothing goes down, with a backup you have actually tested.', needs: { rep: 9000, quietDays: 7, testedBackup: true },
    reward: { money: 2200, sanity: 8 }, effects: { incomeMul: 1.04 },
    text: 'Seven days, and nothing went down. You sat in the garage on the last night to see it happen, and it was like watching a kettle that has decided not to.' },
  { id: 'goodword', stage: 4, name: 'A Good Word', line: 'Be the person people send other people to.', needs: { services: 72, upgrades: 62, rep: 14000 },
    reward: { money: 1200, approval: 3 }, effects: { repMul: 1.03 },
    text: 'Somebody in a queue told somebody else to ask you. You were in the queue. You looked at the biscuits until it was over.' },
  { id: 'firstlight', stage: 6, name: 'First Light', line: 'Get the first few front rooms on to your own fibre.', needs: { homes: 4 },
    reward: { money: 700, approval: 3 }, effects: { sanity: 1 },
    text: 'Four houses, on a wire that belongs to you. You walked past after dark to look at the windows, and had to explain yourself to a dog.' },
  { id: 'halfstreet', stage: 6, name: 'Half the Street', line: 'Twelve homes, and a few of them pleased about it.', needs: { homes: 12, happy: 4 },
    reward: { money: 1500, rep: 600 }, effects: { incomeMul: 1.04 },
    text: 'Half the street is yours. There has been a cake. It was in the shape of a router, or it had been dropped.' },
];
