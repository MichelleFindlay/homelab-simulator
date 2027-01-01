// Everything in the house, the garden, the drive and the garage that can be made smart, as something you can walk up to.
// Each line: where it is, which way it faces, how big it is to aim at, and how to draw it.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { hitBox } from './lab.js';
import { bake, colour } from './bake.js';
import { smartThings } from '../engine/smart.js';
import { isOn } from '../engine/scenes.js';
import { flow } from './effects.js';
import { UPSTAIRS } from './upstairs.js';

const [S, E, W] = [Math.PI, Math.PI / 2, -Math.PI / 2]; // faces away from the garden, to the right, to the left. 0 faces the garden
const WHITE = '#ece9e1';
const GREY = '#8d9793';
const DARK = '#23282a';
const WOOD = '#8a6844';
const GREEN = '#6fd694';
const AMBER = '#ffcf7a';
const BLUE = '#7cc4ff';
const GLASS = { transparent: true, opacity: 0.35, roughness: 0.15 };

/** A box on a wall with a lit screen in it. */
const panel = (w, h, back = WHITE, light = GREEN, depth = 0.035) => (k) => { k.b(w, h, depth, 0, 0, depth / 2, back); k.lit(w * 0.66, h * 0.4, 0.006, 0, h * 0.12, depth + 0.002, light); k.b(w * 0.18, w * 0.18, 0.012, 0, -h * 0.28, depth, GREY); };
const puck = (r, light = GREEN, back = WHITE) => (k) => { k.c(r, 0.035, 0, 0, 0, back, { top: r * 0.86 }); k.lit(0.018, 0.008, 0.018, r * 0.5, 0.02, 0, light); k.lit(0.018, 0.008, 0.018, r * 0.5, -0.02, 0, light); };
const stake = (h, head = GREY, light = GREEN) => (k) => { k.b(0.025, h, 0.025, 0, h / 2, 0, DARK); k.b(0.09, 0.09, 0.06, 0, h, 0, head); k.lit(0.04, 0.02, 0.006, 0, h + 0.01, 0.034, light); };
/** A round door with the washing going round in it. */
const drum = (light) => (k) => { sticker(light, 0.12)(k); const g = k.part(); cylinder(g, 0.17, 0.01, 0, 0, 0, colour('#5f7f8c', { roughness: 0.3 }), { rx: E }); for (const [x, y, c] of [[0.07, 0.03, '#c0392b'], [-0.05, 0.07, WHITE], [-0.02, -0.08, '#3f6f9a']]) box(g, 0.1, 0.06, 0.012, x, y, 0.004, colour(c), { rz: x * 9 }); g.position.set(0, -0.36, 0.02); k.spin(g, 'z', 4); };
const camera = (k) => { k.b(0.05, 0.12, 0.03, 0, 0, 0.015, WHITE); k.b(0.08, 0.08, 0.15, 0, 0, 0.1, WHITE); k.b(0.055, 0.055, 0.01, 0, 0, 0.178, DARK); k.lit(0.012, 0.012, 0.006, 0.025, 0.03, 0.18, '#ff6a5a'); };
/** Something that is already there as furniture: only a small screen is added to it. */
const sticker = (light = GREEN, w = 0.09) => (k) => { k.b(w + 0.02, 0.05, 0.012, 0, 0, 0.004, DARK); k.lit(w, 0.032, 0.004, 0, 0, 0.012, light); };

/** A motion sensor: a white box with an eye, and a light that comes on when it sees you. */
const watcher = (k) => { k.b(0.07, 0.11, 0.035, 0, 0, 0.018, WHITE); k.c(0.024, 0.02, 0, -0.018, 0.04, '#dfe5e2', { rx: E, top: 0.014 }); k.lit(0.022, 0.012, 0.005, 0, 0.032, 0.037, '#ff5a4a'); };
const drop = (k) => { k.c(0.04, 0.02, 0, 0, 0, WHITE); k.lit(0.014, 0.004, 0.014, 0, 0.012, 0, BLUE); };
/** Clipped to the cistern, where it can feel the handle. */
const flusher = (k) => { k.b(0.06, 0.04, 0.05, 0, 0, 0, WHITE); k.b(0.012, 0.05, 0.012, 0, -0.03, 0.03, GREY); k.lit(0.02, 0.008, 0.004, 0, 0.006, 0.027, BLUE); };

