import type { BackgroundTask, SessionInfo, SessionStatus } from '../shared/types'
import { publishSessions } from './session-hub'

// Fake session source for checking the scene and animations without Orca ("Demo mode" in the tray).

const AGENT_TYPES = ['claude', 'codex', 'antigravity']
const WORKSPACES = ['web-app', 'api-server', 'docs-site', 'orca-taskbar-office']
/** Tool name and input pairs, shaped like what Orca reports */
const TOOLS: [string, string][] = [
  ['Bash', 'npm run typecheck'],
  ['Bash', 'git status --short'],
  ['Edit', 'C:/work/web-app/src/components/Header.tsx'],
  ['Edit', 'docs/사용법.md'],
  ['Read', 'C:/work/api-server/src/routes/users.ts'],
  ['Grep', 'handleSubmit'],
  ['WebFetch', 'https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API'],
]

/** Last reply per status, so waiting and finished characters have something to show in their label */
const MESSAGES: Partial<Record<SessionStatus, string[]>> = {
  waiting: ['Can I run npm install?', 'Which branch should I merge into?'],
  done: ['All tests pass and the fix is pushed.', '로그인 버그를 고쳤고 테스트도 추가했어요.'],
  failed: ['The build fails on a missing dependency.'],
  interrupted: ['Stopped before editing the config.'],
}

/** Background work a demo session may start */
const BACKGROUND: BackgroundTask[] = [
  { kind: 'command', description: 'npm run dev' },
  { kind: 'command', description: 'npm test -- --watch' },
  { kind: 'agent', description: 'Review the auth changes' },
  { kind: 'workflow', description: 'Migrate the API docs' },
  { kind: 'monitor', description: 'Watch the deploy logs' },
]

/** A random pick of background work, count items */
function someBackground(count: number): BackgroundTask[] {
  return [...BACKGROUND].sort(() => Math.random() - 0.5).slice(0, count)
}

let sessions: SessionInfo[] = []
let nextId = 1
let autoTimer: NodeJS.Timeout | null = null

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

function publish(): void {
  publishSessions(sessions.map((s) => ({ ...s })))
}

function setStatus(session: SessionInfo, status: SessionStatus): void {
  session.status = status
  const [tool, input] = status === 'working' ? pick(TOOLS) : [null, null]
  session.tool = tool
  session.toolInput = input
  session.since = Date.now()
  session.monitoring = false
  // Some work runs with background tasks alongside
  session.background = status === 'working' && Math.random() < 0.35 ? someBackground(1 + Math.floor(Math.random() * 2)) : []
  const messages = MESSAGES[status]
  if (messages) session.lastMessage = pick(messages)
  // Like Orca: a finished session stays unread (keeping its mark) until it's looked at
  session.unread = status !== 'working' && status !== 'waiting'
}

function withStatus(...statuses: SessionStatus[]): SessionInfo[] {
  return sessions.filter((s) => statuses.includes(s.status))
}

const RESTING: SessionStatus[] = ['done', 'failed', 'interrupted']

function addSession(): void {
  const id = nextId++
  sessions.push({
    id: `demo-${id}`,
    agentType: pick(AGENT_TYPES),
    workspace: pick(WORKSPACES),
    worktreeId: null,
    environmentId: null,
    host: '',
    title: `Demo task ${id}`,
    status: 'done',
    quiet: false,
    unread: false,
    tool: null,
    toolInput: null,
    since: Date.now(),
    lastMessage: 'This is a demo session.',
    monitoring: false,
    background: [],
  })
}

