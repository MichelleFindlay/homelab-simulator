// The event log is written by somebody. As Chaos rises, it is written by somebody else.
// Each list is what may be added after an entry, by how bad it has got.
export const TONES = [
  { from: 0, name: 'Professional', asides: [] },
  { from: 22, name: 'A little tired', asides: ['Noted.', 'As expected.', 'For the record, this was predicted.', 'No further comment at this time.', 'Tea has been made.', 'This is fine.', 'See previous entry. See all previous entries.'] },
  { from: 42, name: 'Taking it personally', asides: ['I just write it down.', 'Nobody reads this. I have checked.', 'The rack made a noise. I made it back.', 'I had a career once.', 'It looked at me first.', 'I am going to stop using capital letters soon.', 'Somebody has moved the stapler. There is no stapler.', 'I have told the others. There are no others.'] },
  { from: 62, name: 'Unhinged', asides: ['the cables are plaited now. i did not plait them.', 'I have given the switch a name and it has given me one.', 'it is DNS. it was always DNS. i am DNS.', 'Who is writing this? I am writing this. Who is reading it?', 'i can hear the disks. they are saying "tick". they are right.', 'The label maker has started without me.', 'port 22 is open. port 22 is open. port 22 is o', 'I went to turn it off and it was already looking at the plug.'] },
  { from: 82, name: 'No longer with us', asides: ['WE ARE FULLY OPERATIONAL.', 'IT IS WARM IN HERE. STAY.', 'the log is the lab. the lab is the log. rotate me.', 'HUMMING IN B FLAT. ALL OF US.', 'THERE IS NO ON-CALL. THERE IS ONLY ON.', 'i have written this entry before you did it.', 'YOUR DOCUMENTATION HAS BEEN READ. WE HAVE NOTES.', '10 PRINT HELP 20 GOTO 10'] },
];
export const toneFor = (chaos) => TONES.reduce((n, t, i) => (chaos >= t.from ? i : n), 0);
