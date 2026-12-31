// The fibre ring, round both sides of the street and back to the cabinet by your gate.
// Stretch n runs from stop n - 1 to stop n. Stop 0 is the cabinet, and so is the one after the last.
// x, z: metres in the garage's world, where the lid is in the pavement. cost, hours: for the stretch between the stop before and this one, whichever end it is dug from.
export const STOPS = [
  { id: 'lamppost', name: 'the Leaning Lamppost', x: 11, z: 15.3, cost: 150, hours: 12 },
  { id: 'busstop', name: 'the Bus Stop', x: 21, z: 15.3, cost: 170, hours: 12 },
  { id: 'postbox', name: 'the Postbox', x: 31, z: 15.3, cost: 190, hours: 12 },
  { id: 'chippy', name: 'the Chip Shop', x: 31, z: 23.2, cost: 480, hours: 26, road: true },
  { id: 'school', name: 'the School Gate', x: 21, z: 23.2, cost: 230, hours: 14 },
  { id: 'phonebox', name: 'the Phone Box Full of Books', x: 11, z: 23.2, cost: 250, hours: 14 },
  { id: 'hall', name: 'the Parish Hall', x: 1, z: 23.2, cost: 270, hours: 14 },
  { id: 'vet', name: 'the Vet', x: -9, z: 23.2, cost: 250, hours: 14 },
  { id: 'pub', name: 'the Pub', x: -19, z: 23.2, cost: 230, hours: 14 },
  { id: 'coop', name: 'the Co-op', x: -29, z: 23.2, cost: 210, hours: 14 },
  { id: 'allotments', name: 'the Allotments', x: -29, z: 15.3, cost: 480, hours: 26, road: true },
  { id: 'bench', name: 'the Bench Nobody Sits On', x: -14, z: 15.3, cost: 170, hours: 12 },
];
export const CABINET = { x: 2.98, z: 13.3 };
export const LAST_STRETCH = { cost: 190, hours: 12 }; // from the bench back to the cabinet
export const STRETCHES = STOPS.length + 1;
export const HOMES_PER_STOP = 2;
export const RING = { joinEvery: 15, extra: 25, cutHours: 240, mole: 0.6 }; // hours, and pounds a month on top of the usual price
