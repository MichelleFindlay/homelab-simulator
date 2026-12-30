// The command line. It reads the real state of the lab, so what it prints is true, and the right command mends things.
// A session is a plain object kept by the page: { host, cwd, history, vim, sudo }. Nothing here is saved.
import { BY_HAND, CLUES, FORTUNES, HOME, MAN } from '../data/terminal.js';
import { hardware, incidents, nameOf, services } from './content.js';
import { clockText, dateText } from './calendar.js';
import { uptime } from './derive.js';
import { pastNote } from './docs.js';
import { slugOf } from './names.js';
import { patchAll, whyNotPatch } from './security.js';
import { smartThings } from './smart.js';
import { flick, isOn, runScene, sceneOf, use } from './scenes.js';
import { SCENES } from '../data/acts.js';
import * as act from './actions.js';

export const newSession = () => ({ host: 'lab', cwd: '~', history: [], vim: false, sudo: false });
export const hostName = (item) => (item.name && slugOf(item.name)) || `${item.id}-${item.uid}`;
export const promptOf = (term) => `you@${term.host}:${term.cwd}$`;
const computers = (state) => state.hw.filter((x) => hardware.get(x.id).cpu);
const unitOf = (inc) => (typeof inc.target === 'string' ? inc.target : inc.targetName?.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'it');
const fill = (text, inc) => text.replaceAll('{unit}', unitOf(inc));
const pad = (text, n) => String(text).padEnd(n);
const size = (gb) => (gb >= 1000 ? `${(gb / 1000).toFixed(1)}T` : `${Math.round(gb)}G`);
const table = (rows) => { const wide = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length))); return rows.map((r) => r.map((x, i) => pad(x, wide[i] + 2)).join('').trimEnd()); };
const stamp = (hour) => clockText(hour).slice(4);
const own = (map, key) => (map && Object.hasOwn(map, key) ? map[key] : undefined);
const waiting = (state) => state.active.filter((i) => i.fixUntil === null);

/** Every line in the system log, oldest first: what the incidents say, after what has happened lately. */
function journal(state) {
  const lines = state.log.slice(-14).map((l) => `${dateText(l.hour ?? l.at ?? state.hour).split(',')[0]} ${stamp(l.hour ?? l.at ?? state.hour)} lab homelab[1]: ${l.text}`);
  for (const inc of state.active) {
    const at = `${dateText(inc.at).split(',')[0]} ${stamp(inc.at)} lab`;
    const clue = CLUES[inc.id];
    if (inc.fixUntil !== null) lines.push(`${at} you[1000]: already mending "${incidents.get(inc.id).title}"`);
    else if (inc.unclear) lines.push(`${at} ???[???]: ???`, `${at} you[1000]: ${pastNote(inc)}`);
    else if (clue) lines.push(...clue.says.map((t) => `${at} ${fill(clue.from, inc)}[${400 + inc.uid}]: ${fill(t, inc)}`));
    else lines.push(`${at} ${BY_HAND[inc.id] ? `${BY_HAND[inc.id][0]}[1]: ${BY_HAND[inc.id][1]}` : `household[4]: ${incidents.get(inc.id).title}. This one is not a computer problem`}`);
  }
  return lines;
}
/** Failed units: things that are down, and whatever an incident has broken. */
function failed(state, d) {
  const out = Object.entries(d.services).filter(([, s]) => s.status === 'down').map(([id, s]) => [`${id}.service`, 'failed', s.reason ?? '']);
  for (const inc of waiting(state)) if (CLUES[inc.id]?.unit && !inc.unclear) out.push([`${CLUES[inc.id].unit}.service`, 'failed', 'see journalctl']);
  return out;
}

