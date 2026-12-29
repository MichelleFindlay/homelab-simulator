// The doors between the rooms. Metres from the corner of the house, as in world/house.js.
// axis: which way the wall runs. at: where the wall is. mid, w: the hole in it. hinge: which end the hinges are, -1 or 1.
// swing: which side of the wall it opens towards, -1 or 1. open: how it was when you started.
export const ROOM_DOORS = [
  { id: 'living', name: 'living room door', level: 0, axis: 'x', at: 4.6, mid: 5.4, w: 1.05, hinge: 1, swing: 1, rooms: ['hall', 'living'], open: true },
  { id: 'kitchen', name: 'kitchen door', level: 0, axis: 'x', at: 4.6, mid: 6.75, w: 1.05, hinge: 1, swing: 1, rooms: ['hall', 'kitchen'], open: true },
  { id: 'bedroom', name: 'bedroom door', level: 0, axis: 'z', at: 4.8, mid: 3.85, w: 1, hinge: 1, swing: -1, rooms: ['bedroom', 'hall'], open: false },
  { id: 'bathroom', name: 'bathroom door', level: 0, axis: 'z', at: 7.4, mid: 1.32, w: 1, hinge: -1, swing: 1, rooms: ['hall', 'bathroom'], open: false },
  { id: 'utility', name: 'utility room door', level: 0, axis: 'z', at: 7.4, mid: 3.7, w: 0.95, hinge: -1, swing: -1, rooms: ['hall', 'utility'], open: true },
  { id: 'kitroom', name: 'door to Kit\'s room', level: 1, axis: 'z', at: 4.8, mid: 3.55, w: 0.98, hinge: 1, swing: -1, rooms: ['kitroom', 'landing'], open: false },
  { id: 'spareroom', name: 'spare room door', level: 1, axis: 'x', at: 4.6, mid: 5.4, w: 1, hinge: 1, swing: 1, rooms: ['landing', 'spareroom'], open: false },
  { id: 'upbath', name: 'upstairs bathroom door', level: 1, axis: 'x', at: 4.6, mid: 6.75, w: 1, hinge: -1, swing: 1, rooms: ['landing', 'upbath'], open: false },
  { id: 'boxroom', name: 'box room door', level: 1, axis: 'z', at: 7.4, mid: 2.4, w: 0.98, hinge: 1, swing: 1, rooms: ['landing', 'boxroom'], open: false },
  { id: 'airing', name: 'airing cupboard door', level: 1, axis: 'x', at: 4.6, mid: 10.6, w: 0.95, hinge: -1, swing: 1, rooms: ['boxroom', 'airing'], open: false },
];
export const usualDoors = () => Object.fromEntries(ROOM_DOORS.map((d) => [d.id, d.open]));
