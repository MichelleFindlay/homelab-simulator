// Graphics choices, kept apart from the drawing so the menu can offer them without loading any 3D.
export const PRESETS = {
  low: { resolution: 65, shadows: 'off', smooth: false, textures: 1 },
  medium: { resolution: 85, shadows: 'low', smooth: true, textures: 4 },
  high: { resolution: 100, shadows: 'high', smooth: true, textures: 8 },
  ultra: { resolution: 100, shadows: 'ultra', smooth: true, textures: 16 },
};
export const CHOICES = {
  gfx: [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['custom', 'My own']],
  resolution: [[50, '50%'], [65, '65%'], [85, '85%'], [100, '100%'], [150, '150%, drawn large and shrunk']],
  shadows: [['off', 'Off'], ['low', 'Low'], ['high', 'High'], ['ultra', 'Ultra']],
  textures: [[1, 'Off'], [4, '4x'], [8, '8x'], [16, '16x']],
  fpsLimit: [[0, 'None'], [30, '30'], [60, '60'], [120, '120']],
};
export const SHADOW_SIZE = { low: 1024, high: 2048, ultra: 4096 };
export const CUSTOM = ['resolution', 'shadows', 'smooth', 'textures'];
export const DEFAULTS = { gfx: 'auto', ...PRESETS.high, brightness: 1, fov: 70, fpsLimit: 0, showFps: false };

/** What Automatic picks: Patch's word on this computer if there is one, and a gentler start on phones. */
export function autoPreset() {
  const said = window.patch?.quality;
  if (said === 'low' || said === 'medium') return said;
  return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}
const known = (key, value) => CHOICES[key].some(([v]) => v === value);
export function graphicsOf(settings) {
  const preset = PRESETS[settings.gfx === 'auto' ? autoPreset() : settings.gfx];
  const own = preset ?? { resolution: settings.resolution, shadows: settings.shadows, smooth: settings.smooth, textures: settings.textures };
  return {
    resolution: known('resolution', own.resolution) ? own.resolution : 100, shadows: known('shadows', own.shadows) ? own.shadows : 'high',
    smooth: own.smooth, textures: known('textures', own.textures) ? own.textures : 8,
    brightness: Math.min(1.8, Math.max(0.5, settings.brightness)), fov: Math.min(100, Math.max(55, settings.fov)),
  };
}
