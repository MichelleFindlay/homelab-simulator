// Everything in the house and garden that can be made smart, whether or not it should be.
// Each line: id | name | place | price | what it says once converted. Grouped the way the shop sorts them.
// bonus: what finishing a whole group is worth, in the same words upgrades use.
const list = (text) => text.trim().split('\n').map((line) => { const [id, name, place, price, says] = line.split('|').map((x) => x.trim()); return { id, name, place, price: Number(price), says }; });

export const SMART_GROUPS = [
  { id: 'lighting', name: 'Lighting', bonus: { approval: 1, sanity: 1 }, items: list(`
    light-switch | Wall Switch | hall | 22 | Turns on the light that turns on the light.
    light-dimmer | Dimmer | kitchen | 28 | 43%. Nobody can agree on 43%.
    light-strip | LED Strip | bedroom | 19 | Purple. Kit has the app.
    light-porch | Porch Light | hall | 26 | On at dusk, off at dawn, on for foxes.`) },
  { id: 'climate', name: 'Heating and Air', bonus: { heatMul: 0.96, approval: 1 }, items: list(`
    heat-thermostat | Thermostat | hall | 110 | 19.5 degrees. There are three people with the app and four opinions.
    heat-valves | Radiator Valve | living | 38 | Clicks at night, thoughtfully.
    heat-floor | Underfloor Heating | bathroom | 180 | Warm. The cat has moved in here now.
    heat-water | Hot Water Tank | utility | 90 | 58 degrees. It knows when you had a bath.
    heat-fan | Ceiling Fan | bedroom | 60 | Speed 2 of 3. Speed 3 is for emergencies.
    heat-aircon | Bedroom Air Con | bedroom | 240 | Cooling the one room nobody is in.
    heat-dehumidifier | Dehumidifier | utility | 85 | 61% humidity, and one full bucket.
    heat-purifier | Air Purifier | living | 95 | Air quality: good. It went red once, for toast.`) },
  { id: 'energy', name: 'Energy', bonus: { solarMul: 1.05, exportMul: 1.1 }, items: list(`
    energy-plug | Smart Plug | living | 12 | Drawing 0.4 W to tell you it is drawing 0.4 W.
    energy-meter | Whole-Home Monitor | utility | 75 | It has worked out which one is the garage.
    energy-circuits | Per-Circuit Monitor | utility | 130 | Circuit 7 is unlabelled. Circuit 7 is busy.
    energy-solar | Solar Monitor | utility | 60 | Tells you it is cloudy, with a graph.
    energy-battery | Battery Monitor | utility | 60 | Tells you how full it is, in case you were calm.
    energy-ev | Car Charger | drive | 420 | Charging a car that lives outside because of all this.`) },
  { id: 'security', name: 'Security', bonus: { approval: 2 }, items: list(`
    sec-lock | Front Door Lock | hall | 140 | Locked. Unlocks for a phone, a fingerprint or a firm push.
    sec-doorbell | Doorbell | hall | 95 | There is somebody at the door. There was. There was a leaf.
    sec-camera | Hall Camera | hall | 55 | Recording the hall. The hall has done nothing since Tuesday.
    sec-alarm | Alarm Panel | hall | 160 | Armed. The code is the year you moved in, like everyone's.
    sec-window | Window Sensor | bedroom | 18 | Open. It has been open since the paint dried.
    sec-garage | Garage Door Opener | garage | 85 | Opens from anywhere in the world, sometimes by itself.
    sec-gate | Side Gate | garden | 70 | Shut, according to the gate.`) },
  { id: 'safety', name: 'Safety', bonus: { sanity: 3 }, items: list(`
    safe-smoke | Smoke Alarm | hall | 32 | Fine. It will mention its battery at 4am.
    safe-heat | Heat Alarm | kitchen | 32 | Fine. Knows the difference between fire and Pat's bacon.
    safe-co | CO Alarm | utility | 34 | Fine. You are very glad of this one.
    safe-leak | Leak Sensor | bathroom | 20 | Dry. Its whole career has been leading up to one bad day.
    safe-valve | Water Shut-Off Valve | utility | 120 | Open. Can turn off the shower from the garage. You have promised.
    safe-freezer | Freezer Thermometer | garage | 18 | Minus 18. The peas are being monitored.`) },
  { id: 'windows', name: 'Windows', bonus: { heatMul: 0.97 }, items: list(`
    win-blinds | Blinds | kitchen | 80 | Down at sunset, all together, like a small theatre.
    win-curtains | Curtains | living | 110 | Drawn. The motor is louder than drawing them.
    win-skylight | Skylight | bathroom | 170 | Closes when it rains, slightly after it rains.
    win-opener | Window Opener | conservatory | 95 | Opens at 26 degrees. In here that is breakfast time.`) },
  { id: 'kitchen', name: 'Kitchen and Laundry', bonus: { sanity: 2, approval: 2 }, items: list(`
    kitchen-oven | Oven | kitchen | 210 | Preheated. Nobody asked it to.
    kitchen-fridge | Fridge | kitchen | 260 | Contains milk. It has a screen, to tell you that.
    kitchen-kettle | Kettle | kitchen | 45 | Boiled. Also scanning. Mostly boiled.
    kitchen-coffee | Coffee Machine | kitchen | 120 | Descale me. Descale me. Descale me.
    kitchen-dishwasher | Dishwasher | kitchen | 190 | Finished. Finished. It is finished. It would like you to know.
    kitchen-washer | Washing Machine | utility | 190 | 14 minutes left, for the last 40 minutes.
    kitchen-dryer | Tumble Dryer | utility | 180 | One sock short, and logging it.`) },
  { id: 'cleaning', name: 'Cleaning', bonus: { dustMul: 0.92 }, items: list(`
    clean-vacuum | Robot Vacuum | living | 150 | Stuck on a charging cable. Yours.
    clean-mop | Robot Mop | kitchen | 170 | Has mopped the rug. The rug has not forgiven it.
    clean-bins | Bin-Day Reminder | kitchen | 16 | It is the green one. No. It is the green one now.`) },
  { id: 'fun', name: 'Entertainment', bonus: { approval: 2 }, items: list(`
    fun-tv | Television | living | 130 | Pat is watching this.
    fun-speaker | Smart Speaker | kitchen | 40 | Sorry, it did not catch that. It caught the other thing.
    fun-projector | Projector | bedroom | 190 | Ready. The wall is not as white as you remembered.
    fun-multiroom | Multi-Room Audio | hall | 160 | The same song in every room, a quarter of a second apart.`) },
  { id: 'sensors', name: 'Motion and Water', bonus: { sanity: 2 }, items: list(`
    pir-hall | Hall Motion Sensor | hall | 18 | Clear. Last seen: you, holding a sandwich.
    pir-stairs | Stairs Motion Sensor | hall | 18 | Clear. It counts the cat as a person. So does the cat.
    sec-autodoor | Automatic Garage Door | garage | 45 | Opens when you walk up to it, and shuts behind you. You have started saying thank you to it.
    pir-landing | Landing Motion Sensor | landing | 18 | Clear. Kit has learned to walk past it very slowly.
    leak-toilet | Toilet Leak Sensor | bathroom | 20 | Dry. You have put a computer behind a toilet, and it is happy there.
    leak-upbath | Upstairs Bath Leak Sensor | upbath | 20 | Dry. The kitchen ceiling thanks you.
    leak-uptoilet | Upstairs Toilet Leak Sensor | upbath | 20 | Dry. It would rather not say how it knows.
    flush-down | Flush Detector | bathroom | 16 | Nothing for a while. It is not judging. It is logging.
    flush-up | Upstairs Flush Detector | upbath | 16 | Nothing for a while. There is a graph, and nobody has asked for it.`) },
  { id: 'bathroom', name: 'Bathroom', bonus: { sanity: 1, approval: 1 }, items: list(`
    bath-extractor | Humidity Extractor | bathroom | 65 | Running. It will run until the heat death of the bath.
    bath-towel | Heated Towel Rail | bathroom | 85 | Warm at 7am. This alone was worth it.
    bath-shower | Shower | bathroom | 230 | 38 degrees, on your profile. Somebody else is using your profile.
    bath-mirror | Mirror | bathroom | 140 | Shows the news behind your face. Neither is improving.
    bath-scales | Scales | bathroom | 45 | Has shared your weight with the fridge.`) },
  { id: 'bedroom', name: 'Bedroom', bonus: { sanity: 2 }, items: list(`
    bed-sensor | Bed Occupancy Sensor | bedroom | 55 | Occupied. By the cat, 9 kg, apparently.
    bed-sunrise | Sunrise Lamp | bedroom | 60 | A gentle dawn at 6.30, including Sunday.
    bed-blanket | Electric Blanket, the Kind Made for a Timer | bedroom | 70 | Off by itself at eleven. The old one was not made for this, so the old one went.`) },
  { id: 'pets', name: 'Pets and Wildlife', bonus: { sanity: 2 }, items: list(`
    pet-feeder | Cat Feeder | kitchen | 60 | Dispensed. The cat says otherwise.
    pet-fountain | Cat Fountain | kitchen | 35 | Running. The cat drinks from the plant pot.
    pet-flap | Cat Flap | conservatory | 75 | Reads the microchip, opens, and is ignored.
    pet-litter | Litter Tray | utility | 180 | Cleans itself. Sends photographs. You did not ask for photographs.
    wild-birdbox | Bird Box Camera | garden | 65 | Five eggs. The whole street is watching.
    wild-feeder | Bird Feeder | garden | 80 | Identified: pigeon. Identified: pigeon. Identified: Dave.
    wild-hedgehog | Hedgehog Camera | garden | 55 | 02:14. A hedgehog. You have watched it nine times.
    wild-coop | Chicken Coop Door | garden | 90 | Shut at dusk. Counted: 3 of 3.`) },
  { id: 'odds', name: 'Odds and Ends', bonus: { fixTimeMul: 0.97 }, items: list(`
    odd-letterbox | Letterbox Sensor | hall | 15 | You have post. It is a pizza menu.
    odd-presence | Presence Sensor | living | 45 | Knows who is in. Turns the lights off on anybody who reads quietly.
    odd-dashboard | Wall Dashboard | hall | 90 | Eleven tiles. The household uses the light switch next to it.
    odd-tags | NFC Tags | bedroom | 10 | Tap to say goodnight to the house. The house does not say it back.
    odd-button | A Button | kitchen | 14 | Does one thing. Nobody remembers which.`) },
  { id: 'glights', name: 'Garden Lighting', bonus: { approval: 1 }, items: list(`
    gl-path | Path Lights | garden | 40 | Lit, from the door to the bins, like a very short runway.
    gl-security | Security Light | drive | 45 | It has seen a moth and would like the street to know.
    gl-festoon | Festoon Lights | garden | 38 | On. It is technically a venue.
    gl-steps | Step Lights | conservatory | 34 | Lit by motion, just after the step you missed.`) },
  { id: 'access', name: 'Access', bonus: { deliveryMul: 0.95 }, items: list(`
    acc-intercom | Intercom | hall | 85 | Krrsh. Hello. Krrsh.
    acc-parcelbox | Parcel Box | drive | 95 | Locked, with a parcel for next door in it.`) },
  { id: 'gsecurity', name: 'Garden Security', bonus: { sanity: 2 }, items: list(`
    gs-camera | Garden Camera | garden | 70 | Motion: a branch. Motion: the same branch.
    gs-drive | Driveway Sensor | drive | 40 | Bong. It is the postman. Bong. He is leaving.
    gs-shed | Shed Contact | garden | 18 | Shut. The shed is famous. It has subscribers.
    gs-beam | Beam Sensor | garden | 60 | Unbroken, apart from the hedgehog, nightly.`) },
  { id: 'watering', name: 'Watering', bonus: { approval: 1 }, items: list(`
    wat-valves | Irrigation Valves | garden | 80 | Zone 2 is on. It is raining on zone 2.
    wat-drip | Drip Line | garden | 35 | Dripping, on purpose, which is a nice change.
    wat-hose | Hose Timer | garden | 28 | 20 minutes at dawn. Has soaked one jogger.
    wat-soil | Soil Moisture Sensor | garden | 16 | Damp. You could have used a finger.`) },
  { id: 'water', name: 'Water', bonus: { sanity: 1 }, items: list(`
    aq-butt | Water Butt Level | garden | 30 | Full. It has been full since 2012.
    aq-pump | Pond Pump | garden | 65 | Running. The frogs have asked for it slightly quieter.
    aq-temp | Pond Thermometer | garden | 18 | 11 degrees. The newts declined to comment.
    aq-flood | Flood Sensor | garden | 26 | Dry feet. It is watching the brook with one eye.`) },
  { id: 'gweather', name: 'Weather Station', bonus: { fixTimeMul: 0.98, sanity: 1 }, items: list(`
    wx-rain | Rain Gauge | garden | 34 | 4 mm. Yes.
    wx-wind | Anemometer | garden | 42 | Gusting. It has gone round so fast that it has gone.
    wx-temp | Outdoor Thermometer | garden | 14 | In the shade, it insists.
    wx-uv | UV and Light Sensor | garden | 36 | UV 3. Factor 30, if you ever come out here.
    wx-lightning | Lightning Detector | garden | 58 | Nothing within 40 km. It sounds disappointed.
    wx-air | Air Quality Sensor | garden | 52 | Good, except on Sundays, when next door has a bonfire.`) },
  { id: 'grow', name: 'Garden', bonus: { approval: 2 }, items: list(`
    gr-mower | Robot Mower | garden | 320 | Mowing. It has drawn something on the lawn. It says it is a coincidence.
    gr-vents | Greenhouse Vents | garden | 60 | Open. The tomatoes are breathing through them.
    gr-heater | Greenhouse Heater and Humidity | garden | 75 | 18 degrees, 70%. The tomatoes live better than you do.
    gr-compost | Compost Thermometer | garden | 20 | 61 degrees. It is outperforming the server room.`) },
  { id: 'leisure', name: 'Leisure', bonus: { sanity: 3, approval: 3 }, items: list(`
    le-hottub | Hot Tub | garden | 900 | 38 degrees. Heated by the rack, in spirit.
    le-pool | Paddling Pool Heater | garden | 190 | It is 80 cm deep and has an API.
    le-awning | Awning | conservatory | 160 | In, because of wind. In, because of rain. In.
    le-pergola | Pergola Louvres | garden | 240 | Open 40%. You can see 40% of the sky.
    le-speakers | Outdoor Speakers | garden | 110 | Playing birdsong. The birds are furious.
    le-bbq | BBQ Probe | garden | 48 | 74 degrees in the middle. The outside is a different story.`) },
  { id: 'godds', name: 'Outdoor Odds and Ends', bonus: { exportMul: 1.05, approval: 1 }, items: list(`
    go-bin | Bin Sensor | drive | 22 | 80% full, and it is not all yours.
    go-oil | Oil Tank Level | garden | 40 | 612 litres, or a rounding error. It is a long tank.
    go-motorbike | Motorbike Sensor | drive | 30 | The motorbike is there. You do not own a motorbike.
    go-sockets | Outdoor Sockets | garden | 36 | Live. The hedge trimmer has noticed.`) },
];
export const SMART = SMART_GROUPS.flatMap((g) => g.items.map((x) => ({ ...x, group: g.id })));
export const PLACES = { hall: 'the hall', living: 'the living room', kitchen: 'the kitchen', utility: 'the utility room', bedroom: 'the bedroom', bathroom: 'the bathroom', landing: 'the landing', upbath: 'the upstairs bathroom', conservatory: 'the conservatory', garden: 'the back garden', drive: 'the drive', garage: 'the garage' };

/** Things that are no use without another. */
export const NEEDS = { 'sec-autodoor': 'sec-garage' };

// Which protocol each thing speaks. Anything not listed is on the Wi-Fi.
const ids = (text) => text.trim().split(/\s+/);
export const SPEAKS = {
  zigbee: ids(`light-strip heat-valves energy-plug sec-window safe-leak safe-freezer win-curtains clean-bins bed-sensor odd-letterbox odd-button
    pir-hall pir-stairs pir-landing leak-toilet leak-upbath leak-uptoilet flush-down flush-up
    heat-fan bath-extractor gl-path gl-steps gs-shed wat-soil aq-flood aq-temp aq-butt wx-temp go-bin gr-compost pet-feeder`),
  thread: ids('light-porch safe-smoke safe-heat safe-co win-blinds win-opener bed-sunrise bed-blanket odd-presence pet-flap gr-vents gr-heater gl-festoon wild-coop'),
  zwave: ids('light-switch light-dimmer heat-thermostat heat-floor energy-circuits sec-lock sec-garage sec-autodoor sec-gate safe-valve win-skylight bath-towel gl-security gs-beam gs-drive wat-valves wat-hose go-sockets go-oil le-awning'),
  audio: ids('fun-multiroom le-speakers'),
};
