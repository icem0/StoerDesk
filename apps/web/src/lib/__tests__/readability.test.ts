import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  THEME_MIX,
  contrastRatio,
  gradeOf,
  inkOnColor,
  mixOklab,
  overallGrade,
  rateReadability,
  type ReadabilityColors,
} from '../readability'

const defaults: ReadabilityColors = {
  accent: '#0ea5e9',
  background: '',
  gradient: 'none',
  gradientColor: '',
  panel: '',
  internalComment: '#7f1d1d',
}

function ratioOf(theme: 'dark' | 'light', key: string, colors: ReadabilityColors): number {
  return rateReadability(theme, colors).find((check) => check.key === key)?.ratio ?? 0
}

describe('readability', () => {
  it('calculates the contrast ratio of WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
    expect(contrastRatio('#123456', '#123456')).toBe(1)
  })

  it('grades at the borders 7, 4.5 and 3', () => {
    expect([7, 6.99, 4.5, 4.49, 3, 2.99].map(gradeOf)).toEqual([
      'veryGood', 'good', 'good', 'limited', 'limited', 'poor',
    ])
  })

  it('mixes like color-mix in oklab', () => {
    expect(mixOklab('#0ea5e9', '#ffffff', 100)).toBe('#0ea5e9')
    expect(mixOklab('#0ea5e9', '#ffffff', 0)).toBe('#ffffff')
    expect(mixOklab('#ffffff', '#000000', 50)).toBe('#636363')
  })

  it('rates a bright accent as poor on buttons and in the light links', () => {
    const colors = { ...defaults, accent: '#ffff00' }

    expect(gradeOf(ratioOf('light', 'button', colors))).toBe('poor')
    expect(gradeOf(ratioOf('light', 'accentText', colors))).toBe('poor')
    expect(overallGrade(rateReadability('light', colors))).toBe('poor')
    expect(gradeOf(ratioOf('dark', 'accentText', colors))).toBe('veryGood')
  })

  it('counts the strongest point of the gradient and the tint of the tiles', () => {
    const plain = ratioOf('dark', 'textOnPage', defaults)

    expect(
      ratioOf('dark', 'textOnPage', { ...defaults, gradient: 'linear', gradientColor: '#ffffff' }),
    ).toBeLessThan(plain)
    expect(ratioOf('dark', 'mutedOnPanel', { ...defaults, panel: '#ffffff' })).toBeLessThan(
      ratioOf('dark', 'mutedOnPanel', defaults),
    )
  })

  it('writes on a configured colour in the ink that reads better', () => {
    expect(inkOnColor('#7f1d1d')).toBe('#f1f5f9')
    expect(inkOnColor('#fde68a')).toBe('#0f172a')
    expect(inkOnColor('red')).toBe('#f1f5f9')
  })

  // The rating is only true while it mixes like the stylesheet.
  it('uses the shares of styles.css', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../styles.css'), 'utf8')
    const block = (selector: string, property: string) => {
      const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
        ([, head = '', body = '']) =>
          head
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split(',')
            .some((part) => part.trim() === selector) && body.includes(`${property}:`),
      )

      return found?.[2] ?? ''
    }
    const selectors = {
      dark: ['.shell-bg', '.theme-dark'],
      light: ['.shell-bg.theme-light', '.theme-light'],
    } as const

    for (const theme of ['dark', 'light'] as const) {
      const mix = THEME_MIX[theme]
      const [shell, ramp] = selectors[theme]
      const page = block(shell, '--shell-page')
      expect(page).toContain(`--shell-page: ${mix.page};`)
      expect(page).toContain(`--shell-tint: ${mix.pageTint}%;`)
      expect(page).toContain(`--shell-glow: ${mix.glow}%;`)
      expect(block(shell, '--card-bg')).toContain(`--card-bg: ${mix.card};`)

      const accents = block(ramp, '--accent-300')
      const step = ({ share, towards }: { share: number; towards: string }) =>
        `color-mix(in oklab, var(--brand-accent) ${share}%, ${towards});`
      expect(accents).toContain(`--accent-300: ${step(mix.accentText)}`)
      expect(accents).toContain(`--accent-600: ${step(mix.accentButton)}`)
    }

    const light = block('.theme-light', '--color-slate-100')
    expect(light).toContain(`--color-slate-100: ${THEME_MIX.light.text};`)
    expect(light).toContain(`--color-slate-400: ${THEME_MIX.light.muted};`)
  })
})
