// The Rabbit Hole. You only wanted to change a light bulb. rep: what this step adds to what you would come back with.
// sanity: what it burns. risk: the chance that it all falls in and you come back with nothing.
export const HOLE = [
  { name: 'Change a light bulb', say: 'It flickers. It is a two-minute job.', rep: 3, sanity: 1, risk: 0 },
  { name: 'The fitting is loose', say: 'You will need the small screwdriver. The small screwdriver is in the drawer.', rep: 5, sanity: 2, risk: 0.03 },
  { name: 'Tidy the drawer', say: 'You cannot find anything in here. You will just sort it, quickly, by voltage.', rep: 9, sanity: 3, risk: 0.07 },
  { name: 'Catalogue the drawer', say: 'If it is sorted, it may as well be in a database. You have a database.', rep: 16, sanity: 4, risk: 0.12 },
  { name: 'Upgrade the database', say: 'It will not take your cables until it is on the new version. That is fair.', rep: 27, sanity: 5, risk: 0.17 },
  { name: 'Replace the storage driver', say: 'The new version is slow on this disk. There is a patch. It is on somebody\'s personal website.', rep: 44, sanity: 7, risk: 0.23 },
  { name: 'Learn to read the driver', say: 'The patch does not apply. You can see why. You wish you could not see why.', rep: 70, sanity: 9, risk: 0.29 },
  { name: 'Recompile the kernel', say: 'It is 4am. There are 11,000 options. You are reading all of them. You feel wonderful.', rep: 115, sanity: 12, risk: 0.35 },
  { name: 'Send the patch upstream', say: 'A person in Finland has replied. They called it "not entirely wrong". The light bulb is still flickering.', rep: 190, sanity: 15, risk: 0.4 },
];
