// Indexes the data files by id, and checks them for mistakes.
import { STAGES } from '../data/stages.js';
import { HARDWARE } from '../data/hardware.js';
import { CATEGORIES, SERVICES } from '../data/services.js';
import { UPGRADES } from '../data/upgrades.js';
import { SUBJECTS } from '../data/learning.js';
import { LINKS, ROUTES } from '../data/links.js';
import { INCIDENTS } from '../data/incidents.js';
import { ACTIVITIES } from '../data/activities.js';
import { JOBS } from '../data/jobs.js';
import { CHARACTERS } from '../data/characters.js';
import { FEUDS } from '../data/feuds.js';
import { SMART } from '../data/smart.js';
import { BY_HAND, CLUES } from '../data/terminal.js';
import { CONDITIONS } from './conditions.js';
import { EFFECTS } from './effects.js';

const index = (list) => new Map(list.map((item) => [item.id, item]));

export const hardware = index(HARDWARE);
export const services = index(SERVICES);
export const upgrades = index(UPGRADES);
export const links = index(LINKS);
/** Everything there is to learn in a subject, in the order you would learn it. */
export const lessonsIn = (subject) => UPGRADES.filter((u) => u.subject === subject).sort((a, b) => a.stage - b.stage || a.rep - b.rep);
const syllabus = Object.keys(SUBJECTS).map((id) => [id, lessonsIn(id).map((u) => u.id)]);
/** The subjects you know all of. */
export const mastered = (state) => syllabus.filter(([, ids]) => ids.every((id) => state.upgrades.includes(id))).map(([id]) => id);
export const incidents = index(INCIDENTS);
export const activities = index(ACTIVITIES);
export const jobs = index(JOBS);
export const characters = index(CHARACTERS);
/** What a thing you own is called: the name you gave it, or what it says on the box. */
export const nameOf = (item) => item.name || hardware.get(item.id).name;
export const stageOf = (state) => STAGES[state.stage - 1];
export const lastStage = STAGES.length;

/** Returns a list of problems in the data files. An empty list means they are sound. */
export function validateContent() {
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); };
  const lists = { hardware: HARDWARE, services: SERVICES, upgrades: UPGRADES, links: LINKS, incidents: INCIDENTS, activities: ACTIVITIES, jobs: JOBS, characters: CHARACTERS };
  for (const [name, list] of Object.entries(lists)) {
    check(new Set(list.map((x) => x.id)).size === list.length, `${name}: duplicate id`);
  }
  STAGES.forEach((s, i) => check(s.n === i + 1, `stage ${s.name}: out of order`));
  for (const s of SERVICES) {
    check(s.cat in CATEGORIES, `service ${s.id}: unknown category ${s.cat}`);
    for (const dep of [...(s.needs ?? []), ...(s.uses ?? [])]) check(services.has(dep), `service ${s.id}: unknown dependency ${dep}`);
  }
  for (const link of LINKS) {
    for (const r of link.routes) check(r in ROUTES, `link ${link.id}: unknown route ${r}`);
  }
  for (const u of UPGRADES) {
    for (const id of u.blocks ?? []) check(incidents.has(id), `upgrade ${u.id}: blocks unknown incident ${id}`);
    for (const id of [...(u.requiresLinks ?? []), ...(u.requiresLink ? [u.requiresLink] : [])]) check(links.has(id), `upgrade ${u.id}: unknown link ${id}`);
    for (const id of u.requiresAnyUpgrade ?? []) check(UPGRADES.some((x) => x.id === id), `upgrade ${u.id}: unknown upgrade ${id}`);
    if (u.requiresTag) check(HARDWARE.some((h) => h.tags.includes(u.requiresTag)), `upgrade ${u.id}: unknown hardware`);
    if (u.requiresService) check(services.has(u.requiresService), `upgrade ${u.id}: unknown service`);
  }
  for (const u of UPGRADES) {
    if (u.after) check(upgrades.get(u.after)?.stage <= u.stage, `upgrade ${u.id}: comes after something later or unknown`);
    check(u.money > 0 || u.rep > 0, `upgrade ${u.id}: is free`);
    check((u.money === 0 && !u.visit) === (u.subject in SUBJECTS), `upgrade ${u.id}: only things that are learned have a subject`);
  }
  STAGES.forEach((s) => check(UPGRADES.filter((u) => u.stage <= s.n).length >= s.goal.upgrades, `stage ${s.name}: not enough upgrades`));
  for (const x of HARDWARE) check([x.u, x.cells, x.spot].filter(Boolean).length === 1, `hardware ${x.id}: needs one of cells, u and spot`);
  const flagsSet = new Set();
  const checkEffects = (id, effects) => {
    for (const key of Object.keys(effects ?? {})) check(key in EFFECTS, `incident ${id}: unknown effect ${key}`);
    if (effects?.set) flagsSet.add(effects.set);
  };
  for (const i of INCIDENTS) {
    check(i.title && i.desc && i.stages?.length === 2, `incident ${i.id}: needs title, desc and stages`);
    check(i.fix?.hours > 0 && i.fix.cost > 0 && i.bodge?.effects?.chaos > 0, `incident ${i.id}: fix must cost time and money, bodge must add Chaos`);
    const total = i.ignore.outcomes.reduce((sum, o) => sum + o.p, 0);
    check(Math.abs(total - 1) < 1e-9, `incident ${i.id}: ignore chances add up to ${total}`);
    for (const key of Object.keys(i.when ?? {})) check(key in CONDITIONS, `incident ${i.id}: unknown condition ${key}`);
    for (const id of i.impact?.down ?? []) check(services.has(id), `incident ${i.id}: unknown service ${id}`);
    for (const r of i.impact?.routes ?? []) check(r in ROUTES, `incident ${i.id}: unknown route ${r}`);
    [i.fix.effects, i.bodge.effects, ...i.ignore.outcomes.map((o) => o.effects), i.start].forEach((e) => checkEffects(i.id, e));
  }
  for (const f of FEUDS) for (const id of [f.a, f.b]) check(SMART.some((x) => x.id === id), `feud ${f.id}: unknown thing ${id}`);
  for (const id of [...Object.keys(CLUES), ...Object.keys(BY_HAND)]) check(incidents.has(id), `terminal: unknown incident ${id}`);
  flagsSet.add('inherited'); // set by a New Game+
  for (const i of INCIDENTS) {
    if (i.when?.flag) check(flagsSet.has(i.when.flag), `incident ${i.id}: nothing sets the flag ${i.when.flag}`);
  }
  return problems;
}