function files(state, d) {
  return {
    '~': { ...HOME, 'notes.txt': [...HOME['notes.txt'], state.debt > 40 ? `(${Math.round(state.debt)}% of this place is not written down)` : '(Mostly done. Well done. Who are you?)'] },
    '/etc': { hostname: ['lab'], hosts: ['127.0.0.1 localhost', ...computers(state).map((x, i) => `192.168.1.${10 + i} ${hostName(x)}`), '192.168.1.66 kettle'], motd: ['Welcome to the garage.'], passwd: ['root:x:0:0:root:/root:/bin/bash', 'you:x:1000:1000:You,,,:/home/you:/bin/bash', ...(state.kettle > 45 ? ['kettle:x:1001:1001:Senior Kettle:/home/kettle:/bin/bash'] : [])] },
    '/var/log': { syslog: journal(state) },
    '/proc': { uptime: [`${state.hour * 3600}.00 ${Math.round(state.hour * 2900)}.00`], cpuinfo: d.hosts.map((x, i) => `processor : ${i} (${x.def.name}, ${x.def.cpu} units of effort)`), mdstat: ['Personalities : [raid1] [raid5] [difficult]', ...state.hw.filter((x) => hardware.get(x.id).tags?.includes('nas')).map((x, i) => `md${i} : active raid5 ${hostName(x)} ${state.active.some((k) => k.id === 'raid-degraded' && k.target === x.uid) ? '[UU_U]' : '[UUUU]'}`)] },
  };
}
const DIRS = { '/': ['etc', 'home', 'proc', 'var'], '/var': ['log'], '/home': ['you'] };
const place = (cwd, path = '') => {
  if (!path || path === '~') return '~';
  if (path === '/home/you' || path === '/home/you/') return '~';
  let at = path.startsWith('/') ? [] : path.startsWith('~') ? ['~'] : cwd === '~' ? ['~'] : cwd.split('/').filter(Boolean);
  for (const part of path.replace(/^~/, '').split('/').filter(Boolean)) {
    if (part === '.') continue;
    if (part === '..') at = at[0] === '~' && at.length === 1 ? ['home'] : at.slice(0, -1); else at.push(part);
  }
  if (at[0] === 'home' && at[1] === 'you') at = ['~', ...at.slice(2)];
  return at[0] === '~' ? at.join('/') : `/${at.join('/')}`;
};
function read(ctx, path) {
  const full = place(ctx.term.cwd, path);
  const cut = full.lastIndexOf('/');
  const tree = files(ctx.state, ctx.d);
  if (own(tree, full) || own(DIRS, full)) return { error: `${path}: Is a directory` };
  const lines = own(own(tree, full.slice(0, cut) || '/'), full.slice(cut + 1));
  return lines ? { lines } : { error: `${path}: No such file or directory` };
}
const wants = (name, ctx, args, then) => {
  const paths = args.filter((a) => !a.startsWith('-'));
  if (!paths.length) return ctx.piped ? then(ctx.piped) : [`${name}: nothing to read. Give it a file, or pipe something into it`];
  const got = read(ctx, paths[0]);
  return got.error ? [`${name}: ${got.error}`] : then(got.lines);
};
const count = (args, n = 10) => Math.abs(Number(args.find((a) => /^-n?\d+$/.test(a))?.replace(/\D/g, '') ?? (args.includes('-n') ? args[args.indexOf('-n') + 1] : n))) || n;
const NEED_ROOT = /^(systemctl (restart|start|stop|disable|enable|mask)|apt(-get)? (update|upgrade|full-upgrade|dist-upgrade|install|clean|autoremove)|apt-mark|ufw|iptables|userdel|deluser|certbot|mdadm|crm|journalctl --vacuum|fail2ban-client|sed -i|iw|reboot|poweroff|shutdown|passwd (-e|--expire)|chage)/;

