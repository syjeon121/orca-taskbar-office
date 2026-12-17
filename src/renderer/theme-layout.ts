import type { Layout, Theme } from '../shared/types'
import type { Geometry, Station, Gym } from './scene'

type NewTheme = Exclude<Theme, 'classic'>
const widths = {
  plant: 18,
  pair: 68,
  board: 37,
  booth: 39,
  cat: 14,
  sofa: 31,
  bar: 50,
  chat: 24,
  bean: 22,
  dual: 49,
  arcade: 23,
  flowers: 22,
  gym: 50,
}
type Kind = keyof typeof widths
export interface Zone {
  kind: Kind
  x: number
  /** First station served by the furniture, if any. */
  station: number
}

// Keep the left-to-right composition, adding lower-priority furniture only as room permits.
const plans: Record<NewTheme, [Kind, number][]> = {
  loft: [
    ['plant', 8],
    ['pair', 1],
    ['board', 5],
    ['booth', 2],
    ['cat', 9],
    ['sofa', 6],
    ['bar', 3],
    ['chat', 7],
    ['bean', 4],
    ['plant', 10],
  ],
  rooftop: [
    ['flowers', 8],
    ['pair', 1],
    ['flowers', 10],
    ['bean', 2],
    ['chat', 5],
    ['cat', 9],
    ['bar', 6],
    ['plant', 7],
    ['bean', 3],
    ['bean', 4],
    ['plant', 11],
  ],
  midnight: [
    ['plant', 10],
    ['dual', 1],
    ['booth', 2],
    ['board', 6],
    ['arcade', 3],
    ['cat', 9],
    ['bar', 5],
    ['pair', 4],
    ['chat', 7],
    ['plant', 8],
  ],
}
const gap = 4
function arrange(w: number, theme: NewTheme): Kind[] {
  const selected = new Set<number>()
  let room = w - gap
  const take = (kind: Kind) => {
    if (widths[kind] + gap > room) return false
    room -= widths[kind] + gap
    return true
  }
  const plan = plans[theme]
  for (const [kind, priority] of [...plan].sort((a, b) => a[1] - b[1])) {
    if (take(kind)) selected.add(priority)
  }
  const result = plan.filter(([, p]) => selected.has(p)).map(([kind]) => kind)
  if (w >= 466 && take('gym')) result.push('gym')
  // On wide displays repeat work islands, leaving a little more air between them.
  const extra: Kind[] = ['pair', 'bean', 'sofa', 'booth', 'plant', 'dual', 'chat']
  for (let i = 0; room > result.length * 5; i++) {
    const kind = extra[i % extra.length]
    if (!take(kind)) break
    result.splice(Math.ceil(result.length / 2), 0, kind)
  }
  if (!result.some((k) => ['pair', 'bean', 'booth', 'dual', 'board'].includes(k)) && w >= widths.bean) {
    return ['bean']
  }
  return result
}

// Reserve the largest open gaps for additional working sessions before sharing a location.
function standingRoom(w: number, stations: Station[], lounge: number[]): number[] {
  const occupied = [...stations.map((s) => s.x), ...lounge].sort((a, b) => a - b)
  const edges = [-9, ...occupied, w + 1]
  const candidates: number[] = []
  for (let i = 1; i < edges.length; i++) {
    const distance = edges[i] - edges[i - 1]
    const slots = Math.floor(distance / 11)
    for (let j = 1; j < slots; j++) candidates.push(edges[i - 1] + Math.round((distance * j) / slots))
  }
  // Fill the most spacious positions first so overflow workers don't crowd the left edge.
  const result: number[] = []
  const gaps = candidates.map((x) => Math.min(...edges.map((edge) => Math.abs(edge - x))))
  while (candidates.length) {
    const i = gaps.indexOf(Math.max(...gaps))
    const [x] = candidates.splice(i, 1)
    gaps.splice(i, 1)
    result.push(x)
    for (let j = 0; j < candidates.length; j++) gaps[j] = Math.min(gaps[j], Math.abs(candidates[j] - x))
  }
  return result
}

export function themedGeometry(layout: Layout, theme: NewTheme): Geometry {
  const { sceneWidth: w, sceneHeight: h } = layout
  const kinds = arrange(w, theme)
  const space = (w - kinds.reduce((sum, k) => sum + widths[k], 0)) / (kinds.length + 1)
  const stations: Station[] = [],
    zones: Zone[] = []
  const tables: number[] = [],
    sofas: number[] = [],
    coffeeSpots: number[] = []
  let gym: Gym | null = null
  let cursor = space
  let counterX = 0
  for (const kind of kinds) {
    const x = Math.round(cursor)
    zones.push({ kind, x, station: stations.length })
    switch (kind) {
      case 'pair':
        stations.push({ kind: 'table', x: x + 3 }, { kind: 'table', x: x + 57, facing: -1 })
        break
      case 'board':
        stations.push({ kind: 'standing', x: x + 28, facing: -1 })
        break
      case 'dual':
        stations.push({ kind: 'standing', x: x + 1 })
        break
      case 'bean':
        stations.push({ kind: 'beanbag', x: x + 6 })
        break
      case 'booth':
        stations.push({ kind: 'beanbag', x: x + 10 })
        break
      case 'chat':
        tables.push(x + 1)
        break
      case 'sofa':
        sofas.push(x + 3)
        break
      case 'bar':
        counterX = x
        coffeeSpots.push(x + 30, x + 40)
        break
      case 'gym':
        gym = { x, w: widths.gym, treadmillX: x + 3, liftX: x + 26, rackX: x + 38 }
        break
    }
    cursor += widths[kind] + space
  }
  const lounge = [...coffeeSpots, ...tables.flatMap((x) => [x, x + 14]), ...sofas.flatMap((x) => [x + 2, x + 12])]
  if (gym) lounge.push(gym.treadmillX + 3, gym.liftX)
  const overflow = standingRoom(w, stations, lounge)
  // Open spaces have no door. Sessions enter from the strip edge.
  return {
    w,
    h,
    theme,
    backgroundOpacity: layout.backgroundOpacity,
    fadeBackground: layout.fadeBackground,
    floorY: h - 3,
    doorX: 0,
    zones,
    stations,
    pieces: [],
    overflow,
    loungeStart: 0,
    loungeEnd: w,
    counterX,
    coffeeSpots,
    sofas,
    tables,
    plants: [],
    lamps: [],
    wanderStart: 2,
    wanderEnd: Math.max(2, w - 11),
    gym,
  }
}
