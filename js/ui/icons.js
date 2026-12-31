// Small drawings for the laptop: one for each site, and the pictures in the shop. All original.
import { s } from './dom.js';
import { ART } from './rack.js';

const P = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const SITE = {
  home: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  services: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  trent: 'M5 5h14M12 5v9M3 17c3-3 6 3 9 0s6 3 9 0M3 21c3-3 6 3 9 0s6 3 9 0',
  storage: 'M4 6c0-3 16-3 16 0v12c0 3-16 3-16 0zM4 6c0 3 16 3 16 0M4 12c0 3 16 3 16 0',
  incidents: 'M12 3l10 18H2zM12 10v5M12 18v.2',
  security: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  learn: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  street: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 3.500h5v3h-5zM3 13v-3M21 13v-3M10 21h4',
  automation: 'M5 4h5v5H5zM14 15h5v5h-5zM10 6.5h6.5V15M7.5 9v8.5H14',
  natter: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  cluster: 'M12 3l4 2.3v4.6L12 12 8 9.9V5.3zM6 12l4 2.3v4.6L6 21l-4-2.1v-4.6zM18 12l4 2.3v4.6L18 21l-4-2.1v-4.6z',
  house: 'M4 11l8-7 8 7M6 10v10h12V10M12 17l-2.500-2.500a1.500 1.500 0 0 1 2.500-1.600 1.500 1.500 0 0 1 2.500 1.600z',
  smart: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 11V15h7v-1A6 6 0 0 0 12 3z',
  terminal: 'M3 5h18v14H3zM7 9l3 3-3 3M12 15h5',
  power: 'M13 3L5 14h6l-1 7 8-11h-6z',
  network: 'M4 10a11 11 0 0 1 16 0M7 13a7 7 0 0 1 10 0M10 16a3 3 0 0 1 4 0M12 19v.2',
  auction: 'M9 4l7 7M6.5 6.5l7 7M11.500 3l6 6-3 3-6-6zM10.500 11.500L3 19l2 2 7.500-7.500M12 21h9',
  air: 'M12 13v8M9 21h6M12 8.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7.500 15a6.500 6.500 0 0 1 0-9M16.500 15a6.500 6.500 0 0 0 0-9M4.500 18a11 11 0 0 1 0-15M19.500 18a11 11 0 0 0 0-15',
  garden: 'M4 20v-9l8-6 8 6v9zM9 20v-6h6v6M2 20h20M12 5V2',
  log: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  people: 'M8.500 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2.500 19.500a6 6 0 0 1 12 0M16 5.500a2.800 2.800 0 1 1-.5 5.400M17 13.500a5.500 5.500 0 0 1 4.500 6', person: 'M12 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM5 20a7 7 0 0 1 14 0', door: 'M5 21V3.500h11V21M3 21h18M12.500 12v.1M16 6h3v15',
  run: 'M4 20V9l8-5 8 5v11M8 20v-8h8v8M8 16h8', medal: 'M12 9a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8.5 10L5 3h5l2 4 2-4h5l-3.5 7M12 12.5v4',
  trophy: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5c0 3.5 1.5 5 4 5M17 6h3.5c0 3.5-1.5 5-4 5M12 15v3M8 21h8M9.5 18h5', save: 'M4 4h12l4 4v12H4zM8 4v5h7V4M7 20v-7h10v7',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10.5 3h3l.5 2.6 1.9.8 2.2-1.5 2.1 2.1-1.5 2.2.8 1.9 2.5.4v3l-2.5.5-.8 1.9 1.5 2.2-2.1 2.1-2.2-1.5-1.9.8-.5 2.5h-3l-.5-2.5-1.9-.8-2.2 1.5L3.800 19.100l1.500-2.200-.8-1.900L2 14.500v-3l2.500-.4.8-1.900L3.800 7l2.100-2.100 2.200 1.500 1.900-.8z',
  pad: 'M7.500 7h9a5 5 0 0 1 4.900 4l.8 4.500a2.400 2.400 0 0 1-4.300 1.700L16 15H8l-1.900 2.200a2.400 2.400 0 0 1-4.300-1.700L2.600 11a5 5 0 0 1 4.900-4zM7 11h3M8.500 9.500v3M15.500 10v.1M17.500 12v.1', sliders: 'M3 7h9M17 7h4M3 17h4M12 17h9M14.500 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9.500 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  speaker: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', note: 'M9 18V6l10-2v12M6.500 15.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 2.500-2.500zM16.500 13.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 2.500-2.500z',
  motion: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.500 2.500 0 1 1-2.500 2.500', walk: 'M13 3.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM8 13l1.500-4L13 8.500l2 3.500 3 1M12 9l-.5 5 3 3 .5 4M11 15l-1 3-3 3', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.800v.1',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', keyboard: 'M2.500 6.500h19v11h-19zM6 10v.1M9 10v.1M12 10v.1M15 10v.1M18 10v.1M7.500 14h9', screen: 'M3 4.500h18v12H3zM9 20.500h6M12 16.500v4',
  shadow: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 7h7.500M12 12h9M12 17h7.500', grid: 'M4 4h16v16H4zM4 9.300h16M4 14.600h16M9.300 4v16M14.600 4v16', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  restart: 'M5 12a7 7 0 1 0 2.200-5.100L4.500 9.500M4.500 4.500v5h5', shut: 'M5.500 5.500l13 13M18.500 5.500l-13 13', next: 'M9 5l7 7-7 7',
  radio: 'M3 9h18v11H3zM6 9l11-6M8 12a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM14 12.500h4M14 16h4', box: 'M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9', bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4', chat: 'M4 5h16v11H11l-5 4v-4H4zM9 9.500h6',
  stepback: 'M9 14.500L4 9.500l5-5M4 9.500h10.500a5 5 0 0 1 0 10H11',
  back: 'M19 12H5M11 6l-6 6 6 6', forward: 'M5 12h14M13 6l6 6-6 6',
};
export const icon = (id, size = 18) => s('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true' }, s('path', { d: SITE[id], ...P }));

