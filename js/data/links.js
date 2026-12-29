// Internet connections. routes lists every physical thing the link passes through:
// cut any one of them and the link is down. Two links that share a route fail together.
export const LINKS = [
  { id: 'copper', name: 'Household Broadband', stage: 1, up: 10, down: 50, latency: 24, monthly: 0,
    routes: ['street-duct', 'green-cabinet'], isp: 'Adequate Telecom',
    desc: 'Came with the house. Upload speed measured in patience.' },
  { id: 'copperplus', name: 'Household Broadband Plus', stage: 2, up: 28, down: 80, latency: 18, monthly: 14,
    routes: ['street-duct', 'green-cabinet'], isp: 'Adequate Telecom',
    desc: 'The same wire, with the enthusiasm unlocked.' },
  { id: 'bizline', name: 'Business Line', stage: 3, up: 60, down: 100, latency: 12, monthly: 38,
    routes: ['street-duct', 'green-cabinet'], isp: 'Adequate Telecom',
    desc: 'A fixed address and a phone number where a person apologises to you. Still the same hole in the street.' },
  { id: 'lease-a', name: 'Leased Line — Primary', stage: 5, up: 1000, down: 1000, latency: 7, monthly: 440, leased: true,
    routes: ['lease-trench-a', 'exchange-a', 'garage-handoff-a'], isp: 'North Star Transit',
    desc: 'Dedicated fibre from the carrier exchange, terminated on its own handoff in your garage. The van driver has a clipboard.' },
  { id: 'lease-b', name: 'Leased Line — Diverse Backup', stage: 5, up: 1000, down: 1000, latency: 9, monthly: 390, leased: true,
    routes: ['lease-trench-b', 'exchange-b', 'garage-handoff-b'], isp: 'Meridian Transit',
    desc: 'A second carrier, exchange and route into the garage. It costs nearly as much as the first one, and that is the point.' },
];
export const ROUTES = {
  'street-duct': 'the duct under the pavement',
  'green-cabinet': 'the green cabinet on the corner',
  'lease-trench-a': 'the first leased-line duct',
  'exchange-a': 'North Star exchange',
  'garage-handoff-a': 'the first garage handoff',
  'lease-trench-b': 'the second leased-line duct',
  'exchange-b': 'Meridian exchange',
  'garage-handoff-b': 'the second garage handoff',
};
