// Every surface that is not a model: painted onto canvases, so nothing has to be downloaded.
import * as T from '../vendor/three.module.min.js';
import { s } from '../ui/dom.js';
import { ART, CELL, BAY } from '../ui/rack.js';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  return c;
}
/** How sharp textures stay at a shallow angle. New ones follow it. */
export const sharpness = { level: 8 };
export function texture(source, { repeat = null, colour = true } = {}) {
  const t = new T.CanvasTexture(source);
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  if (colour) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = sharpness.level;
  return t;
}

const speckle = (x, w, h, count, alpha) => {
  for (let k = 0; k < count; k++) {
    const v = rnd() < 0.5 ? 50 : 235;
    x.fillStyle = `rgba(${v},${v},${v - 6},${rnd() * alpha})`;
    const z = 1 + rnd() * 4;
    x.fillRect(rnd() * w, rnd() * h, z, z);
  }
};

/** Painted blockwork: 2.1 m by 1.8 m of wall, as a colour map and a bump map. */
export const blocks = {
  colour: canvas(1056, 900, (x, w, h) => {
    x.fillStyle = '#d2cec4';
    x.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) {
      const v = 236 + rnd() * 19;
      x.fillStyle = `rgb(${v},${v},${v - 3})`;
      x.fillRect(i * 264 + (row % 2) * 132 + 3, row * 112.5 + 3, 258, 106.5);
    }
  }),
  bump: canvas(1056, 900, (x, w, h) => {
    x.fillStyle = '#222';
    x.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) {
      const v = 150 + rnd() * 20;
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(i * 264 + (row % 2) * 132 + 4, row * 112.5 + 4, 256, 104.5);
    }
    speckle(x, w, h, 5000, 0.2);
  }),
};
export const concrete = canvas(1024, 1024, (x, w, h) => {
  x.fillStyle = '#a9a79f';
  x.fillRect(0, 0, w, h);
  speckle(x, w, h, 9000, 0.1);
  for (let k = 0; k < 7; k++) {
    const [px, py, r] = [100 + rnd() * 824, 100 + rnd() * 824, 30 + rnd() * 60];
    const g = x.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, 'rgba(40,36,30,.22)');
    g.addColorStop(1, 'rgba(40,36,30,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
});
export const ground = (base, count = 9000, alpha = 0.12) => canvas(512, 512, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); speckle(x, w, h, count, alpha); });
export const bricks = canvas(512, 512, (x, w, h) => {
  x.fillStyle = '#b9ae9c';
  x.fillRect(0, 0, w, h);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 5; i++) {
    x.fillStyle = `hsl(${12 + rnd() * 8} ${32 + rnd() * 10}% ${38 + rnd() * 9}%)`;
    x.fillRect(i * 128 + (row % 2) * 64 + 3, row * 32 + 3, 122, 26);
  }
});
export const tiles = canvas(512, 512, (x, w, h) => {
  x.fillStyle = '#4d3a35';
  x.fillRect(0, 0, w, h);
  for (let row = 0; row < 12; row++) for (let i = -1; i < 9; i++) {
    x.fillStyle = `hsl(12 ${16 + rnd() * 8}% ${27 + rnd() * 7}%)`;
    x.fillRect(i * 64 + (row % 2) * 32 + 1, row * 43, 62, 39);
  }
});
export const sky = (top, low) => canvas(4, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(0.5, low);
  g.addColorStop(1, low);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
});

