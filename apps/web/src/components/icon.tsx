import { type ReactNode } from 'react'

/**
 * The symbols of the surface (WP-M29-02): one shared component for every icon
 * of the interface. The repo keeps its hand-written inline SVGs (the gear of
 * the settings link, the bell of the inbox) instead of a dependency — every
 * symbol is `aria-hidden`, paints `currentColor` and keeps the feather stroke
 * of the house (`strokeWidth="1.8"`, round joins). The text beside a symbol
 * carries the accessible name.
 */
export type IconName =
  | 'user'
  | 'users'
  | 'group'
  | 'bell'
  | 'palette'
  | 'monitor'
  | 'package'
  | 'qr-code'
  | 'shield'
  | 'tag'
  | 'file-text'
  | 'alert-triangle'
  | 'alert-circle'
  | 'trending-up'
  | 'sliders'
  | 'calendar'
  | 'refresh-cw'
  | 'radio'
  | 'mail'
  | 'key'
  | 'link'
  | 'log-out'
  | 'search'
  | 'chevron-down'
  | 'clock'
  | 'printer'
  | 'arrow-left'
  | 'settings'
  | 'home'
  | 'plus'
  | 'ticket'
  | 'bar-chart'
  | 'info'

const ICONS: Record<IconName, ReactNode> = {
  user: [
    <circle cx="12" cy="8" r="4" key="a" />,
    <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" key="b" />,
  ],
  users: [
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" key="a" />,
    <circle cx="9" cy="7" r="4" key="b" />,
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" key="c" />,
    <path d="M16 3.13a4 4 0 0 1 0 7.75" key="d" />,
  ],
  group: [
    <circle cx="12" cy="7" r="3" key="a" />,
    <circle cx="5" cy="10" r="2.5" key="b" />,
    <circle cx="19" cy="10" r="2.5" key="c" />,
    <path d="M7 21v-1a5 5 0 0 1 10 0v1" key="d" />,
    <path d="M1.5 20v-.5a3.5 3.5 0 0 1 4.5-3.35" key="e" />,
    <path d="M22.5 20v-.5a3.5 3.5 0 0 0-4.5-3.35" key="f" />,
  ],
  bell: [
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" key="b" />,
    <path d="M13.73 21a2 2 0 0 1-3.46 0" key="a" />,
  ],
  palette: [
    <path d="M12 3a9 9 0 0 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 21 9.8C21 6 17 3 12 3z" key="a" />,
    <circle cx="7.5" cy="11" r="1.2" key="b" />,
    <circle cx="10.5" cy="7" r="1.2" key="c" />,
    <circle cx="15.5" cy="7.5" r="1.2" key="d" />,
  ],
  monitor: [
    <rect x="2" y="3" width="20" height="14" rx="2" key="r" />,
    <line x1="12" y1="17" x2="12" y2="21" key="a" />,
    <polyline points="8 21 12 17 16 21" key="b" />,
  ],
  package: [
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" key="a" />,
    <polyline points="3.3 7 12 12 20.7 7" key="b" />,
    <line x1="12" y1="22" x2="12" y2="12" key="c" />,
    <line x1="7.5" y1="4.5" x2="16.5" y2="9.7" key="d" />,
  ],
  'qr-code': [
    <rect x="3" y="3" width="7" height="7" rx="1" key="a" />,
    <rect x="14" y="3" width="7" height="7" rx="1" key="b" />,
    <rect x="3" y="14" width="7" height="7" rx="1" key="c" />,
    <path d="M14 14h3v3h-3z" key="d" />,
    <path d="M21 14v.01M17 21h4v-4M14 21v-.01" key="e" />,
  ],
  shield: [
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" key="a" />,
    <polyline points="9 12 11 14 15 10" key="b" />,
  ],
  tag: [
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" key="a" />,
    <circle cx="7.5" cy="7.5" r="1.2" key="b" />,
  ],
  'file-text': [
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" key="a" />,
    <polyline points="14 2 14 8 20 8" key="b" />,
    <line x1="16" y1="13" x2="8" y2="13" key="c" />,
    <line x1="16" y1="17" x2="8" y2="17" key="d" />,
  ],
  'alert-triangle': [
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" key="a" />,
    <line x1="12" y1="9" x2="12" y2="13" key="b" />,
    <line x1="12" y1="17" x2="12.01" y2="17" key="c" />,
  ],
  'alert-circle': [
    <circle cx="12" cy="12" r="10" key="a" />,
    <line x1="12" y1="8" x2="12" y2="12" key="b" />,
    <line x1="12" y1="16" x2="12.01" y2="16" key="c" />,
  ],
  'trending-up': [
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" key="a" />,
    <polyline points="17 6 23 6 23 12" key="b" />,
  ],
  sliders: [
    <line x1="4" y1="21" x2="4" y2="14" key="a" />,
    <line x1="4" y1="10" x2="4" y2="3" key="b" />,
    <line x1="12" y1="21" x2="12" y2="12" key="c" />,
    <line x1="12" y1="8" x2="12" y2="3" key="d" />,
    <line x1="20" y1="21" x2="20" y2="16" key="e" />,
    <line x1="20" y1="12" x2="20" y2="3" key="f" />,
    <line x1="1" y1="14" x2="7" y2="14" key="g" />,
    <line x1="9" y1="8" x2="15" y2="8" key="h" />,
    <line x1="17" y1="16" x2="23" y2="16" key="i" />,
  ],
  calendar: [
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" key="a" />,
    <line x1="16" y1="2" x2="16" y2="6" key="b" />,
    <line x1="8" y1="2" x2="8" y2="6" key="c" />,
    <line x1="3" y1="10" x2="21" y2="10" key="d" />,
  ],
  'refresh-cw': [
    <polyline points="23 4 23 10 17 10" key="a" />,
    <polyline points="1 20 1 14 7 14" key="b" />,
    <path d="M3.5 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.5 15" key="c" />,
  ],
  radio: [
    <circle cx="12" cy="12" r="2" key="a" />,
    <path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49" key="b" />,
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" key="c" />,
  ],
  mail: [
    <rect x="2" y="4" width="20" height="16" rx="2" key="a" />,
    <polyline points="22 6 12 13 2 6" key="b" />,
  ],
  key: [
    <circle cx="7.5" cy="15.5" r="5.5" key="a" />,
    <path d="m21 2-9.6 9.6" key="b" />,
    <path d="m15.5 7.5 3 3L22 7l-3-3" key="c" />,
  ],
  link: [
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" key="a" />,
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" key="b" />,
  ],
  'log-out': [
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" key="a" />,
    <polyline points="16 17 21 12 16 7" key="b" />,
    <line x1="21" y1="12" x2="9" y2="12" key="c" />,
  ],
  search: [
    <circle cx="11" cy="11" r="8" key="a" />,
    <line x1="21" y1="21" x2="16.65" y2="16.65" key="b" />,
  ],
  'chevron-down': [<polyline points="6 9 12 15 18 9" key="a" />],
  clock: [
    <circle cx="12" cy="12" r="9" key="a" />,
    <polyline points="12 7 12 12 15.5 14" key="b" />,
  ],
  printer: [
    <polyline points="6 9 6 2 18 2 18 9" key="a" />,
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" key="b" />,
    <rect x="6" y="14" width="12" height="8" rx="1" key="c" />,
  ],
  'arrow-left': [
    <line x1="19" y1="12" x2="5" y2="12" key="a" />,
    <polyline points="12 19 5 12 12 5" key="b" />,
  ],
  settings: [
    <circle cx="12" cy="12" r="3" key="a" />,
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" key="b" />,
  ],
  home: [
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" key="a" />,
  ],
  plus: [<line x1="12" y1="5" x2="12" y2="19" key="a" />, <line x1="5" y1="12" x2="19" y2="12" key="b" />],
  ticket: [
    <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6z" key="a" />,
    <line x1="14" y1="5" x2="14" y2="7" key="b" />,
    <line x1="14" y1="11" x2="14" y2="13" key="c" />,
    <line x1="14" y1="17" x2="14" y2="19" key="d" />,
  ],
  'bar-chart': [
    <line x1="3" y1="21" x2="21" y2="21" key="z" />,
    <rect x="5" y="12" width="3" height="6" rx="0.5" key="a" />,
    <rect x="10.5" y="5" width="3" height="13" rx="0.5" key="b" />,
    <rect x="16" y="9" width="3" height="9" rx="0.5" key="c" />,
  ],
  info: [
    <circle cx="12" cy="12" r="9" key="a" />,
    <line x1="12" y1="11" x2="12" y2="16.5" key="b" />,
    <line x1="12" y1="7.5" x2="12.01" y2="7.5" key="c" />,
  ],
}

export function Icon({
  name,
  className,
}: {
  name: IconName
  className?: string
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      className={className}
    >
      {ICONS[name]}
    </svg>
  )
}
