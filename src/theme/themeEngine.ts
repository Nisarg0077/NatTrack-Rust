import type { SystemThemeInfo } from '../types/telemetry';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSL {
  h: number;
  s: number;
  l: number;
}

function parseHex(hex: string): RGB | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

function hslHex(h: number, s: number, l: number): string {
  return rgbToHex(hslToRgb({ h, s, l }));
}

function getRelativeLuminance({ r, g, b }: RGB): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastText(hex: string): string {
  const rgb = parseHex(hex);
  if (!rgb) return '#FFFFFF';
  return getRelativeLuminance(rgb) > 0.179 ? '#0B0E14' : '#FFFFFF';
}

const MANAGED_VARS = [
  '--win-accent',
  '--win-accent-hover',
  '--win-accent-pressed',
  '--win-on-accent',
  '--win-card',
  '--win-layer',
  '--m3-primary',
  '--m3-on-primary',
  '--m3-primary-container',
  '--m3-on-primary-container',
  '--m3-secondary',
  '--m3-secondary-container',
  '--m3-on-secondary-container',
  '--m3-tertiary',
  '--m3-tertiary-container',
  '--m3-on-tertiary-container',
  '--m3-surface',
  '--m3-surface-container-low',
  '--m3-surface-container',
  '--m3-surface-container-high',
  '--m3-surface-container-highest',
  '--surface-card',
  '--surface-subtle',
];

/**
 * Optimized Theme Engine:
 * - Clears or derives WinUI 3 + Material 3 Expressive tonal palettes from OS Monet/Accent colors
 * - Avoids redundant style mutations by batching CSS custom property updates
 */
