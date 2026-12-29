export const ATTIC_ACTIONS_PER_VISIT = 3;

export const ATTIC_UPGRADES = [
  { id: 'boarding', name: 'Boarded Floor', cost: 90, desc: 'A proper floor, not a joist-balancing act. Adds two safe storage spaces and keeps the damp down.' },
  { id: 'lighting', name: 'Attic Lighting', cost: 55, desc: 'A pull-cord bulb that lets you see what is a cable and what is a snake.' },
  { id: 'ventilation', name: 'Roof Ventilation', cost: 120, desc: 'Two discreet vents take the edge off the summer oven and winter freezer.' },
  { id: 'sensors', name: 'Temperature and Pest Sensors', cost: 85, desc: 'A little display for the heat, damp and the things that eat cardboard.' },
  { id: 'ladder', name: 'Proper Loft Ladder', cost: 110, desc: 'A safe way up and down. The visit takes less time and costs less Sanity.' },
];

export const ATTIC_CABLE_STEPS = [
  'The cable disappears beneath a joist, marked with a date from before the house had broadband.',
  'A little paper tag says it was pulled from the old telephone socket, not the router.',
  'It runs past a hidden junction box, then turns back towards the landing hatch.',
  'At the end is the original Pi, still blinking. Its tiny aerial explains the attic\'s unexpectedly good radio signal.',
];
