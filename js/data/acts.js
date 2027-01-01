// What each smart thing does when you ask it to, and what you get told about it.
// Two sorts of line:
//   id | kind | said when it goes on | said when it goes off | what you see
//   id | ! Verb | said afterwards | what you see | worth (optional: "sanity 1" or "approval 1", a few times a day)
// A thing with a verb can also be switched on and off, like anything else.
// {out} {in} {temp} {watts} {kwh} {kwp} {charge} {parcels} {lights} are filled in with the truth.

/** kind: [the button that turns it on, the button that turns it off, the word for on, the word for off]. */
export const KINDS = {
  power: ['Turn on', 'Turn off', 'On', 'Off'],
  open: ['Open', 'Close', 'Open', 'Closed'],
  shut: ['Close', 'Open', 'Closed', 'Open'],
  lock: ['Lock', 'Unlock', 'Locked', 'Unlocked'],
  run: ['Start', 'Stop', 'Running', 'Stopped'],
  arm: ['Arm', 'Disarm', 'Armed', 'Disarmed'],
};
/** What you see for a moment. Drawn by world/effects.js. */
export const SIGHTS = ['ping', 'steam', 'water', 'notes', 'crumbs', 'spark', 'air'];

const text = `
light-switch | power | The hall light is on, by way of a server, a radio and a wall. | The hall is dark. You can hear somebody looking for the switch. | spark
light-dimmer | power | The kitchen is at 43%. Negotiations continue. | The kitchen is at 0%, which everybody agrees on. | spark
light-strip | power | Purple. The bedroom is a nightclub with a laundry basket. | The bedroom is a bedroom again. | spark
light-porch | power | The porch is lit. A moth has been told. | The porch is dark. The foxes prefer it. | spark
heat-thermostat | power | Heating on. Somewhere, a jumper is being taken off. | Heating off. Somewhere, a jumper is being put on, loudly. | air
heat-valves | power | Click. The radiator is thinking about it. | Click. The radiator has stopped thinking about it. | steam
heat-floor | power | The floor is warming up. The cat has already lain down. | The floor is cooling. The cat is looking at you. | steam
heat-water | power | Heating the water. All of it. Now. | The tank is off. Enjoy the next forty minutes. | steam
heat-fan | run | The fan goes round. A receipt has left the bedside table. | The fan is slowing down, and wobbling, like everyone. | air
heat-aircon | run | The flap opens. Cold air falls on the pillow. | The flap shuts, with a sigh. | air
heat-dehumidifier | run | It hums. The bucket begins again. | It has stopped. The damp is delighted. | air
heat-purifier | run | It breathes in. Air quality: good. | It has stopped judging the air. | air
energy-plug | power | Click. Power to the thing that is plugged in. | Click. Whatever that was, it is off now. | spark
energy-meter | ! Read it | The house and the garage are drawing {watts} W between them. It knows which one is which. | ping
energy-circuits | ! Read it | Circuit 4 is the garage: {watts} W. Circuit 7 is still nobody's. | ping
energy-solar | ! Read it | The panels are making {kwp} W. There is a graph, and it is of a cloud. | ping
energy-battery | ! Read it | The batteries are at {charge}. You feel a bit less calm for knowing. | ping
energy-ev | run | Charging. The car lives outside because of all this. | Unplugged. The car says 61% and a sad noise. | spark
sec-lock | lock | The bolt slides across. Somebody was about to go out. | The bolt slides back. Anybody could come in, and it will be Next Door. | ping
sec-doorbell | ! Ring it | Ding dong. The whole house looks up. It is you. It is always you. | ping | sanity 1
sec-camera | ! Take a picture | One photograph of the hall, with nobody in it, saved for ever. | spark
sec-alarm | arm | Armed. You have thirty seconds to leave a house you live in. | Disarmed, on the second go. | ping
sec-window | ! Check it | Open. It has been open since the paint dried. | ping
sec-garage | open | The garage door rolls up. Daylight falls on what you have done. | The garage door rolls down. The street loses interest. | ping
sec-autodoor | power | The garage door is watching for you. Walk up to it. | The garage door has stopped watching. It is a button again. | ping
sec-gate | open | The side gate swings open. A crisp packet comes in. | The side gate clicks shut. | ping
safe-smoke | ! Test it | BEEP BEEP BEEP. It works. Everybody is up now. | ping
safe-heat | ! Test it | BEEP. It works. Pat has moved the bacon out of its sight. | ping
safe-co | ! Test it | BEEP. It works. This is the one joke-free device in the house. Test it monthly. | ping | sanity 1
safe-leak | ! Test it | You wetted a finger and touched it. It told eleven people. | water
pir-hall | ! Wave at it | Motion. It was you. It is a good sensor. | ping
pir-stairs | ! Wave at it | Motion, on the stairs. The light has come on to see what you want. | ping
pir-landing | ! Wave at it | Motion. Upstairs has been told that somebody is upstairs. | ping
leak-toilet | ! Test it | You dripped on it. It has told everybody that the toilet is leaking, by name. | water
leak-upbath | ! Test it | One drop. Four phones went off. Somebody downstairs has looked at the ceiling. | water
leak-uptoilet | ! Test it | You dripped on it. It has reported a flood, and a location, which is worse. | water
flush-down | ! Flush it | Whoosh. It counted. That one was science. | water
flush-up | ! Flush it | Whoosh. Logged, with the time, for ever, in a database with a backup. | water
safe-valve | open | The water is on. There is cheering from the bathroom. | The water is off. There is no cheering from the bathroom. | water
safe-freezer | ! Read it | Minus 18. The peas are fine. The peas have asked for privacy. | ping
win-blinds | shut | The blinds come down together, like a small theatre. | The blinds go up. It is, after all that, raining. | air
win-curtains | shut | The curtains draw themselves. The telly thanks you. | The curtains open. The telly is now mostly window. | air
win-skylight | open | The skylight opens, so that the rain can see the bath. | The skylight shuts, slightly after it was needed. | air
win-opener | open | The window opens. A wasp has been waiting. | The window shuts. The wasp has not left. | air
kitchen-oven | power | Preheating. Nobody has said for what. | The oven is off. You will still go back and check. | steam
kitchen-fridge | ! Look inside | From the garage, you have confirmed that there is milk. It took two servers. | air
kitchen-kettle | ! Boil it | It boils. By the time you have walked to it, it will be tea. | steam | sanity 1
kitchen-coffee | ! Make a coffee | It grinds, it hisses, it fills a mug. There was no mug. | steam | sanity 1
kitchen-dishwasher | run | Sloshing. It will tell you when it is finished, and then it will tell you again. | Stopped, half way. Everything in it is now wet and dirty. | water
kitchen-washer | run | It fills. 14 minutes left, it says, and so it begins. | Stopped. The door will unlock when it has forgiven you. | water
kitchen-dryer | run | Round it goes. One sock has already left us. | Stopped. Everything is warm and nearly dry. | steam
clean-vacuum | run | Off it goes, straight for your charging cable. | It has stopped where it stands, which is the middle of the doorway. | crumbs
clean-mop | run | Mopping. The rug has been warned. | It has stopped. There is a clean stripe. | water
clean-bins | ! Ask it | It is the green one. You have already put out the black one. | ping
fun-tv | power | The telly is on. Pat has appeared, from nowhere, sitting down. | The telly is off. Pat has turned round very slowly. | spark
fun-speaker | ! Say something | It told the kitchen that it loved it. Nobody in the kitchen knows who spoke. | notes | approval 1
fun-projector | power | The wall is a cinema. The wall has a light switch in the hero's face. | The wall is a wall. | spark
fun-multiroom | run | The same song in every room, a quarter of a second apart. | Silence, a quarter of a second apart. | notes
bath-extractor | run | It roars. The mirror has started to clear. | It has stopped. You had stopped hearing it in March. | air
bath-towel | power | Warming. In twenty minutes you will be somebody with a warm towel. | Off. The towel is a towel again. | steam
bath-shower | run | It runs, at 38 degrees, on somebody else's profile. | It stops, mid-shampoo. There is a shout. | water
bath-mirror | power | The mirror is on. It has news, and it has you. | The mirror is only a mirror. That was the good one. | spark
bath-scales | ! Weigh the cat | 4.6 kg, and a scratch. | ping
bed-sensor | ! Check it | Occupied, by the cat. | ping
bed-sunrise | power | Dawn. It is whatever time you like, and it is dawn. | Dusk, in one second. | spark
bed-blanket | power | Warming the bed, on a timer, as it was made for. | Off. It was going to do that by itself. | steam
pet-feeder | ! Feed the cat | It rattles. The cat is there before the sound is. | crumbs | approval 1
pet-fountain | run | It trickles. The cat drinks from the plant pot. | It has stopped. The cat has only now become interested in it. | water
pet-flap | lock | The flap is locked. The cat is on the wrong side of it, as far as the cat is concerned. | The flap is unlocked. The cat has not moved. It was the principle. | ping
pet-litter | ! Clean it | It turns, it sifts, and it sends a photograph. | crumbs
wild-birdbox | ! Look inside | Five eggs, and one very steady look back. | ping | sanity 1
wild-feeder | ! Fill it | Seed falls. Dave has told everyone. | crumbs | sanity 1
wild-hedgehog | ! Look inside | It is asleep. It is snoring. You have turned the sound up. | ping | sanity 1
wild-coop | open | The coop door slides up. Three hens come out to file a complaint. | The coop door slides down. Counted: 3 of 3. | crumbs
odd-letterbox | ! Check it | You have post. It is a pizza menu. It is the same pizza menu. | ping
odd-presence | ! Ask it | It says five people are in. There are four people in. | ping
odd-dashboard | power | Eleven tiles light up. One of them says "unknown". | The wall is a wall. Nobody has noticed. | spark
odd-tags | ! Tap one | You tapped it. It was the one for the washing machine, which you do not have a tag for. | ping
odd-button | ! Press it | Something, somewhere, went click. Nobody will ever know. | ping
gl-path | power | The path lights up, all the way to the bins. | The path is dark. Mind the step. The other step. | spark
gl-security | power | It is noon on the drive, whatever time it is. | It is off. The moth has gone home. | spark
gl-festoon | power | The garden is a venue. | The garden is a garden. | spark
gl-steps | power | Each step is lit, including the one you miss. | The steps are dark, and as many as ever. | spark
acc-intercom | ! Talk | Krrsh. "Hello?" Krrsh. It was the hedge. | notes
acc-parcelbox | open | The lid pops up. There is a parcel for next door in it. | The lid shuts, and locks, on the parcel for next door. | ping
gs-camera | ! Take a picture | A photograph of the garden. In the corner: Dave. | spark
gs-drive | ! Test it | Bong. It is you. | ping
gs-shed | ! Check it | Shut. Two thousand people are watching it be shut. | ping
gs-beam | ! Test it | You waved a leg at it. Unbroken. You waved the other leg. | ping
wat-valves | run | The sprinklers come up out of the lawn, like a very small navy. | The sprinklers go back down. | water
wat-drip | run | It drips, on purpose. | It has stopped dripping, on purpose. | water
wat-hose | run | The hose jumps, coughs and sprays. A jogger has sped up. | The hose has stopped. The jogger has not. | water
wat-soil | ! Read it | 41%, which is "damp". A finger would have said "damp". | ping
aq-butt | ! Read it | Full. There is a leaf in it, and the leaf is happy. | water
aq-pump | run | The fountain rises. The frogs budge up. | The fountain falls. The frogs applaud, or are frogs. | water
aq-temp | ! Read it | The pond is {pond} degrees. The newts declined to comment. | ping
aq-flood | ! Test it | You put it in a bucket. It called everyone you know. | water
wx-rain | ! Read it | {rain}. Yes. | ping
wx-wind | ! Read it | Gusting. It would not say how much, because it was going round. | ping
wx-temp | ! Read it | {out} degrees out here. You could have opened the door. | ping
wx-uv | ! Read it | UV 3. You are outside. Well done. | ping
wx-lightning | ! Test it | Nothing within 40 km. You clicked a lighter at it. Panic. | spark
wx-air | ! Read it | Good. Next door has not lit it yet. | ping
gr-mower | run | It leaves its little house, bumps into the shed, and mows a word. | It has gone home, along the longest route it could find. | crumbs
gr-vents | open | The greenhouse opens its roof. The tomatoes breathe in. | The greenhouse shuts. It is all right for some. | air
gr-heater | power | 18 degrees, for the tomatoes. | Off. The tomatoes have put on a leaf. | steam
gr-compost | ! Read it | 61 degrees. It is outperforming the server room, which is {temp}. | steam
le-hottub | run | Bubbles. Next Door has found a reason to trim the hedge. | The bubbles stop. It is now a cold bath, in a garden. | steam
le-pool | power | Heating 80 cm of water, through an API. | Off. The pool will be a puddle's temperature by tea. | water
le-awning | open | Out it comes. The wind has been informed. | In it goes, because of weather. | air
le-pergola | open | The louvres tilt. You may see 40% of the sky. | The louvres shut. No sky. | air
le-speakers | run | Playing birdsong. The birds have replied, at length. | The birdsong has stopped. The birds have not. | notes
le-bbq | ! Read it | 74 degrees in the middle. The outside can no longer be helped. | steam | approval 1
go-bin | ! Read it | 80% full. You have squashed it. 60%. | ping
go-oil | ! Read it | 612 litres. You tapped the side. 611. | ping
go-motorbike | ! Check it | It is still there. It has been polished. Not by you. | ping
go-sockets | power | The sockets are live. The hedge trimmer has woken up. | The sockets are off. The hedge is safe. | spark`;