export function applyMonetTheme(
  uiTarget: 'windows' | 'android',
  isDark: boolean,
  monetEnabled: boolean,
  systemTheme: SystemThemeInfo | null
) {
  const root = document.documentElement;
  if (!monetEnabled || !systemTheme?.accent_color) {
    for (const v of MANAGED_VARS) {
      root.style.removeProperty(v);
    }
    return;
  }

  const seedRgb = parseHex(systemTheme.accent_color);
  if (!seedRgb) return;
  const seed = rgbToHsl(seedRgb);

  if (uiTarget === 'windows') {
    const sat = Math.min(95, Math.max(60, seed.s));
    const accent = isDark
      ? hslHex(seed.h, sat, 66)
      : hslHex(seed.h, Math.min(95, Math.max(68, seed.s)), 36);
    const hover = isDark
      ? hslHex(seed.h, sat, 73)
      : hslHex(seed.h, Math.min(95, Math.max(68, seed.s)), 42);
    const pressed = isDark
      ? hslHex(seed.h, sat, 58)
      : hslHex(seed.h, Math.min(95, Math.max(68, seed.s)), 30);

    // System-color surface blending over Mica backdrop (crisp high-opacity in Light mode)
    const cardRgb = hslToRgb({
      h: seed.h,
      s: isDark ? Math.min(22, seed.s * 0.35) : Math.min(20, seed.s * 0.25),
      l: isDark ? 19 : 99,
    });
    const layerRgb = hslToRgb({
      h: seed.h,
      s: isDark ? Math.min(18, seed.s * 0.25) : Math.min(24, seed.s * 0.35),
      l: isDark ? 14 : 95,
    });

    root.style.setProperty('--win-accent', accent);
    root.style.setProperty('--win-accent-hover', hover);
    root.style.setProperty('--win-accent-pressed', pressed);
    root.style.setProperty('--win-on-accent', contrastText(accent));
    root.style.setProperty(
      '--win-card',
      `rgba(${cardRgb.r}, ${cardRgb.g}, ${cardRgb.b}, ${isDark ? 0.54 : 0.86})`
    );
    root.style.setProperty(
      '--win-layer',
      `rgba(${layerRgb.r}, ${layerRgb.g}, ${layerRgb.b}, ${isDark ? 0.44 : 0.78})`
    );
    return;
  }

  // Android Material You / Material 3 Expressive Monet palette
  const primary =
    systemTheme.primary ||
    hslHex(seed.h, Math.min(92, Math.max(65, seed.s)), isDark ? 78 : 36);
  const secondary =
    systemTheme.secondary ||
    hslHex(seed.h, Math.min(50, Math.max(24, seed.s * 0.55)), isDark ? 78 : 38);
  const tertiary =
    systemTheme.tertiary ||
    hslHex((seed.h + 45) % 360, Math.min(68, Math.max(35, seed.s * 0.7)), isDark ? 80 : 38);

  const primaryRgb = parseHex(primary);
  const primaryHsl = primaryRgb ? rgbToHsl(primaryRgb) : seed;

  const primaryContainer = isDark
    ? hslHex(primaryHsl.h, Math.min(60, primaryHsl.s * 0.8), 28)
    : hslHex(primaryHsl.h, Math.min(90, Math.max(58, primaryHsl.s * 0.9)), 86);
  const onPrimaryContainer = isDark
    ? hslHex(primaryHsl.h, Math.min(85, primaryHsl.s), 90)
    : hslHex(primaryHsl.h, Math.min(90, Math.max(60, primaryHsl.s)), 14);

  const secContainer = isDark
    ? hslHex(seed.h, Math.min(28, seed.s * 0.4), 26)
    : hslHex(seed.h, Math.min(55, Math.max(28, seed.s * 0.55)), 87);
  const onSecContainer = isDark
    ? hslHex(seed.h, Math.min(45, seed.s * 0.55), 90)
    : hslHex(seed.h, Math.min(55, Math.max(30, seed.s * 0.6)), 14);

  const tertContainer = isDark
    ? hslHex((seed.h + 45) % 360, Math.min(40, seed.s * 0.55), 28)
    : hslHex((seed.h + 45) % 360, Math.min(70, Math.max(40, seed.s * 0.7)), 87);
  const onTertContainer = isDark
    ? hslHex((seed.h + 45) % 360, Math.min(70, seed.s * 0.8), 92)
    : hslHex((seed.h + 45) % 360, Math.min(75, Math.max(45, seed.s * 0.8)), 14);

  const surfHue = seed.h;
  const surfSat = isDark ? Math.min(14, seed.s * 0.22) : Math.min(24, Math.max(12, seed.s * 0.3));
  const surface = isDark
    ? systemTheme.surface || hslHex(surfHue, surfSat, 8)
    : hslHex(surfHue, surfSat, 95);
  const surfLow = isDark ? hslHex(surfHue, surfSat, 11) : '#FFFFFF';
  const surfMid = hslHex(surfHue, surfSat, isDark ? 13 : 92);
  const surfHigh = hslHex(surfHue, surfSat, isDark ? 17 : 88);
  const surfHighest = hslHex(surfHue, surfSat, isDark ? 21 : 84);

  root.style.setProperty('--m3-primary', primary);
  root.style.setProperty('--m3-on-primary', contrastText(primary));
  root.style.setProperty('--m3-primary-container', primaryContainer);
  root.style.setProperty('--m3-on-primary-container', onPrimaryContainer);
  root.style.setProperty('--m3-secondary', secondary);
  root.style.setProperty('--m3-secondary-container', secContainer);
  root.style.setProperty('--m3-on-secondary-container', onSecContainer);
  root.style.setProperty('--m3-tertiary', tertiary);
  root.style.setProperty('--m3-tertiary-container', tertContainer);
  root.style.setProperty('--m3-on-tertiary-container', onTertContainer);
  root.style.setProperty('--m3-surface', surface);
  root.style.setProperty('--m3-surface-container-low', surfLow);
  root.style.setProperty('--m3-surface-container', surfMid);
  root.style.setProperty('--m3-surface-container-high', surfHigh);
  root.style.setProperty('--m3-surface-container-highest', surfHighest);
  root.style.setProperty('--surface-card', surfLow);
  root.style.setProperty('--surface-subtle', surfHigh);
}
