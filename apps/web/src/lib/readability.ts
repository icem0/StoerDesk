/**
 * The readability of the colours of „Darstellung“ (WP-M78-01).
 *
 * The rating measures the colours the interface really paints, not the picked
 * hex values: `styles.css` mixes every pick into the page, the tiles and the
 * accent ramp of each theme (`color-mix(in oklab, …)`), so the same mixes are
 * calculated here. The number is the contrast ratio of WCAG 2 (1:1 … 21:1).
 */

export type Rgb = readonly [number, number, number]
export type ReadabilityTheme = 'dark' | 'light'
export type ReadabilityGrade = 'veryGood' | 'good' | 'limited' | 'poor'

export type ReadabilityKey =
  | 'textOnPage'
  | 'textOnPanel'
  | 'mutedOnPanel'
  | 'accentText'
  | 'button'
  | 'internalComment'

export interface ReadabilityCheck {
  key: ReadabilityKey
  /** The painted colours, for the sample beside the number. */
  text: string
  surface: string
  ratio: number
  grade: ReadabilityGrade
}

export interface ReadabilityColors {
  accent: string
  /** Empty: the neutral page. */
  background: string
  gradient: 'none' | 'linear' | 'radial'
  /** Empty: the gradient takes the accent. */
  gradientColor: string
  /** Empty: the neutral tile. */
  panel: string
  internalComment: string
}

/** The shares of `styles.css`; `readability.test.ts` compares them with the file. */
export const THEME_MIX = {
  dark: {
    page: '#020617',
    pageTint: 22,
    glow: 30,
    card: '#0f172a',
    accentText: { share: 62, towards: 'white' },
    accentButton: { share: 84, towards: 'black' },
    text: '#f1f5f9',
    muted: '#90a1b9',
  },
  light: {
    page: '#f8fafc',
    pageTint: 12,
    glow: 20,
    card: '#ffffff',
    accentText: { share: 74, towards: 'black' },
    accentButton: { share: 88, towards: 'black' },
    text: '#0f172a',
    muted: '#475569',
  },
} as const

/** The share of the frame colour in a tile (`--panel-tint` of the shell). */
const PANEL_TINT = 14

const LIGHT_INK = '#f1f5f9'
const DARK_INK = '#0f172a'

function parse(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16)

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function toHex(color: Rgb): string {
  return `#${color.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

function toLinear(channel: number): number {
  const value = channel / 255

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function fromLinear(value: number): number {
  const clamped = Math.min(1, Math.max(0, value))

  return 255 * (clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055)
}

function toOklab(color: Rgb): Rgb {
  const r = toLinear(color[0])
  const g = toLinear(color[1])
  const b = toLinear(color[2])
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab(color: Rgb): Rgb {
  const l = (color[0] + 0.3963377774 * color[1] + 0.2158037573 * color[2]) ** 3
  const m = (color[0] - 0.1055613458 * color[1] - 0.0638541728 * color[2]) ** 3
  const s = (color[0] - 0.0894841775 * color[1] - 1.291485548 * color[2]) ** 3

  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

function blend(a: Rgb, b: Rgb, percent: number): Rgb {
  const share = percent / 100

  return [
    a[0] * share + b[0] * (1 - share),
    a[1] * share + b[1] * (1 - share),
    a[2] * share + b[2] * (1 - share),
  ]
}

/** `color-mix(in oklab, first percent%, second)` as a hex value. */
export function mixOklab(first: string, second: string, percent: number): string {
  return toHex(fromOklab(blend(toOklab(parse(first)), toOklab(parse(second)), percent)))
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex)

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/** The contrast ratio of WCAG 2 between two `#rrggbb` colours. */
export function contrastRatio(first: string, second: string): number {
  const a = luminance(first)
  const b = luminance(second)

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** 7:1 is WCAG AAA, 4.5:1 is AA, 3:1 is enough for large text only. */
export function gradeOf(ratio: number): ReadabilityGrade {
  if (ratio >= 7) return 'veryGood'
  if (ratio >= 4.5) return 'good'
  return ratio >= 3 ? 'limited' : 'poor'
}

/**
 * The text colour that stays readable on a configured colour — the contrast
 * rule of `PLAN.md` §14. A fixed value, not a `slate` class: the light theme
 * inverts that scale, while the configured colour is the same in both themes.
 */
export function inkOnColor(color: string): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    return LIGHT_INK
  }

  return contrastRatio(LIGHT_INK, color) >= contrastRatio(DARK_INK, color) ? LIGHT_INK : DARK_INK
}

/** The rating of one theme; every colour is a valid `#rrggbb` or empty where allowed. */
export function rateReadability(
  theme: ReadabilityTheme,
  colors: ReadabilityColors,
): ReadabilityCheck[] {
  const mix = THEME_MIX[theme]
  const ends = { white: '#ffffff', black: '#000000' }

  const page = colors.background === '' ? mix.page : mixOklab(colors.background, mix.page, mix.pageTint)
  const pages = [page]
  if (colors.gradient !== 'none') {
    // The strongest point of the gradient: the browser lays it over the page.
    const glow = parse(colors.gradientColor === '' ? colors.accent : colors.gradientColor)
    pages.push(toHex(blend(glow, parse(page), mix.glow)))
  }
  const panel = colors.panel === '' ? mix.card : mixOklab(colors.panel, mix.card, PANEL_TINT)

  const accentText = mixOklab(colors.accent, ends[mix.accentText.towards], mix.accentText.share)
  const button = mixOklab(colors.accent, ends[mix.accentButton.towards], mix.accentButton.share)

  // Of several surfaces the one that reads worst counts.
  const check = (key: ReadabilityKey, text: string, surfaces: string[]): ReadabilityCheck => {
    const [worst] = surfaces
      .map((surface) => ({ surface, ratio: contrastRatio(text, surface) }))
      .sort((a, b) => a.ratio - b.ratio) as [{ surface: string; ratio: number }]

    return { key, text, surface: worst.surface, ratio: worst.ratio, grade: gradeOf(worst.ratio) }
  }

  return [
    check('textOnPage', mix.text, pages),
    check('textOnPanel', mix.text, [panel]),
    check('mutedOnPanel', mix.muted, [panel]),
    check('accentText', accentText, [...pages, panel]),
    check('button', '#ffffff', [button]),
    check('internalComment', inkOnColor(colors.internalComment), [colors.internalComment]),
  ]
}

/** The whole is as readable as its weakest place. */
export function overallGrade(checks: ReadabilityCheck[]): ReadabilityGrade {
  return gradeOf(Math.min(...checks.map((check) => check.ratio)))
}
