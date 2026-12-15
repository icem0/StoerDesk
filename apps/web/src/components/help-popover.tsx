import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { useHelpRegistry } from './help-registry'
import { helpTriggerClass } from './help-trigger'
import { Icon } from './icon'

/**
 * The explanation of a place (`specs/13-ui.md` §14.13, ADR-0060, WP-M60-17).
 *
 * One mechanism carries every explanation of the interface: a button with the
 * info symbol that opens a panel beside the place. The panel is **not** a
 * hover: a `title=` tooltip does not exist on a touch, cannot be opened by a
 * keyboard, cannot be zoomed and closes on a timer — the app is a mobile-first
 * PWA (§14.2). The panel therefore lives in the DOM and opens with a tap, with
 * a mouse and with the keyboard.
 *
 * The trigger wears a visible circle (`helpTriggerClass`) so it is found
 * without hunting for a bare glyph. The page-level help of the shell goes one
 * step further: it names itself with a visible label and a chevron, and its
 * panel carries a small heading above the text (WP-M60-15).
 *
 * Since WP-M60-17 the ⓘ beside a field or a section exists only outside the
 * shell: inside it every explanation is gathered into the one „Hilfe“ panel
 * of the header, so the forms carry no symbol at all.
 *
 * The panel hangs in the body of the document (`position: fixed`, the pattern of
 * `row-menu.tsx`), so neither a sticky header nor a scroll container clips it;
 * it opens upwards when there is no room below the trigger, follows the trigger
 * while the page scrolls and lines its edge up with the edge of the trigger on
 * the side of the screen it stands. It closes on a second click, on a click
 * beside it and on `Escape` — **never on a timer**.
 *
 * The trigger is at least 44 px high and paints the accent focus ring; the
 * text of the panel is one step above the meta text of the surface, so the
 * explanation is readable without a zoom.
 */

export interface HelpPopoverProps {
  /** The explanation itself — the caller hands over the translated text. */
  text: string
  /** The name of the field or section the explanation belongs to. */
  topic?: string
  /**
   * The accessible name of the inline trigger — the older call sites still
   * hand it over until WP-M60-17g migrates them to `topic`.
   */
  label?: string
  /** The classes of the inline trigger, used only outside the shell. */
  className?: string
}

/**
 * The explanation of a field, a section or a page (WP-M60-17).
 *
 * Inside the shell it renders **no symbol**: it hands its topic and its text
 * to the help of the header (`help-registry.tsx`) and leaves an invisible
 * anchor, so the panel of the „Hilfe“ button lists it in the order of the page.
 * Outside the shell (the public report form, the portal before the login, a
 * test) it shows its own ⓘ with the panel beside the place.
 */
export function HelpPopover({ text, topic, label, className }: HelpPopoverProps) {
  const registry = useHelpRegistry()
  const { t } = useTranslation('help')
  const id = useId()
  const anchor = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (registry === null) {
      return
    }

    registry.register({ id, topic, text, anchor: anchor.current })

    return () => registry.unregister(id)
  }, [registry, id, topic, text])

  if (registry !== null) {
    return <span data-help-anchor={id} hidden ref={anchor} />
  }

  return (
    <HelpDropdown
      className={className ?? helpTriggerClass}
      label={label ?? (topic === undefined ? undefined : t('triggerFor', { name: topic }))}
    >
      <div className="whitespace-pre-line text-slate-200">{text}</div>
    </HelpDropdown>
  )
}

export interface HelpDropdownProps {
  /** The content of the panel. */
  children: ReactNode
  /** The accessible name of the trigger; the default names the symbol. */
  label?: string
  /** Visible text beside the symbol — the page help of the shell names itself. */
  buttonLabel?: string
  /** A small heading above the content, so the panel names its subject. */
  heading?: string
  /** Paint the chevron that marks the trigger as a dropdown. */
  showChevron?: boolean
  /** The classes of the trigger, so the row that carries it keeps its look. */
  className?: string
  /** The widest the panel grows, in px. */
  width?: number
  /** Called with a function that closes the panel, so the content can close it. */
  onCloseRef?: (close: () => void) => void
}

const panelWidth = 360
const gap = 8
const margin = 8

type PanelPosition = ({ left: number; top: number } | { left: number; bottom: number }) & {
  /** The room on the chosen side, so a long panel scrolls inside the screen. */
  maxHeight: number
}

