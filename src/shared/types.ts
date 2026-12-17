import type { Language } from './i18n'

/** Height of the office scene in unscaled pixels */
export const BASE_SCENE_HEIGHT = 35
/** Height of the work label lane above the scene, in unscaled pixels */
export const LABEL_LANE_HEIGHT = 13

/** Logical scene height in unscaled pixels, label lane included. Window height = this * scale */
export function sceneHeight(workLabels: boolean): number {
  return BASE_SCENE_HEIGHT + (workLabels ? LABEL_LANE_HEIGHT : 0)
}

export const MIN_SCALE = 2
export const MAX_SCALE = 6

export const THEMES = ['classic', 'loft', 'rooftop', 'midnight'] as const
export type Theme = (typeof THEMES)[number]
export const BACKGROUND_OPACITIES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const
export type BackgroundOpacity = (typeof BACKGROUND_OPACITIES)[number]

export interface Appearance {
  theme: Theme
  /** Percentage of the scenery visible behind the furniture. Classic is always transparent. */
  backgroundOpacity: BackgroundOpacity
  /** Blend the top of the scenery into the desktop without fading foreground sprites. */
  fadeBackground: boolean
}

export const DEFAULT_APPEARANCE: Readonly<Appearance> = {
  theme: 'loft',
  backgroundOpacity: 80,
  fadeBackground: true,
}

/** custom is a position set by dragging the strip edges (uses leftFraction) */
export type Align = 'left' | 'center' | 'right' | 'custom'

/** Minimum width reachable by dragging (fraction of the work area width) */
export const MIN_WIDTH_FRACTION = 0.2

export interface Settings extends Appearance {
  /** Ignore clicks even over characters and resize grips. */
  clickThroughAll: boolean
  /** Pixel scale factor (integer) */
  scale: number
  /** Strip width as a fraction of the monitor work area (0-1) */
  widthFraction: number
  align: Align
  /** Left edge of the strip when align is custom (fraction of the work area width, 0-1) */
  leftFraction: number
  /** Minutes before a finished session goes home. 0 means never */
  retireMinutes: number
  /** Maximum characters on screen, resting ones included. Busy and unread sessions are shown even beyond this */
  maxCharacters: number
  /** Monitor id to show the strip on. null means the primary monitor */
  displayId: number | null
  visible: boolean
  /** When true, drive the scene with fake sessions instead of Orca */
  demoMode: boolean
  /** Ids of remote Orca environments to hide from the office */
  disabledEnvironments: string[]
  /** UI language */
  language: Language
  /** Show a short label of the current work above working characters. Adds a lane to the top of the strip */
  workLabels: boolean
}

/** Main → renderer: scene size for the current window size */
export interface Layout extends Appearance {
  clickThroughAll: boolean
  scale: number
  /** Scene width in unscaled pixels */
  sceneWidth: number
  sceneHeight: number
  /** Height of the work label lane at the top of the scene. 0 when labels are off */
  labelLane: number
}

/**
 * Status of an agent session (one session = one character).
 * - working: working
 * - waiting: waiting for the user (permission request, question)
 * - done / failed / interrupted: finished. The renderer decides the finishing animation from the status change.
 */
export type SessionStatus = 'working' | 'waiting' | 'done' | 'failed' | 'interrupted'

/** Kind of background work, as Orca reports it */
export type BackgroundKind = 'command' | 'agent' | 'workflow' | 'monitor' | 'unknown'

/** Background work an agent started (a shell command, a subagent, ...) that is still running */
export interface BackgroundTask {
  kind: BackgroundKind
  description: string
}

export interface SessionInfo {
  id: string
  /** claude, codex, antigravity, ... */
  agentType: string
  workspace: string
  /** Workspace to open in Orca on click. null for demo sessions */
  worktreeId: string | null
  /** Id of the remote Orca environment the session lives in. null for sessions on this PC */
  environmentId: string | null
  /** Name of the remote environment. Empty for sessions on this PC */
  host: string
  title: string
  status: SessionStatus
  /** When true, the character goes to the lounge quietly on finish, with no cheer or result mark (superseded or unconfirmed sessions) */
  quiet: boolean
  /** Finished but not yet viewed in Orca. Keeps its mark and doesn't go home until viewed */
  unread: boolean
  /** First line of the last reply */
  lastMessage: string
  /** Name of the tool in use while working */
  tool: string | null
  /** Input of the tool in use (command, file path, pattern, ...). Orca may cut it short with … */
  toolInput: string | null
  /** When the current status started (epoch ms) */
  since: number
  /** Working, but only on background work: the agent's turn is over and it waits for that work to finish */
  monitoring: boolean
  /** Background work still running */
  background: BackgroundTask[]
}

/** Renderer → main: the hovered character. x is the scene coordinate of its center */
export interface HoverTarget {
  id: string
  x: number
  scale: number
}

/** Main → tooltip window */
export interface TooltipData {
  session: SessionInfo
  now: number
  language: Language
}

export interface TooltipApi {
  onData(callback: (data: TooltipData) => void): void
  reportHeight(height: number): void
}

/** Color per agent type, used for the tooltip badge */
export const AGENT_COLORS: Record<string, string> = {
  claude: '#d97757',
  codex: '#3fa58e',
  antigravity: '#4f8df5',
  gemini: '#4f8df5',
}

export interface OfficeApi {
  /** Reports when the hovered character changes. null when the cursor leaves */
  hover(target: HoverTarget | null): void
  getLayout(): Promise<Layout>
  onLayout(callback: (layout: Layout) => void): void
  /** The full current session list. Characters whose session is missing go home */
  getSessions(): Promise<SessionInfo[]>
  onSessions(callback: (sessions: SessionInfo[]) => void): void
  /** Reports whether the cursor is over something clickable. When false the window lets clicks through */
  setInteractive(interactive: boolean): void
  /** A strip edge is being dragged. The main process resizes the window to the current cursor position */
  resizeDrag(edge: 'left' | 'right'): void
  /** Drag finished. Saves the current size and position to settings */
  resizeEnd(): void
  characterClicked(id: string): void
}
