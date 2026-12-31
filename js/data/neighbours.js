// Who lives along the street, two to every stop on the ring. See engine/neighbours.js.
// hours: when they use it most, and mind most if it goes [from, to]. what: their habit. off: what happens when it goes dark.
// asks: what they come to the door about. was: what it turned out to be. likes: what you talk about over tea.
export const TEMPER = {
  start: 52, settles: 60, drift: 0.0011, happy: 70, cross: 25, // moods out of 100. drift: how much of the way back it goes in an hour
  dark: 0.4, darkBusy: 1.3, // lost in an hour without internet, and in an hour when they wanted it
  tea: 13, mended: 30, ignored: 14, sanity: 1.5, rep: 12, offAndOn: 0.5,
  visitEvery: 20, between: 54, patience: 96, // hours
};
const who = (stop, id, name, hours, what, off, asks, was, likes) => ({ stop, id, name, hours, what, off, asks, was, likes });
export const NEIGHBOURS = [
  who(1, 'kieran', 'Kieran', [18, 2], 'Plays online until two. Measures everything in milliseconds.', 'He was winning. He would like that written down.',
    '"My ping has gone from nine to eleven."', 'he was downloading four other games at the same time. He knew. He wanted you to say it.', 'He showed you his chair. It has a fan in it.'),
  who(1, 'hoskins', 'Mrs Hoskins', [9, 12], 'Unplugs the router to hoover. Every Tuesday, and sometimes twice.', 'She thinks it was her, and has gone to look for the plug.',
    '"It goes off when I hoover, dear."', 'it was the hoover. You have put a sticker on the plug. The sticker says NO.', 'She has hoovered specially.'),

  who(2, 'priya', 'Priya', [8, 18], 'Works from home, on calls, with a blanket over the washing basket behind her.', 'She was presenting. Forty people are looking at her frozen face.',
    '"They say I sound like I am in a bath."', 'she was in the bathroom. It is the only door that locks.', 'She has told her whole team about your cabinet. They had questions.'),
  who(2, 'colin', 'Colin', [6, 9], 'Films the bus stop, for the bus people. There are bus people.', 'The 7.42 went past, and nobody saw it.',
    '"The bus is blurry."', 'the bus was moving.', 'You have now seen eleven kinds of bus. You liked the fourth one.'),

  who(3, 'gwen', 'Gwen', [19, 22], 'Watches one programme, live, on principle.', 'It was the last ten minutes. She will never know who did it.',
    '"It has a little circle."', 'the circle was a sticker. A grandchild was here at the weekend.', 'You know who did it. You said nothing.'),
  who(3, 'marcus', 'Marcus', [0, 5], 'Trades something, somewhere, at night. Will not say what.', 'He has lost either nothing or a boat.',
    '"I need less latency. Do not write that down."', 'his laptop was on Wi-Fi, in the shed, inside a biscuit tin, for security.', 'There were three phones on the table. All of them were face down.'),

  who(4, 'sal', 'Sal at the Chip Shop', [16, 23], 'Takes orders online. The queue is real, and so is the other queue.', 'Fourteen people are waiting, and nobody can pay.',
    '"The till says it is offline. I am looking at it. It is on."', 'the till was plugged into the fish tank timer.', 'You got a free pickled egg. You did not ask for it.'),
  who(4, 'twins', 'The Okafor Twins', [15, 20], 'Two of them, one tablet, two different cartoons.', 'There is a noise coming from the house. It is both of them.',
    '"They have both got it now, and it is slower."', 'there were nineteen tablets on it. The whole class was in the garden.', 'You were asked whether you know a real dinosaur. You said yes.'),

  who(5, 'bell', 'Mr Bell', [8, 16], 'Teaches geography from the spare room. Uses maps. Big ones.', 'Year Nine have been told to talk among themselves. They have started.',
    '"The world will not load."', 'it had loaded. He had it zoomed in on the sea.', 'He knows where all the fibre in the ocean is. He drew it for you, on a napkin.'),
  who(5, 'joy', 'Joy, the Caretaker', [5, 8], 'Up at five. Streams choral music to an empty school.', 'The boiler room is silent. She does not care for it.',
    '"It stops at the good bit."', 'it was the end of the piece. She had never let it get that far.', 'She has forty-one keys, and knows them all by weight.'),

  who(6, 'ambrose', 'Ambrose', [10, 17], 'Is putting the parish records online. He has got to 1743.', '1744 will have to wait. It has practice.',
    '"The upload says nine years."', 'each page was a photograph of the whole desk. You have shown him the crop tool. He wept.', 'There was somebody with your surname in 1688. They were fined, for a hedge.'),
  who(6, 'dot', 'Dot', [13, 17], 'Reads the books in the phone box, and reviews them on the internet. Harshly.', 'Her review of a dictionary has been lost. It was two stars.',
    '"It says my password is weak. I am eighty-one."', 'it was "password". It is now "password, but with some spirit".', 'She lent you a book. It is a warning about people like you.'),

  who(7, 'wi', 'The Hall Committee', [18, 22], 'Nine people, one login, and minutes of everything.', 'It has been minuted.',
    '"The committee has a concern."', 'somebody had turned the screen brightness down. A vote was needed to turn it up.', 'You are now on the committee.'),
  who(7, 'len', 'Len', [21, 1], 'Talks to a man in New Zealand about sheds. Every night, for eleven years.', 'It is morning over there, and nobody has rung.',
    '"I can hear him, but he is a robot."', 'the man in New Zealand had a new microphone. He is, on inspection, still a man.', 'You have seen both sheds now. Theirs is better. You did not say so.'),

  who(8, 'vets', 'The Night Vet', [20, 6], 'Looks at X-rays from home, in slippers.', 'Somewhere, a spaniel is waiting to hear about a sock.',
    '"The picture came through sideways."', 'the dog was sideways.', 'You were shown a photograph of a sock. It was a very good sock.'),
  who(8, 'imogen', 'Imogen', [19, 23], 'Has six cats, and a channel. The cats do not know.', 'Nine thousand people are looking at a cat that has stopped.',
    '"The stream drops whenever Gerald sits down."', 'Gerald was sitting on the router. It is the warm one. You left him there and moved the router.', 'Gerald sat on you. You were not able to leave for an hour.'),

  who(9, 'landlady', 'Bernie at the Pub', [17, 23], 'Runs the quiz, off a laptop, and suspects everybody.', 'Round four has been abandoned. It was "Things That Are Reliable".',
    '"It is slow on quiz night."', 'thirty-one people were looking up the capital of Peru under the table.', 'There is a sandwich named after you now. It is cheese. It is mostly crust.'),
  who(9, 'frank', 'Frank, Upstairs', [22, 4], 'Cannot sleep, so watches trains go through Norway.', 'The train went into a tunnel, and has not come out.',
    '"It has been dark for six hours."', 'it was the longest tunnel in the world. It came out while you were there. You both clapped.', 'You watched forty minutes of snow together. Neither of you spoke. It was lovely.'),

  who(10, 'tomasz', 'Tomasz', [6, 10], 'Orders the shop\'s bread by satellite, or did, until you came.', 'The bread is somewhere. Nobody knows where. Nor does the bread.',
    '"It has ordered nine hundred baps."', 'it was a nine and two cats on the keyboard. They were not his cats.', 'You were given six baps. There are a great many more.'),
  who(10, 'yusra', 'Yusra', [17, 24], 'Finishing a doctorate about slugs. Backs it up to eleven places.', 'The slugs are safe. She checked all eleven, one after another, on her phone, in the road.',
    '"It is syncing in circles."', 'ten of the eleven backups were backing up each other. You removed four. She has put two back.', 'You know a great deal about slugs now. You did not know that was possible.'),

  who(11, 'brian', 'Brian, Plot Nine', [7, 11], 'Has a camera on his marrow. It has viewers.', 'Nobody is watching the marrow. Anything could happen to it.',
    '"Somebody has hacked my marrow."', 'it was a slug, on the lens. It looked enormous. It has more viewers than the marrow did.', 'You held the marrow. You were told not to say how heavy it was.'),
  who(11, 'nettie', 'Nettie', [11, 15], 'Streams the weather from her shed. She disagrees with the forecast.', 'It could be raining. She would have been the one to say.',
    '"The satellite is wrong again."', 'the satellite was right. The thermometer was in the kettle.', 'She says it will turn. She did not say what.'),

  who(12, 'walt', 'Walt', [14, 18], 'Sits on the bench. He is the reason nobody else does.', 'He has not noticed. He does not have a computer. He likes the little light on the box.',
    '"The little light has gone green."', 'it was always green. He had new glasses. You both looked at it for a while.', 'He told you what was here before the bench. It was another bench.'),
  who(12, 'freya', 'Freya', [16, 21], 'Fifteen. Knows more about your network than you do.', 'She has already told everybody why, and how long, and whose fault it is.',
    '"Your DNS is misconfigured."', 'it was. She had written down what to change. It was correct. Do not tell anybody.', 'She has read your blog. She has notes.'),
];
