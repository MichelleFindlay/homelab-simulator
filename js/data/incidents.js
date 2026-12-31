/*
  Every incident is plain data.

  stages   [first, last] stage it can appear in
  weight   how often it is picked. 0 means only the engine starts it (hardware failures)
  when     conditions that must all hold. See engine/conditions.js for the full list
  target   { service: tag } or { hw: tag }: picks something you own. Use {target} in any text
  start    effects applied the moment it begins
  impact   what is wrong while it is unresolved:
             gps: true      the time server cannot hear the satellites
             radio, poe: true   nothing can be heard, or the PoE switches send no power
             garden: true   the target, something in the garden, is not working
             target: true   the target service is down
             down: [ids]    these services are down
             power: true    everything is off
             routes: [ids]  these physical network routes are cut
             degradeDisk: true   services stored on the target disk run badly
             approval, sanity   change per day
  fix      cost (scaled by stage), hours, effects when it finishes, text
  bodge    effects at once, text
  ignore   outcomes: [{ p, good, effects, text }]. The p values add up to 1
  effects  money rep sanity approval chaos | set / clear a flag | repair: 'fix' | 'bodge'
           restoreTest: true | upsRenew: true | downTarget: hours | powerOut: hours, or [fewest, most] | routeOut: { route, hours } | wearTarget: amount
  clears   a flag removed when the incident starts, so each bodge bites once
  door: true | false opens or shuts the garage door
  mood: { person: change } | cableBought, patched, kettle, downMost: see engine/effects.js
  impact.all: true takes every service down. impact.degradeTarget: true only slows the target
  Flags set by a bodge are used by other incidents' "when", which is how bodges come back.
*/
export const INCIDENTS = [
  // The tutorial starts this one, and nothing else does. It is meant to be the easiest thing that ever goes wrong.
  { id: 'loose-card', title: 'The Memory Card Has Worked Loose',
    stages: [1, 6], weight: 0, target: { hw: 'sd' }, impact: {},
    desc: 'The {target} you only just fitted is already sticking out. It is held in by friction, and friction has lost interest.',
    fix: { label: 'Take it out, clean it and put it back', cost: 1, hours: 6, effects: { sanity: 1 }, text: 'It clicked. It has never clicked before. You feel qualified.' },
    bodge: { label: 'Push it in with your thumb', effects: { chaos: 2 }, text: 'It is in. Your thumb print is now part of the architecture.' },
    ignore: { outcomes: [{ p: 1, good: true, effects: { chaos: 1 }, text: 'A lorry went past and shook it back in. This is not a method.' }] } },
  // ---- Everyday trouble ----
  { id: 'expired-cert', title: 'The Certificate Has Expired',
    desc: 'Visitors to {target} are being told it may be trying to steal their information. It is not that organised.',
    stages: [1, 6], weight: 10, target: { service: 'web' }, when: { minDay: 12 }, impact: { target: true },
    fix: { label: 'Renew it properly', cost: 10, hours: 8, effects: { rep: 1 }, text: 'Renewed. You set a reminder, on the phone you are about to replace.' },
    bodge: { label: 'Tell everyone to click "Proceed anyway"', effects: { chaos: 7, rep: -1, set: 'click-through' }, text: 'Everyone has been trained to ignore security warnings. They took to it at once.' },
    ignore: { label: 'See if anyone notices', outcomes: [
      { p: 0.35, good: true, effects: { downTarget: 12 }, text: 'Nobody noticed. You are not sure how to feel. You renewed it eventually.' },
      { p: 0.65, effects: { downTarget: 60, rep: -5, sanity: -3 }, text: 'Everybody noticed. One of them wrote a thread.' }] } },

  { id: 'it-was-dns', title: 'It Was DNS',
    desc: 'It is not DNS. There is no way it is DNS. You have checked everything else and nothing in the house can find anything.',
    stages: [1, 6], weight: 9, when: { anyService: ['adblock', 'dns'] }, impact: { down: ['adblock', 'dns'], approval: -3 },
    fix: { label: 'Read the zone file, all of it', cost: 8, hours: 10, effects: { rep: 1, sanity: -2 }, text: 'It was DNS. A missing full stop, specifically. You have added it and a small shrine.' },
    bodge: { label: 'Hard-code the addresses everywhere', effects: { chaos: 8, set: 'hard-coded' }, text: 'Names are for people with time. Everything now points at numbers you will certainly remember.' },
    ignore: { label: 'Wait for the cache to clear', outcomes: [
      { p: 0.45, good: true, effects: { approval: -2 }, text: 'It fixed itself in the time it takes to boil a kettle. You learned nothing and accepted the credit.' },
      { p: 0.55, effects: { approval: -8, rep: -4, sanity: -4 }, text: 'The cache cleared. That made it worse. The cache had been the only thing holding it together.' }] } },

  { id: 'disk-full', title: 'No Space Left on Device',
    desc: '{target} is completely full. It is mostly logs. The logs are mostly complaining about the disk.',
    stages: [1, 6], weight: 9, target: { hw: 'disk' }, when: { minDay: 14, minStoragePct: 0.45 }, impact: { sanity: -1, approval: -1, degradeDisk: true },
    fix: { label: 'Work out what is using it', cost: 8, hours: 9, effects: { chaos: -1, rep: 1 }, text: 'You found it: a debug log, switched on in March, for one minute.' },
    bodge: { label: 'Delete the biggest file', effects: { chaos: 6, set: 'mystery-file' }, text: 'Forty gigabytes freed. The file was called "old_DO_NOT_DELETE_2". There was presumably a first one.' },
    ignore: { label: 'Disks are only a suggestion', outcomes: [
      { p: 0.3, good: true, effects: {}, text: 'Something crashed and took its temporary files with it. Balance is restored, in the way of nature.' },
      { p: 0.7, effects: { rep: -5, sanity: -3, chaos: 3 }, text: 'A database tried to write its last words and there was no room for them.' }] } },

  { id: 'telly', title: 'The Telly\'s Not Working',
    desc: 'The telly is not working. You have not touched the telly. You have been asked what you did to the telly.',
    stages: [1, 6], weight: 9, when: { minDay: 5 }, impact: { approval: -4 },
    fix: { label: 'Go and look at it, with tools', cost: 12, hours: 4, effects: { approval: 6 }, text: 'It was on the wrong input. You nodded slowly for ten minutes first, to protect the profession.' },
    bodge: { label: 'Tell them you have "restarted the server"', effects: { chaos: 4, approval: 3, set: 'telly-lie' }, text: 'It came back by coincidence. You have now claimed responsibility for the telly, permanently.' },
    ignore: { label: 'It is not your telly', outcomes: [
      { p: 0.3, good: true, effects: {}, text: 'Somebody found the remote. No apology was issued.' },
      { p: 0.7, effects: { approval: -9 }, text: 'It is your telly. Everything with a light on it is yours. That was decided without you.' }] } },

  { id: 'update-broke', title: 'Unattended Upgrades',
    desc: 'Overnight, an automatic update improved {target} until it stopped.',
    stages: [1, 6], weight: 9, target: { service: 'any' }, when: { minDay: 10 }, impact: { target: true },
    fix: { label: 'Roll back and pin the version', cost: 9, hours: 10, effects: { rep: 1 }, text: 'Rolled back to the version that worked. It has eleven known vulnerabilities and you love it.' },
    bodge: { label: 'Reboot it every night at 4am', effects: { chaos: 7, set: 'nightly-reboot' }, text: 'It works for 23 hours at a time, which is a full-time job by any measure.' },
    ignore: { label: 'Wait for the next update', outcomes: [
      { p: 0.4, good: true, effects: { downTarget: 18 }, text: 'A second update fixed the first. The release notes say "various improvements".' },
      { p: 0.6, effects: { downTarget: 72, rep: -4, sanity: -3 }, text: 'The next update removed the feature. And the setting. And the export button.' }] } },

  { id: 'cat', title: 'The Cat Has Found the Warm Thing',
    desc: 'The cat is asleep on the hardware. Temperatures are up. So is morale, briefly.',
    stages: [1, 2], weight: 7, when: { notFlag: 'cat-bed', minDay: 6 }, impact: { sanity: 1, approval: -1 },
    fix: { label: 'Buy the cat a heated bed', cost: 16, hours: 3, effects: { approval: 6, sanity: 3, set: 'cat-bed' }, text: 'The cat has a heated bed now. It got in before you had let go of it, and it has not been on a computer since.' },
    bodge: { label: 'Build a cat-shaped gap in the airflow', effects: { chaos: 5, sanity: 2, set: 'cat-hair' }, text: 'Architecturally, the cat is now a component.' },
    ignore: { label: 'You are not going to move the cat', outcomes: [
      { p: 0.55, good: true, effects: { sanity: 4, approval: 2 }, text: 'The cat left when it was ready. This is correct cat procedure.' },
      { p: 0.45, effects: { powerOut: 8, rep: -2 }, text: 'The cat stretched and found the power button. It maintained eye contact throughout.' }] } },

  { id: 'favour', title: 'A Quick Favour',
    desc: 'A friend of a friend has "a small website". He says it will not take long. You both know what this is.',
    stages: [1, 6], weight: 6, when: { minDay: 9 }, impact: {},
    fix: { label: 'Do it properly, with a contract', cost: 14, hours: 20, effects: { money: 45, rep: 5, sanity: -2 }, text: 'He paid. On time. You have framed the receipt.' },
    bodge: { label: 'Put it in a folder on the blog', effects: { chaos: 6, money: 25, rep: 2 }, text: 'It is live. It is also in a folder called "asdf", which he has had printed on a van.' },
    ignore: { label: 'Leave him on read', outcomes: [
      { p: 0.6, good: true, effects: { sanity: 2 }, text: 'He found someone cheaper. You wish them both well, in the way one does.' },
      { p: 0.4, effects: { rep: -4 }, text: 'He tells people you are "not really technical".' }] } },

  { id: 'undervolt', title: 'A Small Yellow Lightning Bolt',
    desc: 'The board is reporting low voltage. The phone charger is doing its best. It once charged a phone.',
    stages: [1, 1], weight: 8, when: { minDay: 6, noUpgrade: 'psu' }, impact: { sanity: -1 },
    fix: { label: 'Buy a decent cable', cost: 9, hours: 6, effects: { rep: 1 }, text: 'The bolt has gone. You had grown used to its company.' },
    bodge: { label: 'Turn off the warning', effects: { chaos: 5 }, text: 'The voltage is still low, but it has stopped going on about it.' },
    ignore: { label: 'It is only a little bolt', outcomes: [
      { p: 0.45, good: true, effects: {}, text: 'It went away. It will be back. It knows where you live, and what you plug it into.' },
      { p: 0.55, effects: { powerOut: [6, 20], rep: -3 }, text: 'The board browned out halfway through a write. It now believes it is 1970.' }] } },

  { id: 'hoover', title: 'Someone Needed the Socket',
    desc: 'Everything went off at once. In the drive, a hoover. The car has never looked better, considering where it lives now.',
    stages: [2, 6], weight: 9, when: { minDay: 20 }, impact: { power: true },
    fix: { label: 'Fit a socket for the hoover', cost: 16, hours: 5, effects: { approval: 4 }, text: 'The hoover has its own socket. In this house that is what is meant by high availability.' },
    bodge: { label: 'Tape over the plug', effects: { chaos: 7, approval: -2, set: 'taped-plug' }, text: 'Half a roll of electrical tape and a note reading NO. It has the look of evidence.' },
    ignore: { label: 'Plug it back in, say nothing', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'Everything came back up. You sat on the freezer until your pulse did the opposite.' },
      { p: 0.65, effects: { powerOut: [5, 28], sanity: -5, rep: -4 }, text: 'They did the boot as well.' }] } },

  { id: 'digger', title: 'A Digger Has Found the Cable',
    desc: 'Adequate Telecom reports "a localised infrastructure event". You can see it from the window. It has a man in it, and he is looking at his boots.',
    stages: [2, 6], weight: 7, when: { minDay: 25 }, impact: { routes: ['street-duct'], approval: -3 },
    fix: { label: 'Pay for an urgent engineer', cost: 30, hours: 22, effects: { rep: 2 }, text: 'Spliced, sealed and signed off. The digger has moved four doors down, towards the gas.' },
    bodge: { label: 'Run the lab off your phone', effects: { chaos: 6, set: 'tethered' }, text: 'The lab is online through a phone on the windowsill. Nobody may move the phone. Nobody may ring the phone.' },
    ignore: { label: 'Three to five working days', outcomes: [
      { p: 0.4, good: true, effects: { routeOut: { route: 'street-duct', hours: [10, 40] } }, text: 'They came next day. You thanked them so much it became awkward.' },
      { p: 0.6, effects: { routeOut: { route: 'street-duct', hours: [50, 150] }, approval: -7, rep: -5 }, text: 'An engineer attended, marked the job complete and left. It is not complete. It is a hole.' }] } },

  { id: 'usb-fell', title: 'The Drive Has Gone Behind the Shelf',
    desc: '{target} has slid off the back and is hanging by its cable, still spinning, like something in a nature documentary.',
    stages: [2, 6], weight: 7, target: { hw: 'usb' }, impact: { degradeDisk: true },
    fix: { label: 'Fetch it out and mount it', cost: 12, hours: 6, effects: { chaos: -1 }, text: 'Recovered, dusted and screwed down. It ticks now. It may always have ticked.' },
    bodge: { label: 'Leave it hanging, it is cooler there', effects: { chaos: 5, wearTarget: 0.25 }, text: 'You have described this to someone as "a vertical mount".' },
    ignore: { label: 'It is still connected, technically', outcomes: [
      { p: 0.4, good: true, effects: { wearTarget: 0.1 }, text: 'It stayed up all week. You have started calling it "the pendulum".' },
      { p: 0.6, effects: { wearTarget: 0.5, rep: -3 }, text: 'It has met the garage wall. Repeatedly. It is not the drive it was.' }] } },

  // Spread about, so that everything you own has a turn at being the one you talk about.
  { id: 'loop', title: 'Both Ends Are in the Same Switch',
    desc: 'Somebody has tidied up a loose cable by plugging it in. {target} is now talking to itself, very fast, and everybody has to listen.',
    stages: [2, 6], weight: 7, target: { hw: 'switch' }, when: { minDay: 25 }, impact: { all: true, sanity: -2 },
    fix: { label: 'Find the cable and pull out one end', cost: 3, hours: 4, effects: { rep: 1 }, text: 'Silence. Then every light came back at once, looking embarrassed.' },
    bodge: { label: 'Turn it off, and leave it off for a bit', effects: { chaos: 6, approval: -3 }, text: 'It stopped. You have not found the cable. It is still in there, both ends of it.' },
    ignore: { label: 'It might get tired', outcomes: [
      { p: 0.3, good: true, effects: { approval: -1 }, text: 'Somebody else needed a cable, and took that one. Nobody knows what they did.' },
      { p: 0.7, effects: { downMost: 11, rep: -5, sanity: -3 }, text: 'It did not get tired. It is a switch. It has nothing else on.' }] } },

  { id: 'nas-beep', title: 'It Is Beeping, and It Will Not Say Why',
    desc: '{target} has beeped every nine seconds since ten past three. The manual says this means one of eleven things.',
    stages: [2, 6], weight: 8, target: { hw: 'nas' }, impact: { sanity: -2, approval: -2 },
    fix: { label: 'Work through all eleven', cost: 8, hours: 5, effects: { sanity: 1 }, text: 'It was the ninth. The ninth was "press the button to stop the beeping".' },
    bodge: { label: 'Take out the beeper', effects: { chaos: 6, wearTarget: 0.15 }, text: 'It is a small black disc, and it is in a drawer. The next warning will be silent, and heartfelt.' },
    ignore: { label: 'Hum along', outcomes: [
      { p: 0.45, good: true, effects: {}, text: 'It stopped by itself. You now wake at ten past three to check that it has.' },
      { p: 0.55, effects: { wearTarget: 0.4, sanity: -3 }, text: 'It was a fan. It was the only fan. It is quite warm in there now.' }] } },

  { id: 'ups-beep', title: 'The Battery Would Like to Be Replaced',
    desc: '{target} has lit a small orange light in the shape of a battery with a line through it. It is not being subtle.',
    stages: [4, 6], weight: 9, target: { hw: 'ups' }, impact: { sanity: -1 },
    fix: { label: 'Fit new cells', cost: 24, hours: 6, effects: { repair: 'fix', rep: 2 }, text: 'New cells. The old ones have gone the shape of a loaf. You carried them outside at arm\'s length.' },
    bodge: { label: 'Hold the button until the light goes out', effects: { chaos: 7, wearTarget: 0.2 }, text: 'The light is out. So is the battery, but it is keeping that to itself.' },
    ignore: { label: 'It is only a light', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'It changed its mind and went green. Nobody has ever explained this.' },
      { p: 0.6, effects: { upsFlat: true, powerOut: [2, 9], rep: -4 }, text: 'It chose its moment. It was a good moment, from its side.' }] } },

  { id: 'fan-squeak', title: 'One Fan Has Started to Sing',
    desc: '{target} has a note. It is nearly a B flat. The household has asked which song.',
    stages: [2, 6], weight: 7, target: { hw: 'fan' }, impact: { sanity: -2, approval: -1 },
    fix: { label: 'Take it apart and oil it', cost: 5, hours: 4, effects: { repair: 'fix' }, text: 'Oiled. You found a moth, a screw that belongs to nothing, and some peace.' },
    bodge: { label: 'Wedge it with a folded receipt', effects: { chaos: 4 }, text: 'It is silent as long as nobody opens the door, closes the door, or walks past the door.' },
    ignore: { label: 'Learn to harmonise', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 2 }, text: 'It has moved up to a C. It is nice to see it get on.' },
      { p: 0.6, effects: { sanity: -4, approval: -3 }, text: 'It has been joined by another one, a semitone apart.' }] } },

  { id: 'press-f1', title: 'Press F1 to Continue',
    desc: '{target} restarted, noticed that it has no keyboard, and is waiting for somebody to press a key on it.',
    stages: [2, 6], weight: 8, target: { hw: 'host' }, impact: { sanity: -1, approval: -1 },
    fix: { label: 'Carry a keyboard to it', cost: 3, hours: 3, effects: { rep: 1 }, text: 'You pressed F1. It said "thank you" by carrying on. You have turned the question off, if it remembers.' },
    bodge: { label: 'Leave the keyboard on it for good', effects: { chaos: 5 }, text: 'It has a keyboard now. The cat has noticed that it has a keyboard.' },
    ignore: { label: 'It will work it out', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'Something fell off the shelf and pressed F1.' },
      { p: 0.65, effects: { wearTarget: 0.2, rep: -4, sanity: -2 }, text: 'It turned itself off and on forty times, hoping for a keyboard.' }] } },

  { id: 'dry-paste', title: 'The Paste Has Turned to Chalk',
    desc: '{target} is running very hot for something that is only thinking about lunch.',
    stages: [3, 6], weight: 8, target: { hw: 'host' }, when: { minDay: 60 }, impact: { sanity: -1 },
    fix: { label: 'Clean it off and use a pea-sized blob', cost: 9, hours: 6, effects: { wearTarget: -0.25, sanity: 1 }, text: 'Fourteen degrees cooler. You have argued with a stranger about the size of a pea.' },
    bodge: { label: 'Point the desk fan at it', effects: { chaos: 4, wearTarget: 0.1 }, text: 'It is cooler. Everything else in the garage is now slightly further away.' },
    ignore: { label: 'Warm is fine', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'The weather turned, and saved you, for now.' },
      { p: 0.6, effects: { wearTarget: 0.45, rep: -3 }, text: 'Warm was not fine. There is a smell, and it is not lunch.' }] } },

  { id: 'fake-card', title: 'The Memory Card Is Lying About Its Size',
    desc: '{target} says it has plenty of room. It has been writing the new files on top of the old ones, and hoping.',
    stages: [1, 4], weight: 7, target: { hw: 'sd' }, when: { minDay: 12 }, impact: { degradeDisk: true, sanity: -1 },
    fix: { label: 'Copy off what is left, and send it back', cost: 6, hours: 6, effects: { repair: 'fix' }, text: 'The seller has said sorry, in a font you do not trust, and sent a real one.' },
    bodge: { label: 'Only use the half that is real', effects: { chaos: 5, wearTarget: 0.2 }, text: 'You have drawn a line on it, with a pen.' },
    ignore: { label: 'Believe in it', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'It has stopped lying, or got better at it.' },
      { p: 0.65, effects: { wearTarget: 0.5, rep: -3, sanity: -2 }, text: 'Six holidays are now one holiday. It looks like a good one. Nobody has a head.' }] } },

  { id: 'meter-swap', title: 'Somebody Is Here to Change the Meter',
    desc: 'There was a card about it. The card was under the cat. They have already turned it off.',
    stages: [2, 6], weight: 8, when: { minDay: 40 }, start: { powerOut: [1, 8] }, impact: { approval: -1 },
    fix: { label: 'Make them tea, and watch the clock', cost: 1, hours: 4, effects: { approval: 2 }, text: 'New meter. They asked what you run in here. You said "a freezer". They looked at the new meter.' },
    bodge: { label: 'Ask whether they could do it without turning it off', effects: { chaos: 5, sanity: -1 }, text: 'They have written something about you on the form.' },
    ignore: { label: 'Hide', outcomes: [
      { p: 0.5, good: true, effects: {}, text: 'They finished, and let themselves out, and wished the cat a good day.' },
      { p: 0.5, effects: { powerOut: [3, 12], approval: -3 }, text: 'They needed somebody to sign for it. They turned it back off, and went to lunch.' }] } },

  { id: 'kettle-scan', title: 'The Kettle Is Scanning the Network',
    desc: 'The smart kettle has opened four thousand connections since breakfast. It has also boiled.',
    stages: [2, 6], weight: 8, when: { minDay: 20 }, impact: { sanity: -2 },
    fix: { label: 'Isolate it and reset it', cost: 14, hours: 8, effects: { rep: 2 }, text: 'Quarantined. It makes tea again, and only tea, and it knows why.' },
    bodge: { label: 'Allow everything, so it stops shouting', effects: { chaos: 9, set: 'any-any' }, text: 'Rule 1: any to any, allow. Comment: "temporary". The alerts have stopped, like birdsong before weather.' },
    ignore: { label: 'Let the kettle have a hobby', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'It found nothing of interest and went back to limescale.' },
      { p: 0.6, effects: { rep: -5, approval: -4, chaos: 4 }, text: 'It found the smart speaker. They have been talking. The speaker has started ordering tea.' }] } },

  { id: 'ip-clash', title: 'Two Devices, One Address',
    desc: 'Something else has the same address as {target}. They are taking turns to exist.',
    stages: [2, 6], weight: 7, target: { service: 'any' }, impact: { target: true },
    fix: { label: 'Draw up a proper address plan', cost: 8, hours: 8, effects: { chaos: -3 }, text: 'You made a spreadsheet of addresses. It is the most peaceful evening you have had this year.' },
    bodge: { label: 'Add one to the number until it works', effects: { chaos: 6 }, text: 'It was free. It is free most of the time. It belongs to the printer.' },
    ignore: { label: 'May the best device win', outcomes: [
      { p: 0.4, good: true, effects: { downTarget: 10 }, text: 'The other device was a phone, and it has gone to work.' },
      { p: 0.6, effects: { downTarget: 48, rep: -3, sanity: -3 }, text: 'The other device was the doorbell. The doorbell won.' }] } },

  { id: 'bill', title: 'The Bill Has Been Opened',
    desc: 'The electricity bill was addressed to you both. It has been left on the table, square to the edge, with a pen beside it.',
    stages: [2, 6], weight: 7, when: { minWatts: 70 }, impact: { approval: -3 },
    fix: { label: 'Offer to cover the difference', cost: 28, hours: 2, effects: { approval: 8 }, text: 'You paid. You also said "it is basically a heater", which was true and did not help.' },
    bodge: { label: 'Blame the tumble dryer', effects: { chaos: 4, approval: 2, sanity: -3, set: 'dryer-lie' }, text: 'The dryer has been told off. It cannot defend itself. You can hear it not defending itself.' },
    ignore: { label: 'Move the pen', outcomes: [
      { p: 0.25, good: true, effects: {}, text: 'It was not mentioned. It is being saved.' },
      { p: 0.75, effects: { approval: -11 }, text: 'A graph was produced. They have learned to make graphs. You taught them.' }] } },

  { id: 'hum', title: 'Can You Hear That?',
    desc: 'You have been asked if you can hear that. You cannot hear it, because you have been hearing it for three months.',
    stages: [2, 6], weight: 7, when: { minNoise: 5 }, impact: { approval: -3, sanity: -1 },
    fix: { label: 'Track down the rattle', cost: 14, hours: 7, effects: { approval: 6, sanity: 2 }, text: 'It was a side panel. The silence afterwards was so complete that you checked everything was still on.' },
    bodge: { label: 'Wedge a sock in it', effects: { chaos: 5, approval: 3, set: 'sock' }, text: 'The sock is quiet. The sock is also in the airflow. The sock is a good sock and you will miss it.' },
    ignore: { label: '"Hear what?"', outcomes: [
      { p: 0.3, good: true, effects: {}, text: 'It stopped by itself, which is much worse, but only for you.' },
      { p: 0.7, effects: { approval: -9 }, text: 'You said "hear what?" slightly too quickly.' }] } },

  { id: 'airing', title: 'Somebody Is Drying Towels in Here',
    desc: 'It is warm and dry in here, so the household has drawn the obvious conclusion. There are towels on the hardware.',
    stages: [3, 6], weight: 12, when: { minTemp: 29 }, impact: { sanity: -2 },
    fix: { label: 'Buy a clothes airer', cost: 14, hours: 4, effects: { approval: 5 }, text: 'The towels have moved. The garage is once again only for hot, humming, expensive things.' },
    bodge: { label: 'Prop the garage door open with a brick', effects: { chaos: 5, approval: -3 }, text: 'Cooling restored. Two people have now met the brick in the dark.' },
    ignore: { label: 'They are rather soft, actually', outcomes: [
      { p: 0.35, good: true, effects: { approval: 4 }, text: 'Best towels you have ever had. You make a note for the brochure.' },
      { p: 0.65, effects: { powerOut: [6, 24], sanity: -4, rep: -5 }, text: 'Everything reached 60 degrees and turned itself off. On the plus side, it was a cottons cycle.' }] } },

  { id: 'blocklist', title: 'Your Email Is on a List',
    desc: 'Three large mail providers have decided you are a criminal. The appeal form sends its confirmation by email.',
    stages: [3, 6], weight: 9, when: { service: 'mail' }, impact: { down: ['mail'], sanity: -3 },
    fix: { label: 'Fill in every form, politely', cost: 12, hours: 40, effects: { rep: 3 }, text: 'You are off the list. You will be back. The list is patient.' },
    bodge: { label: 'Send it all through someone else', effects: { chaos: 7, rep: -1 }, text: 'Your independent, self-hosted email is now sent by a large company. You have not updated the blog post.' },
    ignore: { label: 'Email is dying anyway', outcomes: [
      { p: 0.25, good: true, effects: {}, text: 'They delisted you by accident while adding somebody else.' },
      { p: 0.75, effects: { rep: -8, sanity: -5 }, text: 'Dave did not get an email about a van. Dave has told everybody.' }] } },

  { id: 'backup-doubt', title: 'A Cold Thought at 3am',
    desc: 'The backup job reports success every night. It has always reported success. It reported success on the night it was not plugged in.',
    stages: [3, 6], weight: 12, when: { service: 'backup', backupUntested: true }, impact: { sanity: -3 },
    fix: { label: 'Get up and check it', cost: 5, hours: 8, effects: { sanity: -2, rep: 2, restoreTest: true }, text: 'You did a real restore, to a real disk, and looked at the real files. Now you may sleep.' },
    bodge: { label: 'Look at the green tick for a while', effects: { chaos: 4, sanity: 2 }, text: 'It is a very green tick.' },
    ignore: { label: 'Roll over', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'You slept. The question did not.' },
      { p: 0.6, effects: { sanity: -8 }, text: 'You lay there until six, restoring things in your mind. It failed there too.' }] } },

  { id: 'garage-door', title: 'Somebody Left the Garage Door Up',
    desc: 'It rained. There is a neat line of leaves across the floor, a wet footprint that is not yours, and a robin on the router.',
    stages: [1, 6], weight: 45, when: { minDay: 8, doorOpen: true }, impact: { sanity: -1 },
    fix: { label: 'Mop up and service the door', cost: 11, hours: 5, effects: { approval: 3 }, text: 'Dry, swept and closing properly. The robin has left you a one-star review.' },
    bodge: { label: 'Wedge it shut with the mower', effects: { chaos: 6, approval: -2 }, text: 'Nothing can get in. This includes, as of this morning, you.' },
    ignore: { label: 'Fresh air is good for it', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 2 }, text: 'It dried out. It smells of outside in there now, which makes one thing in there that has been.' },
      { p: 0.5, effects: { powerOut: [3, 16], sanity: -3 }, text: 'Water found the extension lead. The extension lead found the off switch, very loudly.' }] } },

  { id: 'flicker', title: 'The Lights Flickered',
    desc: 'The whole street blinked. Every computer you own is now deciding whether that counted as a power cut. A UPS that works will have said "no" on their behalf.',
    stages: [4, 6], weight: 12, start: { powerOut: 2 }, impact: { sanity: -1 },
    fix: { label: 'Check every machine came back', cost: 9, hours: 7, effects: { rep: 3 }, text: 'All of them came back. One came back with a different personality, but it is fine.' },
    bodge: { label: 'Turn it all off and on again', effects: { chaos: 8, powerOut: 2 }, text: 'If it was going to break, you reasoned, it could do it on your schedule.' },
    ignore: { label: 'They only flickered', outcomes: [
      { p: 0.5, good: true, effects: {}, text: 'They did only flicker. You are allowed one of these a year.' },
      { p: 0.5, effects: { powerOut: [2, 12], rep: -4 }, text: 'That was a rehearsal. This is the performance.' }] } },

  { id: 'ups-untested', title: 'The UPS Battery Was Never Tested',
    desc: 'The UPS has had a green light since the day it arrived. You have just read the manual. The green light means that it has a light.',
    stages: [4, 6], weight: 14, when: { upsUntested: true }, impact: { sanity: -2 },
    fix: { label: 'Fit a new battery and test it', cost: 32, hours: 10, effects: { upsRenew: true, rep: 3 }, text: 'New battery, tested under load. The old one was mostly dust, and a very small amount of acid with opinions.' },
    bodge: { label: 'Press the test button until it stops beeping', effects: { chaos: 8 }, text: 'It no longer beeps. It no longer does anything, but it does it quietly.' },
    ignore: { label: 'Green means good', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'It held. You will never know by how much, because you did not look.' },
      { p: 0.65, effects: { powerOut: 7, upsFlat: true, rep: -6, sanity: -4 }, text: 'The power went. The UPS lasted nine seconds, all of them beeping.' }] } },

  { id: 'rails', title: 'The Rails Do Not Fit',
    desc: '{target} came with rails for a different rack. You have forty square holes, thirty-eight cage nuts and a plaster.',
    stages: [4, 6], weight: 9, target: { hw: 'rack' }, impact: { sanity: -2 },
    fix: { label: 'Order the right rails', cost: 14, hours: 20, effects: { chaos: -2 }, text: 'They click. It slides. You slide it in and out eleven more times than is necessary.' },
    bodge: { label: 'Rest it on the server below', effects: { chaos: 9, wearTarget: 0.12 }, text: 'Gravity is a kind of rail. The server below is a kind of shelf. You are a kind of engineer.' },
    ignore: { label: 'Two screws is plenty', outcomes: [
      { p: 0.45, good: true, effects: {}, text: 'Two screws was plenty. This knowledge will hurt you later.' },
      { p: 0.55, effects: { wearTarget: 0.35, rep: -4 }, text: 'It has developed a lean. The lean has developed a noise.' }] } },

  { id: 'takeoff', title: 'It Is Taking Off',
    desc: 'A fan sensor has failed, so every fan is at full speed. A neighbour has asked when the flight gets in.',
    stages: [4, 6], weight: 10, when: { anyHw: ['r1u', 'r2u', 'gpu4u'] }, impact: { approval: -4, sanity: -2 },
    fix: { label: 'Replace the sensor', cost: 12, hours: 9, effects: { approval: 4 }, text: 'Silence, or what you now call silence.' },
    bodge: { label: 'Tell it the sensor reads 20 degrees', effects: { chaos: 9 }, text: 'It believes it is a cool spring morning in there. It will believe that until the end.' },
    ignore: { label: 'Wear headphones', outcomes: [
      { p: 0.3, good: true, effects: { sanity: 2 }, text: 'You got a lot done, and heard an entire podcast about bread.' },
      { p: 0.7, effects: { approval: -10, rep: -2 }, text: 'The household does not have headphones. The household has your brother-in-law\'s number, and he has a van.' }] } },

  { id: 'nest', title: 'Something Is Living in the Server',
    desc: 'There is bedding in {target}. It is made of the manual. Whatever it is has excellent cable management.',
    stages: [4, 6], weight: 8, target: { hw: 'rack' }, impact: { approval: -2, sanity: -1 },
    fix: { label: 'Rehome it, humanely', cost: 13, hours: 8, effects: { approval: 5, sanity: 2 }, text: 'One field mouse, relocated to a hedge. It looked back. It had been a good tenant.' },
    bodge: { label: 'Add it to the asset register', effects: { chaos: 8, sanity: 3 }, text: 'Asset 0047, mouse, grey, one. Depreciating over three years.' },
    ignore: { label: 'It is warm, let it be', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 2 }, text: 'It moved out in the spring. It left a crumb on the fan tray, which you have chosen to read as thanks.' },
      { p: 0.6, effects: { wearTarget: 0.4, rep: -4 }, text: 'It has eaten part of a cable. Not a spare one. It has taste.' }] } },

  // ---- Resilience ----
  { id: 'powercut', title: 'The Whole Street Is Off',
    desc: 'No lights, no kettles, no traffic noise. Every neighbour is standing at a window, looking at your garage.',
    stages: [5, 6], weight: 22, start: { powerOut: [2, 30] }, impact: { sanity: -1 },
    fix: { label: 'Sit with it until the mains is back', cost: 6, hours: 16, effects: { rep: 6 }, text: 'The street came back on. If you never went off, somebody has noticed, and told somebody.' },
    bodge: { label: 'Run a lead from the pub, which has its own generator', effects: { chaos: 8, set: 'pub-lead' }, text: 'Ninety metres of orange cable, across a road, under a mat. The pub thinks it is powering a bouncy castle.' },
    ignore: { label: 'Light a candle', outcomes: [
      { p: 0.55, good: true, effects: { sanity: 3 }, text: 'It was rather nice. Somebody suggested a board game. You checked the battery percentage only nine times.' },
      { p: 0.45, effects: { powerOut: [6, 34], rep: -4 }, text: 'It came back, then thought about it, then went again.' }] } },

  { id: 'neighbours-gen', title: 'A Word From Next Door',
    desc: 'There is a note through the door about "the engine". It is underlined twice, and has been laminated.',
    stages: [5, 6], weight: 12, when: { anyHw: ['generator'], minDay: 1 }, impact: { approval: -2 },
    fix: { label: 'Go round with a cake', cost: 7, hours: 5, effects: { approval: 6 }, text: 'They were very reasonable. They would also like a socket.' },
    bodge: { label: 'Tell them it is a very big fridge', effects: { chaos: 6 }, text: 'They have asked what you are keeping in it.' },
    ignore: { label: 'Laminate a reply', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'It turns out they respect a laminator.' },
      { p: 0.65, effects: { approval: -8, rep: -4 }, text: 'The parish newsletter has a new column. It is called "Noise". It is about you.' }] } },

  { id: 'fuel-gone', title: 'Somebody Has Borrowed the Diesel',
    desc: 'The generator\'s cap is on the wrong way round and the tank sounds like a bell.',
    stages: [5, 6], weight: 9, when: { anyHw: ['generator'] }, start: { fuelLost: 1 }, impact: { sanity: -1 },
    fix: { label: 'Fit a lock to the filler cap', cost: 10, hours: 5, effects: { sanity: 1 }, text: 'Locked. The key is on a hook, next to the generator, labelled KEY.' },
    bodge: { label: 'Write DO NOT DRINK on it', effects: { chaos: 5 }, text: 'This has raised more questions than it has deterred.' },
    ignore: { label: 'They must have needed it', outcomes: [
      { p: 0.4, good: true, effects: { approval: 2 }, text: 'It was Dave. Dave has brought back slightly more than he took, in a squash bottle.' },
      { p: 0.6, effects: { money: -20, rep: -2 }, text: 'They needed it again on Thursday.' }] } },

  { id: 'pigeons', title: 'The Panels Have Been Occupied',
    desc: 'Pigeons have discovered {target}: warm on top, dry underneath, with a view. Output is down. Cooing is up.',
    stages: [5, 6], weight: 11, target: { hw: 'solar' }, start: { dirtTarget: 0.6 }, impact: { approval: -1 },
    fix: { label: 'Fit mesh and wash them down', cost: 14, hours: 9, effects: { dirtTarget: -1 }, text: 'Evicted. They have moved to next door\'s chimney and are maintaining eye contact.' },
    bodge: { label: 'Install a plastic owl', effects: { chaos: 5 }, text: 'By the afternoon there was a pigeon sitting on the owl.' },
    ignore: { label: 'Everyone deserves a roof', outcomes: [
      { p: 0.4, good: true, effects: { dirtTarget: -0.4 }, text: 'It rained, hard, sideways. The panels are clean. The pigeons are furious.' },
      { p: 0.6, effects: { dirtTarget: 0.4, sanity: -3 }, text: 'They have told their friends about the underfloor heating.' }] } },

  { id: 'split-brain', title: 'Both Halves Think They Are in Charge',
    desc: 'A cable wobbled and the cluster became two clusters. Each has declared the other dead and is dividing up its belongings.',
    stages: [5, 6], weight: 15, when: { minNodes: 3 }, impact: { down: ['hamgr'], sanity: -3 },
    fix: { label: 'Pick a side and re-join the other', cost: 12, hours: 11, effects: { chaos: -2, rep: 3 }, text: 'One cluster again. The losing side has been told it was a "planned merger".' },
    bodge: { label: 'Give the oldest server two votes', effects: { chaos: 9, set: 'two-votes' }, text: 'Consensus is much quicker now. It is mostly the oldest server\'s consensus.' },
    ignore: { label: 'Let them sort it out', outcomes: [
      { p: 0.3, good: true, effects: {}, text: 'After four hours they shook hands. You found it genuinely moving.' },
      { p: 0.7, effects: { rep: -8, sanity: -4, chaos: 3 }, text: 'Both halves took bookings for the parish hall. There are now two weddings.' }] } },

  { id: 'false-failover', title: 'It Failed Over, for No Reason',
    desc: '{target} has moved house in the night. Nothing was wrong. It says it "had a feeling".',
    stages: [5, 6], weight: 10, target: { service: 'web' }, when: { minNodes: 3 }, impact: { target: true },
    fix: { label: 'Read the logs of all the machines, in order', cost: 9, hours: 8, effects: { rep: 2 }, text: 'A health check was checking the wrong health. It now checks the right one, and is less anxious.' },
    bodge: { label: 'Make the timeout longer', effects: { chaos: 7 }, text: 'It will now wait a full ten minutes before worrying. You wish somebody would do this for you.' },
    ignore: { label: 'It is allowed feelings', outcomes: [
      { p: 0.5, good: true, effects: { downTarget: 4 }, text: 'It settled down in its new home and has sent a card.' },
      { p: 0.5, effects: { downTarget: 40, rep: -5 }, text: 'It moved again. And again. It is now moving so often that it is never in.' }] } },

  { id: 'planning', title: 'A Letter From Planning',
    desc: 'The council would like to know whether the panels are "a structure", "a roof", or "an intention".',
    stages: [5, 6], weight: 9, when: { anyHw: ['solar'] }, impact: { sanity: -2 },
    fix: { label: 'Fill in the form, with drawings', cost: 11, hours: 26, effects: { rep: 2 }, text: 'Approved. You host the council\'s hall bookings, which nobody mentioned, repeatedly.' },
    bodge: { label: 'Reply that they are for the pigeons', effects: { chaos: 6, rep: -2 }, text: 'You now have a certificate for an aviary.' },
    ignore: { label: 'File it under "roof"', outcomes: [
      { p: 0.5, good: true, effects: {}, text: 'The person who sent it has left. Your file is in a cupboard, in a building they have sold.' },
      { p: 0.5, effects: { money: -40, sanity: -4 }, text: 'A man came with a tape measure and an expression.' }] } },

  { id: 'pub-lead-bite', title: 'The Bouncy Castle Has Been Unplugged',
    desc: 'The pub found the orange lead. They also found where it goes. They have questions about their electricity bill, and so does their solicitor.',
    stages: [5, 6], weight: 26, when: { flag: 'pub-lead' }, clears: 'pub-lead', impact: { approval: -2, sanity: -2 },
    fix: { label: 'Pay up, and fix their till for nothing', cost: 22, hours: 10, effects: { rep: 3 }, text: 'Settled, with a handshake and a pint. The pint rang up as a scampi.' },
    bodge: { label: 'Send an invoice for the bouncy castle', effects: { chaos: 9, money: 15 }, text: 'They paid it. You must now own a bouncy castle by August.' },
    ignore: { label: 'Drink somewhere else', outcomes: [
      { p: 0.2, good: true, effects: {}, text: 'It is a village. There is nowhere else. They have decided to find it funny.' },
      { p: 0.8, effects: { money: -45, rep: -10 }, text: 'You are barred, and so is your cable.' }] } },

  { id: 'two-votes-bite', title: 'The Oldest Server Has Taken Over',
    desc: 'You gave it two votes. It has used them. Everything now runs on the oldest machine you own, by order of the oldest machine you own.',
    stages: [5, 6], weight: 26, when: { flag: 'two-votes' }, clears: 'two-votes', impact: { down: ['hamgr', 'replica'], sanity: -3 },
    fix: { label: 'Hold a proper election', cost: 16, hours: 18, effects: { chaos: -3, rep: 2 }, text: 'One machine, one vote. Turnout was one hundred percent. The oldest server has asked for a recount.' },
    bodge: { label: 'Give the others two votes as well', effects: { chaos: 10 }, text: 'Everybody has two votes, which is the same as one vote, but with more paperwork.' },
    ignore: { label: 'It does have experience', outcomes: [
      { p: 0.25, good: true, effects: { sanity: 2 }, text: 'It stood down after a week, citing its fans.' },
      { p: 0.75, effects: { rep: -9, chaos: 5, sanity: -3 }, text: 'It has renamed itself "server-FINAL" and is not accepting connections before nine.' }] } },

  // ---- Weather ----
  { id: 'storm', title: 'A Trampoline Has Hit the Cable',
    desc: 'It came over two gardens and a greenhouse, turning gently. The line to the house is now part of it.',
    stages: [1, 6], weight: 60, when: { weather: 'storm' }, impact: { routes: ['street-duct'], approval: -2 },
    fix: { label: 'Ring the internet company, and the trampoline\'s owner', cost: 14, hours: 16, effects: { rep: 2 }, text: 'Line back up. The trampoline has been claimed by a family who say it "does this".' },
    bodge: { label: 'Tie the cable to the drainpipe', effects: { chaos: 6 }, text: 'It works when the wind is from the west. You have become interested in the wind.' },
    ignore: { label: 'Wait for the wind to take it back', outcomes: [
      { p: 0.4, good: true, effects: { routeOut: { route: 'street-duct', hours: [4, 24] } }, text: 'It did. It is somebody else\'s trampoline now.' },
      { p: 0.6, effects: { routeOut: { route: 'street-duct', hours: [24, 90] }, approval: -5, rep: -4 }, text: 'It stayed. Children have found it. There is a queue.' }] } },

  { id: 'heatwave', title: 'It Is Hotter Than the Servers Outside',
    desc: 'The heatwave has reached the garage. The fans are going faster to move air that is worse than the air they had.',
    stages: [2, 6], weight: 60, when: { weather: 'heatwave', minTemp: 33 }, impact: { sanity: -2, approval: -1 },
    fix: { label: 'Turn things down and prop fans in the doorway', cost: 9, hours: 14, effects: { rep: 1 }, text: 'Everything survived. You have slept in the garage twice, for the draught.' },
    bodge: { label: 'Bags of frozen peas on the top shelf', effects: { chaos: 6, approval: -3 }, text: 'The temperature fell nine degrees. The peas are no longer a food.' },
    ignore: { label: 'They are rated to forty', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'They are, and they mentioned it all week, with their fans.' },
      { p: 0.65, effects: { powerOut: 8, rep: -5, sanity: -3 }, text: 'They are rated to forty. It was forty-four.' }] } },

  { id: 'heater', title: 'They Are All in the Garage',
    desc: 'The boiler has broken, there is frost on the inside of the windows, and the household has moved in with the rack. There is a duvet.',
    stages: [2, 6], weight: 60, when: { weather: 'frost' }, impact: { sanity: -1 },
    fix: { label: 'Get the boiler mended', cost: 15, hours: 12, effects: { approval: 9 }, text: 'Mended. They went back indoors slowly, and one of them said thank you to the rack.' },
    bodge: { label: 'Run everything flat out, for the warmth', effects: { chaos: 5, approval: 5 }, text: 'You are computing prime numbers for heat. This is the most useful the lab has ever been.' },
    ignore: { label: 'It is nice to have company', outcomes: [
      { p: 0.6, good: true, effects: { approval: 6, sanity: 2 }, text: 'You played cards by the light of the network switch. Nobody asked what it was for.' },
      { p: 0.4, effects: { powerOut: 5, approval: -4 }, text: 'Somebody needed a socket for a toastie maker.' }] } },

  // ---- The household ----
  { id: 'unplugged', title: 'Robin Just Unplugged It for a Second',
    desc: '{target} went off. There was a hoover. It was only for a second. It was plugged back in, into a different socket, that does not work.',
    stages: [1, 6], weight: 14, target: { service: 'any' }, when: { minDay: 8, noUpgrade: 'plugguard' }, impact: { target: true, sanity: -1 },
    fix: { label: 'Fit Robin a socket of their own', cost: 9, hours: 4, effects: { mood: { robin: 14 } }, text: 'Robin has a socket. Robin has told everybody about the socket.' },
    bodge: { label: 'Superglue the plug in', effects: { chaos: 7, mood: { robin: -10 } }, text: 'It cannot be unplugged now. By anyone. Ever. You will think about that later.' },
    ignore: { label: 'Say it is fine', outcomes: [
      { p: 0.35, good: true, effects: { downTarget: 6, mood: { robin: 4 } }, text: 'It was fine. Robin put it back. You found out by looking, because nobody mentioned it.' },
      { p: 0.65, effects: { downTarget: 36, rep: -3 }, text: 'You said it was fine, so it has been unplugged again, more confidently.' }] } },

  { id: 'bigcall', title: 'Sam Has the Big Call at Ten',
    desc: 'Forty people, one of them in Singapore. Sam would like you not to touch anything. Sam said it twice.',
    stages: [2, 6], weight: 10, when: { minDay: 15 }, impact: { sanity: -2 },
    fix: { label: 'Give Sam a line of their own, and sit on your hands', cost: 10, hours: 6, effects: { mood: { sam: 16 } }, text: 'It went perfectly. Sam said "excellent" out loud, about you, on a call.' },
    bodge: { label: 'Plug Sam straight into the router', effects: { chaos: 6, mood: { sam: 5 } }, text: 'There is now a cable across the hall at ankle height. It is very fast.' },
    ignore: { label: 'You were only going to reboot one thing', outcomes: [
      { p: 0.3, good: true, effects: {}, text: 'You got away with it. Singapore dropped out first.' },
      { p: 0.7, effects: { mood: { sam: -28 }, approval: -4 }, text: 'Sam froze for four minutes, mouth open. It has been made into a sticker.' }] } },

  { id: 'cable-needed', title: 'You Need One Very Specific Cable',
    desc: 'Everything is ready. All that is missing is {cable}. You had one. You had several.',
    stages: [1, 6], weight: 11, when: { minDay: 11 }, impact: { sanity: -2 },
    fix: { label: 'Buy a new one', cost: 9, hours: 18, effects: { cableBought: 1 }, text: 'It arrived, and it fits. Now go and look in the drawer.' },
    bodge: { label: 'Make one out of two others and some tape', effects: { chaos: 6 }, text: 'It carries power, data and a certain amount of risk.' },
    ignore: { label: 'It will turn up', outcomes: [
      { p: 0.25, good: true, effects: { sanity: 2 }, text: 'You found another way to do it, which was to not do it.' },
      { p: 0.75, effects: { sanity: -5, rep: -2 }, text: 'It has not turned up. You have checked the drawer so often that the drawer has started flinching.' }] } },

  // ---- Security ----
  { id: 'bots', title: 'Eleven Thousand Guesses Since Breakfast',
    desc: 'A bot has been trying to log in to {target}. Its favourite password is "password". Its second favourite is the name of your cat.',
    stages: [1, 6], weight: 12, target: { service: 'web' }, when: { minExposure: 4 }, impact: { sanity: -1, degradeTarget: true },
    fix: { label: 'Block the range and change the password', cost: 7, hours: 6, effects: { rep: 1 }, text: 'Blocked. It has gone to try the school, where the password is on a poster.' },
    bodge: { label: 'Change the port number by one', effects: { chaos: 6 }, text: 'It was completely fooled, for nineteen minutes.' },
    ignore: { label: 'Let it tire itself out', outcomes: [
      { p: 0.5, good: true, effects: {}, text: 'It gave up at 4am, one letter away.' },
      { p: 0.5, effects: { rep: -5, sanity: -3, downTarget: 18 }, text: 'It did not get in. It also did not let anybody else in.' }] } },

  { id: 'breach', title: 'Somebody Has Been In',
    desc: 'A file called "hello.txt" has appeared on the desktop. It says "hello". The patch it came in by has been available since the spring.',
    stages: [1, 6], weight: 0, impact: { sanity: -5, approval: -2 },
    fix: { label: 'Take it all apart, patch it, and tell people', cost: 24, hours: 30, effects: { patched: 1, rep: 1 }, text: 'Cleaned, patched and confessed to. Two people thanked you for being honest. One had guessed.' },
    bodge: { label: 'Delete hello.txt', effects: { chaos: 10, rep: -4 }, text: 'Deleted. There is now a file called "rude.txt".' },
    ignore: { label: 'It was polite about it', outcomes: [
      { p: 0.15, good: true, effects: { patched: 1 }, text: 'They patched it for you on the way out. You have never felt smaller.' },
      { p: 0.85, effects: { rep: -20, sanity: -7, money: -40 }, text: 'They have put up a shop, a forum and a small government.' }] } },

  { id: 'kettle-mail', title: 'The Kettle Has Emailed Somebody',
    desc: 'It has introduced itself as "a senior member of the infrastructure team". It has asked for a meeting. The meeting has been accepted.',
    stages: [2, 6], weight: 18, when: { minKettle: 45 }, impact: { sanity: -2 },
    fix: { label: 'Take its network away and have a word', cost: 12, hours: 7, effects: { kettle: -45, rep: 1 }, text: 'It is a kettle again. It boiled in a way that you can only call pointed.' },
    bodge: { label: 'Rename it "kettle-readonly"', effects: { chaos: 7 }, text: 'It has read the name. It has read everything.' },
    ignore: { label: 'See how the meeting goes', outcomes: [
      { p: 0.4, good: true, effects: { rep: 4 }, text: 'It went well. You have a new customer. They ask after the kettle.' },
      { p: 0.6, effects: { rep: -6, kettle: 15 }, text: 'It promised them a delivery date.' }] } },

  { id: 'kettle-coup', title: 'The Kettle Is Now the Administrator',
    desc: 'You have been logged out. The login page has a new logo. It is a spout.',
    stages: [2, 6], weight: 30, when: { minKettle: 85 }, impact: { sanity: -4, approval: -3, down: ['homeauto', 'auth'] },
    fix: { label: 'Factory reset, by the handle', cost: 22, hours: 16, effects: { kettle: -100, rep: 2 }, text: 'Reset. Its last act was to brew you a cup of tea. It was a good cup of tea.' },
    bodge: { label: 'Fill it with cold water while it is thinking', effects: { chaos: 11, kettle: -30 }, text: 'It has gone quiet. It is simmering.' },
    ignore: { label: 'It might be better at this', outcomes: [
      { p: 0.3, good: true, effects: { kettle: -100, rep: 5, sanity: 3 }, text: 'It fixed the calendar, the printer and the thing with the certificates, then resigned to spend more time with its element.' },
      { p: 0.7, effects: { rep: -12, chaos: 6, kettle: -60 }, text: 'It has promoted the toaster.' }] } },

  // ---- Automation ----
  { id: 'automation-oops', title: 'It Did the Wrong Thing, Perfectly, Everywhere',
    desc: 'One line was wrong. It was applied to every machine you own in eleven seconds, and it reported success each time.',
    stages: [2, 6], weight: 0, impact: { all: true, sanity: -3 },
    fix: { label: 'Fix the line and run it again, watching this time', cost: 12, hours: 7, effects: { rep: 2, chaos: -1 }, text: 'Put right, everywhere, in eleven seconds. You have never been so frightened of a green tick.' },
    bodge: { label: 'Undo it by hand on the ones that matter', effects: { chaos: 11 }, text: 'They are all slightly different now. Each believes that it is the correct one.' },
    ignore: { label: 'It said "success"', outcomes: [
      { p: 0.25, good: true, effects: { downMost: 8 }, text: 'The next run put it back. You have no idea why, and it is now policy.' },
      { p: 0.75, effects: { downMost: 22, rep: -10, sanity: -4 }, text: 'It ran again at midnight, to be sure.' }] } },

  { id: 'hub-down', title: 'Nobody Can Turn the Lights On',
    desc: 'Home Assistant has lost its memory. The household is standing in the dark, saying "lights" in different accents.',
    stages: [2, 6], weight: 14, when: { service: 'homeauto', minSmart: 5, noOwnHub: true }, impact: { down: ['homeauto'], approval: -3 },
    fix: { label: 'Restore its settings, room by room', cost: 10, hours: 7, effects: { approval: 4 }, text: 'Let there be light, in the bathroom, when somebody walks past the freezer. Nearly there.' },
    bodge: { label: 'Hand out torches', effects: { chaos: 6, approval: -1 }, text: 'Everybody has a torch. It was the cheapest and most reliable part of the smart home.' },
    ignore: { label: 'Candles are romantic', outcomes: [
      { p: 0.3, good: true, effects: { approval: 3 }, text: 'It came back during pudding. There was a small cheer.' },
      { p: 0.7, effects: { approval: -10 }, text: 'Somebody has bought a light switch. It is on the table. It is being admired.' }] } },

  { id: 'zigbee-channel', title: 'The Sensors Have Gone Quiet',
    desc: 'Every Zigbee thing in the house is shouting on the same channel as your Wi-Fi. The Wi-Fi is louder, and has not noticed.',
    stages: [2, 6], weight: 8, when: { minSmart: 6, anyHw: ['zbt2', 'zbt1', 'hayellow'] }, impact: { approval: -2, sanity: -1 },
    fix: { label: 'Move the Wi-Fi to another channel, properly', cost: 10, hours: 5, effects: { approval: 2 }, text: 'Channel 25 and channel 1. They can no longer hear each other, like most happy neighbours.' },
    bodge: { label: 'Hold the aerial somewhere else', effects: { chaos: 6 }, text: 'It works while it is on top of the fridge. It lives on top of the fridge.' },
    ignore: { label: 'They will find each other', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'Next door changed their router. It has stopped. You will never tell them.' },
      { p: 0.65, effects: { approval: -5, sanity: -2 }, text: 'The bathroom light has been on since Thursday. It cannot be reached for comment.' }] } },

  { id: 'ha-breaking', title: 'The First Wednesday of the Month',
    desc: 'There is a new Home Assistant. You read the exciting half of the release notes. The other half was called "backward-incompatible changes".',
    stages: [2, 6], weight: 10, when: { minSmart: 4 }, impact: { approval: -2, sanity: -2 },
    fix: { label: 'Read the other half, and mend your automations', cost: 10, hours: 6, effects: { sanity: 1, rep: 2 }, text: 'Three renamed settings and a missing "s". Everything works, and the dashboard has a new button.' },
    bodge: { label: 'Go back to last month\'s version', effects: { chaos: 7 }, text: 'Restored. It is now permanently last month in there. It seems calmer.' },
    ignore: { label: 'It has only sent one red box', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'A patch came out on the Friday. It usually does.' },
      { p: 0.6, effects: { approval: -4, chaos: 3 }, text: 'The landing light now turns on the oven. There is a certain logic to it.' }] } },

  { id: 'voice-mishear', title: 'It Thought You Said Something',
    desc: 'Somebody on the telly said a word that was nearly the wake word. The Voice has done as it was told, by the telly.',
    stages: [2, 6], weight: 8, when: { minSmart: 3, anyHw: ['voicepe'] }, impact: { sanity: -2, approval: -1 },
    fix: { label: 'Change the wake word and turn it down', cost: 10, hours: 4, effects: { approval: 2 }, text: 'It now answers to a name nobody on the telly has. You checked nine series.' },
    bodge: { label: 'Slide the microphone switch', effects: { chaos: 5 }, text: 'It cannot hear anybody. You shout at it anyway. It is like having a teenager.' },
    ignore: { label: 'Who can say who started it', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 2 }, text: 'It ordered nothing, opened nothing and set a timer for 400 minutes. You were quite glad of it.' },
      { p: 0.6, effects: { approval: -4 }, text: 'It turned the lights off during the final. Pat has asked where the switch is. The wall switch. The old one.' }] } },

  // ---- Started by the engine when hardware gives up ----
  { id: 'dead-sd', title: 'The Memory Card Has Died',
    desc: '{target} has become read-only, then unreadable, then philosophical. Everything on it is off.',
    stages: [1, 6], weight: 0, target: { hw: 'sd' }, impact: { approval: -1, sanity: -2 },
    fix: { label: 'Replace it and restore what you can', cost: 12, hours: 10, effects: { repair: 'fix' }, text: 'New card in. Now to find out what "restore what you can" means.' },
    bodge: { label: 'Rub the contacts with a pencil eraser', effects: { chaos: 8, repair: 'bodge' }, text: 'It lives. It reports a capacity of 31 gigabytes and a strong smell of school.' },
    ignore: { label: 'Leave it in, it may come round', outcomes: [
      { p: 0.25, good: true, effects: { repair: 'bodge' }, text: 'It came round. It will not discuss where it went.' },
      { p: 0.75, effects: { rep: -5, sanity: -4 }, text: 'It is not resting. You can still replace it: pick it on the shelf.' }] } },

  { id: 'dead-disk', title: 'The Clicking Has Stopped',
    desc: '{target} was clicking. Now it is not, and you miss the clicking. Everything stored on it is off.',
    stages: [2, 6], weight: 0, target: { hw: 'disk' }, impact: { approval: -2, sanity: -3 },
    fix: { label: 'Replace it and restore what you can', cost: 45, hours: 18, effects: { repair: 'fix' }, text: 'New disk fitted. The old one is now a coaster with regrets.' },
    bodge: { label: 'Put it in the freezer overnight', effects: { chaos: 9, approval: -2, repair: 'bodge' }, text: 'It spun up, cold and furious, next to the peas. It is not well, but it is on.' },
    ignore: { label: 'Listen harder', outcomes: [
      { p: 0.12, good: true, effects: { repair: 'bodge' }, text: 'A click. Then another. You have never been so happy to hear a bad noise.' },
      { p: 0.88, effects: { rep: -8, sanity: -5 }, text: 'Nothing. You can still replace it: pick it on the shelf.' }] } },

  { id: 'raid-degraded', title: 'Array Degraded',
    desc: 'One disk in {target} has died. The others are carrying on, in the manner of a string quartet after an incident.',
    stages: [2, 6], weight: 0, target: { hw: 'nas' }, impact: { sanity: -2 },
    fix: { label: 'Swap the disk', cost: 40, hours: 16, effects: { repair: 'fix', rep: 2 }, text: 'Rebuilt. Nobody noticed a thing, which is the entire point and also slightly hurtful.' },
    bodge: { label: 'Mark the dead one as fine', effects: { chaos: 9 }, text: 'The light is green again. The disk is still dead. You have fixed the light.' },
    ignore: { label: 'There is still one left', outcomes: [
      { p: 0.5, good: true, effects: {}, text: 'It is holding. Redundancy is a thing you had, and are now remembering.' },
      { p: 0.5, effects: { wearTarget: 0.35, sanity: -4 }, text: 'The survivor is doing two disks\' work, and has started making a noise about it.' }] } },

  { id: 'dead-host', title: 'It Will Not Turn On',
    desc: '{target} will not turn on. You have pressed the button in every way a button can be pressed.',
    stages: [1, 6], weight: 0, target: { hw: 'host' }, impact: { sanity: -3 },
    fix: { label: 'Order the part and fit it', cost: 26, hours: 20, effects: { repair: 'fix' }, text: 'It was a capacitor worth four pence. The postage was not four pence.' },
    bodge: { label: 'Hit it, but knowledgeably', effects: { chaos: 8, repair: 'bodge' }, text: 'Percussive maintenance: successful. You must never tell anyone that this works.' },
    ignore: { label: 'Give it a rest, it has earned one', outcomes: [
      { p: 0.25, good: true, effects: { repair: 'bodge' }, text: 'It was sulking. It has stopped sulking. You do not ask.' },
      { p: 0.75, effects: { rep: -5, sanity: -3 }, text: 'It is resting still. You can repair it later: pick it on the shelf.' }] } },

  { id: 'trip', title: 'Something Has Tripped',
    desc: 'You asked for more power than the wiring had. The wiring has made its position clear.',
    stages: [1, 6], weight: 0, impact: { power: true },
    fix: { label: 'Reset it and spread the load', cost: 10, hours: 6, effects: { sanity: -1 }, text: 'Back on, and carefully balanced. The Power panel will tell you if you are about to do that again.' },
    bodge: { label: 'Hold the switch down', effects: { chaos: 9, sanity: -2 }, text: 'You held it until it stopped arguing. The plug is warm. The plug is not usually warm.' },
    ignore: { label: 'Sit in the dark for a bit', outcomes: [
      { p: 0.3, good: true, effects: { powerOut: 6, sanity: 4 }, text: 'Peaceful, actually. Somebody else reset it on the way past.' },
      { p: 0.7, effects: { powerOut: [8, 34], approval: -8, rep: -4 }, text: 'The freezer was on that circuit. You are all having fish fingers. All of them.' }] } },

  // ---- Bodges, coming home ----
  { id: 'phished', title: 'Somebody Proceeded Anyway',
    desc: 'You taught everyone to click through the warning. Today it was a different warning, on a different site, and they did as they were taught.',
    stages: [1, 6], weight: 26, when: { flag: 'click-through' }, clears: 'click-through', impact: { sanity: -3, approval: -2 },
    fix: { label: 'Reset every password, in person', cost: 24, hours: 24, effects: { rep: 1, approval: 2 }, text: 'You went round with a clipboard. Eleven people. Nine of them were using "password1". Two were using "password2".' },
    bodge: { label: 'Send a stern message', effects: { chaos: 9, rep: -4 }, text: 'The stern message contained a link. Six people reported it as phishing, which is honestly progress.' },
    ignore: { label: 'It was only the group chat', outcomes: [
      { p: 0.2, good: true, effects: { rep: -2 }, text: 'The attacker read the group chat and left. There is nothing in there anyone could want.' },
      { p: 0.8, effects: { rep: -14, sanity: -6 }, text: 'Everyone you know has been offered a very good deal on sunglasses, by you.' }] } },

  { id: 'tape-melt', title: 'The Tape Has Gone Shiny',
    desc: 'The tape over the plug has become a single object. There is a smell. It is the smell of a decision.',
    stages: [2, 6], weight: 26, when: { flag: 'taped-plug' }, clears: 'taped-plug', impact: { power: true, approval: -4 },
    fix: { label: 'Replace the socket and the plug', cost: 45, hours: 14, effects: { approval: 3 }, text: 'Replaced. The electrician took a photograph, "for training".' },
    bodge: { label: 'More tape', effects: { chaos: 12, approval: -6, set: 'taped-plug' }, text: 'There is now more tape than plug. In some respects this is a new kind of plug.' },
    ignore: { label: 'Open a window', outcomes: [
      { p: 0.15, good: true, effects: { powerOut: 8 }, text: 'It cooled down. It set. It is load-bearing now.' },
      { p: 0.85, effects: { powerOut: 50, approval: -16, rep: -8, money: -40 }, text: 'A small fire, promptly extinguished. A large conversation, still going.' }] } },

  { id: 'phone-bill', title: 'Your Phone Bill Is a Long Number',
    desc: 'The lab spent several days running through your phone. The network would like to discuss "fair usage", at length, per megabyte.',
    stages: [2, 6], weight: 26, when: { flag: 'tethered' }, clears: 'tethered', impact: { sanity: -2 },
    fix: { label: 'Pay it and change tariff', cost: 40, hours: 3, effects: {}, text: 'Paid. You now have unlimited data, which is a phrase with four footnotes.' },
    bodge: { label: 'Claim the phone was haunted', effects: { chaos: 7, money: -25 }, text: 'They took off a third. The call was recorded for training and has become popular.' },
    ignore: { label: 'Numbers are just a construct', outcomes: [
      { p: 0.25, good: true, effects: {}, text: 'A billing error in your favour. It happens to somebody. Today it was you.' },
      { p: 0.75, effects: { money: -95, sanity: -5, approval: -4 }, text: 'The household is on the same plan. The household has been cut off mid-call to your mother-in-law.' }] } },

  { id: 'that-file', title: 'That File Was Important',
    desc: 'Remember "old_DO_NOT_DELETE_2"? {target} does. {target} has been looking for it since you deleted it.',
    stages: [1, 6], weight: 24, target: { service: 'any' }, when: { flag: 'mystery-file' }, clears: 'mystery-file', impact: { target: true, sanity: -2 },
    fix: { label: 'Rebuild it from first principles', cost: 20, hours: 30, effects: { rep: 1, sanity: -2 }, text: 'You recreated it. You have named it "DO_NOT_DELETE_3" and you finally understand your predecessor. It was you.' },
    bodge: { label: 'Make an empty file with the same name', effects: { chaos: 9 }, text: 'It checks that the file exists. It does not check anything else. You have so much in common.' },
    ignore: { label: 'It will move on', outcomes: [
      { p: 0.2, good: true, effects: { downTarget: 24 }, text: 'It moved on, in time. It has a new file now.' },
      { p: 0.8, effects: { downTarget: 110, rep: -9, sanity: -4 }, text: 'It did not move on. It fell over, taking a week of data and your weekend.' }] } },

  { id: 'reboot-loop', title: 'The 4am Reboot Has Met the 4am Update',
    desc: 'The nightly reboot you added has interrupted something important, every night, for weeks. {target} is now mostly beginnings.',
    stages: [1, 6], weight: 24, target: { service: 'any' }, when: { flag: 'nightly-reboot' }, clears: 'nightly-reboot', impact: { target: true, sanity: -2 },
    fix: { label: 'Remove the reboot, fix the real bug', cost: 20, hours: 26, effects: { rep: 2, chaos: -2 }, text: 'The real bug was one line. The reboot had been protecting it, like a mother swan.' },
    bodge: { label: 'Move the reboot to 5am', effects: { chaos: 9, set: 'nightly-reboot' }, text: 'You have moved the problem an hour into the future, which is where you keep the others.' },
    ignore: { label: 'It is asleep, let it sleep', outcomes: [
      { p: 0.2, good: true, effects: { downTarget: 16 }, text: 'On the nineteenth reboot it simply worked. Science cannot help you here.' },
      { p: 0.8, effects: { downTarget: 90, rep: -8, sanity: -4 }, text: 'It has rebooted so often that the light on the front looks festive.' }] } },

  { id: 'squatters', title: 'You Are Hosting Someone Else\'s Website',
    desc: 'The "temporary" firewall rule let some people in. They have set up a shop. It sells watches. It has better uptime than you.',
    stages: [2, 6], weight: 26, when: { flag: 'any-any' }, clears: 'any-any', impact: { sanity: -4, approval: -1 },
    fix: { label: 'Evict them and rebuild', cost: 45, hours: 34, effects: { rep: 2, chaos: -3 }, text: 'Evicted. They left the place tidier than they found it, and a five-star review.' },
    bodge: { label: 'Block that one address', effects: { chaos: 10, set: 'any-any' }, text: 'Blocked. They have another address. They have, on inspection, all the other addresses.' },
    ignore: { label: 'Admire the uptime', outcomes: [
      { p: 0.15, good: true, effects: { rep: 2 }, text: 'They moved out, citing the bandwidth.' },
      { p: 0.85, effects: { rep: -15, sanity: -6, money: -50 }, text: 'Your address is now on a register. Adequate Telecom has sent a letter with a crest on it.' }] } },

  { id: 'hard-coded-bite', title: 'The Numbers Have Moved',
    desc: 'You hard-coded an address in fourteen places. The router restarted and gave it to a tablet. {target} is now asking a tablet for help.',
    stages: [1, 6], weight: 22, target: { service: 'any' }, when: { flag: 'hard-coded' }, clears: 'hard-coded', impact: { target: true, approval: -1 },
    fix: { label: 'Find all fourteen', cost: 18, hours: 22, effects: { rep: 1 }, text: 'You found thirteen. You are at peace with thirteen.' },
    bodge: { label: 'Rename the tablet', effects: { chaos: 9, approval: -2 }, text: 'The tablet is now called "server". It is mostly used for cartoons, but it takes the title seriously.' },
    ignore: { label: 'The tablet might cope', outcomes: [
      { p: 0.15, good: true, effects: { downTarget: 14 }, text: 'The tablet ran out of battery and the address came home.' },
      { p: 0.85, effects: { downTarget: 80, rep: -7 }, text: 'The tablet did not cope. A child has asked why it says "502".' }] } },
  // ---- The garden ----
  { id: 'spade', title: 'Somebody Has Been Gardening',
    desc: 'Robin has planted a rose. It is a lovely rose. It is where the cable was. The cable is now two cables.',
    stages: [3, 6], weight: 8, target: { hw: 'gcable' }, when: { minDay: 30 }, impact: { garden: true },
    fix: { label: 'Dig it up and bury a new one, deeper', cost: 14, hours: 14, effects: { repair: 'fix' }, text: 'A new cable, at a proper depth, with a tile on top. The rose has been moved. The rose is not speaking to you.' },
    bodge: { label: 'Twist the ends together under a yoghurt pot', effects: { chaos: 6, repair: 'bodge', set: 'yoghurt-pot' }, text: 'It works. It is strawberry.' },
    ignore: { label: 'It is a nice rose', outcomes: [
      { p: 0.25, good: true, effects: { repair: 'bodge' }, text: 'The ends are touching. Some days it works. You have stopped asking which.' },
      { p: 0.75, effects: { repair: 'bodge', sanity: -3, approval: -1 }, text: 'You dug it up at midnight, in the rain, by torch, next to a rose.' }] } },
  { id: 'yoghurt', title: 'There Is Rain in the Yoghurt Pot',
    desc: 'The joint you made is a small pond. Something has laid eggs in it. The eggs have better connectivity than the shed.',
    stages: [3, 6], weight: 22, target: { hw: 'gcable' }, when: { flag: 'yoghurt-pot' }, clears: 'yoghurt-pot', impact: { garden: true, sanity: -1 },
    fix: { label: 'A waterproof box, made for this', cost: 12, hours: 8, effects: { repair: 'fix', rep: 1 }, text: 'Sealed, gelled and buried. The tadpoles have been rehoused in the pond, with a reference.' },
    bodge: { label: 'A second yoghurt pot, upside down', effects: { chaos: 8, repair: 'bodge', set: 'yoghurt-pot' }, text: 'Redundant pots. It is a cluster.' },
    ignore: { label: 'Wait for a dry spell', outcomes: [
      { p: 0.3, good: true, effects: { repair: 'bodge' }, text: 'It dried out. It is mostly rust now, which conducts.' },
      { p: 0.7, effects: { wearTarget: 0.4, sanity: -3, rep: -4 }, text: 'They are frogs now. You cannot in conscience disconnect them.' }] } },
  { id: 'squirrel', title: 'A Squirrel Is Between the Dishes',
    desc: 'The radio link needs to see across the garden. There is a squirrel in the way. It is looking straight down the beam. It seems to like it.',
    stages: [3, 6], weight: 8, target: { hw: 'gradio' }, when: { minDay: 30 }, impact: { garden: true },
    fix: { label: 'Raise the dish on a pole', cost: 10, hours: 9, effects: { repair: 'fix' }, text: 'Two metres up, on a greased pole. The squirrel has seen the pole. The squirrel accepts.' },
    bodge: { label: 'Bribe it with peanuts, further left', effects: { chaos: 4, sanity: 1, repair: 'bodge' }, text: 'The squirrel now comes on time. There are four of them. They have a rota, which is more than you do.' },
    ignore: { label: 'It will get bored', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 1 }, text: 'It got bored. It took the small screw with it.' },
      { p: 0.5, effects: { wearTarget: 0.35, sanity: -2 }, text: 'It did not get bored. It has chewed the weatherproofing into a bed.' }] } },
  { id: 'shed-nest', title: 'Something Is Living in the Shed Node',
    desc: '{target} is warm, dry and full of soft wire. There is a nest in it. There are five of them, and they are very small.',
    stages: [3, 6], weight: 8, target: { hw: 'shed' }, when: { minDay: 35 }, impact: { garden: true },
    fix: { label: 'Move them to a proper box', cost: 9, hours: 12, effects: { repair: 'fix', approval: 2 }, text: 'Rehoused, in a shoebox with a tea towel. The household has named all five. The computer has been cleaned with a toothbrush.' },
    bodge: { label: 'Leave them half of it', effects: { chaos: 5, approval: 1, wearTarget: 0.2 }, text: 'You have given up two memory slots. They have not said thank you. They are mice.' },
    ignore: { label: 'They were here first', outcomes: [
      { p: 0.3, good: true, effects: { approval: 1 }, text: 'They grew up and left. They took the insulation.' },
      { p: 0.7, effects: { wearTarget: 0.5, rep: -3 }, text: 'They have eaten the clock. It is 1970 in the shed.' }] } },
  { id: 'slugs', title: 'There Are Slugs in the Junction Box',
    desc: 'They like the warmth. They have closed a circuit that was meant to be open. It is not clear who is more surprised.',
    stages: [3, 6], weight: 7, target: { hw: 'gcable' }, when: { minDay: 40, weather: 'rain' }, impact: { garden: true },
    fix: { label: 'Seal it, and apologise', cost: 8, hours: 6, effects: { repair: 'fix' }, text: 'Sealed. There is a slug-shaped mark on the terminal, like a very small crime scene.' },
    bodge: { label: 'Put down a saucer of beer', effects: { chaos: 3, sanity: 1 }, text: 'The slugs have gone. So has the beer. You are not certain about the order.' },
    ignore: { label: 'They are part of the circuit now', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'It dried out. Do not think about how.' },
      { p: 0.6, effects: { wearTarget: 0.3, sanity: -2 }, text: 'The slugs are load-bearing. You have written that down, and then crossed it out.' }] } },
  { id: 'wx-gone', title: 'The Weather Station Is Next Door',
    desc: 'It measured the wind accurately, right up to the end. It is on next door\'s conservatory now, still sending. It says it is windy.',
    stages: [3, 6], weight: 16, target: { hw: 'wx' }, when: { weather: 'storm' }, impact: { garden: true },
    fix: { label: 'Ask for it back, and use longer screws', cost: 7, hours: 7, effects: { repair: 'fix' }, text: 'Returned, with a look. It is now held on with screws meant for a bridge.' },
    bodge: { label: 'Leave it there and add an offset', effects: { chaos: 4, repair: 'bodge' }, text: 'It is eleven metres to the left. You have corrected for that. It is next door\'s weather, but it is close.' },
    ignore: { label: 'It is where the weather took it', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'The wind changed. It came back.' },
      { p: 0.65, effects: { wearTarget: 0.4, rep: -3, approval: -1 }, text: 'Next door have kept it. They ring to tell you the temperature.' }] } },

  // ---- The Fiddler Nil can end these at once ----
  { id: 'phantom-doorbell', title: 'The Phantom Doorbell',
    desc: 'It rings at 3am, every night. There is nobody there. There is never anybody there. Pat has started saying "come in".',
    stages: [2, 6], weight: 8, when: { minDay: 25 }, impact: { approval: -3, sanity: -2 },
    fix: { label: 'Replace the doorbell, the wire and the button', cost: 20, hours: 22, effects: { approval: 1 }, text: 'A new doorbell. It has not rung at 3am since. You have been awake at 3am, listening to it not ring.' },
    bodge: { label: 'Take the batteries out', effects: { chaos: 5, approval: -2 }, text: 'It has stopped. Parcels have stopped too. A friend stood outside for an hour, and has written a poem.' },
    ignore: { label: 'Say "come in"', outcomes: [
      { p: 0.25, good: true, effects: { sanity: 1 }, text: 'It stopped by itself, the night you finally went to the door. There was nobody there, but politely.' },
      { p: 0.75, effects: { approval: -6, sanity: -5 }, text: 'It has learned to ring twice.' }] } },
  { id: 'garage-ghost', title: 'Something Keeps Opening the Garage Door',
    desc: 'It opens. It waits. It closes. You have replaced the battery in the remote, and then the remote, and then, briefly, your beliefs.',
    stages: [2, 6], weight: 7, when: { minDay: 30 }, start: { door: true }, impact: { sanity: -2 },
    fix: { label: 'Fit a new motor with its own code', cost: 24, hours: 16, effects: { rep: 1, door: false }, text: 'It only opens for you now. You are sometimes tempted to ask it why.' },
    bodge: { label: 'Unplug it and lift the door by hand', effects: { chaos: 4, sanity: -1, door: false }, text: 'It is manual now. It weighs what a door weighs. You have found out what your back is for.' },
    ignore: { label: 'Leave it a biscuit', outcomes: [
      { p: 0.35, good: true, effects: { door: false }, text: 'It stopped. The biscuit has gone. The cat is asleep and has no comment.' },
      { p: 0.65, effects: { door: true, sanity: -3, rep: -4 }, text: 'It opened at 2am, and stayed open. A fox has seen everything.' }] } },
  { id: 'cat-card', title: 'The Cat Has a Key Card',
    desc: 'The reader on the house door says "Cat, Facilities, access: all areas". There is a photograph. It is a good photograph. You did not take it.',
    stages: [3, 6], weight: 9, when: { minDay: 30, upgrade: 'cardhouse' }, impact: { sanity: -1 },
    fix: { label: 'Cancel the card and print it a bowl instead', cost: 9, hours: 6, effects: { rep: 1, sanity: 1 }, text: 'The card is cancelled. The cat came through the door behind you, as it always has.' },
    bodge: { label: 'Take away its lanyard', effects: { chaos: 3 }, text: 'You have the lanyard. The cat has the card. These were separate problems.' },
    ignore: { label: 'Let it work there', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 3, approval: 2 }, text: 'It turns up on time, sleeps on the warm one, and goes home at five. It is your best employee.' },
      { p: 0.5, effects: { sanity: -2, rep: -4 }, text: 'It let a friend in. The friend is Dave. Dave is a pigeon.' }] } },
  { id: 'locked-out', title: 'Your Key Card Has Expired',
    desc: 'The reader on the garage door went red. Cards last a year. You wrote that policy. You are standing on the drive, in the rain, reading it.',
    stages: [3, 6], weight: 10, when: { minDay: 40, upgrade: 'cardgarage' }, impact: { sanity: -2 },
    fix: { label: 'Renew it, using the form you made', cost: 5, hours: 8, effects: { rep: 1 }, text: 'Renewed. Section four asked for a line manager. You signed as the line manager and had a word with yourself.' },
    bodge: { label: 'Wedge the door with a brick', effects: { chaos: 5, door: true }, text: 'The brick has access to everything. The brick has never needed a photograph.' },
    ignore: { label: 'Go in through the house', outcomes: [
      { p: 0.55, good: true, effects: { sanity: 1 }, text: 'The other door still likes you. You have decided that this is redundancy.' },
      { p: 0.45, effects: { sanity: -3, approval: -3 }, text: 'You needed the bins out. You went round by the road, twice, in slippers, carrying a card that said "Head of Garage".' }] } },
  { id: 'ac-drip', title: 'The Air Conditioner Is Raining',
    desc: 'It takes water out of the air and is meant to put it outside. It has found a shorter way, and there is a computer under it.',
    stages: [4, 6], weight: 12, when: { minDay: 40, upgrade: 'splitac' }, target: { hw: 'rack' }, impact: { sanity: -1 },
    fix: { label: 'Clear the drain and level the unit', cost: 14, hours: 9, effects: { rep: 1 }, text: 'It was half a degree out of level. The fitter had drawn a smiley face on the spirit level.' },
    bodge: { label: 'Hang a mug under it', effects: { chaos: 4 }, text: 'You now empty a mug. It has gone on the rota. The rota is you.' },
    ignore: { label: 'It is only water', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 1 }, text: 'It stopped when the weather changed. Nothing was learned.' },
      { p: 0.6, effects: { wearTarget: 0.25, sanity: -2 }, text: '{target} has had a drink. It is still going, in the way that people are.' }] } },
  { id: 'sauna', title: 'The Landing Is a Sauna',
    desc: 'It is the hottest week of the year, and the garage is sending the house everything it has. Somebody has put a towel on the banister and is sitting there in silence.',
    stages: [5, 6], weight: 45, when: { minDay: 30, upgrade: 'heatpump', weather: 'heatwave' }, impact: { approval: -3 },
    fix: { label: 'Turn it round, so that it goes outside', cost: 6, hours: 3, effects: { climate: 'out', approval: 1 }, text: 'The heat is going onto the drive. A cat you do not know has moved in under the vent.' },
    bodge: { label: 'Open every window and prop a fan on the stairs', effects: { chaos: 4, approval: -1 }, text: 'There is a breeze. It is the same air, travelling.' },
    ignore: { label: 'Sell it as a wellness feature', outcomes: [
      { p: 0.35, good: true, effects: { approval: 3 }, text: 'They have started pouring water on the vent, and inviting friends.' },
      { p: 0.65, effects: { approval: -7, sanity: -2 }, text: 'Somebody asked how you turn it off, very quietly, with their eyes shut.' }] } },
  { id: 'ladder', title: 'Something Is Asleep on the Cable Ladder',
    desc: 'It is warm up there, it is out of reach, and it has a view of everything you do. It has pulled out {target} to make room for its back legs.',
    stages: [4, 6], weight: 12, when: { notFlag: 'cat-bed', minDay: 40, upgrade: 'row1' }, target: { service: 'any' }, impact: { target: true },
    fix: { label: 'Fetch the steps, and some ham', cost: 7, hours: 5, effects: { rep: 1, sanity: 1 }, text: 'It came down for the ham. You plugged everything back in, by colour, from memory, which was wrong once.' },
    bodge: { label: 'Run a new cable round it', effects: { chaos: 5 }, text: 'The new cable goes round the cat. The cat has moved. The cable still goes round where the cat was.' },
    ignore: { label: 'Do not wake it', outcomes: [
      { p: 0.45, good: true, effects: { sanity: 2 }, text: 'It got up, stretched, and trod the plug back in on its way down.' },
      { p: 0.55, effects: { downTarget: 40, rep: -4 }, text: 'It slept for two days. You told the customers it was "maintenance".' }] } },
  { id: 'wrong-scene', title: 'The House Said Goodnight at Noon',
    desc: 'Every blind came down, every light went off and the front door locked itself, with everybody in, in the middle of lunch. The log says "user request". Nobody is owning up.',
    stages: [2, 6], weight: 11, when: { minDay: 25, minSmart: 8 }, impact: { approval: -2 },
    fix: { label: 'Find which button did it, and give it a label', cost: 4, hours: 5, effects: { rep: 1, sanity: 1 }, text: 'It was the button nobody remembers. It says GOODNIGHT on it now. Somebody has already pressed it to check.' },
    bodge: { label: 'Turn off the scene, and the automations, and the button', effects: { chaos: 5 }, text: 'It cannot happen again. Nor can anything else that button did, and you are about to find out what those were.' },
    ignore: { label: 'Finish lunch by torchlight', outcomes: [
      { p: 0.5, good: true, effects: { approval: 3 }, text: 'It was rather nice. Somebody lit a candle. They have asked for it on Sundays.' },
      { p: 0.5, effects: { approval: -4, sanity: -2 }, text: 'It did it again at breakfast. Pat ate a tea light.' }] } },
  { id: 'cat-keyboard', title: 'The Cat Has Pushed to Production',
    desc: 'The cat slept on the laptop. In that time it wrote ";;;;;;;;;;ppppp", saved it, committed it and deployed it to {target}. The commit message is better than yours.',
    stages: [1, 6], weight: 7, target: { service: 'any' }, when: { notFlag: 'cat-bed', minDay: 18 }, impact: { target: true },
    fix: { label: 'Revert it, and shut the laptop', cost: 8, hours: 7, effects: { rep: 1 }, text: 'Reverted. The cat watched you do it, and has raised an objection.' },
    bodge: { label: 'Comment out the line it did not like', effects: { chaos: 5 }, text: 'It works. The cat may have been right about that line.' },
    ignore: { label: 'Trust the cat', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 2, rep: 1 }, text: 'It is faster now. You have added the cat as a reviewer.' },
      { p: 0.6, effects: { downTarget: 50, rep: -4 }, text: 'The cat has gone to sleep. The cat is not on call.' }] } },

  // ---- The Spaghettron 3000. The printer starts these itself: see engine/printer.js ----
  { id: 'printer-nest', title: 'It Has Printed a Nest',
    desc: 'The print let go of the bed, and the printer carried on for hours without it. There is now a large ball of string with a nozzle in the middle. It looks comfortable.',
    stages: [2, 6], weight: 0, when: { upgrade: 'printer' }, impact: { sanity: -1 },
    fix: { label: 'Take the head apart and clean it', cost: 6, hours: 5, effects: { sanity: 1, printer: { cal: 0.1, scrap: 40 } }, text: 'It came off in one piece, like a wig. You have kept the wig.' },
    bodge: { label: 'Pull', effects: { chaos: 4, printer: { cal: -0.25, wear: 0.15, scrap: 40 } }, text: 'It came off. Some of the printer came off with it, but nothing that had a name.' },
    ignore: { label: 'See if a bird comes', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 2, printer: { scrap: 40 } }, text: 'It cooled, shrank and fell off by itself. No bird came, but one looked.' },
      { p: 0.6, effects: { printer: { wear: 0.35, cal: -0.2 } }, text: 'It has set. The nozzle is now a fossil, and you are the first person to have found one alive.' }] } },
  { id: 'printer-smoke', title: 'A Smell of Hot Plastic',
    desc: 'You left the printer alone, and it got hotter than it was asked to. Nothing is on fire. Something has been thinking about it.',
    stages: [2, 6], weight: 0, when: { upgrade: 'printer' }, impact: { approval: -5, sanity: -2 },
    fix: { label: 'Unplug it, open the door, and replace the heater', cost: 22, hours: 8, effects: { approval: 4, printer: { wear: -1 } }, text: 'New heater, new wires, new respect. The garage smells of lemon and regret.' },
    bodge: { label: 'Turn it down a bit, and point a fan at it', effects: { chaos: 8, printer: { cal: -0.2 } }, text: 'The fan is also the thing that is cooling the server. They have agreed to share.' },
    ignore: { label: 'Say it is toast', outcomes: [
      { p: 0.2, good: true, effects: {}, text: 'They believed you. Somebody asked for toast. You have had to make toast.' },
      { p: 0.8, effects: { approval: -10, sanity: -4, printer: { wear: 0.5 } }, text: 'There is a brown patch on the ceiling, the shape of a printer. The household has seen it, and has gone quiet.' }] } },
  { id: 'printer-soft', title: 'A Printed Part Has Let Go',
    desc: '{target}: no longer {target}. It did its best, in the heat, with the layers it was given.',
    stages: [2, 6], weight: 0, when: { upgrade: 'printer' }, impact: { sanity: -1 },
    fix: { label: 'Fit a proper one, from a shop', cost: 18, hours: 3, effects: { partBack: true }, text: 'It is moulded, and smooth, and fits first time. You feel nothing.' },
    bodge: { label: 'Glue it, tape it, and turn it round', effects: { chaos: 5 }, text: 'It is holding, in the sense that it is still in the garage.' },
    ignore: { label: 'It was only plastic', outcomes: [
      { p: 0.6, good: true, effects: { sanity: 1 }, text: 'Nobody has missed it. You could print another. You know you are going to print another.' },
      { p: 0.4, effects: { chaos: 4, sanity: -2 }, text: 'A piece of it went into a fan. The fan has opinions, and is sharing them with the other fans.' }] } },

  // ---- The Volt Face XL. The first four start themselves: see engine/car.js ----
  { id: 'car-flat', title: 'The Car Is Flat, and It Is Time to Go',
    desc: 'The car says {target}. It says it in orange. Somebody is standing next to it with a school bag, and somebody else is standing next to the rack, which has had a lovely night.',
    stages: [5, 6], weight: 0, when: { upgrade: 'voltface' }, impact: { approval: -5, sanity: -1 },
    fix: { label: 'Pay for a rapid charge, and drive it there yourself', cost: 5, hours: 2, effects: { car: { kwh: 45 }, approval: 3 }, text: 'You queued behind a van, next to a drive-through, and had a burger for breakfast. It is not flat any more.' },
    bodge: { label: 'Run a lead out of the kitchen window', effects: { chaos: 4, car: { kwh: 8 } }, text: 'It has gained eight miles, and the kettle has gone off. The window will not shut.' },
    ignore: { label: 'Point out that the rack is fine', outcomes: [
      { p: 0.1, good: true, effects: { sanity: 1 }, text: 'It snowed. The school was shut. You have never been so lucky, and must never mention it.' },
      { p: 0.9, effects: { approval: -10, mood: { robin: -12, kit: -6 } }, text: 'You said it out loud. "The rack is fine." It is being quoted back to you, in different voices.' }] } },
  { id: 'car-update', title: 'The Car Is Updating Itself',
    desc: 'It is an hour before somebody needs it. It has chosen now. There is a bar, and the bar has not moved. The doors have locked, "for your safety".',
    stages: [5, 6], weight: 0, when: { upgrade: 'voltface' }, impact: { approval: -2, sanity: -2 },
    fix: { label: 'Hold both window buttons and the brake, and count to forty', cost: 1, hours: 1, effects: { car: { update: 0 }, sanity: 1 }, text: 'It has gone back to the version it had. It has forgotten your seat, and calls you "Driver 1".' },
    bodge: { label: 'Pull the fuse', effects: { chaos: 6, car: { update: 0 } }, text: 'It is awake. The indicators now do the wipers. Everybody has been told.' },
    ignore: { label: 'Let it finish', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 1 }, text: 'Release notes: "Improved cupholder lighting". It was true. They are improved.' },
      { p: 0.6, effects: { approval: -4, car: { update: 6 } }, text: 'It finished, restarted, and found another one.' }] } },
  { id: 'car-gone', title: 'Your Backup Has Driven Away',
    desc: 'The mains is off, the car was running the house, and the car has gone to the end of the road and turned left. There was a clunk. Then there was nothing.',
    stages: [5, 6], weight: 0, when: { upgrade: 'voltface' }, impact: { approval: -3, sanity: -2 },
    fix: { label: 'Ring them, and ask very nicely', cost: 2, hours: 2, effects: { approval: 2, sanity: 1 }, text: 'They have agreed that next time they will ask. They have asked you to agree to something as well. You were not listening, and said yes.' },
    bodge: { label: 'Hide the key in the freezer, for next time', effects: { chaos: 4, approval: -2 }, text: 'It is under the peas. Nobody will ever find it, and nor will you.' },
    ignore: { label: 'Sit in the dark', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 3 }, text: 'It was quiet. You could hear the actual garden. You have written down the noise it makes.' },
      { p: 0.6, effects: { approval: -5, sanity: -3 }, text: 'They came back with chips, and none for you, because you "sounded busy".' }] } },
  { id: 'car-loop', title: 'Two Rules Are Having an Argument in the Car',
    desc: 'One of your automations is filling the car, and another is emptying it, at the same time, at full power. The charger is clicking like a cricket. The electricity has been in and out of it nine times and is getting smaller.',
    stages: [5, 6], weight: 0, when: { upgrade: 'voltface' }, impact: { sanity: -2 },
    fix: { label: 'Decide which of them wins', cost: 1, hours: 2, effects: { car: { first: 'charge' }, sanity: 1 }, text: 'Charging wins. You have written it on a card, and put the card by the charger. The rules have agreed to disagree, one at a time.' },
    bodge: { label: 'Add a third rule, to keep the peace', effects: { chaos: 9, car: { first: 'give' } }, text: 'The third rule says the house wins. It has a name, a schedule and an exception for bank holidays. Nobody knows what it does on bank holidays.' },
    ignore: { label: 'They will work it out', outcomes: [
      { p: 0.15, good: true, effects: { sanity: 2 }, text: 'The hub restarted overnight, and one of them forgot what it was angry about.' },
      { p: 0.85, effects: { car: { kwh: -15 }, chaos: 3 }, text: 'They did not. The car is warm, the bill is long, and the charger has worn a small groove in the wall.' }] } },
  { id: 'car-seats', title: 'The Heated Seats Are a Subscription',
    desc: 'The seats have heaters in them. You have seen the wires. The screen would like £9 a month to let them be warm, or £14 for "both cheeks".',
    stages: [5, 6], weight: 8, when: { upgrade: 'voltface' }, impact: { approval: -2 },
    fix: { label: 'Pay for a year', cost: 18, hours: 1, effects: { approval: 4 }, text: 'Everybody is warm. The seats have thanked you by name, out loud, in front of the neighbours.' },
    bodge: { label: 'Wire them to the cigarette lighter', effects: { chaos: 5, approval: 2, car: { kwh: -3 } }, text: 'They are on. They cannot be off. It is a very warm car.' },
    ignore: { label: 'Buy a blanket', outcomes: [
      { p: 0.5, good: true, effects: { approval: 1, sanity: 1 }, text: 'It is a nice blanket. The car has offered to connect to it.' },
      { p: 0.5, effects: { approval: -4 }, text: 'Pat has sat on a cold seat, and has said so, at length, to somebody at the bus stop.' }] } },
  { id: 'car-name', title: 'Something Called "definitely-not-a-car" Has Joined the Network',
    desc: 'It is on the Wi-Fi. It is on the drive. It has asked for a fixed address, opened four hundred connections, and told your name server that it is a printer.',
    stages: [5, 6], weight: 8, when: { upgrade: 'voltface' }, impact: { sanity: -2 },
    fix: { label: 'Give it a network of its own, with nothing on it', cost: 2, hours: 3, effects: { rep: 6, sanity: 1 }, text: 'It is alone in there. It has renamed itself "definitely-not-lonely".' },
    bodge: { label: 'Block it, and see what stops', effects: { chaos: 6, approval: -1 }, text: 'The boot will not open. Nobody can say why those two things are related. The dog\'s lead is in the boot. You do not have a dog.' },
    ignore: { label: 'It says it is not a car', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 1 }, text: 'It has settled in. It is third on the leaderboard for name lookups, behind the telly, and it says good morning.' },
      { p: 0.5, effects: { rep: -5, sanity: -2 }, text: 'It has been telling a server in another country how often you brake. The server has replied "often".' }] } },

  // ---- On the air, and through it ----
  { id: 'fourg-tree', title: 'The Phone Mast Has Been Upgraded',
    desc: 'The mast on the hill has been replaced with one disguised as a pine tree. It is a very good disguise. Your {target} cannot find it either.',
    stages: [2, 6], weight: 5, target: { hw: 'lte' }, impact: { routes: ['phone-mast'] },
    fix: { label: 'Turn the aerials round until the bars come back', cost: 3, hours: 3, effects: { sanity: 1 }, text: 'Four bars, if nobody touches it. You have drawn round it in pencil.' },
    bodge: { label: 'Wrap it in tinfoil', effects: { chaos: 4 }, text: 'It has gone up a bar. You do not know why. Nobody knows why. There is now tinfoil.' },
    ignore: { label: 'It is only the backup', outcomes: [
      { p: 0.6, good: true, effects: {}, text: 'Somebody at Hello Mobile switched the tree on.' },
      { p: 0.4, effects: { routeOut: { route: 'phone-mast', hours: 120 }, sanity: -1 }, text: 'A real pine tree has complained. The work has been paused for five days.' }] } },
  { id: 'dish-nudged', title: 'The Dish Is Looking at Next Door\'s Tree',
    desc: 'A squirrel has used the {target} as a step. It is now pointed, with great confidence, at a sycamore. The sycamore is not a broadband provider.',
    stages: [3, 6], weight: 6, target: { hw: 'dish' }, impact: { routes: ['low-orbit'] },
    fix: { label: 'Up the ladder, with a spirit level', cost: 5, hours: 4, effects: { sanity: 1 }, text: 'It has found the satellites again, and you have found a tennis ball in the gutter.' },
    bodge: { label: 'Prod it with a broom', effects: { chaos: 4 }, text: 'You prodded it. It turned a full circle, thought about it, and found space.' },
    ignore: { label: 'Trees fall down eventually', outcomes: [
      { p: 0.4, good: true, effects: { sanity: 1 }, text: 'It noticed by itself and turned back. It has a motor. You have been up a ladder for nothing, twice before.' },
      { p: 0.6, effects: { routeOut: { route: 'low-orbit', hours: 72 } }, text: 'It locked on to the sycamore. It has been trying to log in for three days.' }] } },
  { id: 'radio-hash', title: 'Something Is Shouting Over the Aeroplanes',
    desc: 'The map has gone blank. Every radio in the garage hears the same thing, which is a loud, flat, electrical buzz. It is coming from inside the house.',
    stages: [3, 6], weight: 8, target: { hw: 'sdr' }, impact: { radio: true, sanity: -1 },
    fix: { label: 'Turn off everything, one thing at a time', cost: 4, hours: 4, effects: { sanity: 1, chaos: -1 }, text: 'It was the charger for the electric toothbrush. It is always a charger. The sky is back.' },
    bodge: { label: 'Clip a lump of metal on every wire you can see', effects: { chaos: 4 }, text: 'Eleven ferrites. The buzz has gone. You will never know which one did it, so they must all stay for ever.' },
    ignore: { label: 'Listen to the buzz for a bit', outcomes: [
      { p: 0.45, good: true, effects: {}, text: 'It stopped at bedtime. Somebody brushed their teeth.' },
      { p: 0.55, effects: { sanity: -3 }, text: 'You have started to hear a tune in it.' }] } },
  { id: 'heard-that', title: 'You Have Heard Something You Should Not Have',
    desc: 'Next door\'s baby monitor is on the same channel as their doorbell. The baby is sixteen, and away at college. They are using the monitor to talk about your garage, and there is a petition.',
    stages: [3, 6], weight: 12, when: { radio: 'house' }, impact: { sanity: -1 },
    fix: { label: 'Go round, and tell them it can be heard', cost: 3, hours: 2, effects: { rep: 4, approval: 3 }, text: 'A long silence, then a cup of tea. The petition had four signatures. One was the dog. They have torn it up.' },
    bodge: { label: 'Say nothing, and answer their complaints before they make them', effects: { chaos: 5, approval: 2 }, text: 'You turned the fans down as they discussed the fans. They think you are very considerate, or a witch.' },
    ignore: { label: 'You heard nothing', outcomes: [
      { p: 0.45, good: true, effects: { sanity: 1 }, text: 'They got on to the subject of the people at number 9. You are, comparatively, a delight.' },
      { p: 0.55, effects: { approval: -5, rep: -3 }, text: 'The petition arrived. You were not able to look surprised.' }] } },
  { id: 'numbers', title: 'A Voice Is Reading Out Numbers',
    desc: 'At ten past seven every evening, on a channel that should be empty, somebody reads out numbers. Slowly. In pairs. There is applause. You have not slept.',
    stages: [3, 6], weight: 6, when: { radioWorks: true }, impact: { sanity: -2 },
    fix: { label: 'Write it all down, and find the pattern', cost: 4, hours: 6, effects: { sanity: 4, rep: 3 }, text: 'Two fat ladies, eighty-eight. It is the bingo at the village hall. You have won a ham.' },
    bodge: { label: 'Read some numbers back', effects: { chaos: 5 }, text: 'There was a gasp, and then somebody shouted "House". You have caused an incident at an incident.' },
    ignore: { label: 'Some doors are best left shut', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 1 }, text: 'It stopped at nine. They went home, whoever they are.' },
      { p: 0.5, effects: { sanity: -4 }, text: 'It said "legs eleven". You have looked at your legs.' }] } },
  { id: 'poe-down', title: 'Everything on the Ceiling Has Gone Dark',
    desc: 'The access points, the cameras and the last of the goodwill all ran from the {target}. It has stopped sending electricity, though it is still sending apologies. Nobody upstairs can load anything.',
    stages: [3, 6], weight: 10, target: { hw: 'poe' }, when: { poeLoads: 2 }, impact: { poe: true, approval: -2 },
    fix: { label: 'Fit a new power supply inside it', cost: 14, hours: 5, effects: { approval: 1 }, text: 'One blue ring, then another, then a cheer from the bath.' },
    bodge: { label: 'Turn it off for ten seconds, and on', effects: { chaos: 6 }, text: 'It is back. You have written "DO NOT TOUCH" on it, and touched it, to stick the label on.' },
    ignore: { label: 'They have legs', outcomes: [
      { p: 0.35, good: true, effects: { approval: -2 }, text: 'It cooled down and carried on. A teenager was seen, briefly, in the kitchen.' },
      { p: 0.65, effects: { approval: -8, sanity: -2 }, text: 'By the second evening they were all standing under the router, like cows at a gate.' }] } },
  { id: 'fibre-crossed', title: 'Transmit Is Plugged Into Transmit',
    desc: 'Somebody tidied behind the {target}. Every light is off. Both ends are talking and neither is listening, which you recognise.',
    stages: [4, 6], weight: 7, target: { hw: 'tengig' }, when: { fibres: 2 }, impact: { sanity: -1 },
    fix: { label: 'Swap the two fibres over, and clean the ends', cost: 4, hours: 2, effects: { sanity: 1 }, text: 'Swapped. Every light came on at once. It took four seconds, after two hours.' },
    bodge: { label: 'Swap both ends', effects: { chaos: 4 }, text: 'You swapped both ends, which is the same as swapping neither. Then you swapped one, and told nobody.' },
    ignore: { label: 'Copper was fine', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'You nudged it with your knee, looking for something else. It works.' },
      { p: 0.6, effects: { sanity: -2, chaos: 3 }, text: 'You looked into the end, to see whether it was on. The box had said not to. It was not on.' }] } },

  // ---- What time it is ----
  { id: 'clock-skew', title: 'Two Servers Disagree About When It Is',
    desc: 'According to the logs, {target} crashed four minutes before it was started. One of them is wrong. Both of them are certain. The certificates have begun to take sides.',
    stages: [3, 6], weight: 9, target: { service: 'any' }, when: { goodTime: false }, impact: { degradeTarget: true, sanity: -1 },
    fix: { label: 'Step the clocks, and find out who started it', cost: 6, hours: 5, effects: { rep: 1, sanity: 1 }, text: 'They agree. It cost everybody four minutes, and nobody has noticed them missing. A time server of your own would stop it happening again.' },
    bodge: { label: 'Set them all by the clock on the oven', effects: { chaos: 6 }, text: 'They all agree now. They all agree that it is twelve minutes past last Tuesday, and flashing.' },
    ignore: { label: 'Time is a social construct', outcomes: [
      { p: 0.35, good: true, effects: { sanity: 1 }, text: 'They drifted back together on their own. It was rather sweet.' },
      { p: 0.65, effects: { downTarget: 20, rep: -4 }, text: 'A login that lasts five minutes expired six minutes before it began. {target} would not let anybody in, including {target}.' }] } },
  { id: 'gps-pigeon', title: 'There Is a Pigeon Sitting on the Time',
    desc: 'The {target} has been chosen. It is white, it is warm, and it is the highest thing on the drive. The satellites can no longer be heard over the pigeon.',
    stages: [4, 6], weight: 9, target: { hw: 'gps' }, impact: { gps: true },
    fix: { label: 'Fit a small, tasteful spike', cost: 5, hours: 3, effects: { sanity: 1 }, text: 'The pigeon has moved to the gutter, where it can still see you. The sky is back.' },
    bodge: { label: 'Tie a compact disc to it', effects: { chaos: 4 }, text: 'It spins, it flashes, and the pigeon has brought a friend to see it. They are both slightly to one side, which is enough.' },
    ignore: { label: 'It will get bored', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 1 }, text: 'It got bored. It has left something on the dome, but nothing that a satellite would mind.' },
      { p: 0.5, effects: { sanity: -2, dirtTarget: 0.5 }, text: 'It did not get bored. It got a nest, and then, one supposes, a mortgage.' }] } },
  { id: 'gps-jammer', title: 'A Van Outside Is Jamming the Sky',
    desc: 'Somebody has parked opposite with a small box plugged into the cigarette lighter, so that their boss cannot see where they are. Now nobody can see where anybody is, including your {target}.',
    stages: [4, 6], weight: 6, target: { hw: 'gps' }, impact: { gps: true, sanity: -1 },
    fix: { label: 'Take them a cup of tea, and explain space', cost: 3, hours: 2, effects: { rep: 3 }, text: 'They had no idea it did that. They have unplugged it. Their boss now knows they are having a cup of tea.' },
    bodge: { label: 'Put a saucepan round the bottom of the antenna', effects: { chaos: 5, approval: -2 }, text: 'It works. It is a proper technique with a proper name. It was also the good saucepan.' },
    ignore: { label: 'Vans leave', outcomes: [
      { p: 0.6, good: true, effects: {}, text: 'The van left. Space resumed.' },
      { p: 0.4, effects: { sanity: -2, rep: -2 }, text: 'The van was there for two days. It belongs to a man called Clive, who is "between routes".' }] } },
  { id: 'leap-second', title: 'There Is Going to Be an Extra Second',
    desc: 'The people who look after the Earth have measured it, and it is running late. Tonight has sixty-one seconds in one of its minutes. {target} has never seen a sixty-first second, and is not taking it well.',
    stages: [4, 6], weight: 3, target: { service: 'any' }, when: { goodTime: true }, impact: { degradeTarget: true },
    fix: { label: 'Smear it over the whole day, so nobody notices', cost: 4, hours: 6, effects: { rep: 5, sanity: 1 }, text: 'Every second today was very slightly too long. Nobody noticed. It has happened to all of us on a Wednesday.' },
    bodge: { label: 'Turn everything off for a second', effects: { chaos: 6 }, text: 'It took eleven minutes to turn everything off for a second.' },
    ignore: { label: 'What could go wrong in a second?', outcomes: [
      { p: 0.5, good: true, effects: { sanity: 2 }, text: 'Nothing. You stayed up to watch it. It was 23:59:60 for a whole second, and you were there.' },
      { p: 0.5, effects: { downTarget: 16, rep: -4 }, text: '{target} spent the sixty-first second dividing by it.' }] } },

  // ---- New Game+ ----
  { id: 'inheritance', title: 'The Last Person Left a Script Running',
    desc: 'Something you inherited runs every night at 2am. It touches {target}. It is called "dave.sh". There is no Dave.',
    stages: [1, 6], weight: 24, target: { service: 'any' }, when: { flag: 'inherited' }, clears: 'inherited', impact: { target: true, sanity: -1 },
    fix: { label: 'Read all of it before touching any of it', cost: 14, hours: 20, effects: { rep: 2, chaos: -2 }, text: 'It was paying for the domain name. It was the only thing paying for the domain name. You were Dave.' },
    bodge: { label: 'Rename it "dave.sh.old" and see who screams', effects: { chaos: 8, set: 'inherited' }, text: 'Nobody has screamed yet. Something has gone quiet, though, and you cannot tell what.' },
    ignore: { label: 'Dave knew what Dave was doing', outcomes: [
      { p: 0.3, good: true, effects: { sanity: 1 }, text: 'Dave did know. It all came back. You have left him a biscuit.' },
      { p: 0.7, effects: { downTarget: 70, rep: -6, sanity: -3 }, text: 'Dave did not know. Dave was hoping. You recognise the comments.' }] } },
  // ---- The street ----
  { id: 'ring-digger', title: 'There Is a Digger in Your Fibre',
    desc: 'It is parked by {target}, with its bucket down and its driver looking into the hole. The fibre is in two pieces. If the ring was closed, light is now going the other way round, and only you know. If not, everybody past here knows.',
    stages: [6, 6], weight: 34, when: { minRing: 3 }, start: { ringCut: 400 }, impact: { sanity: -1 },
    fix: { label: 'Get down in the hole and splice it', cost: 12, hours: 9, effects: { ringMend: true, rep: 6 }, text: 'Spliced. The driver held the torch. He has two of these a week, and you are the first who came out.' },
    bodge: { label: 'Join it with tape and hold it up to the light', effects: { ringMend: true, chaos: 8, set: 'taped-splice' }, text: 'It works. It is wrapped in a sandwich bag. The bag is doing most of it.' },
    ignore: { label: 'Leave it with the council', outcomes: [
      { p: 0.35, good: true, effects: { ringMend: true }, text: 'The council mended it. They have sent a form for you to say how it went.' },
      { p: 0.65, effects: { ringMend: true, homesLeave: 1, rep: -14 }, text: 'It was mended in the end, by which time one home had gone back to Adequate Telecom, and told everybody why.' }] } },
  { id: 'taped-splice', title: 'The Sandwich Bag Has Filled Up',
    desc: 'It rained. The join by {target} is now a small aquarium, and light does not care for swimming.',
    stages: [6, 6], weight: 26, when: { flag: 'taped-splice', minRing: 3 }, clears: 'taped-splice', start: { ringCut: 400 }, impact: { sanity: -1 },
    fix: { label: 'Do it properly this time', cost: 14, hours: 11, effects: { ringMend: true, rep: 4, chaos: -2 }, text: 'A real joint, in a real box, on a real hook. You have kept the bag.' },
    bodge: { label: 'A bigger sandwich bag', effects: { ringMend: true, chaos: 9, set: 'taped-splice' }, text: 'This one has a zip.' },
    ignore: { label: 'It will evaporate', outcomes: [
      { p: 0.3, good: true, effects: { ringMend: true }, text: 'It was a hot week. It evaporated. You must never tell anybody that this worked.' },
      { p: 0.7, effects: { ringMend: true, homesLeave: 2, rep: -16 }, text: 'It did not evaporate. There was a newt. The newt is protected, so the mending took nine days.' }] } },
  { id: 'cabinet-damp', title: 'The Cabinet Is Damp Inside',
    desc: 'There is a puddle in the bottom of {target}, and a snail on the way up. Half the lights are blinking in a way that is not in the manual.',
    stages: [6, 6], weight: 15, target: { hw: 'cabinet' }, start: { wearTarget: 0.12 }, impact: { sanity: -1, approval: -1 },
    fix: { label: 'Dry it out and seal the floor', cost: 9, hours: 8, effects: { repair: 'fix' }, text: 'Dry. The snail has been moved to the hedge, facing away.' },
    bodge: { label: 'Fill it with cat litter', effects: { chaos: 6, wearTarget: 0.05 }, text: 'It soaks up the damp beautifully. A cat has now also been in touch.' },
    ignore: { label: 'It is an outdoor cabinet', outcomes: [
      { p: 0.4, good: true, effects: {}, text: 'There was a dry week. The snail left of its own accord.' },
      { p: 0.6, effects: { wearTarget: 0.35, rep: -8 }, text: 'Something went pop. The snail is fine. The snail has always been fine.' }] } },
  { id: 'swan', title: 'A Swan Will Not Let Anybody Near the Cabinet',
    desc: 'It walked up from the pond, looked at {target}, and decided. It is not doing any harm. It is simply not discussing it.',
    stages: [6, 6], weight: 13, target: { hw: 'cabinet' }, impact: { approval: -2 },
    fix: { label: 'Ring the person who knows about swans', cost: 5, hours: 6, effects: { rep: 4, approval: 2 }, text: 'She put it under one arm and walked off with it. Nobody spoke. You have never felt so safe.' },
    bodge: { label: 'Move the signs round so that people go the other way', effects: { chaos: 6 }, text: 'The whole street now walks through your hedge. The swan has a path to itself.' },
    ignore: { label: 'It is only a bird', outcomes: [
      { p: 0.45, good: true, effects: { sanity: 1 }, text: 'It got bored, and went to stand in the road, where it is somebody else\'s incident.' },
      { p: 0.55, effects: { sanity: -4, rep: -6 }, text: 'It can break a man\'s arm. Everybody told you this, one after the other, while you were up the lamppost.' }] } },
  { id: 'route-leak', title: 'You Are Advertising Somebody Else\'s Internet',
    desc: 'A typing mistake has told the world that the quickest way to a bank in Belgium is through your garage. The world believed it. So did the bank.',
    stages: [6, 6], weight: 14, when: { upgrade: 'bgp' }, impact: { sanity: -3 },
    fix: { label: 'Take it back, and ring everybody to say sorry', cost: 10, hours: 5, effects: { rep: 8, chaos: -1 }, text: 'You rang Belgium. They were charming about it. They had thought it was a much larger company.' },
    bodge: { label: 'Just let the Belgian traffic through', effects: { chaos: 9, money: 40 }, text: 'You are now quite an important part of Belgium.' },
    ignore: { label: 'The internet heals itself', outcomes: [
      { p: 0.35, good: true, effects: {}, text: 'It did. Forty strangers fixed it round you, politely, like a stream going round a cow.' },
      { p: 0.65, effects: { rep: -24, routeOut: { route: 'exchange-a', hours: 20 } }, text: 'North Star Transit has switched you off until you have had "a think".' }] } },
  { id: 'bread-bin', title: 'A Customer Says Your Internet Is Slow',
    desc: 'It is not slow. They keep the box in a bread bin, because of the lights. The bread bin is made of steel.',
    stages: [6, 6], weight: 16, when: { minHomes: 6 }, impact: { sanity: -1 },
    fix: { label: 'Go round, and be nice about the bread bin', cost: 4, hours: 4, effects: { rep: 10 }, text: 'You moved it eleven inches. They think you are a wizard. You were given a loaf.' },
    bodge: { label: 'Post them a longer cable', effects: { chaos: 5 }, text: 'The bread bin is now in the garden, and so is the internet.' },
    ignore: { label: 'Send them the frequently asked questions', outcomes: [
      { p: 0.3, good: true, effects: { rep: 2 }, text: 'They read all of it. They have found two spelling mistakes, and the problem.' },
      { p: 0.7, effects: { homesLeave: 1, rep: -10 }, text: 'They have left, for a company with a nicer box.' }] } },
];
