// Incident packs: disasters written by other people, as JSON. A pack can only do what is listed here, in amounts that will not
// ruin a run, and everything in it is treated as plain text. The format is described in PACKS.md.
import { hardware, incidents, services } from './content.js';
import { CONDITIONS } from './conditions.js';
import { hashSeed } from './rng.js';

export const MAX_PACKS = 8;
export const MAX_SIZE = 40000; // characters in one file
const MOST = 60; // incidents in a pack
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// The most any one choice can do.
const AMOUNTS = { money: [-300, 150], rep: [-30, 15], sanity: [-15, 10], approval: [-15, 10], chaos: [-10, 20], downTarget: [1, 120], powerOut: [1, 24], wearTarget: [0, 0.6] };
const WHENS = { minDay: 'number', service: 'service', anyService: 'services', minChaos: 'number', minTemp: 'number', minNoise: 'number', minKettle: 'number', minSmart: 'number', minNodes: 'number', minWatts: 'number', minExposure: 'number', doorOpen: 'boolean', weather: ['fair', 'rain', 'heatwave', 'storm', 'frost'], flag: 'flag', notFlag: 'flag' };
const TAGS = () => ({ hw: new Set([...hardware.values()].flatMap((h) => h.tags)), service: new Set(['any', ...[...services.values()].flatMap((s) => s.tags)]) });

