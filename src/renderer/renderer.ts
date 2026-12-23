import { DEFAULT_APPEARANCE, type Layout, type OfficeApi } from '../shared/types'
import { drawLabels, type LabelBox } from './labels'
import { Office } from './office'
import { computeGeometry } from './scene'

declare global {
  interface Window {
    office: OfficeApi
  }
}

type Edge = 'left' | 'right'

const canvas = document.getElementById('scene') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const labelCanvas = document.getElementById('labels') as HTMLCanvasElement
const labelCtx = labelCanvas.getContext('2d')!

/** Width (CSS pixels) of the resize handle at each end of the strip */
const EDGE_ZONE = 8
/** Height of the visible grip in scene pixels */
const GRIP_HEIGHT = 16

let layout: Layout = {
  scale: 4, sceneWidth: 480, sceneHeight: 48, labelLane: 13,
  ...DEFAULT_APPEARANCE, clickThroughAll: false,
}
const office = new Office(computeGeometry(layout))

function setLayout(next: Layout): void {
  layout = next
  canvas.width = next.sceneWidth
  canvas.height = next.sceneHeight
  office.setGeometry(computeGeometry(next))
  if (next.clickThroughAll) draggingEdge = null
  refreshHover()
  labelKey = ''
}

/** What the label layer last drew. Labels are redrawn only when this changes */
let labelKey = ''
let labelBoxes: LabelBox[] = []

function drawLabelLayer(): void {
  const anchors = layout.labelLane > 0 ? office.labelAnchors() : []
  // Size the label canvas in device pixels so text is sharp at any Windows display scaling
  const dpr = window.devicePixelRatio || 1
  const key = JSON.stringify([anchors, office.hoveredId, layout, dpr])
  if (key === labelKey) return
  labelKey = key
  const cssW = layout.sceneWidth * layout.scale
  const cssH = layout.sceneHeight * layout.scale
  labelCanvas.width = Math.round(cssW * dpr)
  labelCanvas.height = Math.round(cssH * dpr)
  labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  labelCtx.clearRect(0, 0, cssW, cssH)
  labelBoxes = anchors.length > 0 ? drawLabels(labelCtx, anchors, layout, office.hoveredId) : []
}

// Characters move, so re-test the hover every frame even if the cursor is still
let cursor: { x: number; y: number } | null = null
let hoveredEdge: Edge | null = null
let draggingEdge: Edge | null = null
let interactive = false

function edgeAt(x: number, y: number): Edge | null {
  // The empty area above a resize grip belongs to the window behind the office.
  if (y < window.innerHeight - GRIP_HEIGHT * layout.scale || y >= window.innerHeight || x < 0 || x >= window.innerWidth) return null
  if (x < EDGE_ZONE) return 'left'
  if (x >= window.innerWidth - EDGE_ZONE) return 'right'
  return null
}

/** The character under a point: its body, its bubble or its work label */
function characterAt(x: number, y: number): string | null {
  const id = office.hitTest(x / layout.scale, y / layout.scale, performance.now())
  if (id) return id
  return labelBoxes.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)?.id ?? null
}

function refreshHover(): void {
  const pointer = layout.clickThroughAll ? null : cursor
  const id = pointer && !draggingEdge ? characterAt(pointer.x, pointer.y) : null
  // A character standing at an edge takes priority over the handle
  hoveredEdge = pointer && !id ? edgeAt(pointer.x, pointer.y) : null

  if (id !== office.hoveredId) {
    office.setHovered(id)
    const x = id ? office.centerX(id) : null
    window.office.hover(id && x !== null ? { id, x, scale: layout.scale } : null)
  }
  document.body.style.cursor = draggingEdge || hoveredEdge ? 'ew-resize' : id ? 'pointer' : 'default'
  // Accept clicks only over characters (with their bubbles and labels) or handles; let everything else through to the windows behind
  const wanted = id !== null || hoveredEdge !== null || draggingEdge !== null
  if (wanted !== interactive) {
    interactive = wanted
    window.office.setInteractive(wanted)
  }
}

window.addEventListener('mousemove', (event) => {
  cursor = { x: event.clientX, y: event.clientY }
  refreshHover()
})
document.addEventListener('mouseleave', () => {
  if (!draggingEdge) {
    cursor = null
    refreshHover()
  }
})

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || layout.clickThroughAll) return
  const edge = office.hoveredId ? null : edgeAt(event.clientX, event.clientY)
  if (!edge) return
  draggingEdge = edge
  // Keep receiving events until the drag ends, even if the cursor leaves the window
  canvas.setPointerCapture(event.pointerId)
})
canvas.addEventListener('pointermove', () => {
  if (draggingEdge) window.office.resizeDrag(draggingEdge)
})
function endDrag(): void {
  if (!draggingEdge) return
  draggingEdge = null
  window.office.resizeEnd()
}
canvas.addEventListener('pointerup', endDrag)
canvas.addEventListener('pointercancel', endDrag)

window.addEventListener('click', () => {
  if (!office.hoveredId || layout.clickThroughAll) return
  // A click counts as acknowledging the result and clears the mark
  office.acknowledge(office.hoveredId)
  window.office.characterClicked(office.hoveredId)
})

/** Resize handle: only visible while the cursor is at an edge or dragging */
function drawEdgeGrip(): void {
  const edge = draggingEdge ?? hoveredEdge
  if (!edge) return
  const x = edge === 'left' ? 0 : layout.sceneWidth - 2
  ctx.fillStyle = '#ffe066'
  ctx.fillRect(x, layout.sceneHeight - GRIP_HEIGHT, 2, GRIP_HEIGHT)
  ctx.fillStyle = '#8a6a10'
  for (let y = layout.sceneHeight - 12; y < layout.sceneHeight - 3; y += 3) ctx.fillRect(x, y, 2, 1)
}

let last = performance.now()
function frame(now: number): void {
  office.update(Math.min(0.1, (now - last) / 1000), now)
  last = now
  refreshHover()
  office.draw(ctx, now)
  drawEdgeGrip()
  drawLabelLayer()
  requestAnimationFrame(frame)
}

async function start(): Promise<void> {
  window.office.onLayout(setLayout)
  window.office.onSessions((sessions) => office.setSessions(sessions, performance.now()))
  setLayout(await window.office.getLayout())
  office.setSessions(await window.office.getSessions(), performance.now())
  requestAnimationFrame(frame)
}

/** TASKBAR_OFFICE_SNAPSHOT: the scene with its labels, at window resolution */
;(window as unknown as { snapshot: () => string }).snapshot = () => {
  const out = document.createElement('canvas')
  out.width = labelCanvas.width
  out.height = labelCanvas.height
  const o = out.getContext('2d')!
  o.imageSmoothingEnabled = false
  o.drawImage(canvas, 0, 0, out.width, out.height)
  o.drawImage(labelCanvas, 0, 0)
  return out.toDataURL('image/png')
}

void start()
