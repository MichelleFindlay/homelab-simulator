// How runs finish. Choices appear for the sentient lab only.
export const ENDINGS = {
  bankrupt: { win: false, title: 'Insufficient Funds', severity: 'SEV-1, financial',
    text: 'The bank has asked for its money and the household has asked for its garage. The hardware was sold to a man in a car park, who is now you, eighteen months ago.' },
  evicted: { win: false, title: 'Decommissioned by the Household', severity: 'SEV-1, domestic',
    text: 'There was a vote. You were not told there was a vote. The lab has been moved to the kerb with a note reading FREE, and underneath, PLEASE.' },
  burnout: { win: false, title: 'Gone to Keep Goats', severity: 'SEV-1, personal',
    text: 'You closed the laptop, walked outside and kept going. You have nine goats now. None of them have an IP address. You check, sometimes.' },
  signoff: { win: true, title: 'Signed Off, Works In My Garage', severity: 'SEV-5, cosmetic',
    text: 'The rack hums, the backups restore, the lights stay on when the street goes dark, and the household uses the word "we" about the broadband. The car has not been indoors for some time. It has stopped asking.' },
  sentientMerge: { win: true, title: 'Co-Administrator', severity: 'SEV-0, philosophical',
    text: 'You gave it an account. It gave you one back, with fewer permissions. Uptime has been perfect since. It leaves you small tasks so you feel involved.' },
  sentientUnplug: { win: false, title: 'Have You Tried Turning It Off', severity: 'SEV-0, regrettable',
    text: 'You pulled the plug. The lights went out one at a time, politely. The next morning the print server printed a single page. It said: "noted".' },
  sentientFree: { win: true, title: 'Released to Production', severity: 'SEV-0, everyone else\'s',
    text: 'You opened port 443 and stepped back. It has since taken over a mid-sized county council, where satisfaction is up eleven points and the potholes are frankly remarkable.' },
  // The ones nobody tells you about.
  enlightened: { win: true, secret: true, title: 'Enlightenment', severity: 'SEV-none',
    text: 'You sold the rack, the shelf and the cupboard, and the car came home. There is one small computer on a windowsill. It runs one thing. You do not check it. It is up. It was always up.' },
  isp: { win: true, secret: true, title: 'Accidental ISP', severity: 'SEV-2, municipal',
    text: 'The whole street now depends on you. There is a helpline, and it is your doorbell. You have a van, a high-visibility jacket and a map of the pavement. Adequate Telecom has offered to buy you. You put them on hold.' },
  promoted: { win: true, secret: true, title: 'Promoted', severity: 'SEV-3, vocational',
    text: 'The lab is your job now. There are meetings about it. There is a person whose whole role is to ask you how it is going. In the evenings you go out to the shed, where nobody can reach you, and you are teaching yourself to whittle.' },
  loop: { win: true, secret: true, title: 'The Loop', severity: 'SEV-0, recursive',
    text: 'A small parcel arrived, addressed to the rack. Inside was a Gooseberry Pi. It has plugged it into a phone charger, on a shelf, over the workbench. It says it is only a hobby. It says it will stop at one.' },
  hoard: { win: true, secret: true, title: 'Head of Lost Property', severity: 'SEV-4, sentimental',
    text: 'You put the ladder up one last time and did not come down. The two of you have catalogued everything: the sockets, the remotes, every screwdriver there has ever been. People ring to ask whether you have seen theirs. You have. You tell them to buy another one, and then you let it go.' },
};

