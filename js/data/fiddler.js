// The Fiddler Nil: a pocket multitool, and the pixel ferret who lives in it. Every tool is a ten-second game. See js/ui/fiddler.js.
export const FERRET = 'Nibbles';
export const TOOLS = [
  { id: 'subghz', name: 'Sub-GHz', game: 'tune', about: 'Listens to whatever else is on that channel', how: 'Slide along the dial until the wave is clean, and stay on it.' },
  { id: 'nfc', name: 'Fobs and tags', game: 'repeat', about: 'Reads the mystery fob, or makes a spare of yours', how: 'Watch the blocks light up, then press them in the same order.' },
  { id: 'ir', name: 'Infrared', game: 'stop', about: 'Is every remote control you have ever lost', how: 'Press when the marker is inside the striped part. Three times.' },
  { id: 'ble', name: 'Bluetooth', game: 'hunt', about: 'Finds out where the thing called DESKTOP-7F3K is', how: 'Walk about with the arrows until the signal is full.' },
  { id: 'gpio', name: 'Pins', game: 'volts', about: 'Pokes a dead board, and hopes', how: 'Press when it reads about 3.3 volts. Not 5. Never 5.' },
  { id: 'badusb', name: 'Bad USB', game: 'type', about: 'Types your server setup for you, wherever the cursor is', how: 'Press the arrows in the order shown, before the cursor wanders off.' },
];
export const LEVELS = ['Kit', 'Sniffer', 'Digger', 'Rummager', 'Drawer Inspector', 'Cable Connoisseur', 'Radio Ferret', 'Senior Ferret', 'Principal Ferret', 'Ferret of Record'];
export const FOBS = [
  'A gym that closed in 2011. You were still a member. You have been paying.', 'The side door of your old office. It says "Welcome back". It should not say that.', 'A hotel in Swindon. Room 114. You have never been to Swindon.',
  'The swimming pool locker. The locker has your other goggles in it.', 'A library card from a library that is now flats.', 'Next door\'s cat\'s microchip. You will not be asking.', 'The communal bin store, two addresses ago. Full admin rights.', 'This fob opens this drawer. The drawer does not lock.',
];
export const DESKTOP = [
  'DESKTOP-7F3K is near. It is running an update. It has been running it since before you moved in.', 'DESKTOP-7F3K has 4% battery. It has had 4% battery for as long as you have been watching.', 'DESKTOP-7F3K is sharing a folder. The folder is called "New Folder (7)".',
  'DESKTOP-7F3K is above you. There is nothing above you but the loft.', 'It was in the loft, in a box marked KITCHEN. Your first computer. It is still on. It has 11 years of uptime, and you have been beaten.',
];
export const FINDS = {
  subghz: ['Fourteen weather stations, all of them disagreeing.', 'A tyre, somewhere on the road, reporting its pressure. It is fine.', 'Somebody\'s caravan has a doorbell.', 'A cow. It is wearing a tag. It is not near here. It is a good signal.'],
  ir: ['Every telly in the pub came on. You were not in the pub. You are banned from the pub.', 'The air conditioner bowed.', 'Next door\'s stereo has started. You both know.'],
  gpio: ['An LED blinked. Nobody can explain it. You are very happy.', 'It smelled warm, and then it did not.', 'The board said "hello" on the serial line, and then, "who are you".'],
};
export const CHAT = ['"sudo rm -rf /tmp/*" has been sent to the family group chat. Auntie Jean has replied "lovely x".', 'Forty lines of configuration have been read out by your mother\'s phone, in the car.', 'The family group chat is now called "#!/bin/bash". Nobody can change it back.', 'Your disk encryption passphrase has had eleven likes.'];
export const SULKS = [`${FERRET} has turned to face the bezel.`, `${FERRET} has drawn a small picture of you, leaving.`, `${FERRET} is pretending to be out of battery.`];
export const TREATS = [`You tickled ${FERRET}. There was a small noise, at 2.4 GHz.`, `${FERRET} has brought you a MAC address. It is still warm.`, `${FERRET} ran round in a circle, and then the other way, to be fair.`];
// Things that are not yours. laugh: what happens now. later: what happens when somebody works it out.
export const TEMPTATIONS = [
  { id: 'gate', name: 'The Neighbour\'s Gate', ask: `${FERRET} has heard the neighbour's gate. It is a very simple gate. ${FERRET} would like to say hello to it.`, laugh: 'It opened. It closed. It opened. They came out and spoke to it firmly.', later: 'The neighbour has worked out the gate. They stood on the drive and said "I just think it is a shame".' },
  { id: 'menu', name: 'The Sandwich Shop\'s Menu Board', ask: 'The menu board in the sandwich shop is on the same channel as your lounge light.', laugh: 'Today\'s special is NIBBLES, £4.20. They sold nine.', later: 'The sandwich shop has your photograph by the till. It is a good photograph.' },
  { id: 'barrier', name: 'The Car Park Barrier', ask: 'The barrier at the leisure centre is saying its number out loud, over and over, to anybody.', laugh: 'You said it back. The barrier went up, and stayed up, like somebody with a question.', later: 'The council would like to speak to "the ferret person".' },
  { id: 'telly', name: 'The Telly in the Dentist\'s', ask: 'The waiting room telly has been on the same programme about boats since 2019.', laugh: 'You turned it off. Eleven people sighed at once. An old man shook your hand.', later: 'The dentist knows. The dentist did not say anything. You could not have replied.' },
  { id: 'speaker', name: 'Somebody Else\'s Speaker', ask: 'Three gardens away there is a speaker with no password, and a barbecue, and a playlist.', laugh: 'You played the hold music. One of them danced.', later: 'It was Dave\'s speaker. It was Dave\'s birthday. You were at the end of the invitation list, and now you are past it.' },
];
