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
];
export const ROUTES = {
  'street-duct': 'the duct under the pavement',
  'green-cabinet': 'the green cabinet on the corner',
};