export const ACTS = new Map(text.trim().split('\n').map((line) => {
  const [id, kind, ...rest] = line.split('|').map((x) => x.trim());
  if (!kind.startsWith('!')) return [id, { id, kind, on: rest[0], off: rest[1], sight: rest[2] }];
  const [meter, n] = (rest[2] ?? '').split(' ');
  return [id, { id, kind: 'power', press: kind.slice(1).trim(), did: rest[0], sight: rest[1], ...(meter ? { worth: { [meter]: Number(n) } } : {}) }];
}));

/** Jobs: they go off, do it, and finish by themselves.
    id | the button | the button to stop it | hours | what it is doing | where it is otherwise | said when it is done | worth */
const jobs = `
gr-mower | Send it out to mow | Call it home | 3 | Out mowing | In its little house | The lawn is mown, except for the shape of a gnome. | approval 1
clean-vacuum | Send it round | Send it back | 2 | Hoovering | On its dock | It has done the whole floor, and is back on its dock with a sock. | approval 1
clean-mop | Send it round | Send it back | 2 | Mopping | On its dock | The floor is clean, and will be until somebody comes in. | approval 1
kitchen-dishwasher | Start a wash | Stop it | 2 | Washing up | Waiting to be filled | Everything is clean. It will now tell you so every ten minutes. | approval 1
kitchen-washer | Start a wash | Stop it | 2 | Washing | Waiting for a load | The washing is done. It is singing about it. | approval 1
kitchen-dryer | Start it drying | Stop it | 2 | Drying | Empty, and fluffy | Everything is dry, and one size smaller. | approval 1
wat-valves | Water the lawn | Stop watering | 1 | Watering | Down in the lawn | The lawn is watered. So is the bench. | sanity 1
wat-drip | Water the beds | Stop watering | 4 | Dripping | Not dripping | The beds have had their four hours. The slugs send their regards.
wat-hose | Spray the borders | Stop spraying | 1 | Spraying | Coiled up | The borders are wet, and so is the path, and so is Dave.
bath-shower | Run the shower | Stop it | 1 | Running | Off | Somebody is clean. There is no hot water left. | approval 1
energy-ev | Charge the car | Stop charging | 8 | Charging | Not charging | The car is full. It would like to go somewhere. It has seen the traffic. | sanity 1`;
export const JOBS = new Map(jobs.trim().split('\n').map((line) => {
  const [id, verb, stop, hours, doing, idle, done, worth] = line.split('|').map((x) => x.trim());
  const [meter, n] = (worth ?? '').split(' ');
  return [id, { id, verb, stop, hours: Number(hours), doing, idle, done, ...(meter ? { worth: { [meter]: Number(n) } } : {}) }];
}));

