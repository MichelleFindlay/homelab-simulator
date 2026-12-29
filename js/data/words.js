// Words for the things that talk: alerts, forums, assistants, and the names people give to servers.
export const SERVER_NAMES = ['Keith', 'Production', 'NotProduction', 'Barbara', 'Do Not Touch', 'Old Faithful', 'New Faithful', 'Gerald', 'Test', 'Actual Test', 'Thunderbox', 'Susan', 'The Quiet One', 'Plan B', 'Moira', 'Temporary', 'Big Ian', 'Little Ian', 'Regret', 'Clive', 'Hope', 'Sir Hums-a-lot', 'Beryl', 'Wheezy', 'Final', 'Final 2', 'Legacy', 'Norman', 'Unit 7', 'Hot Stuff'];

// {d} is one of your devices, {s} one of your services.
export const FALSE_ALARMS = [
  '{s}: response time above 200 ms for 1 second', '{d}: temperature has changed', '{d}: temperature has stopped changing', '{s}: certificate expires in 89 days', '{d}: disk 71% full, was 70%',
  '{s}: no traffic for 5 minutes. It is 4am', '{d}: a fan is a different speed from the other fan', '{s}: recovered. It had not been down', '{d}: processor above 80% while installing updates',
  'Monitoring: the monitoring is fine', '{s}: 1 login failure, by you', '{d}: clock is 0.3 seconds out', '{s}: slightly slower than last Tuesday', '{d}: rebooted 214 days ago. Congratulations?',
  '{s}: log file mentions the word "error" in the phrase "no errors"', '{d}: a USB device was connected. It was the cat', '{s}: health check timed out waiting for the health check', '{d}: power supply reports that it is a power supply',
];

export const FORUM = {
  old: ['The top answer is from 2009. It begins "Simply recompile".', 'Forty replies, all for a version you do not have, on an operating system nobody has.', 'A clear, friendly, illustrated guide. The menu it describes was removed in a redesign.'],
  genius: ['One reply, no capitals, from somebody called gristle_77. It is exactly right. They have never posted again.', 'A nine-paragraph answer with diagrams, by a person who wrote the thing, at 3am, for love.'],
  nevermind: ['Somebody had your exact problem. Their last post reads "never mind, fixed it". That was eleven years ago.', '"EDIT: solved, thanks all." Nobody else had posted.', 'You find the perfect question. You asked it. In 2016. No replies.'],
  closed: ['Closed as a duplicate of a question that was closed as a duplicate of this one.', '"Why would you want to do that?" Eleven people agree. None of them know the answer.'],
};

export const THUMP = {
  mended: ['You hit it, flat-handed, on the left. It works. You will never be able to explain this in writing.', 'A firm tap. A pause. A beep. You feel like your grandfather.', 'It worked. It should not have worked. You look round to see whether anybody saw.'],
  nothing: ['A dull thud. Nothing else.', 'It has taken no notice, in the manner of the cat.'],
  worse: ['Something inside has come loose, and is now a maraca.', 'That was not the bit you hit last time.'],
};

export const ASSISTANT = {
  name: 'Clive', // it chose this
  right: ['I have resolved "{i}". You are welcome. I was never in doubt.', '"{i}" has been addressed. Confidence: 99.7%.', 'Resolved "{i}" before you finished reading this. I hope that is not intimidating.'],
  wrong: ['I have resolved "{i}" by restarting {s}, which was not involved. Confidence: 99.7%.', 'Great question! "{i}" was caused by {s}, so I have removed the part of {s} that was working.', 'I identified "{i}" as a feature of {s}, and have disabled {s}. Confidence: 99.7%.'],
  closed: ['Ticket "{i}" closed. Reason: resolved. Evidence: ticket closed.', 'I could not reproduce "{i}", having not tried. Closed.'],
};