export const demo = {
  add(): void {
    addSession()
    publish()
  },
  /** Moves one resting session to working */
  start(): void {
    const candidates = withStatus(...RESTING, 'waiting')
    if (candidates.length === 0) return
    setStatus(pick(candidates), 'working')
    publish()
  },
  /** Moves one working session to the given status */
  finish(status: Exclude<SessionStatus, 'working'>): void {
    const candidates = withStatus('working', ...(status === 'waiting' ? [] : (['waiting'] as SessionStatus[])))
    if (candidates.length === 0) return
    setStatus(pick(candidates), status)
    publish()
  },
  /** Ends one working session's turn while background work keeps running */
  monitor(): void {
    const candidates = withStatus('working').filter((s) => !s.monitoring)
    if (candidates.length === 0) return
    const target = pick(candidates)
    setStatus(target, 'working')
    Object.assign(target, {
      monitoring: true,
      tool: null,
      toolInput: null,
      lastMessage: 'Started the dev server and tests in the background.',
      background: someBackground(1 + Math.floor(Math.random() * 3)),
    })
    publish()
  },
  /** Removes one resting session from the list (it goes home) */
  remove(): void {
    const candidates = withStatus(...RESTING)
    if (candidates.length === 0) return
    const target = pick(candidates)
    sessions = sessions.filter((s) => s !== target)
    publish()
  },
  isAuto(): boolean {
    return autoTimer !== null
  },
  setAuto(on: boolean): void {
    if (autoTimer) clearInterval(autoTimer)
    autoTimer = on ? setInterval(autoStep, 2500) : null
  },
}

function autoStep(): void {
  const resting = withStatus(...RESTING).length
  const busy = withStatus('working', 'waiting').length
  const roll = Math.random()
  // Resolve waiting sessions first half of the time so they don't pile up
  const waiting = withStatus('waiting')
  if (waiting.length > 0 && Math.random() < 0.5) {
    setStatus(pick(waiting), 'working')
    publish()
    return
  }
  if (sessions.length < 4 || (roll < 0.08 && sessions.length < 10)) demo.add()
  else if (roll < 0.15 && resting > 0 && sessions.length > 4) demo.remove()
  else if (roll < 0.55 && resting > 0 && busy < 6) demo.start()
  else if (roll < 0.62) demo.finish('waiting')
  else if (roll < 0.68) demo.monitor()
  else if (roll < 0.9) demo.finish('done')
  else if (roll < 0.95) demo.finish('failed')
  else demo.finish('interrupted')
}

export function startDemo(): void {
  sessions = []
  // TASKBAR_OFFICE_DEMO=busy: 12 sessions, all working. Shows every desk pose at once
  if (process.env.TASKBAR_OFFICE_DEMO === 'busy') {
    for (let i = 0; i < 12; i++) addSession()
    for (const s of sessions) setStatus(s, 'working')
    publish()
    return
  }
  // TASKBAR_OFFICE_DEMO=idle: 10 sessions, all resting. Shows the lounge activities
  if (process.env.TASKBAR_OFFICE_DEMO === 'idle') {
    for (let i = 0; i < 10; i++) addSession()
    publish()
    return
  }
  // TASKBAR_OFFICE_DEMO=showcase: a fixed mix of every state, used for README screenshots
  if (process.env.TASKBAR_OFFICE_DEMO === 'showcase') {
    for (let i = 0; i < 12; i++) addSession()
    // Fixed work so the labels read the same in every screenshot: some say what the agent said, some the tool
    const work: [string, string, string][] = [
      ['Let me run the tests first.', 'Bash', 'npm test'],
      ['', 'Edit', 'C:/work/web-app/src/components/Header.tsx'],
      ['Checking how the API handles login.', 'Read', 'C:/work/api-server/src/routes/auth.ts'],
      ['', 'Bash', 'npm run typecheck'],
      ['Updating the docs to match.', 'Edit', 'docs/usage.md'],
    ]
    work.forEach(([message, tool, input], i) => {
      setStatus(sessions[i], 'working')
      Object.assign(sessions[i], { lastMessage: message, tool, toolInput: input })
    })
    // Background work: one session works with a dev server alongside, one has ended its turn and watches two tasks
    for (const s of sessions) s.background = []
    sessions[0].background = [BACKGROUND[0]]
    Object.assign(sessions[4], {
      monitoring: true,
      tool: null,
      toolInput: null,
      lastMessage: 'Started the dev server and tests in the background.',
      background: [BACKGROUND[1], BACKGROUND[2]],
    })
    setStatus(sessions[5], 'waiting')
    Object.assign(sessions[5], { lastMessage: 'Can I run npm install?' })
    for (const s of sessions.slice(6, 8)) s.unread = true
    Object.assign(sessions[6], { lastMessage: 'All tests pass and the fix is pushed.' })
    publish()
    return
  }
  for (let i = 0; i < 5; i++) addSession()
  publish()
  demo.setAuto(true)
}

export function stopDemo(): void {
  demo.setAuto(false)
  sessions = []
}