/** Reads a pack. Returns the clean pack, or throws an Error with a list of what is wrong, in words for whoever wrote it. */
export function readPack(source) {
  let raw = source;
  if (typeof source === 'string') {
    if (source.length > MAX_SIZE) throw new Error(`That file is too big. A pack can be ${MAX_SIZE / 1000} KB.`);
    try { raw = JSON.parse(source); } catch (error) { throw new Error(`That is not JSON. ${error.message}`); }
  }
  const problems = [];
  const wrong = (where, what) => { if (problems.length < 12) problems.push(`${where}: ${what}`); return undefined; };
  if (!isObject(raw) || !Array.isArray(raw.incidents)) throw new Error('A pack is an object with a "pack" name and a list of "incidents". PACKS.md has an example.');
  const words = (v, where, max, needed = true) => {
    if (typeof v !== 'string' || !v.trim()) return needed ? wrong(where, 'needs some text') : '';
    const text = v.replace(/\p{C}/gu, ' ').trim();
    return text.length > max ? wrong(where, `is ${text.length} letters. The most is ${max}`) : text;
  };
  const name = words(raw.pack, 'pack', 40);
  const author = words(raw.author, 'author', 40, false);
  if (!raw.incidents.length || raw.incidents.length > MOST) wrong('incidents', `there are ${raw.incidents.length}. A pack has from 1 to ${MOST}`);
  const key = `p${hashSeed(JSON.stringify([raw.pack, raw.incidents])).toString(36)}`;
  const flagOf = (f, where) => (typeof f === 'string' && /^[a-z0-9-]{1,30}$/.test(f) ? `${key}:${f}` : wrong(where, 'a flag is small letters, numbers and dashes'));
  const tags = TAGS();
  const effects = (v, where, target) => {
    if (v === undefined) return {};
    if (!isObject(v)) return wrong(where, 'effects should be an object') ?? {};
    const out = {};
    for (const [k, n] of Object.entries(v)) {
      if (k === 'set' || k === 'clear') out[k] = flagOf(n, `${where}.${k}`);
      else if (k === 'repair') { if (['fix', 'bodge'].includes(n) && target?.hw) out[k] = n; else wrong(`${where}.repair`, 'is "fix" or "bodge", for an incident with a hardware target'); }
      else if (!Object.hasOwn(AMOUNTS, k)) wrong(where, `"${k}" is not something a pack can do. It can use ${[...Object.keys(AMOUNTS), 'set', 'clear', 'repair'].join(', ')}`);
      else if (typeof n !== 'number' || !Number.isFinite(n) || n < AMOUNTS[k][0] || n > AMOUNTS[k][1]) wrong(`${where}.${k}`, `should be a number from ${AMOUNTS[k][0]} to ${AMOUNTS[k][1]}`);
      else if ((k === 'downTarget' && !target?.service) || (k === 'wearTarget' && !target?.hw)) wrong(`${where}.${k}`, `needs a ${k === 'downTarget' ? 'service' : 'hardware'} target`);
      else out[k] = n;
    }
    return out;
  };
  const numberIn = (v, where, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : wrong(where, `should be a number from ${lo} to ${hi}`));
  const seen = new Set();
  const list = raw.incidents.slice(0, MOST).map((i, n) => {
    const at = `incident ${n + 1}${typeof i?.id === 'string' ? ` (${i.id.slice(0, 30)})` : ''}`;
    if (!isObject(i)) return wrong(at, 'should be an object');
    if (typeof i.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(i.id)) wrong(`${at}.id`, 'needs small letters, numbers and dashes');
    if (seen.has(i.id)) wrong(`${at}.id`, 'is used twice');
    seen.add(i.id);
    let target;
    if (i.target !== undefined) {
      const kind = i.target?.hw !== undefined ? 'hw' : 'service';
      if (!isObject(i.target) || !tags[kind].has(i.target[kind])) wrong(`${at}.target`, `should be {"service": "any"} or {"hw": "host"}. Tags: ${kind === 'hw' ? [...tags.hw].join(', ') : [...tags.service].join(', ')}`);
      else target = { [kind]: i.target[kind] };
    }
    const when = {};
    for (const [k, v] of Object.entries(isObject(i.when) ? i.when : {})) {
      const type = Object.hasOwn(WHENS, k) && CONDITIONS[k] ? WHENS[k] : null;
      if (!type) wrong(`${at}.when`, `"${k}" is not a condition. There are ${Object.keys(WHENS).join(', ')}`);
      else if (type === 'flag') when[k] = flagOf(v, `${at}.when.${k}`);
      else if (Array.isArray(type) ? type.includes(v) : type === 'service' ? services.has(v) : type === 'services' ? Array.isArray(v) && v.length && v.length < 20 && v.every((x) => services.has(x)) : typeof v === type && (type !== 'number' || Number.isFinite(v))) when[k] = v;
      else wrong(`${at}.when.${k}`, Array.isArray(type) ? `should be one of ${type.join(', ')}` : type.startsWith('service') ? 'is not a service in the game' : `should be a ${type}`);
    }
    const impact = {};
    for (const [k, v] of Object.entries(isObject(i.impact) ? i.impact : {})) {
      if (k === 'target' || k === 'degradeTarget') { if (v === true && target?.service) impact[k] = true; else wrong(`${at}.impact.${k}`, 'should be true, with a service target'); }
      else if (k === 'power') { if (v === true) impact.power = true; else wrong(`${at}.impact.power`, 'should be true'); }
      else if (k === 'down') { if (Array.isArray(v) && v.length < 30 && v.every((x) => services.has(x))) impact.down = [...v]; else wrong(`${at}.impact.down`, 'should be a list of services in the game'); }
      else if (k === 'approval' || k === 'sanity') impact[k] = numberIn(v, `${at}.impact.${k}`, -8, 3);
      else wrong(`${at}.impact`, `"${k}" is not something an incident can break. There are target, degradeTarget, power, down, approval, sanity`);
    }
    const stages = Array.isArray(i.stages) && i.stages.length === 2 && i.stages.every((x) => Number.isInteger(x) && x >= 1 && x <= 5) && i.stages[0] <= i.stages[1] ? [...i.stages] : wrong(`${at}.stages`, 'should be two stages, such as [1, 5]');
    const outcomes = Array.isArray(i.ignore?.outcomes) ? i.ignore.outcomes.slice(0, 8).map((o, m) => ({ p: numberIn(o?.p, `${at}.ignore ${m + 1}.p`, 0, 1), ...(o?.good === true ? { good: true } : {}), effects: effects(o?.effects, `${at}.ignore ${m + 1}`, target), text: words(o?.text, `${at}.ignore ${m + 1}.text`, 400) })) : [];
    if (!outcomes.length) wrong(`${at}.ignore`, 'needs a list of "outcomes"');
    else if (Math.abs(outcomes.reduce((sum, o) => sum + (o.p ?? 0), 0) - 1) > 1e-6) wrong(`${at}.ignore`, 'the p values should add up to 1');
    const bodge = effects(i.bodge?.effects, `${at}.bodge`, target);
    if (!(bodge.chaos > 0)) wrong(`${at}.bodge`, 'has to add some chaos. That is what a bodge is');
    const clears = i.clears === undefined ? undefined : flagOf(i.clears, `${at}.clears`);
    return {
      id: `${key}/${i.id}`, pack: key, title: words(i.title, `${at}.title`, 70), desc: words(i.desc, `${at}.desc`, 500), stages, weight: numberIn(i.weight ?? 8, `${at}.weight`, 0.1, 30),
      ...(target ? { target } : {}), when, impact, ...(clears ? { clears } : {}),
      fix: { label: words(i.fix?.label, `${at}.fix.label`, 80), cost: numberIn(i.fix?.cost, `${at}.fix.cost`, 1, 60), hours: numberIn(i.fix?.hours, `${at}.fix.hours`, 1, 72), effects: effects(i.fix?.effects, `${at}.fix`, target), text: words(i.fix?.text, `${at}.fix.text`, 400) },
      bodge: { label: words(i.bodge?.label, `${at}.bodge.label`, 80), effects: bodge, text: words(i.bodge?.text, `${at}.bodge.text`, 400) },
      ignore: { label: words(i.ignore?.label, `${at}.ignore.label`, 80), outcomes },
    };
  });
  if (problems.length) throw new Error(problems.join('\n'));
  const set = new Set(list.flatMap((i) => [i.fix.effects, i.bodge.effects, ...i.ignore.outcomes.map((o) => o.effects)].map((e) => e.set)));
  for (const i of list) if (i.when.flag && !set.has(i.when.flag)) throw new Error(`${i.id.split('/')[1]}: nothing in the pack sets the flag it waits for.`);
  return { key, name, author, list, source: { pack: name, ...(author ? { author } : {}), incidents: raw.incidents } };
}

