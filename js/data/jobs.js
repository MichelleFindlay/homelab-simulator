// Repairs left on the drive by neighbours. Carry one to the workbench, wait, then take it to the repairs shelf to be paid.
// fee and rep are multiplied by the stage's cost scale. hours: time on the bench.
export const JOBS = [
  { id: 'pell', name: 'Mrs Pell\'s Laptop', fee: 14, rep: 3, hours: 14, note: '"It says it wants to update. I have told it no."', done: 'It had been trying to update since the spring. You let it.' },
  { id: 'dave', name: 'Dave\'s Work Computer', fee: 18, rep: 4, hours: 20, note: '"Makes a noise. Like a van, but smaller."', done: 'You removed a sandwich crust from the fan. Dave says that is where it went.' },
  { id: 'printer', name: 'A Printer', fee: 22, rep: 5, hours: 30, note: 'No note. No name. Just the printer, and the sound of somebody driving off.', done: 'It prints. You do not know why, and you have agreed not to ask.' },
  { id: 'vicar', name: 'The Vicar\'s Tablet', fee: 15, rep: 5, hours: 12, note: '"Stuck on a game with sweets. This is not mine."', done: 'Unstuck. Level 1,140. You will be saying nothing.' },
  { id: 'tower', name: 'A Beige Tower', fee: 20, rep: 4, hours: 26, note: '"It was working in 2004."', done: 'It is working again, and still believes it is 2004. Everyone agrees this is for the best.' },
  { id: 'gamer', name: 'A Teenager\'s Computer', fee: 24, rep: 4, hours: 16, note: '"Needs more lights."', done: 'It needed fewer lights and more memory. You fitted lights.' },
  { id: 'router', name: 'Next Door\'s Router', fee: 12, rep: 4, hours: 8, note: '"We have turned it off and on. We are not animals."', done: 'It was upside down. You charged for the diagnosis.' },
  { id: 'till', name: 'The Pub\'s Till', fee: 28, rep: 6, hours: 20, note: '"Every pint rings up as a scampi."', done: 'Pints are pints again. The scampi figures for March will never be explained.' },
  { id: 'photo', name: 'A Drive of Holiday Photos', fee: 26, rep: 6, hours: 36, note: '"I dropped it. Then I dropped it again, to see."', done: 'All 4,000 photographs recovered. 3,900 are of the same ferry.' },
  { id: 'school', name: 'A Laptop From the School', fee: 18, rep: 5, hours: 18, note: '"Keys missing: E, A, T. We suspect a child."', done: 'New keys fitted. The child was right, they do come off quite easily.' },
  { id: 'smart', name: 'A Talking Speaker', fee: 16, rep: 3, hours: 10, note: '"It laughs at night."', done: 'You turned off the laughing. It asked who had told you.' },
  { id: 'council', name: 'A Parish Council Laptop', fee: 24, rep: 6, hours: 24, note: '"The minutes are on it. All of them. Since the bypass."', done: 'The minutes are safe. You have read them, and you now have views on the bypass.' },
  { id: 'clock', name: 'A Smart Clock', fee: 13, rep: 3, hours: 9, note: '"It is right, but it is rude."', done: 'Firmware updated. It is now polite and four minutes slow.' },
  { id: 'freezer', name: 'A Connected Toaster', fee: 21, rep: 4, hours: 15, note: '"It will not toast until we accept the terms."', done: 'You accepted the terms. Nobody read them. The toaster knows this.' },
];
