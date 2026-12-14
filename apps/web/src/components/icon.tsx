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
    <path
      d="M9.59356 3.94014C9.68397 3.39768 10.1533 3.00009 10.7033 3.00009H13.2972C13.8472 3.00009 14.3165 3.39768 14.4069 3.94014L14.6204 5.22119C14.6828 5.59523 14.9327 5.9068 15.2645 6.09045C15.3387 6.13151 15.412 6.17393 15.4844 6.21766C15.8095 6.41393 16.2048 6.47495 16.5604 6.34175L17.7772 5.88587C18.2922 5.69293 18.8712 5.9006 19.1462 6.37687L20.4432 8.6233C20.7181 9.09957 20.6085 9.70482 20.1839 10.0544L19.1795 10.8812C18.887 11.122 18.742 11.4938 18.7491 11.8726C18.7498 11.915 18.7502 11.9575 18.7502 12.0001C18.7502 12.0427 18.7498 12.0852 18.7491 12.1275C18.742 12.5064 18.887 12.8782 19.1795 13.119L20.1839 13.9458C20.6085 14.2953 20.7181 14.9006 20.4432 15.3769L19.1462 17.6233C18.8712 18.0996 18.2922 18.3072 17.7772 18.1143L16.5604 17.6584C16.2048 17.5252 15.8095 17.5862 15.4844 17.7825C15.412 17.8263 15.3387 17.8687 15.2645 17.9097C14.9327 18.0934 14.6828 18.4049 14.6204 18.779L14.4069 20.06C14.3165 20.6025 13.8472 21.0001 13.2972 21.0001H10.7033C10.1533 21.0001 9.68397 20.6025 9.59356 20.06L9.38005 18.779C9.31771 18.4049 9.06774 18.0934 8.73597 17.9097C8.66179 17.8687 8.58847 17.8263 8.51604 17.7825C8.19101 17.5863 7.79568 17.5252 7.44011 17.6584L6.22325 18.1143C5.70826 18.3072 5.12926 18.0996 4.85429 17.6233L3.55731 15.3769C3.28234 14.9006 3.39199 14.2954 3.81657 13.9458L4.82092 13.119C5.11343 12.8782 5.25843 12.5064 5.25141 12.1276C5.25063 12.0852 5.25023 12.0427 5.25023 12.0001C5.25023 11.9575 5.25063 11.915 5.25141 11.8726C5.25843 11.4938 5.11343 11.122 4.82092 10.8812L3.81657 10.0544C3.39199 9.70484 3.28234 9.09958 3.55731 8.62332L4.85429 6.37688C5.12926 5.90061 5.70825 5.69295 6.22325 5.88588L7.4401 6.34176C7.79566 6.47496 8.19099 6.41394 8.51603 6.21767C8.58846 6.17393 8.66179 6.13151 8.73597 6.09045C9.06774 5.9068 9.31771 5.59523 9.38005 5.22119L9.59356 3.94014Z"
      key="a"
    />,
    <circle cx="12" cy="12" r="3" key="b" />,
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