// id: [x, y, z, facing, [width, height, depth to aim at], draw, middle of the aim if it is not the same place]
const HOUSE = {
  // The hall
  'light-switch': [7.33, 1.2, 3.0, W, [0.14, 0.16, 0.1], (k) => { k.b(0.09, 0.09, 0.012, 0, 0, 0.006, WHITE); k.b(0.03, 0.05, 0.014, 0, 0, 0.014, '#ffffff'); k.lit(0.03, 0.006, 0.004, 0, -0.034, 0.013, BLUE); }],
  'heat-thermostat': [7.33, 1.5, 2.1, W, [0.18, 0.18, 0.1], (k) => { k.c(0.07, 0.03, 0, 0, 0.015, DARK, { rx: E }); k.lit(0.07, 0.03, 0.005, 0, 0.005, 0.031, '#ff9a5a'); }],
  'odd-dashboard': [7.33, 1.5, 2.58, W, [0.42, 0.3, 0.1], (k) => { k.b(0.38, 0.26, 0.02, 0, 0, 0.01, DARK); for (let i = 0; i < 11; i++) k.lit(0.07, 0.05, 0.004, -0.13 + (i % 4) * 0.087, 0.08 - Math.floor(i / 4) * 0.075, 0.022, [BLUE, GREEN, AMBER][i % 3]); }],
  'fun-multiroom': [7.33, 2.05, 2.35, W, [0.5, 0.16, 0.24], (k) => { k.flow({ from: [0, 0.02, 0.22], to: [0.1, 0.32, 0.7], n: 5, spread: 0.2, size: 0.11, speed: 0.25, colour: '#ffd479', kind: 'note' }); k.b(0.6, 0.02, 0.22, 0, -0.06, 0.11, WOOD); k.b(0.42, 0.09, 0.18, 0, 0, 0.11, DARK); for (let i = 0; i < 6; i++) k.lit(0.02, 0.02 + (i % 3) * 0.014, 0.004, -0.1 + i * 0.04, 0, 0.202, GREEN); }],
  'light-porch': [7.22, 1.75, 0.07, 0, [0.16, 0.3, 0.16], (k) => { k.b(0.1, 0.03, 0.1, 0, 0.1, 0.06, DARK); k.lit(0.075, 0.14, 0.075, 0, 0.015, 0.06, AMBER); k.b(0.1, 0.02, 0.1, 0, -0.065, 0.06, DARK); }],
  'sec-doorbell': [7.22, 1.3, 0.07, 0, [0.14, 0.2, 0.1], (k) => { k.b(0.08, 0.15, 0.025, 0, 0, 0.013, DARK); k.lit(0.035, 0.035, 0.006, 0, -0.035, 0.027, BLUE); k.b(0.02, 0.02, 0.008, 0, 0.04, 0.026, GREY); }],
  'acc-intercom': [5.92, 1.42, 0.07, 0, [0.2, 0.28, 0.12], (k) => { k.b(0.13, 0.22, 0.03, 0, 0, 0.015, WHITE); k.b(0.045, 0.2, 0.035, -0.03, 0, 0.045, WHITE); k.lit(0.03, 0.03, 0.006, 0.035, 0.05, 0.032, GREEN); }],
  'sec-camera': [5.75, 2.3, 0.07, 0.3, [0.18, 0.18, 0.26], camera],
  'sec-lock': [6.98, 1.05, 0.1, 0, [0.14, 0.24, 0.12], (k) => { k.b(0.065, 0.19, 0.03, 0, 0, 0.015, DARK); k.c(0.02, 0.05, 0, -0.05, 0.05, GREY, { rx: E }); const g = k.part(); box(g, 0.12, 0.025, 0.02, 0, 0, 0, colour(GREY)); k.move(g, (v) => { g.position.set(0.02 + v * 0.06, 0.005, 0.02); }); k.lit(0.035, 0.035, 0.004, 0, 0.05, 0.032, GREEN); }],
  'odd-letterbox': [6.6, 0.8, 0.1, 0, [0.32, 0.14, 0.1], (k) => { k.b(0.27, 0.07, 0.012, 0, 0, 0.006, GREY); k.b(0.21, 0.02, 0.008, 0, 0, 0.014, DARK); k.lit(0.014, 0.014, 0.004, 0.12, 0.022, 0.014, GREEN); }],
  'sec-alarm': [5.68, 1.25, 0.95, E, [0.24, 0.2, 0.1], (k) => { k.b(0.2, 0.15, 0.025, 0, 0, 0.013, WHITE); k.lit(0.09, 0.035, 0.004, -0.04, 0.035, 0.027, BLUE); for (let i = 0; i < 9; i++) k.b(0.014, 0.014, 0.005, 0.045 + (i % 3) * 0.02, 0.02 - Math.floor(i / 3) * 0.024, 0.027, GREY); }],
  'safe-smoke': [6.5, 2.52, 2.2, 0, [0.24, 0.12, 0.24], puck(0.07, '#ff6a5a')],
  // The living room
  'heat-valves': [2.95, 0.3, 9.06, S, [0.16, 0.22, 0.2], (k) => { k.b(0.03, 0.2, 0.03, 0, -0.1, 0.05, GREY); k.c(0.035, 0.09, 0, 0.03, 0.05, WHITE); k.lit(0.03, 0.02, 0.004, 0, 0.04, 0.086, '#ff9a5a'); }],
  'heat-purifier': [5.72, 0.3, 8.72, W, [0.34, 0.62, 0.34], (k) => { k.c(0.14, 0.58, 0, 0, 0, WHITE); k.c(0.145, 0.2, 0, -0.14, 0, GREY); k.lit(0.13, 0.012, 0.13, 0, 0.29, 0, GREEN); k.flow({ from: [0, 0.3, 0], to: [0, 0.8, 0], n: 10, spread: 0.12, size: 0.05, speed: 0.4, opacity: 0.35 }); }],
  'energy-plug': [5.98, 0.32, 7.55, W, [0.2, 0.18, 0.14], (k) => { k.b(0.15, 0.09, 0.012, 0, 0, 0.006, '#ffffff'); k.b(0.06, 0.06, 0.05, 0.035, 0, 0.035, WHITE); k.lit(0.012, 0.012, 0.004, 0.035, 0.018, 0.061, GREEN); }],
  'win-curtains': [2.0, 1.35, 9.0, S, [2.3, 1.7, 0.14], (k) => { k.c(0.012, 2.3, 0, 0.82, 0.02, GREY, { rz: E }); for (const s of [-1, 1]) { const g = k.part(); for (let i = 0; i < 6; i++) box(g, 0.075, 1.75, 0.05, -s * i * 0.062, -0.05, 0.02 + (i % 2) * 0.03, colour('#a8574a', { roughness: 1 })); k.move(g, (v) => { g.position.x = s * 1.08; g.scale.x = 1 + v * 1.9; }); } }],
  'clean-vacuum': [4.7, 0.05, 7.9, 0, [0.4, 0.14, 0.4], (k) => { const g = k.part(); cylinder(g, 0.17, 0.08, 0, 0, 0, colour(DARK)); cylinder(g, 0.05, 0.03, 0, 0.05, 0.05, colour(GREY)); k.roam(g, 0.75, 0.35); k.lit(0.03, 0.01, 0.03, 0, 0.068, 0.05, BLUE, g); }],
  'fun-tv': [0.42, 1.08, 6.9, E, [1.42, 0.95, 0.3], (k) => { k.lit(1.24, 0.7, 0.008, 0, 0.09, 0.035, '#8fb7d9'); k.lit(0.5, 0.3, 0.004, -0.2, 0.02, 0.042, '#d98a5a'); k.lit(0.16, 0.42, 0.004, 0.3, 0, 0.042, '#e8d9a0'); }],
  'odd-presence': [4.35, 2.2, 4.67, 0, [0.16, 0.18, 0.14], (k) => { k.b(0.07, 0.1, 0.05, 0, 0, 0.025, WHITE); k.lit(0.04, 0.03, 0.006, 0, 0.012, 0.052, '#d59aff'); }],
  // The kitchen
  'light-dimmer': [7.55, 1.2, 4.67, 0, [0.15, 0.17, 0.1], (k) => { k.b(0.09, 0.09, 0.012, 0, 0, 0.006, WHITE); k.c(0.022, 0.02, 0, 0, 0.02, GREY, { rx: E }); k.lit(0.05, 0.006, 0.004, 0, -0.035, 0.013, AMBER); }],
  'safe-heat': [7.7, 2.52, 6.4, 0, [0.24, 0.12, 0.24], puck(0.07, '#ff6a5a')],
  'win-blinds': [10, 1.45, 9.03, S, [1.9, 1.2, 0.14], (k) => { k.b(1.85, 0.07, 0.07, 0, 0.62, 0.03, WHITE); const g = k.part(); for (let i = 0; i < 16; i++) box(g, 1.8, 0.05, 0.008, 0, -i * 0.07, 0.03, colour('#e6dcc4'), { rx: 0.5 }); g.position.y = 0.55; k.move(g, (v) => { g.scale.y = 0.14 + v * 0.86; }); }],
  'kitchen-oven': [9.13, 0.82, 5.57, 0, [0.86, 0.95, 0.12], sticker('#ff9a5a', 0.16), [0, -0.35, 0]],
  'kitchen-fridge': [8.24, 1.3, 5.26, 0, [0.86, 1.8, 0.12], (k) => { k.b(0.26, 0.34, 0.012, 0.12, 0, 0.004, DARK); k.lit(0.23, 0.31, 0.004, 0.12, 0, 0.012, BLUE); }, [0, -0.38, 0]],
  'kitchen-kettle': [9.8, 0.9, 5.05, 0.5, [0.32, 0.34, 0.32], (k) => { k.c(0.085, 0.02, 0, 0.01, 0, DARK); k.c(0.08, 0.17, 0, 0.11, 0, GREY, { top: 0.06 }); k.c(0.02, 0.03, 0, 0.21, 0, DARK); k.b(0.025, 0.15, 0.03, 0.11, 0.12, 0, DARK); k.b(0.05, 0.025, 0.03, 0.09, 0.19, 0, DARK); k.lit(0.02, 0.05, 0.02, 0, 0.09, 0.074, BLUE); }, [0, 0.13, 0]],
  'kitchen-coffee': [10.4, 1.08, 5.03, 0, [0.4, 0.38, 0.5], (k) => { k.lit(0.09, 0.03, 0.006, 0, 0.13, 0.215, '#ff6a5a'); }],
  'kitchen-dishwasher': [11.02, 0.78, 5.95, W, [0.84, 0.9, 0.12], (k) => { k.b(0.8, 0.74, 0.02, 0, -0.3, 0.005, '#c9cfcb'); k.b(0.5, 0.03, 0.04, 0, -0.02, 0.03, GREY); k.lit(0.14, 0.03, 0.004, 0.2, 0.04, 0.017, GREEN); }, [0, -0.32, 0]],
  'clean-mop': [8.1, 0.06, 8.6, 0, [0.4, 0.16, 0.4], (k) => { const g = k.part(); box(g, 0.32, 0.09, 0.3, 0, 0, 0, colour(WHITE)); box(g, 0.34, 0.03, 0.12, 0, -0.03, 0.12, colour('#6f9ab0')); k.roam(g, 0.5, 0.25); k.lit(0.05, 0.01, 0.02, 0, 0.05, 0, BLUE, g); }],
  'clean-bins': [11.62, 0.86, 8.7, W, [0.45, 0.9, 0.45], (k) => { k.lit(0.05, 0.05, 0.01, 0, -0.1, 0.23, GREEN); }, [0, -0.42, 0]],
  'fun-speaker': [11.65, 1.0, 7.75, W, [0.22, 0.26, 0.22], (k) => { k.c(0.06, 0.16, 0, 0, 0, '#4b5560'); k.lit(0.07, 0.008, 0.07, 0, 0.083, 0, BLUE); }],
  'pet-feeder': [6.33, 0.2, 8.75, E, [0.34, 0.44, 0.36], (k) => { k.b(0.2, 0.36, 0.16, 0, 0, 0, WHITE); k.b(0.18, 0.03, 0.14, 0, -0.17, 0.14, GREY); k.c(0.05, 0.02, 0, -0.15, 0.14, '#7a5a3a'); k.lit(0.05, 0.03, 0.005, 0, 0.08, 0.082, GREEN); }],
  'pet-fountain': [6.33, 0.08, 8.2, E, [0.34, 0.24, 0.34], (k) => { k.flow({ from: [0, 0.13, 0], to: [0.05, 0.06, 0.04], n: 12, spread: 0.07, arc: 0.05, size: 0.025, speed: 1.4, kind: 'drop' }); k.c(0.12, 0.12, 0, 0, 0, WHITE); k.lit(0.13, 0.01, 0.13, 0, 0.062, 0, BLUE); k.c(0.02, 0.07, 0, 0.09, 0, WHITE); }],
  'odd-button': [6.13, 1.2, 5.6, E, [0.18, 0.18, 0.1], (k) => { k.b(0.1, 0.1, 0.02, 0, 0, 0.01, WHITE); k.c(0.03, 0.02, 0, 0, 0.028, '#c0392b', { rx: E }); k.lit(0.02, 0.006, 0.004, 0, -0.042, 0.022, GREEN); }],
  // The utility room
  'energy-meter': [8.0, 1.5, 4.54, S, [0.28, 0.32, 0.12], panel(0.22, 0.26)],
  'energy-circuits': [8.45, 1.5, 4.54, S, [0.42, 0.32, 0.12], (k) => { k.b(0.36, 0.26, 0.05, 0, 0, 0.025, WHITE); for (let i = 0; i < 8; i++) { k.b(0.025, 0.05, 0.015, -0.13 + i * 0.037, -0.03, 0.055, DARK); k.lit(0.02, 0.014, 0.005, -0.13 + i * 0.037, 0.06, 0.052, i === 6 ? AMBER : GREEN); } }],
  'energy-solar': [8.95, 1.5, 4.54, S, [0.26, 0.32, 0.12], panel(0.2, 0.26, '#e8dfae', AMBER)],
  'energy-battery': [9.4, 1.5, 4.54, S, [0.26, 0.32, 0.12], panel(0.2, 0.26, '#c8d8d0', GREEN)],
  'safe-co': [9.8, 1.9, 4.54, S, [0.18, 0.2, 0.1], (k) => { k.b(0.12, 0.12, 0.035, 0, 0, 0.018, WHITE); k.lit(0.06, 0.025, 0.004, 0, 0.02, 0.037, GREEN); }],
  'heat-water': [11.6, 0.95, 3.05, 0, [0.5, 1.7, 0.5], (k) => { k.c(0.22, 1.5, 0, 0, 0, '#c87a4a'); k.c(0.17, 0.08, 0, 0.78, 0, '#c87a4a', { top: 0.05 }); k.c(0.015, 0.7, 0, 1.15, 0, '#b0693f'); k.b(0.12, 0.16, 0.05, 0, 0.15, 0.22, WHITE); k.lit(0.08, 0.04, 0.005, 0, 0.17, 0.247, '#ff9a5a'); }],
  'heat-dehumidifier': [10.6, 0.3, 2.95, 0, [0.4, 0.62, 0.34], (k) => { k.b(0.34, 0.56, 0.24, 0, 0, 0, WHITE); k.b(0.26, 0.2, 0.01, 0, -0.1, 0.121, GREY); k.lit(0.12, 0.04, 0.006, 0, 0.17, 0.122, BLUE); }],
  'pet-litter': [11.07, 0.17, 3.0, 0, [0.52, 0.4, 0.46], (k) => { k.b(0.46, 0.2, 0.4, 0, -0.06, 0, '#7f8f96'); k.b(0.44, 0.14, 0.38, 0, 0.1, 0, WHITE); k.b(0.18, 0.14, 0.01, 0, 0.04, 0.2, DARK); k.lit(0.05, 0.02, 0.005, 0.14, 0.12, 0.192, GREEN); }],
  'safe-valve': [11.86, 0.75, 4.36, W, [0.24, 0.3, 0.2], (k) => { k.c(0.016, 1.4, 0, 0, 0.05, '#b0693f'); k.b(0.1, 0.1, 0.09, 0, 0, 0.06, '#3f6f9a'); k.lit(0.03, 0.03, 0.005, 0, 0.01, 0.107, GREEN); }],
  'kitchen-washer': [8.45, 0.84, 3.55, 0, [0.78, 0.94, 0.1], drum(BLUE), [0, -0.37, 0]],
  'kitchen-dryer': [9.28, 0.84, 3.54, 0, [0.78, 0.94, 0.1], drum(AMBER), [0, -0.37, 0]],
  // The bedroom
  'light-strip': [0.09, 1.05, 2.3, E, [1.9, 0.2, 0.16], (k) => { k.lit(1.9, 0.025, 0.02, 0, 0.05, 0.02, '#b07cff'); k.b(1.9, 0.012, 0.03, 0, 0.032, 0.02, WHITE); }],
  'bed-sunrise': [0.38, 0.53, 0.92, E, [0.34, 0.66, 0.34], (k) => { k.lit(0.16, 0.2, 0.16, 0, 0.46, 0, '#ffc27a'); }, [0, 0.33, 0]],
  'odd-tags': [0.42, 0.503, 3.6, E, [0.22, 0.14, 0.2], (k) => { for (const s of [-1, 0, 1]) { k.c(0.03, 0.006, s * 0.08, 0.005, 0.02 * s, ['#3f6f9a', WHITE, '#c0392b'][s + 1]); k.lit(0.012, 0.004, 0.012, s * 0.08, 0.01, 0.02 * s, GREEN); } }, [0, 0.05, 0]],
  'heat-aircon': [3.3, 2.2, 4.54, S, [0.95, 0.34, 0.26], (k) => { k.b(0.86, 0.28, 0.2, 0, 0, 0.1, WHITE); const g = k.part(); box(g, 0.74, 0.012, 0.09, 0, 0, 0.04, colour(GREY)); g.position.set(0, -0.12, 0.17); k.move(g, (v) => { g.rotation.x = v * 0.9; }); k.flow({ from: [0, -0.15, 0.24], to: [0, -0.9, 0.9], n: 16, spread: 0.3, size: 0.05, speed: 0.5, opacity: 0.4 }); k.lit(0.09, 0.03, 0.005, 0.3, 0.03, 0.202, BLUE); }],
  'heat-fan': [2.4, 2.28, 2.3, 0, [1.0, 0.3, 1.0], (k) => { k.c(0.02, 0.2, 0, 0.16, 0, GREY); k.c(0.08, 0.09, 0, 0.03, 0, GREY); const g = k.part(); for (let i = 0; i < 4; i++) { const a = new T.Group(); a.rotation.y = i * E; box(a, 0.42, 0.012, 0.12, 0.28, 0.01, 0, colour(WOOD), { rx: 0.15 }); g.add(a); } k.spin(g, 'y', 5); }],
  'sec-window': [2.98, 1.35, 0.09, 0, [0.14, 0.2, 0.1], (k) => { k.b(0.03, 0.09, 0.02, 0, 0, 0.01, WHITE); k.b(0.02, 0.05, 0.02, 0.035, 0, 0.01, WHITE); k.lit(0.01, 0.01, 0.004, 0, 0.03, 0.022, GREEN); }],
  'fun-projector': [4.45, 1.76, 1.5, W, [0.42, 0.28, 0.4], (k) => { k.b(0.3, 0.11, 0.24, 0, 0.06, 0, WHITE); k.c(0.035, 0.04, 0.07, 0.06, 0.13, DARK, { rx: E }); k.lit(0.045, 0.045, 0.006, 0.07, 0.06, 0.152, BLUE); const g = k.part(); k.lit(1.5, 0.85, 0.004, 0, 0, 0, '#9fc3dc', g); k.lit(0.5, 0.42, 0.004, -0.3, -0.12, 0.004, '#e8a86a', g); k.lit(1.5, 0.2, 0.004, 0, -0.32, 0.006, '#5f8f6a', g); g.position.set(0, 0.2, 4.34); g.rotation.y = S; k.move(g, (v) => { g.visible = v > 0.02; g.scale.y = Math.max(0.02, v); }); }, [0, 0.08, 0]],
  'bed-sensor': [2.36, 0.4, 1.6, E, [0.2, 0.18, 0.12], (k) => { k.b(0.1, 0.06, 0.02, 0, 0, 0, WHITE); k.lit(0.03, 0.02, 0.004, 0, 0, 0.012, GREEN); }],
  'bed-blanket': [1.95, 0.62, 2.5, E, [1.75, 0.18, 0.6], (k) => { for (let i = 0; i < 6; i++) k.b(0.29, 0.03, 0.5, -0.725 + i * 0.29, -0.01, 0, i % 2 ? '#7d8fa8' : '#c4b48f'); k.b(0.06, 0.02, 0.1, 0.72, 0.015, 0.1, WHITE); k.lit(0.03, 0.006, 0.03, 0.72, 0.028, 0.08, '#ff9a5a'); }],
  // What sees you coming, and what lies in wait for water
  'pir-hall': [7.33, 2.25, 0.5, W, [0.22, 0.24, 0.14], watcher],
  'pir-stairs': [6.07, 2.3, 4.53, S, [0.22, 0.24, 0.14], watcher],
  'pir-landing': [7.33, UPSTAIRS + 2.25, 1.2, W, [0.22, 0.24, 0.14], watcher],
  'leak-toilet': [10.62, 0.02, 2.45, 0, [0.18, 0.12, 0.18], drop],
  'leak-upbath': [7.42, UPSTAIRS + 0.02, 7.6, 0, [0.18, 0.12, 0.18], drop],
  'leak-uptoilet': [8.95, UPSTAIRS + 0.02, 8.12, 0, [0.18, 0.12, 0.18], drop],
  'flush-down': [10.2, 0.92, 2.5, S, [0.2, 0.16, 0.16], flusher],
  'flush-up': [9.0, UPSTAIRS + 0.92, 8.55, W, [0.2, 0.16, 0.16], flusher],
  // The bathroom
  'heat-floor': [7.47, 1.3, 2.2, E, [0.18, 0.2, 0.1], panel(0.1, 0.13, WHITE, '#ff9a5a', 0.02)],
  'safe-leak': [10.62, 0.02, 1.0, 0, [0.18, 0.12, 0.18], (k) => { k.c(0.04, 0.02, 0, 0, 0, WHITE); k.lit(0.014, 0.004, 0.014, 0, 0.012, 0, BLUE); }],
  'win-skylight': [9.0, 2.5, 1.5, 0, [0.95, 0.16, 0.95], (k) => { for (const s of [-1, 1]) { k.b(0.9, 0.06, 0.06, 0, 0.02, s * 0.42, WHITE); k.b(0.06, 0.06, 0.9, s * 0.42, 0.02, 0, WHITE); } const g = k.part(); box(g, 0.8, 0.02, 0.8, 0, 0, 0.4, colour('#e4f3fa', GLASS), { cast: false }); box(g, 0.8, 0.04, 0.04, 0, 0, 0.78, colour(WHITE)); g.position.set(0, -0.01, -0.4); k.move(g, (v) => { g.rotation.x = v * 0.5; }); k.lit(0.78, 0.01, 0.78, 0, 0.035, 0, '#bfe2f5'); }],
  'bath-extractor': [10.62, 2.2, 0.07, 0, [0.28, 0.28, 0.12], (k) => { k.b(0.22, 0.22, 0.03, 0, 0, 0.015, WHITE); const g = k.part(); for (let i = 0; i < 4; i++) box(g, 0.15, 0.022, 0.006, 0, 0, 0, colour(GREY), { rz: (i * S) / 4 }); g.position.z = 0.034; k.spin(g, 'z', 9); }],
  'bath-towel': [8.45, 1.15, 2.63, S, [0.56, 0.9, 0.14], (k) => { for (const s of [-1, 1]) k.b(0.03, 0.85, 0.03, s * 0.23, 0, 0.05, GREY); for (let i = 0; i < 6; i++) k.b(0.46, 0.02, 0.02, 0, -0.38 + i * 0.15, 0.05, GREY); k.b(0.38, 0.4, 0.05, 0, 0.05, 0.05, '#7fa7b5'); k.lit(0.02, 0.03, 0.01, 0.23, -0.38, 0.07, '#ff9a5a'); }],
  'bath-shower': [11.3, 1.35, 0.16, 0, [0.9, 1.9, 0.14], (k) => { sticker(BLUE, 0.1)(k); k.flow({ from: [0, 0.75, 0.45], to: [0, -1.2, 0.45], n: 46, spread: 0.24, size: 0.045, speed: 1.6, kind: 'drop' }); }, [0, -0.3, 0]],
  'bath-mirror': [9.2, 1.6, 2.6, S, [0.62, 0.8, 0.14], (k) => { k.b(0.56, 0.7, 0.03, 0, 0, 0, GREY); k.b(0.52, 0.66, 0.01, 0, 0, 0.016, '#c4dbe2'); k.lit(0.18, 0.05, 0.004, -0.14, 0.25, 0.023, '#ffffff'); k.lit(0.12, 0.02, 0.004, -0.17, 0.2, 0.023, '#ffffff'); }],
  'bath-scales': [11.6, 0.03, 2.38, 0, [0.36, 0.14, 0.36], (k) => { k.b(0.3, 0.035, 0.3, 0, 0, 0, '#39444a'); k.lit(0.1, 0.004, 0.04, 0, 0.02, -0.09, BLUE); }],
  // The conservatory
  'win-opener': [3.52, 1.7, 10.7, E, [0.3, 0.26, 0.14], (k) => { k.b(0.24, 0.07, 0.06, 0, 0, 0.03, WHITE); const g = k.part(); box(g, 0.03, 0.34, 0.02, 0, 0.17, 0, colour(GREY)); g.position.set(0.06, 0, 0.05); k.move(g, (v) => { g.rotation.z = 1.4 - v * 1.4; }); k.lit(0.02, 0.02, 0.004, -0.07, 0, 0.062, GREEN); }],
  'pet-flap': [7.35, 0.24, 12.32, S, [0.34, 0.36, 0.14], (k) => { k.b(0.28, 0.3, 0.04, 0, 0, 0, WHITE); const g = k.part(); box(g, 0.2, 0.2, 0.012, 0, -0.1, 0, colour('#5f7078')); g.position.set(0, 0.1, 0.03); k.wave(g, 'x', 0.35, 1.6); k.lit(0.02, 0.015, 0.004, 0.11, 0.125, 0.022, GREEN); }],
  'gl-steps': [5.2, 0.12, 12.32, S, [0.6, 0.2, 0.14], (k) => { for (const s of [-1, 0, 1]) { k.b(0.1, 0.05, 0.03, s * 0.2, 0, 0, GREY); k.lit(0.07, 0.022, 0.006, s * 0.2, 0, 0.016, AMBER); } }],
  'le-awning': [6.1, 2.28, 12.5, 0, [2.6, 0.26, 0.4], (k) => { k.c(0.07, 2.7, 0, 0.05, 0.02, GREY, { rz: E }); const g = k.part(); for (let i = 0; i < 9; i++) box(g, 0.3, 0.015, 1, -1.2 + i * 0.3, 0, 0.5, colour(i % 2 ? '#e8e0cc' : '#4f7f6a')); g.rotation.x = 0.16; k.move(g, (v) => { g.scale.z = 0.12 + v * 1.58; }); }],
  // The back garden, along the house
  'gs-camera': [0.35, 2.15, 9.28, 0.3, [0.2, 0.2, 0.28], camera],
  'wat-hose': [9.2, 0.75, 9.28, 0, [0.4, 0.5, 0.24], (k) => { k.flow({ from: [0, -0.1, 0.15], to: [0.4, -0.72, 3.2], n: 40, spread: 0.16, arc: 0.9, size: 0.06, speed: 0.8, kind: 'drop' }); k.c(0.02, 0.08, 0, 0.1, 0.05, GREY, { rx: E }); k.b(0.09, 0.13, 0.07, 0, 0, 0.07, '#e08a2a'); k.lit(0.05, 0.03, 0.005, 0, 0.02, 0.107, GREEN); k.ring(0.17, 0.025, 0, -0.22, 0.06, '#4f8f5a'); k.ring(0.13, 0.025, 0, -0.22, 0.07, '#4f8f5a'); }],
  'go-sockets': [9.95, 0.6, 9.28, 0, [0.28, 0.22, 0.14], (k) => { k.b(0.2, 0.13, 0.07, 0, 0, 0.035, '#4b5560'); k.lit(0.014, 0.014, 0.004, 0.07, 0.04, 0.072, GREEN); k.b(0.07, 0.05, 0.01, -0.035, 0, 0.072, GREY); }],
  'aq-butt': [11.4, 0.55, 9.65, 0, [0.66, 1.1, 0.66], (k) => { k.c(0.28, 0.9, 0, 0, 0, '#3f5f4a', { top: 0.25 }); k.c(0.27, 0.05, 0, 0.47, 0, DARK); k.b(0.03, 0.05, 0.1, 0, -0.3, 0.28, DARK); k.lit(0.02, 0.3, 0.01, 0.1, 0, 0.255, BLUE); k.c(0.035, 1.6, 0.1, 1.2, -0.2, DARK); }],
  'go-oil': [14.3, 0.75, 10.6, W, [1.6, 1.4, 0.8], (k) => { k.b(1.5, 1.1, 0.65, 0, 0.05, 0, '#4f7a5a'); for (const s of [-1, 1]) k.b(0.18, 0.25, 0.7, s * 0.5, -0.62, 0, GREY); k.b(0.12, 0.09, 0.12, 0.3, 0.64, 0, DARK); k.lit(0.05, 0.03, 0.006, 0.3, 0.65, 0.063, GREEN); }],
  'sec-gate': [-2.9, 0.95, 10.4, E, [1.1, 1.8, 0.16], (k) => { const g = k.part(); for (let i = 0; i < 7; i++) box(g, 0.13, 1.7, 0.03, 0.08 + i * 0.15, -0.05, 0, colour('#6f8f7a')); for (const y of [-0.6, 0.5]) box(g, 1.05, 0.1, 0.03, 0.53, y, 0.03, colour('#5f7f6a')); g.position.x = -0.53; k.move(g, (v) => { g.rotation.y = v * 1.5; }); k.b(0.08, 0.14, 0.05, 0.42, 0.15, 0.05, DARK); k.lit(0.03, 0.03, 0.005, 0.42, 0.18, 0.077, GREEN); }],
  'le-hottub': [0.6, 0.7, 11.8, 0, [2.0, 0.5, 2.0], (k) => { k.lit(0.14, 0.05, 0.02, 0, -0.16, 0.86, '#ff9a5a'); k.b(0.18, 0.09, 0.03, 0, -0.16, 0.845, DARK); k.flow({ from: [0, -0.1, 0], to: [0, 0.12, 0], n: 40, spread: 0.62, size: 0.06, speed: 0.9, colour: '#eaf7fb' }); k.flow({ from: [0, 0.1, 0], to: [0.15, 1.0, 0], n: 16, spread: 0.5, size: 0.3, speed: 0.22, colour: '#f2f5f5', opacity: 0.16 }); }, [0, -0.35, 0]],
  'le-pergola': [11.3, 2.2, 12.0, 0, [2.6, 0.24, 2.6], (k) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.b(0.1, 2.2, 0.1, sx * 1.25, -1.1, sz * 1.25, WOOD); for (const s of [-1, 1]) { k.b(2.7, 0.12, 0.08, 0, 0, s * 1.25, WOOD); k.b(0.08, 0.12, 2.6, s * 1.25, 0, 0, WOOD); } for (let i = 0; i < 9; i++) { const g = k.part(); box(g, 2.4, 0.015, 0.24, 0, 0, 0, colour('#a98a62')); g.position.z = -1.08 + i * 0.27; k.move(g, (on) => { g.rotation.x = on ? 1.1 : 0.1; }); } }],
  'le-speakers': [10.12, 1.75, 10.82, 0.5, [0.24, 0.34, 0.24], (k) => { k.flow({ from: [0, 0, 0.12], to: [0.1, 0.5, 0.9], n: 5, spread: 0.25, size: 0.13, speed: 0.22, colour: '#ffd479', kind: 'note' }); k.b(0.16, 0.26, 0.14, 0, 0, 0, '#5a4a3a'); k.c(0.05, 0.01, 0, -0.05, 0.072, DARK, { rx: E }); k.lit(0.02, 0.01, 0.004, 0, 0.09, 0.072, GREEN); }],
  'le-bbq': [11.9, 0.95, 11.35, 0.2, [1.3, 1.2, 0.8], (k) => { k.b(0.09, 0.06, 0.05, 0.38, 0.13, 0.36, DARK); k.lit(0.07, 0.035, 0.005, 0.38, 0.135, 0.387, '#ff6a5a'); }, [0, -0.25, 0]],
  // The lawn
  'gl-path': [7.0, 0.3, 14.6, 0, [0.24, 0.6, 0.24], (k) => { for (let i = 0; i < 5; i++) for (const s of [0, -1.8]) { k.c(0.02, 0.4, s, -0.1, i * 1.5, DARK); k.lit(0.07, 0.09, 0.07, s, 0.13, i * 1.5, AMBER); k.c(0.06, 0.02, s, 0.19, i * 1.5, DARK); } }],
  'gl-festoon': [3.0, 1.8, 13.4, 0, [0.4, 0.8, 0.4], (k) => { for (const x of [0, 6.2]) k.b(0.07, 2.4, 0.07, x, -0.6, 0, WOOD); for (let i = 0; i <= 14; i++) { const t = i / 14; const y = 0.55 - Math.sin(t * S) * 0.35; k.b(0.46, 0.008, 0.008, t * 6.2, y + 0.05, 0, DARK, { rz: -Math.cos(t * S) * 0.17 }); k.lit(0.05, 0.07, 0.05, t * 6.2, y, 0, [AMBER, '#ff8f7a', GREEN, BLUE][i % 4]); } }],
  'gs-beam': [-2.6, 0.5, 14.6, E, [0.24, 1.0, 0.24], (k) => { k.b(0.08, 0.95, 0.08, 0, -0.03, 0, DARK); k.lit(0.05, 0.3, 0.006, 0, 0.2, 0.042, '#ff6a5a'); }],
  'le-pool': [-0.7, 0.25, 15.6, 0, [2.2, 0.56, 2.2], (k) => { k.c(1.0, 0.4, 0, -0.05, 0, '#4f9ac0'); k.c(1.02, 0.05, 0, 0.15, 0, '#f0d25a'); k.c(0.93, 0.02, 0, 0.17, 0, '#a8dcea', { roughness: 0.15 }); k.b(0.24, 0.3, 0.2, 1.15, -0.1, 0.2, WHITE); k.lit(0.08, 0.04, 0.005, 1.15, -0.03, 0.303, '#ff9a5a'); }],
  'gr-mower': [4.2, 0.14, 17.2, 0, [0.6, 0.32, 0.7], (k) => { const g = k.part(); box(g, 0.42, 0.14, 0.55, 0, 0, 0, colour('#2f5f4a')); box(g, 0.3, 0.07, 0.36, 0, 0.09, -0.04, colour('#e08a2a')); for (const s of [-1, 1]) cylinder(g, 0.11, 0.05, s * 0.23, -0.03, -0.17, colour(DARK), { rz: E }); k.roam(g, 1.9, 0.4); k.lit(0.06, 0.012, 0.03, 0, 0.13, 0.05, GREEN, g); k.flow({ from: [0, 0.05, -0.25], to: [0, 0.02, -0.7], n: 8, spread: 0.1, arc: 0.18, size: 0.035, speed: 1.6, colour: '#7da456', kind: 'crumb' }, g); }],
  'wild-feeder': [2.0, 1.55, 18.6, 0, [0.44, 0.5, 0.44], (k) => { k.b(0.05, 1.5, 0.05, 0, -0.8, 0, WOOD); k.b(0.36, 0.02, 0.3, 0, -0.05, 0, WOOD); k.b(0.42, 0.03, 0.36, 0, 0.22, 0, '#7a4a3a'); for (const s of [-1, 1]) k.b(0.025, 0.26, 0.025, s * 0.15, 0.08, -0.1, WOOD); k.b(0.05, 0.05, 0.05, 0, 0.18, -0.08, DARK); k.lit(0.012, 0.012, 0.004, 0, 0.18, -0.053, '#ff6a5a'); k.b(0.07, 0.07, 0.12, 0.05, 0, 0.03, '#7d8894'); k.b(0.05, 0.05, 0.05, 0.05, 0.06, 0.09, '#5f7a88'); }],
  'wild-hedgehog': [-2.2, 0.2, 18.4, E, [0.6, 0.44, 0.5], (k) => { k.b(0.5, 0.28, 0.4, 0, -0.05, 0, WOOD); k.b(0.56, 0.03, 0.46, 0, 0.11, 0, '#5f7f4a'); k.b(0.14, 0.14, 0.01, 0.1, -0.11, 0.2, DARK); k.b(0.05, 0.05, 0.06, -0.12, 0, 0.22, DARK); k.lit(0.012, 0.012, 0.004, -0.12, 0.01, 0.252, '#ff6a5a'); }],
  // The weather station: two poles
  'wx-rain': [0.2, 0.9, 20.2, 0, [0.26, 0.34, 0.26], (k) => { k.c(0.025, 2.3, 0, 0.25, -0.1, GREY); k.c(0.07, 0.2, 0, 0, 0, WHITE, { top: 0.09 }); k.lit(0.03, 0.02, 0.005, 0, 0, 0.078, BLUE); }],
  'wx-temp': [0.2, 1.4, 20.2, 0, [0.28, 0.3, 0.28], (k) => { for (let i = 0; i < 5; i++) k.c(0.09, 0.02, 0, -0.08 + i * 0.04, 0, WHITE, { top: 0.07 }); k.lit(0.03, 0.012, 0.01, 0, -0.1, 0.05, GREEN); }],
  'wx-wind': [0.2, 2.35, 20.1, 0, [0.44, 0.24, 0.44], (k) => { const g = k.part(); for (let i = 0; i < 3; i++) { const a = new T.Group(); a.rotation.y = (i * S * 2) / 3; box(a, 0.16, 0.01, 0.01, 0.08, 0.06, 0, colour(DARK)); cylinder(a, 0.035, 0.05, 0.17, 0.06, 0, colour(DARK), { rx: E, top: 0.012 }); g.add(a); } k.spin(g, 'y', 6, true); k.lit(0.03, 0.012, 0.01, 0, -0.03, 0.03, GREEN); }],
  'wx-uv': [1.0, 1.1, 20.2, 0, [0.26, 0.26, 0.26], (k) => { k.c(0.025, 2.0, 0, -0.05, -0.1, GREY); k.b(0.12, 0.06, 0.12, 0, 0, 0, WHITE); k.c(0.03, 0.03, 0, 0.045, 0, '#e8e6ff', { top: 0.015 }); k.lit(0.03, 0.012, 0.005, 0, 0, 0.062, '#d59aff'); }],
  'wx-air': [1.0, 1.5, 20.2, 0, [0.24, 0.26, 0.24], (k) => { k.b(0.12, 0.16, 0.08, 0, 0, 0, WHITE); for (let i = 0; i < 3; i++) k.b(0.08, 0.008, 0.004, 0, -0.04 + i * 0.02, 0.042, DARK); k.lit(0.03, 0.02, 0.005, 0, 0.05, 0.042, GREEN); }],
  'wx-lightning': [1.0, 1.95, 20.1, 0, [0.24, 0.32, 0.24], (k) => { k.c(0.05, 0.1, 0, 0, 0, DARK); k.c(0.005, 0.3, 0, 0.18, 0, GREY); k.lit(0.03, 0.03, 0.005, 0, 0, 0.05, AMBER); }],
  // The pond
  'aq-pump': [10.9, 0.12, 16.2, 0, [0.4, 0.34, 0.4], (k) => { k.b(0.24, 0.16, 0.2, 0, 0, 0, DARK); k.lit(0.05, 0.02, 0.005, 0, 0.03, 0.102, BLUE); const g = k.part(); cylinder(g, 0.015, 0.5, 0, 0.25, 1.1, colour('#d8f0f8', GLASS), { top: 0.05 }); k.move(g, (v) => { g.visible = v > 0.02; g.scale.y = Math.max(0.02, v); }); k.flow({ from: [0, 0.5, 1.1], to: [0.35, 0.05, 1.45], n: 18, spread: 0.32, arc: 0.12, size: 0.05, speed: 1.1, kind: 'drop' }); }],
  'aq-temp': [12.1, 0.12, 16.6, 0, [0.28, 0.3, 0.28], (k) => { k.c(0.05, 0.09, 0, 0, 0.12, '#f0d25a'); k.c(0.012, 0.12, 0, 0.09, 0.12, WHITE); k.lit(0.02, 0.02, 0.02, 0, 0.16, 0.12, GREEN); }],
  'aq-flood': [12.9, 0, 18.4, 0, [0.24, 0.6, 0.24], stake(0.4, WHITE, BLUE)],
  // Things that grow
  'wat-valves': [7.4, 0.12, 21.0, 0, [0.46, 0.34, 0.34], (k) => { for (const [x, z] of [[-3.6, -3.4], [-0.6, -4.6], [-2.2, -6.2]]) { const g = k.part(); cylinder(g, 0.02, 0.16, 0, 0.02, 0, colour(DARK)); g.position.set(x, 0, z); k.move(g, (v) => { g.position.y = -0.2 + v * 0.2; }); for (const [dx, dz] of [[1.1, 0.3], [-1, 0.5], [0.1, -1.1]]) k.flow({ from: [x, 0.05, z], to: [x + dx, -0.1, z + dz], n: 14, spread: 0.14, arc: 0.55, size: 0.055, speed: 0.9, kind: 'drop' }); } k.b(0.4, 0.16, 0.26, 0, -0.02, 0, '#3f6f4a'); for (let i = 0; i < 3; i++) { k.c(0.03, 0.06, -0.12 + i * 0.12, 0.09, 0, DARK); k.lit(0.02, 0.008, 0.02, -0.12 + i * 0.12, 0.124, 0, BLUE); } }],
  'wat-drip': [8.7, 0.3, 20.35, 0, [1.4, 0.24, 0.3], (k) => { for (let i = 0; i < 4; i++) k.flow({ from: [-0.8 + i * 0.66, 0, 0.02], to: [-0.8 + i * 0.66, -0.16, 0.04], n: 3, spread: 0.01, size: 0.03, speed: 0.7, kind: 'drop' }); k.c(0.012, 2.3, 0.2, 0.03, 0, DARK, { rz: E }); for (let i = 0; i < 7; i++) k.lit(0.018, 0.03, 0.018, -0.8 + i * 0.33, 0.005, 0.01, BLUE); }],
  'wat-soil': [9.6, 0.28, 21.1, 0, [0.22, 0.44, 0.22], stake(0.26)],
  'gr-vents': [2.6, 1.55, 21.55, S, [0.9, 0.5, 0.4], (k) => { const g = k.part(); box(g, 0.8, 0.02, 0.4, 0, 0, 0.2, colour('#cfe8e0', GLASS)); box(g, 0.8, 0.03, 0.03, 0, 0, 0.4, colour(WHITE)); g.position.set(0, 0.1, 0); k.move(g, (v) => { g.rotation.x = 0.5 - v; }); k.lit(0.04, 0.02, 0.01, 0.3, -0.02, 0.02, GREEN); }, [0, 0, 0.15]],
  'gr-heater': [3.5, 0.25, 21.45, S, [0.4, 0.5, 0.36], (k) => { k.b(0.26, 0.34, 0.16, 0, -0.03, 0, '#c9553f'); for (let i = 0; i < 4; i++) k.b(0.2, 0.01, 0.006, 0, -0.12 + i * 0.04, 0.083, DARK); k.lit(0.08, 0.03, 0.005, 0, 0.09, 0.083, '#ff9a5a'); }],
  'gr-compost': [5.4, 0.45, 22.7, S, [1.1, 0.95, 1.0], (k) => { for (let i = 0; i < 4; i++) { for (const s of [-1, 1]) { k.b(1.0, 0.16, 0.03, 0, -0.32 + i * 0.2, s * 0.45, WOOD); k.b(0.03, 0.16, 0.9, s * 0.5, -0.32 + i * 0.2, 0, WOOD); } } k.b(0.94, 0.6, 0.86, 0, -0.1, 0, '#4a3826'); k.c(0.012, 0.4, 0.1, 0.35, 0.1, GREY); k.c(0.06, 0.03, 0.1, 0.55, 0.1, WHITE, { rx: E }); k.lit(0.05, 0.03, 0.01, 0.1, 0.55, 0.115, '#ff9a5a'); }],
  'wild-birdbox': [10.45, 1.58, 22.2, S, [0.3, 0.4, 0.3], (k) => { k.b(0.18, 0.24, 0.16, 0, 0, 0, WOOD); k.b(0.24, 0.025, 0.24, 0, 0.135, 0.02, '#7a4a3a', { rx: 0.25 }); k.c(0.028, 0.01, 0, 0.04, 0.081, DARK, { rx: E }); k.lit(0.012, 0.012, 0.004, 0.06, 0.09, 0.082, '#ff6a5a'); }],
  'gs-shed': [13.2, 1.15, 20.5, S, [0.9, 1.9, 0.2], (k) => { k.b(0.03, 0.1, 0.025, 0.3, 0.5, 0.02, WHITE); k.b(0.025, 0.06, 0.025, 0.34, 0.5, 0.02, WHITE); k.lit(0.012, 0.012, 0.004, 0.3, 0.53, 0.034, GREEN); }, [0, -0.2, 0]],
  'wild-coop': [-1.4, 0.75, 20.9, S, [1.5, 1.2, 0.3], (k) => { k.b(0.1, 0.14, 0.05, -0.35, 0.1, 0.05, DARK); k.lit(0.05, 0.03, 0.005, -0.35, 0.12, 0.077, GREEN); const g = k.part(); box(g, 0.3, 0.36, 0.02, 0, 0, 0.05, colour('#c9553f')); g.position.set(0.05, -0.3, 0); k.move(g, (v) => { g.position.y = -0.3 + v * 0.34; }); for (const [i, c] of [[0, '#b8713f'], [1, '#e8e0cc'], [2, '#7a4a3a']]) { const hen = k.part(); box(hen, 0.12, 0.13, 0.2, 0, 0.15, 0, colour(c)); box(hen, 0.07, 0.1, 0.07, 0, 0.26, 0.1, colour(c)); box(hen, 0.02, 0.03, 0.05, 0, 0.33, 0.1, colour('#c0392b')); box(hen, 0.02, 0.02, 0.04, 0, 0.26, 0.15, colour('#e0a030')); hen.rotation.y = i * 2 - 1.6; k.move(hen, (v) => { hen.position.set(0.05 + (i - 1) * 0.42 * v, -0.75, -0.3 + v * (1.0 + i * 0.24)); hen.visible = v > 0.2; }); } }, [0, -0.1, 0]],
};
const GARAGE = {
  'sec-garage': [0, 2.68, 4.2, 0, [0.5, 0.36, 0.5], (k) => { k.b(0.32, 0.16, 0.42, 0, 0.05, 0, WHITE); k.c(0.015, 0.2, 0, 0.2, 0, GREY); k.b(0.05, 0.03, 2.4, 0, -0.03, 1.2, GREY); k.lit(0.12, 0.012, 0.12, 0, -0.035, -0.08, AMBER); }],
  'sec-autodoor': [2.85, 1.75, 6.93, S, [0.24, 0.26, 0.16], watcher],
  'safe-freezer': [2.05, 1.35, 0.73, 0, [0.22, 0.18, 0.1], (k) => { k.b(0.12, 0.08, 0.02, 0, 0, 0.01, WHITE); k.lit(0.08, 0.035, 0.004, 0, 0.005, 0.022, BLUE); }],
  'energy-ev': [-2.62, 1.12, 7.22, 0, [0.36, 0.56, 0.24], (k) => { k.b(0.24, 0.38, 0.1, 0, 0, 0.05, WHITE); k.lit(0.12, 0.02, 0.006, 0, 0.1, 0.102, GREEN); k.b(0.06, 0.09, 0.07, 0, -0.06, 0.12, DARK); k.ring(0.13, 0.018, 0, -0.32, 0.07, DARK); }],
  'gl-security': [-2.62, 2.15, 7.22, 0, [0.3, 0.3, 0.26], (k) => { k.b(0.2, 0.12, 0.06, 0, 0, 0.09, DARK, { rx: 0.3 }); k.lit(0.17, 0.09, 0.01, 0, -0.006, 0.125, '#fff6d8'); k.c(0.03, 0.04, 0, -0.11, 0.05, WHITE); }],
  'acc-parcelbox': [-3.1, 0.4, 11.0, E, [0.7, 0.86, 0.6], (k) => { k.b(0.6, 0.76, 0.48, 0, 0, 0, '#3f5f7a'); const g = k.part(); box(g, 0.64, 0.03, 0.52, 0, 0, 0.26, colour(DARK)); g.position.set(0, 0.4, -0.26); k.move(g, (v) => { g.rotation.x = -v * 1.2; }); k.b(0.08, 0.12, 0.03, 0.2, 0.1, 0.25, DARK); k.lit(0.03, 0.03, 0.005, 0.2, 0.12, 0.267, GREEN); }],
  'gs-drive': [-2.85, 0, 13.4, E, [0.26, 0.76, 0.26], stake(0.55, DARK, '#ff6a5a')],
  'go-bin': [3.3, 1.12, 7.75, -0.3, [0.22, 0.14, 0.22], puck(0.045, GREEN)],
  'go-motorbike': [2.9, 0.03, 11.6, 0, [0.4, 0.2, 0.4], (k) => { k.c(0.12, 0.03, 0, 0, 0, DARK); k.lit(0.05, 0.006, 0.05, 0, 0.018, 0, GREEN); }],
};