/** Label-maker tape. */
export function label(text, { back = '#050706', ink = '#fff' } = {}) {
  const width = text.length * 19 + 24;
  return Object.assign(texture(canvas(width, 40, (x, w, h) => {
    x.fillStyle = back;
    x.fillRect(0, 0, w, h);
    x.fillStyle = ink;
    x.font = '700 30px ui-monospace, Menlo, Consolas, monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  })), { ratio: width / 40 });
}

/** Printed at home, on the good paper. */
export const certificate = (subject, ink) => texture(canvas(384, 272, (x, w, h) => {
  x.fillStyle = '#f4eedb'; x.fillRect(0, 0, w, h);
  x.strokeStyle = ink; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 2; x.strokeRect(26, 26, w - 52, h - 52);
  x.textAlign = 'center'; x.fillStyle = ink;
  x.font = '700 32px Georgia, serif'; x.fillText('CERTIFICATE', w / 2, 76);
  x.fillStyle = '#2a2a26'; x.font = 'italic 19px Georgia, serif'; x.fillText('This is to say that somebody knows about', w / 2, 112, w - 70);
  x.font = '700 30px Georgia, serif'; x.fillText(subject, w / 2, 156, w - 70);
  x.lineWidth = 2; x.strokeStyle = '#2a2a26'; x.beginPath(); x.moveTo(70, 214); x.lineTo(200, 214);
  x.moveTo(82, 206); x.bezierCurveTo(100, 176, 112, 222, 128, 198); x.bezierCurveTo(142, 180, 150, 218, 186, 196); x.stroke();
  x.fillStyle = ink; x.beginPath(); x.arc(292, 204, 27, 0, 7); x.fill();
  x.fillStyle = '#f4eedb'; x.font = '700 17px Georgia, serif'; x.fillText('ME', 292, 210);
}));

const cardboard = (x, w, h, base) => {
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  speckle(x, w, h, 900, 0.06);
};
/** The four kinds of face a parcel has: plain, taped top, and a front with a label. */
export function parcelFaces(name, kind) {
  const base = kind === 'job' ? '#8f7a5c' : '#b98d58';
  const side = canvas(256, 192, (x, w, h) => cardboard(x, w, h, base));
  const top = canvas(256, 192, (x, w, h) => { cardboard(x, w, h, base); x.fillStyle = kind === 'job' ? '#c9b25a' : '#d9c49a'; x.fillRect(0, h / 2 - 16, w, 32); });
  const front = canvas(512, 384, (x, w, h) => {
    cardboard(x, w, h, base);
    x.fillStyle = kind === 'job' ? '#c9b25a' : '#d9c49a';
    x.fillRect(w / 2 - 30, 0, 60, 70);
    x.fillStyle = '#f3f0e6';
    x.fillRect(56, 104, 400, 220);
    x.fillStyle = kind === 'job' ? '#1f5c99' : '#a3281f';
    x.fillRect(56, 104, 400, 46);
    x.fillStyle = '#fff';
    x.font = '700 30px ui-monospace, Menlo, Consolas, monospace';
    x.fillText(kind === 'job' ? 'PLEASE MEND' : kind === 'upgrade' ? 'GARAGE BITS' : 'THIS WAY UP', 74, 138);
    x.fillStyle = '#161a18';
    x.font = '700 34px ui-monospace, Menlo, Consolas, monospace';
    let line = '';
    let y = 196;
    for (const word of name.split(' ')) {
      if (`${line} ${word}`.trim().length > 18) { x.fillText(line, 74, y); y += 42; line = word; } else line = `${line} ${word}`.trim();
    }
    x.fillText(line, 74, y);
  });
  return [side, top, front].map((c) => texture(c));
}

const fronts = new Map();
/** A device's face, drawn by the same code as the laptop's picture of the lab. */
export function deviceFront(def) {
  if (fronts.has(def.id)) return fronts.get(def.id);
  const w = def.u ? BAY : def.cells * CELL;
  const [h, art] = ART[def.art](w);
  const zoom = 4;
  const drawing = s('svg', { width: w * zoom, height: h * zoom, viewBox: `0 ${-h} ${w} ${h}` }, art);
  drawing.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  for (const t of drawing.querySelectorAll('text')) { t.setAttribute('font-size', '9'); t.setAttribute('font-family', 'monospace'); t.setAttribute('font-weight', '700'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', '#9fe0b4'); }
  const face = canvas(w * zoom, h * zoom, () => {});
  const map = texture(face);
  const image = new Image();
  image.onload = () => {
    const x = face.getContext('2d');
    x.drawImage(image, 0, 0, face.width, face.height);
    if (def.u) {
      // Rack labels sit on the device, not under it.
      const tag = label(def.tag).image;
      const th = 13 * zoom;
      const tw = th * (tag.width / tag.height);
      x.drawImage(tag, face.width - 30 * zoom - tw, face.height / 2 - th / 2, tw, th);
    }
    map.needsUpdate = true;
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(drawing))}`;
  const front = { map, w, h };
  fronts.set(def.id, front);
  return front;
}

/** The edges of flattened boxes, one line for each. */
export const flatEdges = canvas(256, 256, (x, w, h) => {
  cardboard(x, w, h, '#b08a55');
  for (let y = 0; y < h; y += 16) { x.fillStyle = '#6d5230'; x.fillRect(0, y, w, 3); x.fillStyle = '#d3b27c'; x.fillRect(0, y + 3, w, 3); }
});

/** What the laptop is showing when nobody is using it. */
export const laptopScreen = canvas(512, 316, (x, w, h) => {
  x.fillStyle = '#0f1614';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#a3281f';
  x.fillRect(16, 14, 210, 28);
  x.fillStyle = '#fff';
  x.font = 'bold 18px monospace';
  x.fillText('HOME LAB SIMULATOR', 24, 34);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = '#1d2925';
    x.fillRect(16 + i * 81, 54, 75, 42);
    x.fillStyle = '#7ddc96';
    x.fillRect(22 + i * 81, 82, 26 + ((i * 29) % 36), 5);
  }
  x.fillStyle = '#c9b98f';
  x.fillRect(16, 108, 270, 190);
  x.fillStyle = '#7a5a3a';
  x.fillRect(40, 220, 220, 9);
  x.fillStyle = '#4fae6a';
  x.fillRect(70, 202, 44, 18);
  for (let i = 0; i < 5; i++) {
    x.fillStyle = '#1d2925';
    x.fillRect(300, 108 + i * 39, 196, 33);
    x.fillStyle = '#d8dfd9';
    x.fillRect(310, 118 + i * 39, 60 + ((i * 47) % 70), 5);
    x.fillStyle = '#7f8b86';
    x.fillRect(310, 129 + i * 39, 110 + ((i * 31) % 60), 4);
  }
});

/** A sticky note, in handwriting that was in a hurry. */
export const stickyNote = (text, colour) => canvas(128, 128, (x, w, h) => {
  x.fillStyle = colour;
  x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(0,0,0,.07)';
  x.fillRect(0, 0, w, 14);
  x.fillStyle = '#24303f';
  x.font = '600 17px "Segoe Print", "Bradley Hand", "Comic Neue", cursive, sans-serif';
  const lines = [''];
  for (const word of text.split(' ')) { const now = lines.at(-1); if (now && x.measureText(`${now} ${word}`).width > w - 14) lines.push(word); else lines[lines.length - 1] = now ? `${now} ${word}` : word; }
  lines.slice(0, 5).forEach((line, i) => { x.save(); x.translate(8, 34 + i * 20); x.rotate(-0.03 + (i % 2) * 0.04); x.fillText(line, 0, 0, w - 12); x.restore(); });
});