const COMMANDS = {
  help: () => ['Look around:   ls  cd  cat  grep  tail  pwd  history  man', 'The lab:       systemctl  journalctl  docker ps  ssh  top  free  df  sensors  uptime  who', 'The network:   ip a  ping  dig  ufw status', 'Put it right:  sudo, followed by whatever the logs were hinting at', 'The house:     ha light on NAME', '', 'Something broken? Start with: systemctl --failed   then: journalctl -xe', 'Tab finishes words, and the up arrow brings back your mistakes.'],
  echo: (c, a) => [a.join(' ').replace(/^(['"])(.*)\1$/, '$2')],
  whoami: () => ['you'], hostname: (c) => [c.term.host], pwd: (c) => [c.term.cwd.replace('~', '/home/you')],
  id: () => ['uid=1000(you) gid=1000(you) groups=1000(you),27(sudo),1001(the-household,on-sufferance)'],
  uname: (c, a) => [a.includes('-a') ? `Linux ${c.term.host} 6.1.0-garage #1 SMP It Works, Leave It x86_64 GNU/Linux` : 'Linux'],
  date: (c) => [`${clockText(c.state.hour)}, ${dateText(c.state.hour)}`],
  cd: (c, a) => { const to = place(c.term.cwd, a[0]); if (!own(DIRS, to) && !own(files(c.state, c.d), to)) return [`bash: cd: ${a[0]}: No such file or directory`]; c.term.cwd = to; return []; },
  ls: (c, a) => {
    const to = place(c.term.cwd, a.find((x) => !x.startsWith('-')) ?? c.term.cwd);
    const names = own(DIRS, to)?.map((x) => `${x}/`) ?? Object.keys(own(files(c.state, c.d), to) ?? {});
    if (!names.length) return [`ls: cannot access '${a.at(-1)}': No such file or directory`];
    const shown = names.filter((n) => !n.startsWith('.') || a.some((x) => /^-\w*a/.test(x)));
    return a.some((x) => /^-\w*l/.test(x)) ? [`total ${shown.length * 4}`, ...shown.map((n) => `${n.endsWith('/') ? 'd' : '-'}rw-r--r-- 1 you you ${pad(String(n.length * 137), 5)} ${n}`)] : [shown.join('  ')];
  },
  cat: (c, a) => wants('cat', c, a, (l) => l), less: (c, a) => wants('less', c, a, (l) => l), more: (c, a) => wants('more', c, a, (l) => l),
  head: (c, a) => { const n = count(a); return wants('head', c, a.filter((x) => x !== String(n)), (l) => l.slice(0, n)); },
  tail: (c, a) => { const n = count(a); return wants('tail', c, a.filter((x) => x !== String(n)), (l) => l.slice(-n)); },
  wc: (c, a) => wants('wc', c, a, (l) => [String(l.length)]),
  sort: (c, a) => wants('sort', c, a, (l) => [...l].sort()),
  grep: (c, a) => {
    const [what, ...rest] = a.filter((x) => !x.startsWith('-'));
    if (!what) return ['usage: grep PATTERN [FILE]'];
    const word = what.replace(/^(['"])(.*)\1$/, '$2').toLowerCase();
    return wants('grep', c, rest, (l) => l.filter((x) => x.toLowerCase().includes(word) !== a.includes('-v')));
  },
  history: (c) => c.term.history.map((x, i) => `${String(i + 1).padStart(4)}  ${x}`),
  man: (c, a) => (!a[0] ? ['What manual page do you want?'] : own(MAN, a[0]) ? [`${a[0].toUpperCase()}(1)`, '', 'NAME', `    ${a[0]} — ${MAN[a[0]]}`, '', 'BUGS', '    Yes.'] : own(COMMANDS, a[0]) ? [`${a[0]}(1): the manual says "see the full documentation", which is a link to this`] : [`No manual entry for ${a[0]}`]),
  systemctl: (c, a) => {
    const { state, d } = c;
    const [verb, ...rest] = a.filter((x) => !x.startsWith('-'));
    const name = rest[0]?.replace(/\.service$/, '');
    if (a.includes('--failed')) { const rows = failed(state, d); return rows.length ? [...table([['UNIT', 'ACTIVE', 'WHY'], ...rows]), '', `${rows.length} loaded units listed.`] : ['0 loaded units listed. Enjoy it.']; }
    if (!verb || verb === 'list-units') return [...table([['UNIT', 'ACTIVE', 'DESCRIPTION'], ...Object.entries(d.services).map(([id, s]) => [`${id}.service`, s.status === 'up' ? 'running' : s.status === 'degraded' ? 'struggling' : s.status === 'down' ? 'failed' : s.status, services.get(id).name])])];
    if (!name) return [`Too few arguments. systemctl ${verb} what?`];
    const s = own(d.services, name);
    const broken = failed(state, d).find(([u]) => u === `${name}.service`);
    if (!s && !broken) return [`Unit ${name}.service could not be found.`];
    if (verb === 'status') return [`${s && s.status === 'up' ? '●' : '×'} ${name}.service - ${services.get(name)?.name ?? name}`, `     Active: ${s?.status === 'up' ? 'active (running)' : `failed${s?.reason ? ` (${s.reason})` : ''}`}`, ...(s ? [`       Host: ${hostName(state.hw.find((x) => x.uid === state.services[name].host) ?? { id: 'nowhere', uid: 0 })}`, `     Memory: ${services.get(name).ram}G`] : ['', 'See: journalctl -xe'])];
    if (verb === 'restart') return s?.status === 'up' ? ['(It was fine. It has been turned off and on again, for morale.)'] : [`Job for ${name}.service failed. ${s?.reason ?? 'See journalctl -xe'}`];
    if (['stop', 'disable', 'mask'].includes(verb)) return [`Refusing: somebody in the house is using ${name}. Remove it from Services if you mean it.`];
    return [`Unknown command verb ${verb}.`];
  },
  journalctl: (c, a) => { const all = journal(c.state); const n = a.some((x) => /^(-n\d*|-p|-\w*e)$/.test(x)) || a.includes('-n') ? count(a, 24) : 60; return all.slice(-n); },
  dmesg: (c) => journal(c.state).filter((l) => / kernel\[/.test(l)).concat(`[    0.000000] Linux booted. It has not looked back`),
  docker: (c, a) => {
    if (a[0] === 'ps') return table([['CONTAINER ID', 'NAME', 'STATUS'], ...Object.entries(c.d.services).map(([id, s], i) => [((i + 7) * 2654435761 % 4294967296).toString(16).padStart(8, '0'), id, s.status === 'up' ? `Up ${Math.min(99, Math.ceil(c.state.hour / 24))} days` : s.status === 'down' ? 'Exited (1)' : 'Starting'])]);
    return a[0] === 'restart' && own(c.d.services, a[1]) ? [a[1], '(It was already up. It has the look of something woken from a nap.)'] : a[0] === 'restart' ? [`Error: No such container: ${a[1] ?? ''}`] : ['usage: docker ps | docker restart NAME | docker system prune'];
  },
  ssh: (c, a) => {
    if (!a[0]) return ['usage: ssh HOST. There are:', ...computers(c.state).map((x) => `  ${hostName(x)}  ${nameOf(x)}`)];
    const name = a[0].replace(/^.*@/, '');
    if (name === 'kettle') return ['kettle@kettle: Permission denied (it knows it is you).'];
    if (name === 'lab') { c.term.host = 'lab'; return ['You are already in the lab. In several senses.']; }
    const item = computers(c.state).find((x) => hostName(x) === name);
    if (!item) return [`ssh: Could not resolve hostname ${name}: It might be DNS`];
    if (item.status === 'failed') return [`ssh: connect to host ${name} port 22: No route to host. It is dead`];
    c.term.host = name; c.term.cwd = '~';
    return [`Welcome to ${nameOf(item)}.`, `Last login: 3am, from ${hostName(computers(c.state)[0])}. Go to bed.`];
  },
  exit: (c) => { if (c.term.host === 'lab') return ['There is no exit. There is a lid.']; const was = c.term.host; c.term.host = 'lab'; return ['logout', `Connection to ${was} closed.`]; },
  top: (c) => { const at = c.d.hosts.find((x) => hostName(x.item) === c.term.host); const here = Object.entries(c.state.services).filter(([, s]) => !at || s.host === at.uid).sort(([p], [q]) => services.get(q).cpu - services.get(p).cpu).slice(0, 12); return [`load average: ${(at ? [at] : c.d.hosts).reduce((n, x) => n + x.cpu, 0).toFixed(2)}, ${here.length} tasks shown, 1 of them worried`, ...table([['PID', 'CPU', 'MEM', 'COMMAND'], ...here.map(([id], i) => [String(310 + i * 17), services.get(id).cpu.toFixed(1), `${services.get(id).ram}G`, id])])]; },
  free: (c) => { const on = c.d.hosts.filter((x) => c.term.host === 'lab' || hostName(x.item) === c.term.host); return table([['HOST', 'total', 'used', 'free'], ...on.map((x) => [hostName(x.item), `${x.def.ram}G`, `${x.ram.toFixed(1)}G`, `${Math.max(0, x.def.ram - x.ram).toFixed(1)}G`])]); },
  df: (c) => { const full = new Set(waiting(c.state).filter((i) => i.id === 'disk-full').map((i) => i.target)); return table([['Filesystem', 'Size', 'Used', 'Use%'], ...c.d.storage.volumes.map((v) => (v.item.status === 'failed' ? [hostName(v.item), size(v.cap), '?', 'I/O error'] : full.has(v.uid) ? [hostName(v.item), size(v.cap), size(v.cap), '100%'] : [hostName(v.item), size(v.cap), size(v.used), `${Math.round((v.used / v.cap) * 100)}%`]))]); },
  du: (c) => Object.keys(c.state.services).map((id) => [services.get(id).gb, id]).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([gb, id]) => `${pad(size(gb), 7)}/srv/${id}`),
  sensors: (c) => [`garage-ambient:  +${c.d.temp.toFixed(1)}°C  (high = +35.0°C)`, `draw:            ${Math.round(c.d.power.load)} W`, `noise:           ${Math.round(c.d.noise)} (complaints begin at "hello?")`],
  uptime: (c) => { const up = uptime(c.state); return [` ${stamp(c.state.hour)} up ${Math.floor(c.state.hour / 24)} days, 1 user, ${up === null ? 'nothing to be up' : `${up.toFixed(2)}% of it working`}`]; },
  who: (c) => ['you      pts/0', ...waiting(c.state).filter((i) => i.id === 'breach').map(() => 'guest    pts/1   (203.0.113.77)'), ...(c.state.kettle > 45 ? ['kettle   pts/2   (idle: never)'] : [])],
  ping: (c, a) => {
    const to = a.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x))[0];
    if (!to) return ['ping: usage error: Destination address required'];
    const near = /^192\.168\.|^lab$|^localhost$|^kettle$|\.lan$/.test(to) || computers(c.state).some((x) => hostName(x) === to && x.status !== 'failed');
    if (!near && !c.d.network.up) return [`ping: ${to}: Temporary failure in name resolution`];
    if (!near && waiting(c.state).some((i) => i.id === 'it-was-dns')) return [`ping: ${to}: Name or service not known`];
    const ms = near ? 0.4 : c.d.network.latency;
    return [`PING ${to}`, ...[0, 1, 2].map((i) => `64 bytes from ${to}: icmp_seq=${i + 1} ttl=57 time=${(ms * (1 + i * 0.07)).toFixed(1)} ms`), `3 packets transmitted, 3 received, 0% packet loss${to === 'kettle' ? '. It was quick to answer. It had been waiting' : ''}`];
  },
  dig: (c, a) => { const to = a.find((x) => !/^[+@]/.test(x)) ?? 'garage.lan'; return waiting(c.state).some((i) => i.id === 'it-was-dns') ? [`;; ->>HEADER<<- opcode: QUERY, status: SERVFAIL`, `;; no answer for ${to}`, ';; It was DNS.'] : [';; ->>HEADER<<- opcode: QUERY, status: NOERROR', `${to}.  300  IN  A  192.168.1.10`, ';; It is not DNS. Yet.']; },
  ip: (c, a) => (a[0]?.startsWith('n') ? ['192.168.1.1 dev eth0 REACHABLE', '192.168.1.66 dev eth0 REACHABLE  # kettle. Very reachable'] : ['1: lo: <LOOPBACK,UP> inet 127.0.0.1/8', '2: eth0: <BROADCAST,UP> inet 192.168.1.10/24', ...c.d.network.list.map((l, i) => `${i + 3}: wan${i}: <${c.d.network.up ? 'UP' : 'DOWN'}> ${l.name}`)]),
  ufw: (c, a) => (a[0] === 'status' ? [`Status: ${c.state.front === 'open' ? 'active, in name' : 'active'}`, `${c.d.security.open.length} services facing the internet. ${c.d.security.bots.toLocaleString('en-GB')} knocks today`] : ['Rule added. It matches nothing that is happening, but you feel better']),
  apt: (c, a) => {
    if (a[0] === 'update') { const old = Math.round(100 - c.state.patch) * 7; return ['Hit:1 http://mirror.garage.lan stable InRelease', 'Reading package lists... Done', old > 20 ? `${old} packages can be upgraded. Run 'apt upgrade' to see what breaks.` : 'All packages are up to date.']; }
    if (/upgrade$/.test(a[0] ?? '')) { if (whyNotPatch(c.state)) return ['0 upgraded, 0 newly installed, 0 to remove.']; const r = patchAll(c.state); c.changed = true; return ['Reading package lists... Done', 'Unpacking a new kernel over the old kernel ...', 'Restarting services...', r.text]; }
    if (a[0] === 'install') return [`E: ${a[1] ? `${a[1]} is` : 'That is'} in Services, on the other tab, with a picture`];
    return ['usage: apt update | apt upgrade'];
  },
  chronyc: (c, a) => {
    const { time } = c.d;
    const off = time.ns < 1e6 ? `${Math.round(time.ns)}ns` : `${Math.round(time.ns / 1e6)}ms`;
    if (a[0] === 'sources') return ['MS Name/IP address         Stratum  Last sample', '==============================================',
      ...(time.server ? [`#${time.good ? '*' : '?'} GPS (${time.sats} satellites)${pad(String(time.good ? 0 : '-'), 10)}     +/- ${time.good ? off : '?'}`] : []), ...(c.d.network.up ? [`^${time.good ? '-' : '*'} somebody.else.pool             2     +/- 14ms`] : ['^? somebody.else.pool             -     unreachable'])];
    if (a[0] === 'tracking') return [`Reference ID    : ${time.good ? '47505300 (GPS)' : c.d.network.up ? 'C0A80101 (the internet)' : '7F7F0101 (a guess)'}`, `Stratum         : ${time.stratum}`, `System time     : within ${off} of the truth`, `Leap status     : ${time.stratum === 16 ? 'Not synchronised' : 'Normal'}`];
    return a[0] === 'makestep' ? ['200 OK. It was right already, and is now slightly offended'] : ['usage: chronyc sources | chronyc tracking | chronyc makestep'];
  },
  crontab: (c, a) => (a[0] === '-l' ? [...(c.state.flags['nightly-reboot'] !== undefined || waiting(c.state).some((i) => i.id === 'reboot-loop') ? ['0 4 * * * /sbin/reboot  # temporary!!'] : []), '0 2 * * * /home/you/backup.sh  # tested? ask me later', '*/5 * * * * /usr/bin/true  # do not remove. No idea'] : ['usage: crontab -l | -r']),
  restic: (c, a) => { if (a[0] !== 'restore') return ['usage: restic check | restic restore latest']; const why = act.whyNotActivity(c.state, 'restore'); if (why) return [`Fatal: ${why}`]; const r = act.doActivity(c.state, 'restore'); c.changed = r.ok; return ['restoring <Snapshot latest> to /tmp/please', r.text]; },
  ha: (c, a) => {
    const [kind, on, ...words] = a;
    if (kind === 'scene') { if (!sceneOf(on)) return ['usage: ha scene NAME', `Scenes: ${SCENES.map((s) => s.id).join('  ')}`]; const r = runScene(c.state, on, c.d); c.changed = r.ok; return [r.text]; }
    if (!['on', 'off', 'use'].includes(on)) return ['usage: ha light on NAME | ha light use NAME | ha scene NAME', `${Object.keys(c.state.smart).length} smart things. For example: ${Object.keys(c.state.smart).slice(0, 4).join('  ') || 'none yet'}`];
    const name = words.join(' ').toLowerCase();
    const id = Object.keys(c.state.smart).find((x) => x === name) ?? Object.keys(c.state.smart).find((x) => name && smartThings.get(x).name.toLowerCase().includes(name));
    if (!id) return [`Entity not found: ${kind}.${name.replaceAll(' ', '_')}`];
    if (on === 'use') { const r = use(c.state, id, c.d); c.changed = r.ok; return [r.text]; }
    if (isOn(c.state, id) === (on === 'on')) return [`${smartThings.get(id).name} is already ${on}. You could have looked.`];
    const r = flick(c.state, id, c.d); c.changed = r.ok; return [r.text];
  },
  vim: (c) => { c.term.vim = true; return ['~', '~', '~', '"[No Name]" 0 lines. You are in vim now.']; },
  nano: () => ['The file is open. You changed nothing, and pressed Ctrl+X. It asked if you were sure.'],
  rm: (c, a) => (a.some((x) => /^-\w*r/.test(x)) && a.some((x) => /^\/\*?$/.test(x)) ? ['rm: it is dangerous to operate recursively on \'/\'', 'rm: and at this time of night'] : [`rm: cannot remove '${a.at(-1) ?? ''}': You are not in a fit state`]),
  reboot: () => ['Everybody in the house said "what happened to the internet" at once, so you cancelled it.'],
  sl: () => ['      ====        ________', '  _D _|  |_______/        \\__', '   |(_)---  |   H\\________/ |', '   /     |  |   H  |  |     |', '  |      |  |   H  |__------|', '  |_/ (O)=(O)=(O)   \\_/ \\_/', 'You meant ls. It knows. It came anyway.'],
  fortune: (c) => [FORTUNES[(c.state.hour + c.term.history.length) % FORTUNES.length]],
  nmap: (c) => ['Starting Nmap, politely', ...computers(c.state).filter((x) => x.status !== 'failed').map((x, i) => `192.168.1.${10 + i}  ${hostName(x)}  up`), '192.168.1.66  kettle  up. It scanned you first'],
  alias: () => ["alias yolo='sudo apt upgrade -y && sudo reboot'"],
  sudo: () => ['usage: sudo COMMAND. Try to mean it'],
  true: () => [], clear: () => [], kill: () => ['kill: no. Who do you think you are'],
};
Object.assign(COMMANDS, { 'apt-get': COMMANDS.apt, vi: COMMANDS.vim, emacs: COMMANDS.nano, htop: COMMANDS.top, logout: COMMANDS.exit, poweroff: COMMANDS.reboot, shutdown: COMMANDS.reboot, ll: (c, a) => COMMANDS.ls(c, ['-la', ...a]), iptables: COMMANDS.ufw });
// Tools that exist only when there is something for them to do.
const TOOLS = { certbot: 'No renewals were attempted. Everything is in date', 'apt-mark': 'Nothing needs holding', ansible: '', 'ansible-playbook': 'PLAY RECAP: ok=41 changed=0. Nothing needed doing, 41 times', crm: 'Everything is where the cluster wants it', mdadm: 'mdadm: no degraded arrays here', iw: 'It is on a perfectly good channel', passwd: 'passwd: password unchanged. It is still the cat', chage: 'Nothing to change', userdel: 'userdel: that user does not exist, or is you', deluser: 'deluser: that user does not exist, or is you', sed: 'sed: nothing matched. Nothing ever does, first time', 'fail2ban-client': 'Everyone who should be in jail is in jail', logrotate: 'Rotated. The logs are now facing the other way', killall: 'no process found' };

/** Names that Tab can finish, for the word being typed. */
export function complete(state, d, term, line) {
  const words = line.replace(/^sudo\s+/, '').split(' ');
  const last = words.at(-1);
  const units = [...Object.keys(state.services), ...failed(state, d).map(([u]) => u.replace('.service', ''))];
  const pool = words.length === 1 ? ['sudo', ...Object.keys(COMMANDS), ...Object.keys(TOOLS)]
    : words[0] === 'ssh' || words[0] === 'ping' ? [...computers(state).map(hostName), 'lab', 'kettle']
      : words[0] === 'systemctl' && words.length === 2 ? ['status', 'restart', 'stop', 'disable', 'list-units', '--failed']
        : words[0] === 'journalctl' ? ['-xe', '--vacuum-size=200M'] : words[0] === 'man' ? Object.keys(MAN)
          : words[0] === 'ha' ? (words.length === 2 ? ['light', 'switch', 'scene', 'core'] : words.length === 3 ? (words[1] === 'scene' ? SCENES.map((s) => s.id) : ['on', 'off', 'use', 'check']) : Object.keys(state.smart))
            : ['systemctl', 'docker', 'apt-mark'].includes(words[0]) ? units
              : (() => { const cut = last.lastIndexOf('/') + 1; const dir = place(term.cwd, last.slice(0, cut) || (term.cwd === '~' ? '~' : term.cwd)); return [...(DIRS[dir]?.map((x) => `${x}/`) ?? Object.keys(files(state, d)[dir] ?? {}))].map((x) => last.slice(0, cut) + x); })();
  const hits = [...new Set(pool)].filter((x) => x.startsWith(last)).sort();
  if (!hits.length) return { line, hits };
  let same = hits[0];
  while (!hits.every((x) => x.startsWith(same))) same = same.slice(0, -1);
  return { line: line.slice(0, line.length - last.length) + same + (hits.length === 1 && !same.endsWith('/') ? ' ' : ''), hits };
}

/** Runs one line. Returns { out: lines, clear, changed, fixed }. */
export function runLine(state, d, term, raw) {
  let line = raw.trim().slice(0, 300);
  const out = [];
  if (term.vim) {
    if (/^:(q!|wq!?|x|qa!)$|^ZZ$/.test(line)) { term.vim = false; return { out: ['You got out. Tell the others.'] }; }
    return { out: [line === ':q' ? 'E37: No write since last change (add ! to override)' : /^(exit|quit|help|\^c)$/i.test(line) ? '-- INSERT -- You have typed that into the file' : `E492: Not an editor command: ${line || '(silence)'}. People leave with :q!`] };
  }
  if (!line) return { out };
  if (line.includes('!!')) { line = line.replaceAll('!!', term.history.at(-1) ?? ''); out.push(line); }
  term.history = [...term.history, line].slice(-100);
  const root = /^sudo\s+/.test(line);
  const bare = line.replace(/^sudo\s+(-\w+\s+)?/, '').replace(/\s+/g, ' ');
  if (bare === 'clear') return { out: [], clear: true };
  const local = /^(help|man|history|echo|fortune|sl|exit|cat|ls|cd|pwd|whoami|vim|vi|true|date)\b/.test(bare);
  if ((!d.power.on || !d.hosts.some((x) => x.item.status !== 'failed')) && !local) return { out: [...out, `ssh: connect to host ${term.host} port 22: No route to host`, d.power.on ? 'Nothing in the garage has a pulse.' : 'The laptop has a battery. Nothing else here does.'] };
  if (root && !term.sudo) { term.sudo = true; out.push('We trust you have received the usual lecture from the household:', '    #1) Respect the privacy of others.', '    #2) Think before you type.', '    #3) Not during the final.'); }
  if (!root && NEED_ROOT.test(bare) && !bare.startsWith('ufw status')) return { out: [...out, `${bare.split(' ')[0]}: Permission denied. Are you root? (sudo !! means "that again, but as if I meant it")`] };

  // The command an incident has been waiting for.
  const inc = waiting(state).find((i) => CLUES[i.id]?.fix.test(bare) && !(CLUES[i.id].from === '{unit}' && !i.target));
  if (inc) {
    const result = act.decideIncident(state, inc.uid, 'fix', true);
    if (!result.ok) return { out: [...out, `${bare.split(' ')[0]}: ${result.text}`] };
    state.stats.typed++;
    const hours = inc.fixUntil - state.hour;
    return { out: [...out, ...CLUES[inc.id].did.map((t) => fill(t, inc)), `# "${incidents.get(inc.id).title}" will be mended in ${hours} hour${hours === 1 ? '' : 's'}. Typing it took half as long.`], changed: true, fixed: inc.id };
  }
  const ctx = { state, d, term, piped: null, changed: false };
  for (const part of bare.split(/\s*\|\s*/)) {
    const [name, ...args] = part.split(' ');
    const does = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
    if (!does) { ctx.piped = [Object.hasOwn(TOOLS, name) ? TOOLS[name] || `${name}: does nothing without a playbook` : /^\.?\//.test(name) ? `bash: ${name}: Permission denied, for your own good` : `bash: ${name}: command not found`]; break; }
    ctx.piped = does(ctx, args);
  }
  return { out: [...out, ...ctx.piped], changed: ctx.changed };
}
export const canType = (inc) => Boolean(CLUES[inc.id]);
