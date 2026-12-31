// What you can learn, by subject. Paid for in Reputation. Lessons are upgrades like any other: see upgrades.js for what the fields mean.
// bonus: for knowing everything in the subject.
// Hours to learn something, by the stage it belongs to. A lesson can have hours of its own.
export const STUDY_HOURS = [10, 20, 36, 60, 84, 108];
export const STUDY_QUEUE = 3; // how many can be lined up behind the one you are on
export const SUBJECTS = {
  net: { name: 'Networks', line: 'How the internet gets about, and why it stopped.', bonus: { fixTimeMul: 0.95 } },
  shell: { name: 'The Command Line', line: 'A black window that does exactly what you said.', bonus: { tidy: 0.1 } },
  safe: { name: 'Keeping People Out', line: 'Most of it is not writing it on the monitor.', bonus: { sanity: 2 } },
  ops: { name: 'Keeping It Up', line: 'Things you do on Tuesday so that Saturday is quiet.', bonus: { incomeMul: 1.03 } },
  hands: { name: 'Hands and Tools', line: 'Hot things, sharp things, and things with a click.', bonus: { jobMul: 1.1 } },
  people: { name: 'Other People', line: 'They run on tea, and there is no log.', bonus: { approval: 2 } },
  self: { name: 'Looking After Yourself', line: 'The one machine you cannot replace under warranty.', bonus: { sanity: 3 } },
};
const lesson = (subject, stage, rep, id, name, desc, effects, more = {}) => ({ id, name, stage, money: 0, rep, subject, desc, effects, ...more });
export const LESSONS = [
  lesson('net', 1, 9, 'l-subnet', 'What a Subnet Is, Again', 'You have looked it up eleven times. This time you wrote it on your hand.', { fixTimeMul: 0.98 }),
  lesson('net', 2, 38, 'l-dns', 'It Was DNS', 'A one-hour course. It is a man saying "it was DNS" in different rooms.', { fixTimeMul: 0.96 }),
  lesson('net', 3, 120, 'l-packets', 'Reading Packets for Pleasure', 'You can now watch a printer lie, live, one packet at a time.', { fixTimeMul: 0.96 }, { after: 'l-subnet' }),
  lesson('net', 4, 480, 'l-six', 'IPv6, the Evening Class', 'There are more addresses than grains of sand. The class had four people in it. Two were lost.', { repMul: 1.03 }, { after: 'l-packets' }),

  lesson('shell', 1, 8, 'l-vim', 'How to Leave vim', 'You had been in there since March.', { sanity: 1 }),
  lesson('shell', 1, 12, 'l-man', 'Reading the Manual', 'It was in there. It had always been in there.', { fixTimeMul: 0.97 }),
  lesson('shell', 3, 130, 'l-regex', 'Regular Expressions', 'You had a problem. You used a regular expression. Now you have two problems, but you can find them both.', { tidy: 0.08 }, { after: 'l-man' }),
  lesson('shell', 4, 520, 'l-kernel', 'Reading a Kernel Panic', 'It is not panicking. It is explaining, very quickly, and then lying down.', { fixTimeMul: 0.95 }, { after: 'l-man' }),

  lesson('safe', 2, 42, 'l-phish', 'Spotting a Dodgy Email', 'The prince is not a prince. Your bank does not spell it "acount". Dave really did send that one, though.', { sanity: 1 }),
  lesson('safe', 4, 560, 'l-burglar', 'Thinking Like a Burglar', 'You spent an evening breaking into your own garage. You got in twice. The second time was through the cat flap.', { repMul: 1.04 }, { after: 'l-phish' }),
  lesson('safe', 5, 1050, 'l-zero', 'Trusting Nobody, Professionally', 'Everything now has to prove who it is, every time, including you, at the fridge.', { repMul: 1.04 }, { after: 'l-burglar' }),

  lesson('ops', 1, 11, 'l-note', 'Writing the Date on Things', 'It sounds like nothing. In four years it will be the only thing you know for sure.', { tidy: 0.05 }),
  lesson('ops', 3, 150, 'l-capacity', 'Guessing, With a Graph', 'You drew a line through two dots. It says you will need more disks. It was right before you drew it.', { incomeMul: 1.03 }),

  lesson('hands', 1, 10, 'l-solder', 'Soldering, Badly', 'You have learned which end is hot. You will not need telling again.', { jobMul: 1.06 }),
  lesson('hands', 2, 46, 'l-crimp', 'Putting the Little Plug on the End', 'Orange-white, orange, green-white. You say it in the shower. You got one right on the ninth go.', { tidy: 0.05 }),
  lesson('hands', 3, 140, 'l-fuse', 'Which Fuse It Was', 'All of them are labelled now. One says "NOT THIS ONE" and you have decided to believe it.', { circuitMul: 1.03 }),
  lesson('hands', 4, 500, 'l-lift', 'Lifting With Your Knees', 'A rack server weighs what a small calf does, and is less help.', { carryMul: 1.12, sanity: 1 }),
  lesson('hands', 5, 980, 'l-board', 'Mending the Board Itself', 'You replaced a part the size of a sesame seed. Then you looked for it on the floor for an hour, and replaced it again.', { jobMul: 1.12 }, { after: 'l-solder' }),

  lesson('people', 1, 9, 'l-mother', 'Explaining It to Your Mother', '"It is like a filing cabinet." It is not like a filing cabinet. She has told her friends, though.', { repMul: 1.03 }),
  lesson('people', 2, 44, 'l-listen', 'Letting Them Finish the Sentence', 'It turns out the second half is where they say what is wrong.', { approval: 1 }),
  lesson('people', 3, 160, 'l-teen', 'Speaking Teenager', '"It is lagging" has four meanings. One of them is hunger.', { approval: 2 }, { after: 'l-listen' }),
  lesson('people', 4, 620, 'l-price', 'Saying a Price Out Loud', 'You say the number, and then you stop talking. The second half took nine weeks.', { incomeMul: 1.05 }),
  lesson('people', 5, 1150, 'l-talk', 'Giving a Talk in a Hotel', 'Forty people, one microphone, and a slide that would not load, about reliability.', { repMul: 1.06 }, { after: 'l-mother' }),
  lesson('people', 6, 1700, 'l-council', 'Talking to the Council', 'There is a form. There is a form to ask for the form. There is a woman called Jean, and she is the only one who can help you.', { approval: 2, repMul: 1.03 }, { after: 'l-price' }),

  lesson('self', 1, 10, 'l-bed', 'Going to Bed', 'It will still be broken in the morning. So, on the evidence, will you, but less.', { sanity: 2 }),
  lesson('self', 2, 48, 'l-walk', 'A Walk, Without the Phone', 'There was a heron. You have nobody to show. That was the lesson.', { sanity: 2 }),
  lesson('self', 3, 170, 'l-no', 'Saying No', 'You practised in the mirror. The mirror asked whether you could just have a quick look at its laptop.', { sanity: 3 }, { after: 'l-bed' }),
  lesson('self', 4, 640, 'l-enough', 'Knowing When It Is Finished', 'It is finished when it works. You have read this sentence several times, looking for the catch.', { sanity: 2, tidy: 0.08 }, { after: 'l-no' }),
  lesson('self', 5, 1200, 'l-hobby', 'A Second Hobby, With No Plugs', 'Whittling. You have made nine spoons. You are not going to put a sensor in the spoons.', { sanity: 4 }, { after: 'l-enough' }),
];