const UNSMART_BUT_LIT = new Set(['light-strip', 'light-porch', 'bed-sunrise', 'fun-tv', 'win-skylight', 'gl-path', 'gl-festoon', 'gl-security', 'le-hottub']);
const DOTS = {
  on: [new T.SphereGeometry(0.013, 10, 8), new T.MeshBasicMaterial({ color: '#7ddc96', toneMapped: false })],
  off: [new T.TorusGeometry(0.012, 0.003, 6, 14), new T.MeshBasicMaterial({ color: '#9aa6ad', toneMapped: false })],
  lost: [new T.ConeGeometry(0.018, 0.028, 3), new T.MeshBasicMaterial({ color: '#f5c04e', toneMapped: false })],
};
const near = (a, b) => (Math.abs(a - b) < 0.001 ? b : a);

function buildSet(parent, table) {
  const still = new T.Group();
  const moving = [];
  const things = [];
  for (const [id, [x, y, z, ry, size, draw, middle = [0, 0, 0]]] of Object.entries(table)) {
    if (!smartThings.has(id)) throw new Error(`No smart thing called ${id}`);
    const [fixed, live] = [new T.Group(), new T.Group()];
    for (const g of [fixed, live]) { g.position.set(x, y, z); g.rotation.y = ry; }
    still.add(fixed);
    parent.add(live);
    const lit = [];
    const poses = [];
    draw({
      b: (w, h, d, bx, by, bz, c, more) => box(fixed, w, h, d, bx, by, bz, colour(c), more),
      c: (r, h, cx, cy, cz, c, more = {}) => cylinder(fixed, r, h, cx, cy, cz, colour(c, more.roughness ? { roughness: more.roughness } : {}), more),
      ring: (r, thick, cx, cy, cz, c) => { const o = new T.Mesh(new T.TorusGeometry(r, thick, 6, 20), colour(c)); o.position.set(cx, cy, cz); fixed.add(o); },
      lit: (w, h, d, bx, by, bz, c, onto = live) => { const o = box(onto, w, h, d, bx, by, bz, new T.MeshBasicMaterial({ color: c, toneMapped: false }), { cast: false }); lit.push([o.material, new T.Color(c), new T.Color(c).multiplyScalar(0.12).lerp(new T.Color('#20262a'), 0.6)]); },
      part: () => { const g = new T.Group(); live.add(g); return g; },
      move: (g, pose) => { poses.push(pose); pose(0); },
      flow: (what, onto = live) => { const f = flow(what); f.o.visible = false; onto.add(f.o); poses.push((v) => { f.o.visible = v > 0.5; }); moving.push({ id, go: f.go }); },
      spin: (g, axis, speed, always) => moving.push({ id, always, go: (t) => { g.rotation[axis] = (t * speed) % (Math.PI * 2); } }),
      wave: (g, axis, much, speed) => moving.push({ id, go: (t) => { g.rotation[axis] = Math.sin(t * speed) * much * Math.max(0, Math.sin(t * 0.31)); } }),
      roam: (g, far, speed) => moving.push({ id, go: (t) => { const a = t * speed; const px = Math.sin(a) * far; const pz = Math.sin(a * 2) * far * 0.5; g.rotation.y = Math.atan2(px - g.position.x, pz - g.position.z); g.position.x = px; g.position.z = pz; hit.position.set(px, hit.position.y, pz); dot.position.set(px, dot.position.y, pz); } }),
    });
    const hit = hitBox(live, ...size, ...middle);
    Object.assign(hit.userData, { kind: 'thing', uid: id });
    const dot = new T.Mesh(...DOTS.on);
    dot.position.set(near(middle[0], 0), middle[1] + size[1] / 2 + 0.03, middle[2]);
    dot.visible = false;
    live.add(dot);
    things.push({ id, hit, dot, lit, poses, shown: null, v: 0, goal: 0 });
  }
  parent.add(bake(still));
  return { things, moving };
}