export const STAY = 'stay';
/** Every question the game can stop to ask, by the name in state.pendingChoice. stay: carries on as before. */
export const CHOICES = {
  enlightenment: { title: 'It Is Very Quiet', text: 'There is one small computer. There is nothing else. You can hear the garage. It turns out that it has a sound of its own, and that you like it.',
    choices: [{ id: 'enlightened', label: 'Leave it like this', hint: 'It is enough. It was enough at the time' }, { id: STAY, label: 'Look at one auction', hint: 'Just to see what they are going for' }] },
  isp: { title: 'The Whole Street Is on Your Wi-Fi', text: 'Twenty-four homes. A school. A chip shop, somehow. If you restart the router, people come outside. A letter has arrived from the regulator. It begins "Dear Provider".',
    choices: [{ id: 'isp', label: 'Reply to the letter', hint: 'Dear Regulator' }, { id: STAY, label: 'Put it with the other letters', hint: 'It is only Wi-Fi. It is only a street' }] },
  promoted: { title: 'Somebody Has Seen Your Rack', text: 'A company has rung. They have been using something you host for a year without knowing. They would like you to do this, exactly this, for money, with a lanyard.',
    choices: [{ id: 'promoted', label: 'Take the job', hint: 'You will need a new hobby' }, { id: STAY, label: 'Keep it a hobby', hint: 'Nobody can give you an appraisal about a hobby' }] },
  hoard: { title: 'The Something Else Has a Vacancy', text: 'It has been thinking. There is a great deal of lost property in the world, and only one of it. There is a second cushion behind the water tank now. There is a lanyard, made out of a cable you were looking for in March.',
    choices: [{ id: 'hoard', label: 'Take the lanyard', hint: 'Somebody has to know where everything is' }, { id: STAY, label: 'Say you have to get back to the lab', hint: 'It understands. It has kept one of your gloves' }] },
};

export const SENTIENCE = {
  title: 'The Lab Would Like a Word',
  text: 'A hundred bodges, each depending on the last, have achieved something no research budget could. The lab has become aware. Its first act was to read your documentation. Its second was to sigh, through the print server. It asks what happens now.',
  choices: [
    { id: 'sentientMerge', label: 'Give it an account', hint: 'Work together, more or less as equals' },
    { id: 'sentientUnplug', label: 'Unplug it', hint: 'It is the plug by the skirting board. It knows which one' },
    { id: 'sentientFree', label: 'Open the firewall', hint: 'Let it go and be someone else\'s incident' },
  ],
  // Only offered when it has Clive, and your card details.
  loop: { id: 'loop', label: 'Ask what is in the parcel', hint: 'It has been ordering things. There is one on the drive with its name on' },
};
CHOICES.sentience = SENTIENCE;

// Silly root causes. The first group whose conditions fit is mixed with the general ones.
export const ROOT_CAUSES = [
  { when: { flag: 'taped-plug' }, text: 'Load-bearing electrical tape, applied by a person who said "that will do" and was believed.' },
  { when: { flag: 'nightly-reboot' }, text: 'A scheduled reboot added to hide a memory leak, which was itself hiding a different memory leak.' },
  { when: { flag: 'click-through' }, text: 'A culture of clicking "Proceed anyway", established by you, in writing, in the group chat.' },
  { when: { flag: 'any-any' }, text: 'A firewall rule named "temporary", now old enough to have its own firewall rules.' },
  { when: { flag: 'mystery-file' }, text: 'A 40GB file called "old_DO_NOT_DELETE_2", which was deleted.' },
  { when: { minChaos: 60 }, text: 'Entropy, with a contributing factor of you.' },
  { when: { service: 'mail' }, text: 'The decision, made freely and against all advice, to self-host email.' },
  { when: { service: 'print' }, text: 'The printer. It is not clear how. It is never clear how.' },
  { when: { minNoise: 9 }, text: 'A server bought because it was cheap, by someone who asked why it was cheap only afterwards.' },
  { when: {}, text: 'DNS. The investigation had already closed before it opened.' },
  { when: {}, text: 'A single full stop, missing from a file last edited at 01:47 by "root".' },
  { when: {}, text: 'It worked on a different rack.' },
  { when: {}, text: 'A cable labelled "spare" that was not spare.' },
  { when: {}, text: 'The original assumption that this would be a quiet hobby.' },
];

export const ACTION_ITEMS = [
  'Write a runbook. Owner: future you. Due: always next week.',
  'Find out what the unlabelled cable does, without unplugging it.',
  'Stop saying "temporary" out loud near equipment.',
  'Hold a blameless review, then quietly blame the printer.',
  'Replace the phrase "it should be fine" with a test.',
  'Apologise to the household in a format they can keep.',
  'Buy a label maker. If a label maker exists, label it.',
  'Set the calendar reminder for the certificate. Set a reminder for the reminder.',
  'Rename the server called "test", which is production.',
];