/** Makes a pack's incidents known. They only happen in a lab that has the pack, so this never needs undoing. */
export function learn(pack) { for (const i of pack.list) incidents.set(i.id, i); return pack; }
export const hasPack = (state, key) => state.packs.some((p) => p.key === key);
export function addPack(state, source) {
  let pack;
  try { pack = readPack(source); } catch (error) { return { ok: false, text: error.message }; }
  if (hasPack(state, pack.key)) return { ok: false, text: `${pack.name} is already in this lab.` };
  if (state.packs.length >= MAX_PACKS) return { ok: false, text: `${MAX_PACKS} packs is enough bad luck for anybody.` };
  if (JSON.stringify([...state.packs.map((p) => p.source), pack.source]).length > MAX_SIZE * 2) return { ok: false, text: 'Together the packs are too big to save. Take one out first.' };
  learn(pack);
  state.packs.push({ key: pack.key, source: pack.source });
  return { ok: true, text: `${pack.name}: ${pack.list.length} new ${pack.list.length === 1 ? 'way' : 'ways'} for this to go wrong.` };
}
export function removePack(state, key) {
  const pack = state.packs.find((p) => p.key === key);
  if (!pack) return { ok: false, text: 'It has already gone.' };
  state.packs = state.packs.filter((p) => p !== pack);
  state.active = state.active.filter((i) => incidents.get(i.id)?.pack !== key);
  state.temps = state.temps.filter((t) => incidents.get(t.id)?.pack !== key);
  return { ok: true, text: `${pack.source.pack} has been taken out. What it did, it did.` };
}
/** From a save: anything that no longer passes is left out. */
export function packsFrom(list) {
  const out = [];
  for (const p of (Array.isArray(list) ? list : []).slice(0, MAX_PACKS)) try { const pack = learn(readPack(p.source)); if (!out.some((x) => x.key === pack.key)) out.push({ key: pack.key, source: pack.source }); } catch { /* It was edited, or the rules have changed. */ }
  return out;
}