/** The motion sensors. They keep the light on for a while, in case you are only standing still. */
const LINGER = 6000;
const SEES = Object.fromEntries(['pir-hall', 'pir-stairs', 'pir-landing'].map((id) => [id, { x: HOUSE[id][0], z: HOUSE[id][2], upstairs: HOUSE[id][1] > UPSTAIRS }]));

export function createThings(houseGroup, scene) {
  const sets = { house: buildSet(houseGroup, HOUSE), garage: buildSet(scene, GARAGE) };
  const on = new Map();
  let signature = '';
  let first = true;
  const seen = new Set(); // the motion sensors that can see you
  const glow = (t) => { const bright = t.shown && (!SEES[t.id] || seen.has(t.id)); for (const [material, lit, dull] of t.lit) material.color.copy(bright ? lit : dull); };
  const all = Object.values(sets).flatMap(({ things }) => things);
  /** Lights what is lit. hears: whether Home Assistant can reach a thing. Returns true if anything looks different. */
  function sync(state, hears, mains) {
    const next = JSON.stringify([state.smart, state.doorOpen, Object.keys(state.smart).filter(hears), mains]);
    if (next === signature) return false;
    signature = next;
    for (const { things } of Object.values(sets)) for (const t of things) {
      const set = isOn(state, t.id);
      const works = set !== undefined && hears(t.id);
      const shown = mains && (set === undefined ? UNSMART_BUT_LIT.has(t.id) : set && works);
      on.set(t.id, shown);
      t.dot.visible = set !== undefined;
      if (t.dot.visible) [t.dot.geometry, t.dot.material] = DOTS[!works || !mains ? 'lost' : set ? 'on' : 'off'];
      t.goal = set !== undefined && shown ? 1 : 0;
      if (first) { t.v = t.goal; for (const pose of t.poses) pose(t.v); }
      if (t.shown === shown) continue;
      t.shown = shown;
      glow(t);
    }
    first = false;
    return true;
  }
  function animate(time, area) { for (const m of sets[area].moving) if (m.always || on.get(m.id)) m.go(time); }
  /** Moves whatever is part way between open and shut. Returns true while anything is. */
  function settle(dt, snap) {
    let busy = false;
    for (const t of all) {
      if (t.v === t.goal) continue;
      t.v = snap || Math.abs(t.goal - t.v) < dt / 0.9 ? t.goal : t.v + Math.sign(t.goal - t.v) * (dt / 0.9);
      const eased = t.v * t.v * (3 - 2 * t.v);
      for (const pose of t.poses) pose(eased);
      busy ||= t.poses.length > 0;
    }
    return busy;
  }
  /** Tells the motion sensors where somebody indoors is walking, or null if they are not. Returns the ones that have just noticed, and whether any have stopped. */
  function watch(at, now) {
    const fresh = [];
    let gone = false;
    for (const t of sets.house.things) {
      const eye = SEES[t.id];
      if (!eye) continue;
      const near = at && on.get(t.id) && at.upstairs === eye.upstairs && at.x > 4.8 && at.x < 7.4 && Math.hypot(at.x - eye.x, at.z - eye.z) < 2.7 && at.z < 4.6;
      if (near) t.until = now + LINGER;
      const sees = Boolean(on.get(t.id)) && now < (t.until ?? 0);
      if (sees === seen.has(t.id)) continue;
      if (sees) { seen.add(t.id); fresh.push(t.id); } else { seen.delete(t.id); gone = true; }
      glow(t);
    }
    return { fresh, gone };
  }
  /** Where a thing is, for showing what it did, or null if it is in the other building. */
  function whereIs(id, area, out) { const t = sets[area].things.find((x) => x.id === id); return t ? t.hit.getWorldPosition(out) : null; }
  return { sync, animate, settle, whereIs, watch, sees: (id) => seen.has(id), lit: (id) => on.get(id), targets: (area) => sets[area].things.map((t) => t.hit) };
}
export const PLACED = [...Object.keys(HOUSE), ...Object.keys(GARAGE)];
