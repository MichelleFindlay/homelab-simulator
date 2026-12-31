// What goes on in the houses along the street, a visit at a time. See engine/stories.js.
// Each part is told on a visit: a string, or { text, favour }. reward: what the last part leaves you with.
// favour: something to look after in the garage. ask: what they would like. hours: how long. thing: what stands in the garage, drawn by world/lab.js.
//   effects: the same as an upgrade's, for as long as it is there. yes, no: what is said. done: when it goes home. thanks: what you get for it.
export const STORY = { again: 30, no: 6, done: 14 }; // hours between parts, and what a favour does to a mood
export const STORIES = [
  { id: 'kieran', name: 'Nine Milliseconds', reward: { rep: 160, sanity: 4 }, parts: [
    'He has been invited to a tournament. It is online, on Saturday, and he has told his mother it is a job interview.',
    { text: 'His team has nowhere to play. There are five of them, and one chair with a fan in it.', favour: { name: 'Five Gaming Computers', ask: 'Could they set up in your garage? Only until Saturday.', hours: 60, thing: 'computers', effects: { extraW: 420, heatMul: 1.08, sanity: -3, approval: -2 },
      yes: 'Five people have carried in five computers, and one bag of crisps between them.', no: 'They are going to play in a stairwell. He said it was fine, very quickly.', done: 'They have gone. They left a note, a team sticker, and most of a pizza.', thanks: { rep: 90, sanity: 3 } } },
    'They came second. He has already explained to you, twice, that it was the other team\'s ping. His mother is very proud of his new job.' ] },

  { id: 'colin', name: 'The Fourth One', reward: { sanity: 5, rep: 120 }, parts: [
    'The council is taking the old bus stop away. There will be a new one, with a screen. Colin has gone very quiet.',
    { text: 'He was there when they dug it out. He asked for the sign, and they gave it to him. He lives in a flat.', favour: { name: 'A Bus Stop', ask: 'Could it stand in your garage, only until he has measured his hall?', hours: 110, thing: 'busstop', effects: { sanity: 3, approval: -3 },
      yes: 'You now have a bus stop. Twice, somebody has waited at it.', no: 'He has put it on the balcony. It can be seen from the bus.', done: 'He has measured his hall. He has taken a door off. The bus stop has gone home.', thanks: { rep: 60, sanity: 2 } } },
    'He filmed the new stop, with the screen. It says the 7.42 is due. It has said that since Tuesday. He has never been so happy.' ] },

  { id: 'gwen', name: 'The Last Ten Minutes', reward: { rep: 140, approval: 4 }, parts: [
    'She still does not know who did it. She has worked out that it was not the vicar, by thinking about it in the bath.',
    'She has started asking people at the shop. They all know. They all say "ooh, I could not possibly". She has a list of who said it, and how.',
    'You found it, and put it on your own server, and sat with her while she watched. It was the vicar. She said "I knew it", and then looked at you until you agreed.' ] },

  { id: 'sal', name: 'Two Tanks', reward: { money: 500, rep: 120 }, parts: [
    'The till is off the fish tank timer. Nobody told the fish. They have been up all night, and one of them has got into the chip oil adverts.',
    { text: 'The shop is being painted, and fish do not care for paint.', favour: { name: 'Sal\'s Fish', ask: 'Could the tank come to you? It needs plugging in. There are nine of them, or there were.', hours: 120, thing: 'tank', effects: { extraW: 95, sanity: 5 },
      yes: 'The tank is in the garage. The fish have found the blinking lights, and are following them.', no: 'The fish are in the bath. Sal is not in the bath, and would like to be.', done: 'Sal has come for the fish. There are ten of them now. Nobody is going to talk about it.', thanks: { money: 250, sanity: 2 } } },
    'The shop is blue. The fish are back in the window. One of them has been named after you, and is the one that keeps bumping into the filter.' ] },

  { id: 'joy', name: 'The Good Bit', reward: { sanity: 6, rep: 120 }, parts: [
    'Now that she has heard the end of the piece, she would like to hear what comes after it. She did not know there was an after.',
    { text: 'She has joined a choir. There are fourteen of them. The school boiler has broken, and it is six degrees in the hall.', favour: { name: 'A Choir', ask: 'It is warm in your garage. Could they practise there? They are quite quiet, in places.', hours: 90, thing: 'stands', effects: { noiseMul: 1.15, sanity: 6, approval: -4 },
      yes: 'Fourteen people are singing in Latin at a server rack. The rack is humming the wrong note, and they have moved to match it.', no: 'They practised in the bus shelter. Colin has filmed it.', done: 'The boiler works again. The garage is very quiet. You have caught yourself humming the low part.', thanks: { rep: 80, approval: 4 } } },
    'You went to the concert. In the third piece, quite clearly, there is a part for a server rack. They have kept it in.' ] },

  { id: 'dot', name: 'Overdue', reward: { rep: 200, sanity: 3 }, parts: [
    'Somebody is leaving books in the phone box faster than she can review them. She suspects the vicar. Everybody does, lately.',
    { text: 'The door of the phone box no longer shuts. There are books on the roof of it.', favour: { name: 'Four Boxes of Books', ask: 'Could you take some of them in? They are mostly about trains and murder.', hours: 130, thing: 'boxes', effects: { fixTimeMul: 0.92, approval: -2 },
      yes: 'Four boxes. One of them is manuals. You have read two of the manuals, and fixed something you had not noticed.', no: 'It rained. She has reviewed the rain.', done: 'She has made room. The books have gone back, in the order she wants people to read them.', thanks: { rep: 70, sanity: 2 } } },
    'It was Walt. He had been leaving them one at a time, so that somebody would write something about them. She has given him four stars.' ] },

  { id: 'len', name: 'Both Sheds', reward: { rep: 150, sanity: 5 }, parts: [
    'The man in New Zealand has gone quiet about his shed. Len thinks something has happened to the shed.',
    'Nothing has happened to the shed. It is for sale. The man in New Zealand is seventy-nine, and it is a long way to the shops.',
    'He has taken the box room, "for a month". They sit in Len\'s shed every night, eleven at night, not saying much. You are to come round if it ever goes down, but they might not notice.' ] },

  { id: 'imogen', name: 'Gerald', reward: { rep: 180, approval: 3 }, parts: [
    'Gerald misses the old router. He has tried the toaster, the television and a visiting plumber. None of them is warm in the right way.',
    { text: 'She has to go away for a few days. Five of the cats have somewhere to go. Gerald has been asked not to come back.', favour: { name: 'Gerald', ask: 'He would like your garage. He has been standing outside it.', hours: 96, thing: 'gerald', effects: { sanity: 6, dustMul: 1.35, heatMul: 1.03 },
      yes: 'Gerald has walked past you, chosen the warmest corner, and closed his eyes. You live with Gerald now.', no: 'Gerald has gone with her. There has been an incident at a hotel.', done: 'Gerald has gone home. He did not look back. There is enough of him left on the fans to make another one.', thanks: { rep: 90, sanity: 2 } } },
    'The video of him asleep on your rack has been watched four million times. In the comments, people are asking about the rack.' ] },

  { id: 'yusra', name: 'The Twelfth Copy', reward: { rep: 240, sanity: 3 }, parts: [
    'She has found out that two of her eleven backups are of a different thesis. It is also about slugs. It is quite good.',
    { text: 'The doctorate is due. The department has asked where the data is, and "in eleven places" was not the answer they wanted.', favour: { name: 'A Box of Slugs', ask: 'Could you keep the twelfth copy? And the slugs? They are part of the same submission.', hours: 110, thing: 'slugs', effects: { tidy: 0.05, approval: -5, repMul: 1.05 },
      yes: 'You have the data, and the slugs, in that order of size. The label says THIS WAY UP. The slugs have ideas about that.', no: 'The slugs are staying at the department. They are on the third floor. They were on the first.', done: 'She has collected the slugs. She counted them, looked at you, and counted them again.', thanks: { rep: 110 } } },
    'Dr Yusra. Page four thanks her mother, the slugs, and "a garage". You have bought a frame.' ] },

  { id: 'brian', name: 'Plot Nine', reward: { money: 300, sanity: 5 }, parts: [
    'The county show is in three weeks. The marrow is ahead of where last year\'s marrow was. He showed you a chart. He covered part of it with his hand.',
    { text: 'There is going to be a frost. Somebody has also been seen near Plot Nine, at night, with a tape measure.', favour: { name: 'The Marrow', ask: 'It wants somewhere warm, with a lock and a camera. You have all of those. Would you sit with it?', hours: 100, thing: 'marrow', effects: { sanity: 4, approval: 2, repMul: 1.03 },
      yes: 'It has arrived in a wheelbarrow, under a blanket. Lifting the blanket was a surprise to everybody. It is a pumpkin. Brian has asked you not to say anything.', no: 'He is sleeping at the allotment. He has a whistle.', done: 'Brian has come for the marrow. He still calls it the marrow. You have both agreed on this.', thanks: { sanity: 3, rep: 60 } } },
    'It came third in Marrows. The judge looked at it for a long time, and then at Brian, and wrote "unusual". There is a rosette. You have been given it to look after.' ] },

  { id: 'freya', name: 'Work Experience', reward: { rep: 260, approval: 3 }, parts: [
    'She has read the rest of your blog. She has sent you a list, in order of how wrong things are. The first three are fair.',
    { text: 'School has asked everybody to find somewhere to work for a week. She has written down one place.', favour: { name: 'Freya, After School', ask: 'It is your garage. She has already filled in the form. You only have to sign it.', hours: 120, thing: 'backpack', effects: { fixTimeMul: 0.75, tidy: 0.1, sanity: 2 },
      yes: 'She arrived early, with a bag, and has labelled everything, including you.', no: 'She has gone to a bank. The bank has had a very interesting week.', done: 'Her week is over. She has left you a folder called READ THIS. You have not opened it. You are a little afraid of it.', thanks: { rep: 120, sanity: 2 } } },
    'She got full marks, and has been asked to look at the school\'s network. You have given her your old switch. She said it was "nice, for its age", and looked at you.' ] },

  { id: 'walt', name: 'The Little Light', reward: { sanity: 7, rep: 100 }, parts: [
    'He used to wire up telephones, on this street, up those poles. He pointed out which ones were his. They are the straight ones.',
    'He says the exchange hummed. You could tell which street was awake by standing in it. He asked whether yours hums. You said yes, and he nodded for some time.',
    'You brought him to see it. He stood in the garage with his eyes shut and listened, and then he said "that one\'s not happy", and pointed, and he was right.' ] },
];
