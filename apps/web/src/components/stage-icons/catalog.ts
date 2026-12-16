import { icons } from 'lucide'

/**
 * The symbol set of the workflow stages: every icon of Lucide
 * (ISC licence, the successor of the feather set whose stroke the house
 * symbols of `icon.tsx` already follow). This module is only ever loaded
 * through `import()` — the set is a chunk of its own and never part of the
 * first load of the app.
 */
export type IconNode = [tag: string, attrs: Record<string, string | number>][]

export interface StageIconEntry {
  /** The kebab-case name that a stage stores, e.g. `phone-call`. */
  name: string
  /** Every name of the icon (its aliases included), for the search. */
  terms: string
  node: IconNode
}

/**
 * `PhoneCall` → `phone-call`, `Clock10` → `clock-10`. Close to the file names of
 * the set, but the only contract is that a stored name finds its icon again.
 */
export function kebabOf(pascal: string): string {
  return pascal
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-zA-Z])([0-9])/g, '$1-$2')
    .toLowerCase()
}

/**
 * German search words: the set is named in English, the office searches in
 * German. A query that matches a German word also finds the English names.
 */
const GERMAN_TERMS: Record<string, string> = {
  abbrechen: 'x ban circle-x octagon-x',
  ablehnen: 'thumbs-down x ban circle-x hand',
  achtung: 'triangle-alert circle-alert siren',
  akzeptieren: 'check thumbs-up circle-check',
  alarm: 'siren bell alarm triangle-alert',
  annehmen: 'check thumbs-up handshake circle-check',
  anruf: 'phone phone-call phone-outgoing',
  auge: 'eye',
  auto: 'car truck',
  bearbeiten: 'pencil pen square-pen',
  bereitschaft: 'calendar clock shield user',
  blitz: 'zap',
  brand: 'flame fire-extinguisher',
  briefumschlag: 'mail',
  büro: 'building briefcase',
  computer: 'monitor laptop computer',
  dach: 'house',
  datei: 'file',
  dokument: 'file file-text',
  drucker: 'printer',
  eingang: 'inbox door-open',
  einsatz: 'truck siren wrench',
  email: 'mail at-sign send',
  ende: 'flag circle-stop',
  erledigt: 'check check-check circle-check badge-check',
  eskalation: 'trending-up siren arrow-up chevrons-up',
  fahrzeug: 'car truck van',
  feuer: 'flame fire-extinguisher',
  fertig: 'check check-check circle-check flag',
  frage: 'circle-question-mark message-circle-question-mark',
  gebäude: 'building building-2 factory',
  geld: 'euro banknote wallet coins',
  gruppe: 'users',
  haken: 'check',
  hand: 'hand',
  haus: 'house',
  heizung: 'heater flame thermometer',
  hilfe: 'life-buoy circle-question-mark',
  info: 'info',
  kalender: 'calendar',
  kamera: 'camera',
  karte: 'map map-pin',
  kommentar: 'message-square message-circle',
  kunde: 'user contact',
  löschen: 'trash trash-2 eraser',
  mail: 'mail send',
  melden: 'megaphone flag bell',
  nachricht: 'message-square message-circle mail',
  notfall: 'siren ambulance triangle-alert',
  ort: 'map-pin navigation',
  pause: 'pause circle-pause',
  person: 'user',
  prüfen: 'search clipboard-check scan-search',
  rechnung: 'receipt file-text euro',
  rückruf: 'phone-incoming phone-call undo',
  schließen: 'lock x circle-x door-closed',
  schloss: 'lock lock-open key',
  schlüssel: 'key',
  senden: 'send mail forward',
  sicherheit: 'shield shield-check lock',
  start: 'play rocket flag',
  stern: 'star',
  stopp: 'circle-stop octagon-x hand',
  strom: 'zap plug battery',
  suche: 'search',
  techniker: 'wrench hard-hat user-cog hammer',
  telefon: 'phone smartphone',
  termin: 'calendar calendar-check clock',
  uhr: 'clock timer alarm-clock',
  unterschrift: 'signature pen-line',
  wartung: 'wrench settings hammer',
  warten: 'hourglass clock timer',
  wasser: 'droplet droplets waves',
  weiterleiten: 'forward share redo',
  werkzeug: 'wrench hammer drill',
  wieder: 'rotate-ccw refresh-cw undo',
  zeit: 'clock timer hourglass',
  zuweisen: 'user-plus user-check arrow-right',
  öffnen: 'lock-open door-open folder-open',
}

function buildCatalog(): StageIconEntry[] {
  // The set exports each icon under its name and its aliases; the aliases are
  // the same object. One entry per icon, its first name in the order of the
  // alphabet, every name a search term.
  const byNode = new Map<IconNode, string[]>()

  for (const [pascal, node] of Object.entries(icons as unknown as Record<string, IconNode>)) {
    if (!Array.isArray(node)) {
      continue
    }

    const names = byNode.get(node) ?? []
    names.push(kebabOf(pascal))
    byNode.set(node, names)
  }

  return [...byNode.entries()]
    .map(([node, names]) => {
      names.sort()
      return { name: names[0] ?? '', terms: names.join(' '), node }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const STAGE_ICONS: readonly StageIconEntry[] = buildCatalog()

const BY_NAME: ReadonlyMap<string, IconNode> = (() => {
  const map = new Map<string, IconNode>()

  for (const entry of STAGE_ICONS) {
    for (const term of entry.terms.split(' ')) {
      map.set(term, entry.node)
    }
  }

  return map
})()

/** The drawing of a stored name, `undefined` for a name the set does not know. */
export function iconNodeOf(name: string): IconNode | undefined {
  return BY_NAME.get(name)
}

/**
 * The icons that match a query: every word of the query has to be found in
 * the names of the icon or in the English words of a German search word.
 */
export function searchStageIcons(query: string): StageIconEntry[] {
  const words = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '')

  if (words.length === 0) {
    return [...STAGE_ICONS]
  }

  const expansions = words.map((word) => {
    const english = Object.entries(GERMAN_TERMS)
      .filter(([german]) => german.includes(word))
      .flatMap(([, terms]) => terms.split(' '))

    return new Set(english)
  })

  return STAGE_ICONS.filter((entry) => {
    const names = entry.terms.split(' ')

    return words.every(
      (word, index) =>
        entry.terms.includes(word) || names.some((name) => expansions[index]?.has(name)),
    )
  })
}
