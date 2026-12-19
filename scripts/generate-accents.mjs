import { writeFileSync } from 'node:fs'

const ACCENTS = [
  { id: 'blue', hue: 255, chroma: 0.21 },
  { id: 'teal', hue: 195, chroma: 0.16 },
  { id: 'green', hue: 145, chroma: 0.19 },
  { id: 'orange', hue: 45, chroma: 0.21 },
  { id: 'rose', hue: 15, chroma: 0.21 },
  { id: 'violet', hue: 300, chroma: 0.2 },
]

const SECONDARY_RATIO = 0.28
const TERTIARY_RATIO = 0.46
const TERTIARY_HUE_SHIFT = 60

const PRIMARY_TONES = {
  light: [
    ['primary', 0.4955, 1],
    ['on-primary', 1, 0],
    ['primary-container', 0.918, 0.36],
    ['on-primary-container', 0.24, 1.05],
    ['surface-tint', 0.4955, 1],
    ['inverse-primary', 0.835, 0.72],
  ],
  dark: [
    ['primary', 0.74, 1],
    ['on-primary', 0.325, 1.04],
    ['primary-container', 0.41, 1.02],
    ['on-primary-container', 0.918, 0.36],
    ['surface-tint', 0.74, 1],
    ['inverse-primary', 0.4955, 1],
  ],
}

const SECONDARY_TONES = {
  light: [
    ['secondary', 0.4859, 1],
    ['on-secondary', 1, 0],
    ['secondary-container', 0.9163, 1.02],
    ['on-secondary-container', 0.2272, 0.97],
  ],
  dark: [
    ['secondary', 0.8303, 1.04],
    ['on-secondary', 0.3124, 1.01],
    ['secondary-container', 0.4005, 0.95],
    ['on-secondary-container', 0.9163, 1.02],
  ],
}

const TERTIARY_TONES = {
  light: [
    ['tertiary', 0.4904, 1],
    ['on-tertiary', 1, 0],
    ['tertiary-container', 0.9184, 0.76],
    ['on-tertiary-container', 0.2323, 0.9],
  ],
  dark: [
    ['tertiary', 0.8367, 1.1],
    ['on-tertiary', 0.3171, 0.94],
    ['tertiary-container', 0.4044, 0.98],
    ['on-tertiary-container', 0.9184, 0.76],
  ],
}

const FEATURE_TONES = {
  light: [
    ['primary-surface', 0.965, 0.1],
    ['primary-line', 0.82, 0.23],
  ],
  dark: [
    ['primary-surface', 0.23, 0.1],
    ['primary-line', 0.36, 0.23],
  ],
  oled: [
    ['primary-surface', 0.172, 0.1],
    ['primary-line', 0.335, 0.23],
  ],
}

const FEATURE_OVERRIDES = {
  light: { blue: { 'primary-surface': '#ecf4ff' } },
}

const POOL_ALPHAS = {
  light: [0.32, 0.15],
  dark: [0.141, 0.05],
  oled: [0.09, 0.032],
}

function srgbFromLinear(c) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

function oklchToLinear(L, C, H) {
  const hRad = (H * Math.PI) / 180
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3
  const m = m_ ** 3
  const s = s_ ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

function inGamut(rgb) {
  return rgb.every((c) => c >= -0.0001 && c <= 1.0001)
}

function toHex(rgb) {
  return `#${rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, srgbFromLinear(c))) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

function oklchToHex(L, C, H) {
  let c = C
  while (c > 0 && !inGamut(oklchToLinear(L, c, H))) c /= 2
  return toHex(oklchToLinear(L, c, H))
}

function familyDeclarations(tones, hue, chroma, overrides = {}) {
  return tones
    .map(([role, L, scale]) => {
      const value = overrides[role] ?? oklchToHex(L, chroma * scale, hue)
      return `  --md-sys-color-${role}: ${value};`
    })
    .join('\n')
}

function palette(tones, feature, hue, chroma, featureOverrides) {
  return [
    familyDeclarations(tones.primary, hue, chroma),
    familyDeclarations(tones.secondary, hue, chroma * SECONDARY_RATIO),
    familyDeclarations(tones.tertiary, hue + TERTIARY_HUE_SHIFT, chroma * TERTIARY_RATIO),
    familyDeclarations(feature, hue, chroma, featureOverrides),
  ]
}

function primaryHex(tones, hue, chroma) {
  const [, lightness, scale] = tones[0]
  return oklchToHex(lightness, chroma * scale, hue)
}

function poolDeclarations(primary, [poolA, poolB]) {
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(primary.slice(start, start + 2), 16))
  return [
    `  --app-backdrop-pool-a: rgba(${r}, ${g}, ${b}, ${poolA});`,
    `  --app-backdrop-pool-b: rgba(${r}, ${g}, ${b}, ${poolB});`,
  ].join('\n')
}

const blocks = ACCENTS.map((accent) => {
  const light = palette(
    {
      primary: PRIMARY_TONES.light,
      secondary: SECONDARY_TONES.light,
      tertiary: TERTIARY_TONES.light,
    },
    FEATURE_TONES.light,
    accent.hue,
    accent.chroma,
    FEATURE_OVERRIDES.light[accent.id],
  ).join('\n\n')

  const dark = palette(
    {
      primary: PRIMARY_TONES.dark,
      secondary: SECONDARY_TONES.dark,
      tertiary: TERTIARY_TONES.dark,
    },
    FEATURE_TONES.dark,
    accent.hue,
    accent.chroma,
  ).join('\n\n')

  const oled = palette(
    {
      primary: PRIMARY_TONES.dark,
      secondary: SECONDARY_TONES.dark,
      tertiary: TERTIARY_TONES.dark,
    },
    FEATURE_TONES.oled,
    accent.hue,
    accent.chroma,
  ).join('\n\n')

  const lightPrimary = primaryHex(PRIMARY_TONES.light, accent.hue, accent.chroma)
  const darkPrimary = primaryHex(PRIMARY_TONES.dark, accent.hue, accent.chroma)

  return [
    `[data-theme='light'][data-accent='${accent.id}'] {\n${light}\n\n${poolDeclarations(lightPrimary, POOL_ALPHAS.light)}\n}`,
    `[data-theme='dark'][data-accent='${accent.id}'] {\n${dark}\n\n${poolDeclarations(darkPrimary, POOL_ALPHAS.dark)}\n}`,
    `[data-theme='oled'][data-accent='${accent.id}'] {\n${oled}\n\n${poolDeclarations(darkPrimary, POOL_ALPHAS.oled)}\n}`,
  ].join('\n\n')
})

const output = `${blocks.join('\n\n')}\n`
writeFileSync(new URL('../src/theme/accents.css', import.meta.url), output)
console.log(`Generated ${ACCENTS.length} accent palettes into src/theme/accents.css`)
