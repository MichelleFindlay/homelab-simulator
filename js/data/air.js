// What can be heard from the garage, and who else has a mesh radio.
/** A stick can listen to one of these at a time. */
export const CHANNELS = {
  planes: { name: 'Aeroplanes', mhz: '1090 MHz', hint: 'Every aeroplane says where it is, out loud, twice a second. A map, and something to swap' },
  weather: { name: 'Weather satellites', mhz: '137 MHz', hint: 'Two passes a day, and a picture from each. Three days of forecast. Needs the antenna' },
  house: { name: 'Doorbells and Such', mhz: '433 MHz', hint: 'Next door\'s doorbell, mostly. You will know when they have taken in your parcel' },
};
export const AIRLINES = [['Budgie Air', 'BDG'], ['Adequate Airways', 'ADQ'], ['Norfolk and Good', 'NFG'], ['Perhaps Airlines', 'PRH'], ['Cargo Cult', 'CGO'], ['Air Marginal', 'MGL'], ['Sorry Atlantic', 'SRY']];
export const TOWNS = ['Malaga', 'Leeds', 'Reykjavik', 'Alicante', 'Cork', 'Oslo', 'a field near Lyon', 'Luton', 'Aberdeen', 'New York', 'Doha', 'Guernsey'];
export const KINDS_OF_PLANE = ['Airliner, one toilet out of order', 'Airliner, full of hen parties', 'Freighter, mostly phone cases', 'Turboprop, trying its best', 'Business jet, one passenger, two dogs'];
/** Now and then. say: what goes in the log the first time each is seen. */
export const ODD = [
  { id: 'balloon', call: 'WHOOPS1', kind: 'Hot air balloon, not where it meant to be', say: 'There is a balloon on the map, going sideways. It has put its transponder on, which is responsible of it.' },
  { id: 'circle', call: 'G-SNAP', kind: 'Light aircraft, photographing your roof', say: 'A light aircraft has been round the house four times. Next Door has bought an aerial photograph. You are in it, on the bins.' },
  { id: 'chopper', call: 'HELP19', kind: 'Helicopter, right overhead', say: 'That helicopter is on the map. It is a map of your house, with a helicopter on it.' },
  { id: 'shy', call: '', kind: 'Something that has just switched itself off', say: 'Something very fast crossed the map, noticed you, and stopped being on it.' },
  { id: 'santa', call: 'HOHO01', kind: 'Unscheduled. Nine engines, all organic', say: 'It is only on the map for a moment. You choose not to report it.' },
];
/** What the neighbourhood gives away for nothing. */
export const OVERHEARD = [
  'Next door\'s doorbell. They were in. They did not answer it.', 'Somebody\'s tyre is at 19 psi. You know whose. You are not sure how to raise it.', 'A thermometer two doors down says their fridge is at eleven degrees.',
  'A remote control for a gate. You do not know anybody with a gate.', 'Next door\'s doorbell, eleven times. Then a small voice, further off, being told to stop.', 'A garden sprinkler has checked in. It is raining.',
  'A car on the street was locked, unlocked, locked, and then somebody went back to check.', 'A weather station four gardens away disagrees with yours about the wind.',
];
/** Four other people in the village have one. help: what they will do for you, once you are friends. */
export const VILLAGE = [
  { id: 'maureen', name: 'Maureen', where: 'the post office', ask: 'Ask about your parcel', help: 'She has a look in the back, and your next parcel comes today',
    hi: ['Morning. Four bars today. I have put the kettle on the counter for luck.', 'I can see you on the map love. You are a dot.', 'There is a parcel here for a "Mr H. Lab". Is that a joke.', 'It is very quiet. I sold a stamp.'],
    did: 'Found it. It was under the cat. Sending it round with Colin now.' },
  { id: 'keith', name: 'Big Keith', where: 'the top of the hill', ask: 'Ask him to look at the hole', help: 'He owns a hi-vis and a spade. A cut cable in the street is mended within hours',
    hi: ['Reading you five by five. Can see your garage from here. Close the door mate.', 'Windy up here. Node has been over twice.', 'There is a man looking at the green cabinet. I have waved.', 'All your messages go through me you know. I do not read them. Happy birthday to your nan.'],
    did: 'Been down there. Put a hi-vis on, nobody asked. It is joined up again.' },
  { id: 'vicar', name: 'The Vicar', where: 'the church tower', ask: 'Ask for a kind word', help: 'Sanity +6. They have done this before',
    hi: ['The antenna is on the spire. We say it is for the bells.', 'Bless you. Was that a test message? They are all test messages.', 'Attendance is up. It is mostly people asking about the antenna.', 'Evensong at six. I will be sending the football scores at ten past.'],
    did: 'You are doing better than you think. Also have you eaten. Also drink some water.' },
  { id: 'boat', name: 'Slow Loris', where: 'a narrowboat', ask: 'Ask for a can of diesel', help: 'Fifteen litres, if you have a generator. If not, a part from an ice cream tub that will fit something',
    hi: ['Moored by the bridge. Two ducks aboard.', 'Doing four miles an hour. Overtaken by a jogger. Will report.', 'Can only hear you when I am the right side of the lock.', 'Do you know anything about bilge pumps. No reason.'],
    did: 'Left something by your bins. Did not stop. Cannot stop. No brakes.' },
];
/** What turns up on its own. */
export const CHATTER = [
  ['maureen', 'Is anybody else\'s telly doing that.'], ['maureen', 'Test.'], ['maureen', 'Test received. Who was that. Oh it was me.'],
  ['keith', 'Sheep on the road by the bend. They are fine. They have right of way.'], ['keith', 'Node back up. It was a crow.'], ['keith', 'Range test. I am in Wales. Can anyone hear me. I will assume yes.'],
  ['vicar', 'Lost: one glove. Found: one different glove.'], ['vicar', 'Whoever is sending the shipping forecast, please carry on.'],
  ['boat', 'Which of you has a crane.'], ['boat', 'Never mind about the crane.'], ['boat', 'Duck update: three.'],
];
/** When the lights or the internet go out, this still works, and somebody always says so. */
export const OUTAGE = [['keith', 'You have gone dark. Whole street is it. We are still here.'], ['maureen', 'Is your internet off. Mine is off. This is not off. Good isn\'t it.'], ['vicar', 'All well at the church. We have candles. We have always had candles.']];
