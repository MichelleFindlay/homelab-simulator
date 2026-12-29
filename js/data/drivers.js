// Screwdrivers. A parody of a whole genre of them: none of these is a real one, and none is meant to look like one.
// speed: how much sooner a Fix is done. drop: how often it gets away, before what you are holding it over is counted.
// sanity: what a successful Fix with it gives back. sponsored: it has been known to mention somebody.
export const DRIVERS = [
  { id: 'butter', tier: 1, name: 'Butter Knife', stage: 1, price: 1, speed: 0, drop: 0.09, handle: '#b9c0c4', tip: '#d3d9dc',
    desc: 'It has opened every device in this house, and closed two of them.' },
  { id: 'freebie', tier: 2, name: 'Flat-Pack Freebie', stage: 1, price: 4, speed: 0.05, drop: 0.075, handle: '#8d949a', tip: '#8d949a',
    desc: 'Came with a bookcase. The bookcase has gone. This will be in the drawer when the sun goes out.' },
  { id: 'good', tier: 3, name: 'The Good One', stage: 2, price: 24, speed: 0.12, drop: 0.055, handle: '#b8473a', tip: '#c5ccd0',
    desc: 'Everybody owns one good one. Nobody knows where it is. This is it, for now.' },
  { id: 'segue', tier: 4, name: 'Segue Driver', stage: 3, price: 70, speed: 0.2, drop: 0.04, sanity: 1, sponsored: true, handle: '#6b4aa0', tip: '#e2c45c',
    desc: 'Turns smoothly from one thing into something completely unrelated. Every successful Fix gives back 1 Sanity.' },
  { id: 'limited', tier: 5, name: 'Limited Edition', stage: 4, price: 240, speed: 0.28, drop: 0.05, sponsored: true, handle: '#1f8f8a', tip: '#f0d68a',
    desc: 'Number 7,316 of 1. The fastest there is, and polished until it cannot be held.' },
  // Not a tier. It lives in your pocket, and comes out when the proper one has gone.
  { id: 'mini', tier: 0, name: 'Mini Segue Driver', stage: 3, price: 28, speed: 0.08, drop: 0.065, sponsored: true, handle: '#9a7ccc', tip: '#e2c45c',
    desc: 'The same thing, for smaller changes of subject. Stays in your pocket and takes over by itself when you lose the proper one.' },
];

/** Where they go. */
export const LOST_IN = ['somewhere in the rack, around 9U', 'behind the freezer', 'under the bench', 'inside the last thing you closed', 'in a coat you were not wearing', 'on the cat\'s side of the garage', 'down the one hole in the floor'];

/** Nobody here exists. Between them they have sponsored one screwdriver. */
export const SPONSORS = [
  { id: 'soup', name: 'Grimblewick Soup Post', line: 'That is screwed in tight, unlike the lids at Grimblewick Soup Post, who put soup through your letterbox. Loose.' },
  { id: 'vole', name: 'Tunnelvole', line: 'That is secure now. Tunnelvole keeps your traffic secure too, by giving it to a vole.' },
  { id: 'plinth', name: 'Plinthly', line: 'You know what else needs support? Everything. Plinthly sends you a new plinth every month until you ring them.' },
  { id: 'chair', name: 'Sitwright & Nephew', line: 'You have been crouching for an hour. A Sitwright & Nephew chair has eleven levers, and one of them is the chair.' },
  { id: 'web', name: 'Pagewobble', line: 'It works again. If you would rather have something that nearly works, Pagewobble can build you a website.' },
];

export const HOARD_AT = 5; // how many have to come back before anybody wonders where they had been