/** The ⓘ button and its panel — the inline fallback and the help of the header. */
export function HelpDropdown({
  children,
  label,
  buttonLabel,
  heading,
  showChevron = false,
  className,
  width: maxWidth = panelWidth,
  onCloseRef,
}: HelpDropdownProps) {
  const { t } = useTranslation('help')
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<PanelPosition | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const triggerId = useId()
  const panelId = useId()

  /** Places the panel beside the trigger — downwards, upwards when there is no room. */
  const place = useCallback(() => {
    const box = trigger.current?.getBoundingClientRect()

    if (box === undefined) {
      setOpen(false)

      return
    }

    const width = Math.min(maxWidth, window.innerWidth - margin * 2)
    // The panel grows away from the edge of the screen the trigger stands at:
    // a trigger on the right half lines its right edge up with the trigger, a
    // trigger on the left half its left edge. The clamp keeps both inside the
    // viewport on a phone.
    const preferredLeft =
      box.left + box.width / 2 > window.innerWidth / 2 ? box.right - width : box.left
    const left = Math.max(margin, Math.min(preferredLeft, window.innerWidth - width - margin))
    const height = panel.current?.offsetHeight ?? 160
    const roomBelow = window.innerHeight - box.bottom - gap - margin
    const roomAbove = box.top - gap - margin
    // Upwards only when the panel does not fit below and there is more room
    // above; otherwise it opens downwards and scrolls inside the room it has —
    // the long help of the header (WP-M60-17) never leaves the screen.
    const next: PanelPosition =
      height > roomBelow && roomAbove > roomBelow
        ? { left, bottom: window.innerHeight - box.top + gap, maxHeight: roomAbove }
        : { left, top: box.bottom + gap, maxHeight: roomBelow }

    setPosition((current) =>
      current !== null && JSON.stringify(current) === JSON.stringify(next) ? current : next,
    )
  }, [maxWidth])

  useEffect(() => {
    onCloseRef?.(() => setOpen(false))
  }, [onCloseRef])

  function toggle() {
    if (open) {
      setOpen(false)

      return
    }

    place()
    setOpen(true)
  }

  // The panel knows its own height only after it was rendered — the second
  // placement flips it above the trigger when it does not fit below.
  useLayoutEffect(() => {
    if (open) {
      place()
    }
  }, [open, place, children])

  useEffect(() => {
    if (!open) {
      return
    }

    function closeOnClickBeside(event: MouseEvent) {
      const target = event.target as Node
      const insideTrigger = trigger.current?.contains(target) === true
      const insidePanel = panel.current?.contains(target) === true

      if (!insideTrigger && !insidePanel) {
        setOpen(false)
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }

    document.addEventListener('mousedown', closeOnClickBeside)
    document.addEventListener('keydown', closeOnEscape)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)

    return () => {
      document.removeEventListener('mousedown', closeOnClickBeside)
      document.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  return (
    <>
      <button
        aria-controls={panelId}
        aria-expanded={open}
        aria-label={
          open
            ? label === undefined
              ? t('triggerOpen')
              : t('triggerCloseFor', { name: label })
            : (label ?? t('trigger'))
        }
        className={className ?? helpTriggerClass}
        id={triggerId}
        onClick={toggle}
        ref={trigger}
        type="button"
      >
        <Icon name="info" className="h-6 w-6 shrink-0" />
        {buttonLabel === undefined ? null : (
          <span className="whitespace-nowrap">{buttonLabel}</span>
        )}
        {showChevron ? (
          <Icon
            name="chevron-down"
            className={`h-4 w-4 shrink-0 text-slate-300 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        ) : null}
      </button>
      {open && position !== null
        ? createPortal(
            <div
              aria-labelledby={triggerId}
              className="fixed z-50 overflow-y-auto rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm leading-relaxed shadow-2xl"
              id={panelId}
              ref={panel}
              role="note"
              style={
                'top' in position
                  ? {
                      left: position.left,
                      maxHeight: position.maxHeight,
                      top: position.top,
                      width: Math.min(maxWidth, window.innerWidth - margin * 2),
                    }
                  : {
                      bottom: position.bottom,
                      left: position.left,
                      maxHeight: position.maxHeight,
                      width: Math.min(maxWidth, window.innerWidth - margin * 2),
                    }
              }
            >
              {heading === undefined ? null : (
                <p className="mb-1 text-xs font-semibold tracking-wide text-slate-300 uppercase">
                  {heading}
                </p>
              )}
              {children}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
