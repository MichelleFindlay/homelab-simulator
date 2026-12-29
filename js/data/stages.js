// Each stage is a place to keep hardware, all of it in one garage.
// scene: where the lab stands in the garage picture (1400 x 800), and how much of it to show: [x, y, width, height].
// rackU: height of the rack, for hardware measured in rack units. Everything else goes on the shelves.
// rows x cells: physical space. circuitW: watts before something trips.
// heatPerW: degrees gained per watt. goal: what it takes to leave.
export const STAGES = [
  {
    n: 1, name: 'The Pi', place: 'A shelf over the workbench',
    scene: { x: 75, y: 190, view: [40, 110, 480, 330] },
    intro: 'One small computer, one memory card and a phone charger, on a shelf in the garage. The car has been moved outside, to make room for something the size of a biscuit.',
    rows: 1, cells: 9, circuitW: 9, circuitName: 'phone charger',
    heatPerW: 0.5, noiseTolerance: 4, costScale: 1,
    goal: { money: 130, rep: 60, services: 8, upgrades: 6 },
  },
  {
    n: 2, name: 'The Shelf', place: 'Shelving, where the car used to be',
    scene: { x: 540, y: 468, view: [480, 345, 560, 385] },
    intro: 'You have bought a shelf. Shelves have a way of becoming infrastructure.',
    rows: 2, cells: 11, circuitW: 160, circuitName: 'four-way extension lead',
    heatPerW: 0.045, noiseTolerance: 6, costScale: 1.3,
    goal: { money: 900, rep: 520, services: 24, upgrades: 18 },
    onEnter: { approval: -3 },
  },
  {
    n: 3, name: 'The Cupboard', place: 'A steel cupboard by the freezer',
    scene: { x: 540, y: 280, view: [470, 268, 640, 440] },
    intro: 'It came from a school that was closing. It has doors, no airflow, one socket and your full attention.',
    rows: 4, cells: 11, circuitW: 420, circuitName: 'garage socket',
    heatPerW: 0.095, noiseTolerance: 8, costScale: 2.4,
    goal: { money: 5000, rep: 2600, services: 44, upgrades: 36, testedBackup: true },
    onEnter: { approval: -4 },
  },
  {
    n: 4, name: 'The Rack', place: 'Most of the garage',
    scene: { x: 440, y: 280, view: [400, 235, 750, 515] },
    intro: 'Twenty-four units of proper rack, bolted to the floor next to the cupboard. It took three people and a door off its hinges. The Shop now sells rack servers, and the electricity meter has started to hum along.',
    rows: 4, cells: 11, rackU: 24, circuitW: 1500, circuitName: 'garage consumer unit',
    heatPerW: 0.024, noiseTolerance: 22, costScale: 4,
    goal: { money: 9000, rep: 11000, services: 64, upgrades: 56, testedBackup: true },
    onEnter: { approval: -5 },
  },
  {
    n: 5, name: 'Resilience', place: 'The garage, the roof and part of the drive',
    scene: { x: 440, y: 280, view: [330, 90, 980, 665] },
    intro: 'The rack has grown twelve units and now goes where the loft hatch was. From here on nothing is allowed to go down: not when a server dies, not when the street goes dark. Put three machines in a cluster, get some electricity of your own, and then prove it by pulling the plugs yourself.',
    rows: 4, cells: 11, rackU: 36, circuitW: 2500, circuitName: 'garage distribution board',
    heatPerW: 0.018, noiseTolerance: 30, costScale: 6,
    goal: { money: 5500, rep: 14000, services: 78, upgrades: 68, testedBackup: true, protectedServices: 50, drills: true },
    onEnter: { approval: -4 },
  },
];

// Shown when the last built stage's goal is met.
export const NEXT_AFTER_LAST = {
  name: 'Diverse Connectivity',
  text: 'A server can die and the street can go dark, and nobody notices. There is one thing left that you do not control: a single wire, in a single duct, under a pavement that belongs to somebody with a digger. That is next. You can sign off here with your dignity intact, or carry on running the garage.',
};
