// The Drawer of Cables. CABLES are what you might need. FINDS are what you get instead. p: how likely, against the others.
export const CABLES = ['a mini USB cable, not micro', 'a printer cable with the square end', 'a cloverleaf power lead', 'a serial cable, the nine-pin sort', 'a flat network cable, exactly two metres', 'the other half of a proprietary dock', 'a 2.5mm to 3.5mm adaptor', 'a cable that is orange, for the look of it'];
export const FINDS = [
  { p: 10, text: 'A charger for a phone that has been in a landfill since 2006. You put it back, carefully.', effects: {} },
  { p: 9, text: 'Eleven USB cables, all micro, all dead, all immortal.', effects: { sanity: -1 } },
  { p: 8, text: 'A SCART lead. You are not throwing away a SCART lead.', effects: { sanity: 1 } },
  { p: 8, text: 'A knot. It has no ends. It has never had ends.', effects: { sanity: -1 } },
  { p: 7, text: 'Three remote controls. None of them do anything. A light goes on next door.', effects: {} },
  { p: 7, text: 'An Allen key. The Allen key. You have forty-one Allen keys.', effects: {} },
  { p: 6, text: 'A battery of unknown sympathies.', effects: { chaos: 1 } },
  { p: 6, text: 'A note in your handwriting: "good cable, keep". It is not attached to anything.', effects: { sanity: -1 } },
  { p: 5, text: 'A five pound note, folded into a cable tidy. Past you, for once, was on your side.', effects: { money: 5 } },
  { p: 4, text: 'The ferrite bead you once blamed for everything. You hold it for a while.', effects: { sanity: 2 } },
  { p: 6, part: true, text: 'A mystery part that fits everything. It will save you, once. The next fix is free.', effects: {} },
  { p: 4, part: true, text: 'A brand new cable, still in its bag, bought in error in 2019. The next fix is free.', effects: { sanity: 2 } },
];
