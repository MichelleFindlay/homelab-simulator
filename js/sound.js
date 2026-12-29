// Every sound but the music: a few short recordings, and some that are made on the spot, such as the servers and the doorbell.
// Browsers only allow any of it after the first click or key.
const NAMES = ['step', 'alert', 'open', 'close', 'click', 'parcel'];
const VOICES = 14; // the most servers you can tell apart
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** What each machine should sound like: the same machine always hums the same note. watts, noise: from the game. */
export function voicesFor(machines) {
  return [...machines].sort((a, b) => b.watts - a.watts).slice(0, VOICES).map(({ uid, watts }) => ({ uid, hz: 86 + ((uid * 2654435761) >>> 0) % 97, gain: 0.016 + Math.min(0.03, watts / 14000) }));
}

export function createSound() {
  let audio = null;
  let hall = null; // the fans and the servers, all together
  let motor = null; // the generator, outside the garage
  const buffers = {};
  const voices = new Map(); // uid -> { osc, gain }
  let last = { machines: [], noise: 0, power: false, near: 1, level: 1 };
  let generatorLast = { running: false, near: 0, wall: true, level: 1 };
  let was = null; // whether there was power, the last time anybody listened
  let rang = -Infinity;
  const sound = {
    on: true, play, doorbell, lab, generator, gadget,
    /** For tests: how loud the lab is asking to be, and how many voices it has. */
    now: () => ({ ready: Boolean(audio), voices: voices.size, loud: hall ? hall.aim : 0, fans: hall ? hall.fansAim : 0, generator: motor ? motor.aim : 0 }),
  };

  async function start() {
    if (audio) { if (audio.state === 'suspended') audio.resume().catch(() => {}); return; }
    audio = new AudioContext();
    build();
    lab(last);
    generator(generatorLast);
    await Promise.all(NAMES.map(async (name) => {
      // A missing or undecodable sound is only silence.
      try { buffers[name] = await audio.decodeAudioData(await (await fetch(`assets/audio/${name}.ogg`)).arrayBuffer()); } catch { /* quiet */ }
    }));
  }
  function play(name, { volume = 0.5, rate = 1 } = {}) {
    if (!sound.on || !audio || !buffers[name]) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffers[name];
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(audio.destination);
    source.start();
  }

  // ---- The doorbell: two bars, struck one after the other, and left to ring ----
  function doorbell({ volume = 0.5, wrong = false } = {}) {
    const now = performance.now();
    if (!sound.on || !audio || now - rang < 3500) return false;
    rang = now;
    [[659.3, 0], [wrong ? 493.9 : 523.3, 0.62]].forEach(([hz, wait]) => {
      for (const [times, share, ring] of [[1, 1, 1.9], [2.76, 0.28, 0.7], [5.4, 0.1, 0.25]]) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const at = audio.currentTime + wait;
        osc.frequency.value = hz * times;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume * share * 0.4, at + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + ring + 0.05);
      }
    });
    return true;
  }

  // ---- Smart things ----
  const tone = (hz, at, long, loud, type = 'sine', to = hz) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.linearRampToValueAtTime(to, at + long);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + 0.012);
    gain.gain.setValueAtTime(loud, at + Math.max(0.013, long - 0.05));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + long + 0.03);
  };
  let grain = null;
  /** A length of hiss, through a filter. */
  const hiss = (at, long, loud, type, hz, to = hz) => {
    if (!grain) { grain = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate); const data = grain.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; }
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = grain;
    source.loop = true;
    filter.type = type;
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.linearRampToValueAtTime(to, at + long);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + long * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(at);
    source.stop(at + long + 0.05);
  };
  const GADGETS = {
    ping: (at) => { tone(1320, at, 0.09, 0.07); tone(1760, at + 0.1, 0.16, 0.07); },
    card: (at) => tone(2350, at, 0.13, 0.08, 'square'),
    alarm: (at) => { for (const wait of [0, 0.32, 0.64]) tone(3100, at + wait, 0.2, 0.07, 'square'); },
    steam: (at) => { hiss(at, 1.6, 0.09, 'highpass', 2400, 5200); tone(210, at, 1.1, 0.03, 'triangle', 330); },
    water: (at) => { hiss(at, 1.4, 0.12, 'bandpass', 900, 1700); for (let i = 0; i < 5; i++) tone(500 + i * 90, at + 0.12 + i * 0.17, 0.07, 0.04, 'sine', 900 + i * 60); },
    notes: (at) => [523, 659, 784, 1047].forEach((hz, i) => tone(hz, at + i * 0.16, 0.2, 0.07, 'triangle')),
    crumbs: (at) => { for (let i = 0; i < 9; i++) hiss(at + i * 0.055, 0.05, 0.12, 'bandpass', 1800 + (i % 3) * 700); },
    spark: (at) => { hiss(at, 0.03, 0.25, 'highpass', 3000); tone(180, at, 0.05, 0.06, 'square'); },
    air: (at) => hiss(at, 1.2, 0.1, 'lowpass', 300, 1100),
    motor: (at) => { tone(120, at, 1.1, 0.045, 'sawtooth', 165); hiss(at, 1.1, 0.04, 'bandpass', 700); hiss(at + 1.08, 0.06, 0.2, 'lowpass', 500); },
    scene: (at) => { [392, 523, 659].forEach((hz, i) => tone(hz, at + i * 0.09, 0.4, 0.06)); hiss(at + 0.3, 0.03, 0.2, 'highpass', 2500); },
  };
  /** One of the noises the house makes. Returns false if nobody could hear it. */
  function gadget(name) {
    if (!sound.on || !audio || !GADGETS[name]) return false;
    GADGETS[name](audio.currentTime + 0.01);
    return true;
  }

  // ---- The lab ----
  function build() {
    const out = audio.createGain();
    out.gain.value = 0;
    // The wall between you and it, when there is one.
    const wall = audio.createBiquadFilter();
    wall.type = 'lowpass';
    wall.frequency.value = 9000;
    out.connect(wall).connect(audio.destination);
    // Moving air is noise with the top taken off, going round and round.
    const air = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const data = air.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) { low = (low + 0.03 * (Math.random() * 2 - 1)) / 1.03; data[i] = low * 9; }
    const seam = 2000; // so that the join cannot be heard
    for (let i = 0; i < seam; i++) data[i] = data[i] * (i / seam) + data[data.length - seam + i] * (1 - i / seam);
    const loop = audio.createBufferSource();
    loop.buffer = air;
    loop.loop = true;
    loop.loopEnd = (data.length - seam) / audio.sampleRate;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 420;
    band.Q.value = 0.5;
    const fans = audio.createGain();
    fans.gain.value = 0;
    loop.connect(band).connect(fans).connect(out);
    loop.start();
    hall = { out, wall, band, fans, aim: 0, fansAim: 0 };

    const engineOut = audio.createGain();
    engineOut.gain.value = 0;
    engineOut.connect(audio.destination);
    const engineLow = audio.createBiquadFilter();
    engineLow.type = 'lowpass';
    engineLow.frequency.value = 220;
    const engine = audio.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 57;
    const engineGain = audio.createGain();
    engineGain.gain.value = 0.022;
    engine.connect(engineLow).connect(engineGain).connect(engineOut);
    engine.start();
    const rattle = audio.createBufferSource();
    rattle.buffer = air;
    rattle.loop = true;
    const rattleFilter = audio.createBiquadFilter();
    rattleFilter.type = 'bandpass';
    rattleFilter.frequency.value = 360;
    rattleFilter.Q.value = 0.7;
    const rattleGain = audio.createGain();
    rattleGain.gain.value = 0.32;
    rattle.connect(rattleFilter).connect(rattleGain).connect(engineOut);
    rattle.start();
    motor = { out: engineOut, aim: 0 };
  }
  const to = (param, value, seconds) => { param.cancelScheduledValues(audio.currentTime); param.setValueAtTime(param.value, audio.currentTime); param.setTargetAtTime(value, audio.currentTime, seconds / 3); };
  function generator(next) {
    generatorLast = next;
    if (!motor) return;
    const wanted = sound.on && next.running ? next.level * next.near * (next.wall ? 0.12 : 0.45) : 0;
    if (Math.abs(motor.aim - wanted) < 0.003) return;
    to(motor.out.gain, wanted, 0.4);
    motor.aim = wanted;
  }
  /** What is running now. near: 1 beside it, 0 far away. wall: whether there is one in between. level: the volume setting. */
  function lab(next) {
    last = next;
    if (!hall) return;
    const { machines, noise, power, near, wall, level } = next;
    const loud = sound.on ? level : 0;
    const wanted = voicesFor(power ? machines : []);
    for (const [uid, v] of voices) if (!wanted.some((w) => w.uid === uid)) {
      // A machine that stops, stops. A power cut stops them all in the same instant.
      to(v.gain.gain, 0, power ? 0.8 : 0.04);
      v.osc.stop(audio.currentTime + (power ? 2 : 0.3));
      voices.delete(uid);
    }
    for (const w of wanted) if (!voices.has(w.uid)) {
      const osc = audio.createOscillator();
      const soft = audio.createBiquadFilter();
      const gain = audio.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(w.hz * 0.35, audio.currentTime);
      osc.frequency.setTargetAtTime(w.hz, audio.currentTime, 0.7); // spinning up
      soft.type = 'lowpass';
      soft.frequency.value = w.hz * 2.6;
      gain.gain.value = 0;
      osc.connect(soft).connect(gain).connect(hall.out);
      osc.start();
      to(gain.gain, w.gain, 2.4);
      voices.set(w.uid, { osc, gain });
    }
    const fans = power ? clamp(Math.sqrt(Math.max(0, noise)) * 0.055, 0, 0.5) : 0;
    const out = loud * (wall ? 0.18 : 1) * (0.25 + 0.75 * clamp(near, 0, 1));
    const cut = was === true && !power;
    if (hall.fansAim !== fans || cut) { to(hall.fans.gain, fans, cut ? 0.05 : 1.6); to(hall.band.frequency, 300 + Math.min(700, noise * 9), 2); hall.fansAim = fans; }
    if (Math.abs(hall.aim - out) > 0.004) { to(hall.out.gain, out, 0.25); to(hall.wall.frequency, wall ? 260 : 9000, 0.25); hall.aim = out; }
    if (cut && loud) play('click', { volume: 0.5, rate: 0.5 }); // the last thing you hear
    was = power;
  }

  for (const type of ['pointerdown', 'keydown', 'padpress']) addEventListener(type, start);
  document.addEventListener('visibilitychange', () => { if (audio) (document.hidden ? audio.suspend() : audio.resume()).catch(() => {}); });
  return sound;
}
