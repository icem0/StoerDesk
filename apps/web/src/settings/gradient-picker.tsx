import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { BackgroundGradient } from '@stoerdesk/shared'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

/**
 * The background gradient under „Darstellung“. Instead of a select and a hex
 * field the administrator switches the gradient on, picks its colour from a row
 * of swatches (or any tone with the rainbow swatch), chooses linear or radial in
 * a segmented control and turns the direction of the linear gradient with a
 * slider whose arrow shows where the colour runs to. Every pick is a valid
 * value, so the part needs no error line of its own.
 */

/** Colours that carry a gradient well over the dark and the light page. */
const GRADIENT_SWATCHES = [
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#d946ef',
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#64748b',
] as const

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

const swatchClass =
  'relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-600 text-white transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:cursor-not-allowed disabled:opacity-50'

/** The ring of the swatch that is picked: a gap in the card colour, then the accent. */
const pickedRing = 'shadow-[0_0_0_2px_var(--color-slate-900),0_0_0_4px_var(--brand-accent)]'

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 drop-shadow-[0_0_1.5px_rgba(0,0,0,0.9)]"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function GradientPicker(props: {
  kind: BackgroundGradient
  color: string
  angle: number
  accent: string
  disabled: boolean
  onKind: (kind: BackgroundGradient) => void
  onColor: (color: string) => void
  onAngle: (angle: number) => void
}) {
  const { t } = useTranslation('common')
  // The kind the switch brings back after it was off: the last one used.
  const [lastKind, setLastKind] = useState<Exclude<BackgroundGradient, 'none'>>(
    props.kind === 'none' ? 'linear' : props.kind,
  )
  const on = props.kind !== 'none'
  const shownColor = HEX_COLOR.test(props.color) ? props.color : props.accent
  const isPreset = (GRADIENT_SWATCHES as readonly string[]).includes(props.color)
  const isCustom = props.color !== '' && !isPreset

  const pickKind = (kind: Exclude<BackgroundGradient, 'none'>) => {
    setLastKind(kind)
    props.onKind(kind)
  }

  return (
    <div className="flex flex-col gap-4" data-testid="gradient-picker">
      <div className="flex items-center gap-1">
        <label className="flex min-h-11 flex-1 cursor-pointer items-center justify-between gap-3 text-sm">
          <span>{t('branding.field.backgroundGradient')}</span>
          <input
            type="checkbox"
            role="switch"
            name="backgroundGradientOn"
            className="peer sr-only"
            checked={on}
            disabled={props.disabled}
            onChange={(event) => props.onKind(event.target.checked ? lastKind : 'none')}
          />
          <span
            aria-hidden="true"
            className="relative h-7 w-12 shrink-0 rounded-full border border-slate-600 bg-slate-800 transition-colors peer-checked:border-transparent peer-checked:bg-accent-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-400 peer-disabled:opacity-50 after:absolute after:left-0.5 after:top-0.5 after:h-5.5 after:w-5.5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
          />
        </label>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('branding.field.backgroundGradient')}
          text={t('branding.hintBackgroundGradient')}
        />
      </div>

      {on ? (
        <div className="flex flex-col gap-4 border-l-2 border-slate-700 pl-3 sm:pl-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-slate-400">{t('branding.gradientPicker.color')}</span>
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label={t('branding.gradientPicker.color')}
            >
              <button
                type="button"
                role="radio"
                aria-checked={props.color === ''}
                aria-label={t('branding.gradientPicker.accent')}
                title={t('branding.gradientPicker.accent')}
                disabled={props.disabled}
                className={`${swatchClass} ${props.color === '' ? pickedRing : ''}`}
                style={{
                  background: `linear-gradient(135deg, transparent 46%, rgb(148 163 184 / 0.9) 46% 54%, transparent 54%), ${props.accent}`,
                }}
                onClick={() => props.onColor('')}
              >
                {props.color === '' ? <Check /> : null}
              </button>
              {GRADIENT_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  role="radio"
                  aria-checked={props.color === swatch}
                  aria-label={t('branding.gradientPicker.pick', { color: swatch })}
                  title={swatch}
                  disabled={props.disabled}
                  className={`${swatchClass} ${props.color === swatch ? pickedRing : ''}`}
                  style={{ backgroundColor: swatch }}
                  onClick={() => props.onColor(swatch)}
                >
                  {props.color === swatch ? <Check /> : null}
                </button>
              ))}
              <label
                title={t('branding.picker.gradientColor')}
                className={`${swatchClass} ${isCustom ? pickedRing : ''}`}
                style={{
                  background: isCustom
                    ? props.color
                    : 'conic-gradient(#ef4444, #eab308, #22c55e, #0ea5e9, #6366f1, #d946ef, #ef4444)',
                }}
              >
                <input
                  type="color"
                  name="gradientColorPicker"
                  aria-label={t('branding.picker.gradientColor')}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={shownColor}
                  disabled={props.disabled}
                  onChange={(event) => props.onColor(event.target.value)}
                />
                {isCustom ? (
                  <Check />
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5 drop-shadow-[0_0_1.5px_rgba(0,0,0,0.9)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3}
                    strokeLinecap="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                )}
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs text-slate-400">{t('branding.gradientPicker.kind')}</span>
            <div
              className="inline-flex self-start gap-1 rounded-lg border border-slate-700 bg-slate-950 p-1"
              role="group"
              aria-label={t('branding.gradientPicker.kind')}
            >
              {(['linear', 'radial'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={props.kind === kind}
                  disabled={props.disabled}
                  className={`min-h-10 rounded-md border px-4 text-sm transition-colors disabled:opacity-50 ${
                    props.kind === kind
                      ? 'border-slate-600 bg-slate-800 text-slate-100 shadow'
                      : 'border-transparent bg-transparent text-slate-400 hover:text-slate-200'
                  }`}
                  onClick={() => pickKind(kind)}
                >
                  {t(`branding.gradient.${kind}`)}
                </button>
              ))}
            </div>
          </div>

          {props.kind === 'linear' ? (
            <label className="flex flex-col gap-2">
              <span className="flex items-center justify-between text-xs text-slate-400">
                {t('branding.gradientPicker.angle')}
                <span className="inline-flex items-center gap-1.5 text-sm text-slate-100 tabular-nums">
                  <span
                    aria-hidden="true"
                    data-testid="gradient-angle-arrow"
                    className="inline-grid text-accent-300 transition-transform"
                    style={{ transform: `rotate(${props.angle}deg)` }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 19V5M6 11l6-6 6 6" />
                    </svg>
                  </span>
                  {`${props.angle}°`}
                </span>
              </span>
              <input
                type="range"
                name="gradientAngle"
                min={0}
                max={359}
                step={5}
                value={props.angle}
                disabled={props.disabled}
                className="h-11 w-full cursor-pointer"
                style={{ accentColor: 'var(--brand-accent)' }}
                onChange={(event) => props.onAngle(Number(event.target.value))}
              />
            </label>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