/** Things that start shut, off or unlocked when you first convert them. */
export const STARTS_OFF = new Set(['open', 'shut']);

/** Several things at once. on and off list what each scene asks for. */
export const SCENES = [
  { id: 'morning', name: 'Good Morning', hint: 'Curtains, coffee, daylight', says: 'The curtains opened, the lights came on and the kettle cleared its throat. One of you was still asleep.',
    on: ['light-switch', 'light-dimmer', 'bed-sunrise', 'heat-floor', 'bath-towel', 'wild-coop', 'pet-fountain'], off: ['win-blinds', 'win-curtains', 'light-strip', 'light-porch', 'bed-blanket', 'gl-security', 'pet-flap', 'sec-alarm'], press: ['kitchen-kettle', 'pet-feeder'] },
  { id: 'goodnight', name: 'Goodnight', hint: 'Everything off, everything locked', says: 'The house went dark from the bottom up, and locked itself. The house did not say it back.',
    on: ['sec-lock', 'win-blinds', 'win-curtains', 'light-porch', 'bed-blanket', 'pet-flap'], off: ['light-switch', 'light-dimmer', 'light-strip', 'fun-tv', 'fun-projector', 'fun-multiroom', 'gl-path', 'gl-festoon', 'gl-steps', 'le-speakers', 'le-hottub', 'sec-garage', 'sec-gate', 'kitchen-oven', 'win-skylight', 'win-opener', 'odd-dashboard', 'bed-sunrise', 'wild-coop'] },
  { id: 'film', name: 'Film Night', hint: 'Dark, with a telly in it', says: 'Lights down, curtains across, telly on. Somebody immediately turned a light on to find the remote.',
    on: ['fun-tv', 'win-curtains', 'light-strip'], off: ['light-dimmer', 'fun-multiroom', 'clean-vacuum', 'kitchen-dishwasher', 'bath-extractor'] },
  { id: 'party', name: 'Garden Party', hint: 'Lights, music, bubbles', says: 'The garden lit up, the bubbles started and birdsong played over the birds. Next Door has come round. Next Door was already round.',
    on: ['gl-path', 'gl-festoon', 'gl-steps', 'le-speakers', 'le-hottub', 'le-awning', 'le-pergola', 'aq-pump', 'sec-gate', 'go-sockets'], off: ['wat-valves', 'wat-hose', 'gr-mower', 'gl-security'] },
  { id: 'air', name: 'Open Everything', hint: 'Every door, vent and window that has a motor', says: 'Everything with a motor opened at once. For a moment the house looked like it was about to take off.',
    on: ['sec-garage', 'sec-gate', 'win-skylight', 'win-opener', 'le-awning', 'le-pergola', 'gr-vents', 'wild-coop', 'heat-fan', 'bath-extractor'], off: ['win-blinds', 'win-curtains', 'pet-flap', 'sec-lock'] },
  { id: 'off', name: 'Everything Off', hint: 'All of it', says: 'Everything went off. It is so quiet that you can hear the server that did it.', on: [], off: 'all' },
];
