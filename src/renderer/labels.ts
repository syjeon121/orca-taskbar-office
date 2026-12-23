import type { Layout } from '../shared/types'

// Work labels: a short line of what each busy or finished character is doing or last said, drawn in the lane at the top of the strip.
// Drawn on its own canvas at device resolution so text stays sharp and can show any script, Hangul included.

/** Pulls the interesting field out of a JSON-shaped tool input (agents differ in how they report it) */
function fromJson(text: string): string | null {
  try {
    const value = JSON.parse(text) as Record<string, unknown>
    for (const key of ['command', 'cmd', 'file_path', 'path', 'pattern', 'query', 'url', 'description']) {
      const field = value[key]
      if (typeof field === 'string' && field) return field
      if (Array.isArray(field) && field.every((f) => typeof f === 'string')) return field.join(' ')
    }
  } catch {
    // Cut short by Orca: take the first string of a known field by pattern instead
    const match = /"(?:command|cmd|file_path|path|pattern|query|url)"\s*:\s*\[?\s*"((?:[^"\\]|\\.)*)"/.exec(text)
    if (match) return match[1]
  }
  return null
}

/** First two words of a shell command, skipping wrappers such as "cd dir &&", "timeout 20" or "bash -lc" */
function shortCommand(text: string): string {
  let t = text.trim()
  for (let i = 0; i < 10; i++) {
    const next = t
      .replace(/^cd\s+("[^"]*"|'[^']*'|\S+)\s*(&&|;)\s*/, '')
      .replace(/^(sudo|env|time|nohup)\s+/, '')
      .replace(/^timeout\s+\S+\s+/, '')
      .replace(/^\w+=("[^"]*"|'[^']*'|\S*)\s+/, '')
      .replace(/^((ba|z)?sh|cmd(\.exe)?)\s+(-l?c|\/c)\s+/i, '')
      .replace(/^(pwsh|powershell)(\.exe)?\s+(-\w+\s+)*?-(c|command)\s+/i, '')
      .replace(/^["']/, '')
    if (next === t) break
    t = next
  }
  const words = t.split(/\s+/)
  // "npm run build" says more than "npm run"
  const count = /^(run|exec|x)$/.test(words[1] ?? '') ? 3 : 2
  return words.slice(0, count).join(' ').replace(/["']+$/, '')
}

const baseName = (path: string): string => path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path

/** Short label for a working session: file name for file tools, the first words of a command, and so on */
export function workLabel(tool: string | null, input: string | null, title: string): string {
  let text = (input ?? '').replace(/…$/, '').trim()
  if (text.startsWith('{')) text = fromJson(text) ?? ''
  if (!text) return tool ?? title
  const name = (tool ?? '').toLowerCase()
  if (/edit|write|read|view|notebook|patch/.test(name)) return baseName(text)
  if (/bash|shell|powershell|exec|terminal|command|cmd/.test(name)) return shortCommand(text)
  if (/web|fetch|browser|http/.test(name)) {
    try {
      return new URL(text).hostname
    } catch {
      return text
    }
  }
  return text
}

/** First line of what the agent last said, as plain text (markdown marks and a trailing colon or period removed) */
export function narration(message: string): string {
  const plain = (message.split('\n').find((line) => line.trim()) ?? '')
    .replace(/[*_`#>]+/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.replace(/[\s.:：。…]+$/, '').trim()
}

/** State shown as a colored dot at the start of the label. null while working */
export type LabelMark = 'bang' | 'check' | 'fail' | 'pause'

/** Same colors as the bubbles overhead */
const MARK_COLORS: Record<LabelMark, string> = {
  bang: '#e0453a',
  check: '#2fb35a',
  fail: '#e0453a',
  pause: '#7a7f8a',
}

export interface LabelAnchor {
  id: string
  /** Scene x of the character's center */
  cx: number
  text: string
  /** Waiting or finished: a dot in the bubble's color so the label doesn't read as ongoing work */
  mark: LabelMark | null
  /** When the current status started. Newer work wins when labels compete for room */
  since: number
}

/** Where a label was drawn, in CSS pixels */
export interface LabelBox {
  id: string
  x: number
  y: number
  w: number
  h: number
}

/** Widest a label may be, in scene pixels */
const MAX_WIDTH = 120
/** Closest two labels may be (center to center, scene pixels). Closer ones are dropped rather than cut to a stub */
const MIN_SPACING = 36
/** Space kept between neighbouring labels, in scene pixels */
const GAP = 6
/** Empty space above and below the label box inside the lane, in CSS pixels */
const MARGIN_Y = 1

/** Truncates with an ellipsis until the text fits */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t + '…'
}

/**
 * Draws the labels. ctx is a canvas covering the whole strip at device resolution, already scaled so that
 * one unit is one scene pixel times layout.scale (a CSS pixel). Returns where each label ended up, for hit testing.
 */
export function drawLabels(ctx: CanvasRenderingContext2D, anchors: LabelAnchor[], layout: Layout, hoveredId: string | null): LabelBox[] {
  const s = layout.scale
  const boxH = layout.labelLane * s - MARGIN_Y * 2
  // The font follows the scale rather than the box, so the box leaves room above and below the text
  const font = Math.round(s * 5.8)
  const padX = Math.round(font * 0.85)
  const radius = Math.min(6, boxH / 2)
  const dot = Math.round(font * 0.55)
  const dotSpace = dot + Math.round(font * 0.45)
  ctx.font = `600 ${font}px "Segoe UI", "Malgun Gothic", sans-serif`
  ctx.textBaseline = 'middle'

  // Pick who gets a label: the hovered character first, then the most recent work, skipping anyone too close
  const kept: LabelAnchor[] = []
  const byPriority = [...anchors].sort((a, b) => Number(b.id === hoveredId) - Number(a.id === hoveredId) || b.since - a.since)
  for (const a of byPriority) if (kept.every((k) => Math.abs(k.cx - a.cx) >= MIN_SPACING)) kept.push(a)

  const sorted = kept.sort((a, b) => a.cx - b.cx)
  return sorted.map((a, i) => {
    // Bound each label by the midpoints to its neighbours, even when clamped against a strip edge.
    const left = i === 0 ? 0 : Math.ceil(((sorted[i - 1].cx + a.cx + GAP) * s) / 2)
    const right = i === sorted.length - 1 ? layout.sceneWidth * s : Math.floor(((a.cx + sorted[i + 1].cx - GAP) * s) / 2)
    const room = Math.min(MAX_WIDTH * s, right - left)
    const lead = a.mark ? dotSpace : 0
    const text = fit(ctx, a.text, room - padX * 2 - lead)
    const w = Math.ceil(ctx.measureText(text).width) + padX * 2 + lead
    const x = Math.max(left, Math.min(right - w, Math.round(a.cx * s - w / 2)))
    const hovered = a.id === hoveredId

    ctx.fillStyle = 'rgba(30, 26, 40, 0.88)'
    ctx.beginPath()
    ctx.roundRect(x, MARGIN_Y, w, boxH, radius)
    ctx.fill()
    if (hovered) {
      // Same yellow as the hover outline, to tie the label to its character
      ctx.strokeStyle = '#ffe066'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    if (a.mark) {
      ctx.fillStyle = MARK_COLORS[a.mark]
      ctx.beginPath()
      ctx.arc(x + padX + dot / 2, MARGIN_Y + boxH / 2, dot / 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#f2f2ec'
    ctx.fillText(text, x + padX + lead, MARGIN_Y + boxH / 2 + 1)
    return { id: a.id, x, y: MARGIN_Y, w, h: boxH }
  })
}