// ---- Shop pictures ----
const shape = (d, attrs) => s('path', { d, 'stroke-linejoin': 'round', ...attrs });
const box = (x, y, w, h, fill, rx = 2) => s('rect', { x, y, width: w, height: h, rx, fill });
const disc = (cx, cy, r, fill) => s('circle', { cx, cy, r, fill });
/** 120 x 90, standing on y = 80. */
const SCENES = {
  solar: () => [shape('M20 66L36 22h64L88 66z', { fill: '#24476e', stroke: '#14304c', 'stroke-width': 2 }), shape('M52 22L38 66M68 22L56 66M84 22L72 66M31 37h64M26 51h66', { stroke: '#7fa7cf', 'stroke-width': 1.4, fill: 'none' }), shape('M54 66v14M44 80h22', { stroke: '#6b757a', 'stroke-width': 4 }), disc(104, 16, 8, '#eeb63c')],
  streetcab: () => [box(26, 24, 68, 54, '#2f6e48', 3), box(23, 19, 74, 7, '#24573a', 2), box(59, 28, 2, 46, '#1c452e', 0), [0, 1, 2, 3].map((i) => box(33, 32 + i * 4, 18, 1.8, '#1c452e', 0)), box(64, 48, 3, 9, '#c9d0d2', 1), box(20, 77, 80, 5, '#8f8d86', 1), disc(86, 32, 2.4, '#5fd68a')],
  generator: () => [box(20, 32, 80, 38, '#c8542f', 5), box(28, 40, 30, 22, '#2a2f31'), [32, 38, 44, 50].map((x) => box(x, 43, 2.5, 16, '#59636a', 1)), disc(80, 50, 9, '#e9e4d3'), shape('M80 50l5-4', { stroke: '#2a2f31', 'stroke-width': 2 }), shape('M22 30h76M30 30v-8h60v8', { stroke: '#2a2f31', 'stroke-width': 4, fill: 'none' }), disc(34, 74, 7, '#1d2022'), disc(86, 74, 7, '#1d2022')],
  wallbattery: () => [box(36, 10, 48, 70, '#eceae2', 6), box(36, 10, 48, 70, '#0000', 6), shape('M62 28l-9 16h7l-2 14 10-17h-7z', { fill: '#2f8a57' }), box(44, 68, 32, 4, '#2f8a57')],
  plug: () => [box(42, 34, 36, 30, '#33413a', 6), box(49, 20, 6, 15, '#c4a24a', 1), box(65, 20, 6, 15, '#c4a24a', 1), shape('M60 64v8q0 8 14 8h26', { stroke: '#33413a', 'stroke-width': 6, fill: 'none' })],
  fan: () => [disc(60, 42, 30, '#29343b'), [0, 90, 180, 270].map((a) => s('path', { d: 'M60 42q16-18 0-27-12 9 0 27', fill: '#9fb0b5', transform: `rotate(${a} 60 42)` })), disc(60, 42, 5, '#e9e4d3'), box(42, 74, 36, 6, '#29343b')],
  quiet: () => [box(24, 24, 72, 54, '#4d6b7d', 4), [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => shape(`M${31 + c * 13} ${38 + r * 11}l5-8 5 8z`, { fill: '#324b5a' })))],
  tool: () => [box(20, 40, 80, 38, '#b6402f', 5), box(20, 50, 80, 5, '#7d2a1e', 0), shape('M44 40v-10h32v10', { stroke: '#2a2f31', 'stroke-width': 5, fill: 'none' }), box(54, 47, 12, 11, '#e2c25a', 2)],
  money: () => [[0, 1, 2, 3].map((i) => box(24, 66 - i * 9, 34, 8, i % 2 ? '#d5a93b' : '#ebc664', 4)), [0, 1].map((i) => box(62, 66 - i * 9, 34, 8, i % 2 ? '#d5a93b' : '#ebc664', 4)), shape('M66 40l12-14 8 6 12-16', { stroke: '#2f8a57', 'stroke-width': 4, fill: 'none' })],
  star: () => [box(26, 14, 68, 52, '#f7f1df', 3), box(26, 14, 68, 52, '#0000', 3), [0, 1, 2].map((i) => box(36, 24 + i * 8, 36 - i * 8, 3, '#8b9a8f', 1)), shape('M78 48l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z', { fill: '#c1392b' })],
  tidy: () => [box(28, 16, 64, 62, '#d9d2bd', 3), [0, 1, 2].map((i) => [box(34, 23 + i * 18, 52, 13, '#fff', 2), box(38, 27 + i * 18, 26, 5, ['#a3281f', '#1f5c99', '#2f6e48'][i], 1)])],
  sofa: () => [box(20, 40, 80, 30, '#5d7f6d', 8), box(28, 28, 64, 26, '#76997f', 8), box(14, 38, 16, 34, '#4c6b5a', 7), box(90, 38, 16, 34, '#4c6b5a', 7), box(24, 70, 6, 8, '#3a2a1a'), box(90, 70, 6, 8, '#3a2a1a')],
  mug: () => [box(36, 32, 40, 46, '#c1392b', 6), shape('M76 42h8q8 0 8 10t-8 10h-8', { stroke: '#c1392b', 'stroke-width': 6, fill: 'none' }), shape('M46 24q-5-6 0-12M58 24q-5-6 0-12', { stroke: '#aeb8ab', 'stroke-width': 3, fill: 'none' })],
  van: () => [shape('M14 66V30h58v36zM72 40h18l14 14v12H72z', { fill: '#2f6e48' }), shape('M78 45h10l8 9H78z', { fill: '#bcd6dc' }), disc(34, 68, 9, '#1d2022'), disc(88, 68, 9, '#1d2022'), disc(34, 68, 3.5, '#aeb8ab'), disc(88, 68, 3.5, '#aeb8ab')],
  shield: () => [shape('M60 10l30 11v22c0 20-15 31-30 37-15-6-30-17-30-37V21z', { fill: '#2f5c86' }), shape('M46 45l10 10 19-21', { stroke: '#fff', 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' })],
  box: () => [shape('M22 34l38-14 38 14-38 14z', { fill: '#dcb57c' }), shape('M22 34v32l38 14V48z', { fill: '#c0935a' }), shape('M98 34v32L60 80V48z', { fill: '#a87c46' }), shape('M41 27l38 14v9l-5-2v-5L36 29z', { fill: '#efe0bd' })],
};
Object.assign(SCENES, {
  hagreen: () => [box(28, 50, 64, 28, '#e9ede9', 5), box(28, 68, 64, 10, '#cfd6cf', 5), box(34, 56, 20, 3, '#5fae7d', 1), disc(82, 58, 2.5, '#5fd68a')],
  hayellow: () => [box(28, 46, 64, 32, '#f2c230', 6), box(28, 66, 64, 12, '#d9a91c', 6), disc(82, 56, 2.5, '#fff'), box(34, 53, 24, 3, '#a87f0c', 1)],
  zbt2: () => [box(38, 70, 44, 9, '#e6e9ea', 4), box(56, 14, 9, 58, '#f4f6f6', 4), box(56, 14, 3, 58, '#d3d9da', 2), disc(74, 74, 2, '#6fb6e8')],
  zwa2: () => [box(34, 69, 52, 10, '#e6e9ea', 5), box(53, 4, 14, 67, '#f4f6f6', 6), box(53, 4, 5, 67, '#d3d9da', 3), disc(60, 8, 2.5, '#6fb6e8')],
  zbt1: () => [box(34, 48, 52, 15, '#f4f6f6', 3), box(86, 50, 14, 11, '#b9c1c4', 1), box(90, 53, 6, 2, '#59636a', 0), disc(42, 55, 2, '#6fb6e8')],
  aux2: () => [box(22, 42, 76, 36, '#eceff0', 5), box(28, 62, 12, 10, '#2a2f31', 1), box(44, 63, 8, 8, '#2a2f31', 4), box(56, 63, 8, 8, '#2a2f31', 4), box(70, 62, 20, 10, '#59636a', 1), disc(34, 50, 2, '#5fd68a')],
  voicepe: () => [box(30, 28, 60, 50, '#f4f6f6', 10), s('circle', { cx: 60, cy: 53, r: 18, fill: 'none', stroke: '#5fc6e8', 'stroke-width': 4 }), disc(60, 53, 12, '#dfe5e6'), disc(60, 53, 3, '#9aa6ab')],
});
Object.assign(SCENES, {
  shednode: () => [shape('M22 78V38l38-22 38 22v40z', { fill: '#8a6239' }), [34, 48, 62, 76, 90].map((x) => box(x, 38, 1.5, 40, '#6b4a29', 0)), shape('M16 42l44-27 44 27', { stroke: '#4a3520', 'stroke-width': 6, fill: 'none' }), box(46, 46, 28, 32, '#3a2a1a', 1), box(50, 56, 20, 10, '#dfe5e6', 2), disc(66, 61, 1.8, '#5fd68a')],
  loranode: () => [box(57, 40, 6, 40, '#8d979b', 1), box(46, 32, 28, 26, '#f4f6f6', 3), shape('M40 30l40-6v5l-40 6z', { fill: '#24476e' }), box(77, 6, 3, 40, '#22282b', 1), shape('M88 8q7 8 0 16M94 3q11 13 0 26', { stroke: '#2f8a57', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }), disc(53, 50, 2.2, '#5fd68a')],
  sdr: () => [box(26, 42, 54, 20, '#22282b', 4), box(80, 46, 16, 12, '#b9c1c4', 1), box(18, 48, 8, 8, '#c4a24a', 1), box(34, 49, 30, 2, '#59636a', 1), disc(72, 52, 2.4, '#5fd68a'), shape('M14 40q-8 12 0 24', { stroke: '#2f8a57', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' })],
  discone: () => [box(58, 30, 4, 50, '#8d979b', 1), shape('M36 28h48M42 24l36 8M42 32l36-8', { stroke: '#8d979b', 'stroke-width': 2.5 }), shape('M60 32L34 70M60 32L46 74M60 32l14 42M60 32l26 38', { stroke: '#8d979b', 'stroke-width': 2.5 }), box(59, 8, 2, 20, '#59636a', 0)],
  ltebox: () => [box(34, 40, 52, 36, '#f4f6f6', 5), box(38, 10, 5, 32, '#22282b', 2), box(77, 10, 5, 32, '#22282b', 2), [0, 1, 2, 3].map((i) => box(50 + i * 6, 62 - i * 4, 4, 6 + i * 4, i < 3 ? '#2f8a57' : '#c9d0d2', 1)), disc(42, 70, 2, '#5fd68a')],
  satdish: () => [box(57, 50, 6, 30, '#8d979b', 1), shape('M30 20q-2 40 42 40z', { fill: '#eef1f1', stroke: '#9aa6ab', 'stroke-width': 2 }), shape('M50 42l20-18', { stroke: '#59636a', 'stroke-width': 3 }), disc(71, 23, 4.5, '#22282b'), shape('M80 10q10 4 11 14M84 2q17 6 18 22', { stroke: '#2f8a57', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' })],
  poeap: () => [s('ellipse', { cx: 60, cy: 48, rx: 38, ry: 30, fill: '#eef1f1', stroke: '#b9c1c4', 'stroke-width': 2 }), s('ellipse', { cx: 60, cy: 46, rx: 30, ry: 23, fill: '#fafbfb' }), s('ellipse', { cx: 60, cy: 46, rx: 11, ry: 8.500, fill: 'none', stroke: '#5aa9ff', 'stroke-width': 3 })],
  poecam: () => [box(28, 16, 8, 44, '#c9d0d2', 2), shape('M34 38h18', { stroke: '#8d979b', 'stroke-width': 6 }), box(48, 28, 44, 24, '#f4f6f6', 8), box(82, 26, 14, 28, '#22282b', 6), disc(90, 40, 6, '#3b5568'), disc(90, 40, 2.500, '#0c1b28'), disc(56, 40, 2, '#5fd68a')],
  gpsantenna: () => [box(58, 40, 5, 40, '#8d979b', 1), shape('M44 40q0-22 16.500-22t16.500 22z', { fill: '#f4f6f6', stroke: '#b9c1c4', 'stroke-width': 1.5 }), box(42, 38, 37, 5, '#d3d9da', 2), shape('M36 26q3-14 14-19M85 26q-3-14-14-19', { stroke: '#2f8a57', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }), shape('M61 66q16 2 20 14', { stroke: '#22282b', 'stroke-width': 3, fill: 'none' })],
  gardencable: () => [[30, 23, 16].map((r) => s('circle', { cx: 60, cy: 46, r, fill: 'none', stroke: r === 23 ? '#3a4247' : '#22282b', 'stroke-width': 7 })), shape('M88 56q6 22 22 20', { stroke: '#22282b', 'stroke-width': 7, fill: 'none' }), box(106, 72, 8, 7, '#c4a24a', 1)],
  gardenradio: () => [box(57, 24, 6, 56, '#8d979b', 1), shape('M38 20q-10 14 0 28l10-4V24z', { fill: '#eef1f1', stroke: '#9aa6ab', 'stroke-width': 1.5 }), box(47, 30, 14, 8, '#59636a', 1), shape('M30 22q-7 12 0 24M22 16q-12 18 0 36', { stroke: '#2f8a57', 'stroke-width': 3, fill: 'none' })],
  gardensolar: () => [shape('M24 58L40 26h52L84 58z', { fill: '#24476e', stroke: '#14304c', 'stroke-width': 2 }), shape('M58 26L46 58M75 26l-9 32M32 42h56', { stroke: '#7fa7cf', 'stroke-width': 1.4, fill: 'none' }), shape('M14 78l46-20 46 20z', { fill: '#6b4a29' })],
  wxstation: () => [box(58, 30, 4, 50, '#8d979b', 1), shape('M36 24h48', { stroke: '#59636a', 'stroke-width': 3 }), disc(36, 24, 7, '#eef1f1'), disc(84, 24, 7, '#eef1f1'), disc(60, 18, 6, '#59636a'), [0, 1, 2, 3].map((i) => box(47, 42 + i * 5, 26, 3.5, '#eef1f1', 1.5)), shape('M60 34l22-6', { stroke: '#c1392b', 'stroke-width': 3 })],
});
const BY_EFFECT = [['circuitAdd', 'plug'], ['circuitMul', 'plug'], ['autoStart', 'generator'], ['genNoiseMul', 'quiet'], ['tankAdd', 'generator'], ['solarMul', 'solar'], ['exportMul', 'solar'], ['noiseMul', 'quiet'], ['heatMul', 'fan'], ['dustMul', 'fan'], ['fixTimeMul', 'tool'], ['deliveryMul', 'van'], ['carryMul', 'van'], ['jobMul', 'tool'], ['tidy', 'tidy'], ['incomeMul', 'money'], ['repMul', 'star'], ['approval', 'sofa'], ['sanity', 'mug']];

export function picture(def, isUpgrade) {
  let nodes;
  if (isUpgrade) nodes = SCENES[BY_EFFECT.find(([key]) => def.effects?.[key] !== undefined)?.[1] ?? (def.blocks?.length ? 'shield' : 'box')]();
  else if (def.spot) nodes = SCENES[def.id]();
  else {
    const width = def.u ? 208 : def.cells * 36;
    const [height, art] = ART[def.art](width);
    const scale = Math.min(100 / width, 68 / height, 1.7);
    nodes = s('g', { transform: `translate(${60 - (width * scale) / 2} 78) scale(${scale})` }, art);
  }
  return s('svg', { viewBox: '0 0 120 90', class: 'pic', 'aria-hidden': 'true' }, s('ellipse', { cx: 60, cy: 80, rx: 46, ry: 4, fill: '#0002' }), nodes);
}
