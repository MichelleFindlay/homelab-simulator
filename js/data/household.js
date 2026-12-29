// The people you live with. base: where their mood settles when nothing is happening.
// needs: [words, points, test(state, d)]: points are added while it is true. hates: the same, for things that annoy only them.
// says: what they tell you, by mood: fine, cross, furious. model: which of the people in assets/models/people they look like.
const works = (d, id) => ['up', 'degraded'].includes(d.services[id]?.status);
const broken = (d, id) => d.services[id]?.status === 'down';
const officeHours = (s) => Math.floor(s.hour / 24) % 7 < 5 && s.hour % 24 >= 9 && s.hour % 24 < 17;

export const HOUSEHOLD = [
  { id: 'pat', name: 'Pat', model: 'retired', about: 'Only cares about the telly. Has never asked what the lab is for. Has asked when it will be finished.', base: 60, at: 'the sofa',
    needs: [['The telly has something on it', 22, (s, d) => works(d, 'media')], ['Can ask for programmes', 8, (s, d) => works(d, 'requests')], ['The next episode is just there', 6, (s, d) => works(d, 'finder')]],
    hates: [['The telly server is down', -45, (s, d) => broken(d, 'media')], ['The telly is not working', -30, (s) => s.active.some((i) => i.id === 'telly')], ['There is a noise during the quiz', -10, (s, d) => d.noise > d.stage.noiseTolerance]],
    says: ['"Shh. It is the good bit."', '"It is going round and round. The little circle."', '"I had four channels and they always worked."'] },
  { id: 'sam', name: 'Sam', model: 'manager', about: 'Works from home, in the box room, on calls. Can hear a dropped packet through a wall.', base: 66, at: 'the box room, upstairs',
    needs: [['The broadband is quick', 10, (s, d) => d.network.up && !d.network.congested], ['The tunnel to the office works', 8, (s, d) => works(d, 'vpn')], ['It is quiet', 6, (s, d) => d.noise <= d.stage.noiseTolerance * 0.7]],
    hates: [['No internet', -30, (s, d) => !d.network.up], ['No internet, during a meeting', -25, (s, d) => !d.network.up && officeHours(s)], ['The upload is full', -14, (s, d) => d.network.congested], ['The power is off', -15, (s, d) => !d.power.on], ['It is too loud for a call', -14, (s, d) => d.noise > d.stage.noiseTolerance]],
    says: ['"You are on mute. No, me. I am on mute."', '"I froze in front of the whole department. With my mouth open."', '"I have told them it is a third-party supplier. That is you."'] },
  { id: 'robin', name: 'Robin', model: 'tinkerer', about: 'Tidies. Needs a socket now and then. Just unplugged it for a second.', base: 68, at: 'the utility cupboard',
    needs: [['Somewhere to plug the hoover in', 10, (s) => ['spur', 'lead2'].some((u) => s.upgrades.includes(u))], ['You can see the garage floor', 8, (s) => s.cardboard <= 2 && !s.parcels.some((p) => p.where === 'garage')], ['It is warm in there, for drying', 6, (s, d) => d.temp >= 24 && d.temp <= 32]],
    hates: [['Cardboard', -16, (s) => s.cardboard > 6], ['Boxes on the garage floor', -10, (s) => s.parcels.filter((p) => p.where === 'garage').length > 1], ['Dust', -8, (s, d) => d.dust > 0.5]],
    says: ['"I moved some wires. It looks much nicer."', '"There was a light flashing, so I turned it off at the wall."', '"It was only for a second."'] },
  { id: 'kit', name: 'Kit', model: 'student', about: 'Fifteen. Speaks mostly in latency.', base: 62, at: 'the bed, upstairs, with a laptop',
    needs: [['The block game works', 16, (s, d) => works(d, 'game')], ['Low ping', 12, (s, d) => d.network.up && d.network.latency < 25], ['The old arcade games', 5, (s, d) => works(d, 'retro')]],
    hates: [['The block game is down', -30, (s, d) => broken(d, 'game')], ['Lag', -18, (s, d) => d.network.up && d.network.latency > 60], ['An advert got through', -12, (s, d) => broken(d, 'adblock')]],
    says: ['A thumbs up, without eye contact.', '"Bro. Your ping."', '"I am telling everyone your server is trash."'] },
];
