# Development

```powershell
npm install
npm run typecheck   # type check
node --test tests/*.test.mjs  # theme layouts and the Orca poller (Node 24)
npm run build       # build into dist/
npm start           # build and run
npm run dist        # build the installer into release/
```

Electron + TypeScript, rendered with Canvas 2D. All art is drawn in code; there are no image assets.

## Structure

```
src/
├─ main/                 Electron main process
│  ├─ main.ts              entry point
│  ├─ window.ts            strip window: placement, click-through, drag resize
│  ├─ keep-on-top.ts       raises the windows again when Windows drops them below ordinary ones
│  ├─ tooltip.ts           tooltip window
│  ├─ tray.ts              tray icon and menu
│  ├─ settings.ts          load/save settings
│  ├─ orca-cli.ts          runs orca commands
│  ├─ orca-poller.ts       polls sessions every 3 s (local + remote)
│  ├─ orca-actions.ts      opens a workspace in Orca on click
│  ├─ demo.ts              fake session source
│  ├─ source.ts            switches between poller and demo
│  ├─ session-hub.ts       holds and forwards the current session list
│  └─ icon.ts              tray icon
├─ preload/              APIs exposed to the renderers
├─ shared/types.ts       types shared by main and renderer
└─ renderer/             canvas scene
   ├─ renderer.ts          frame loop and mouse input
   ├─ office.ts            character state, movement and draw order
   ├─ scene.ts             furniture layout
   ├─ scene-art.ts         furniture and floor drawing
   ├─ theme-layout.ts      responsive seating and furniture for open layouts
   ├─ theme-art.ts         themed backgrounds, furniture and screen effects
   ├─ sprites.ts           characters and speech bubbles
   ├─ labels.ts            work labels (sharp text layer over the scene)
   ├─ pixel.ts             outlines and color helpers
   └─ tooltip.ts           tooltip content
assets/icon-pixels.json  icon pixel data
scripts/make-icon.mjs    generates the installer icon
```

Classic uses `OFFICE_PATTERN` and `LOUNGE_PATTERN` in `scene.ts`. The other themes use `plans` in `theme-layout.ts`. The array order determines placement from left to right. Lower numbers get space first on narrow strips.

## Orca data

Sessions come from `orca worktree ps --json`, plus `--environment <id>` for each remote environment. Fields used per agent: `paneKey` (session id), `agentType`, `state`, `mainAgent.outcome`, `interrupted`, `stateStartedAt`, `conversationName`, `lastAssistantMessage` (tooltip and work labels), `toolName`, `toolInput` (work labels), `activity.unread`, `workingMode` and `mainAgent.state` (turn over, background work left), and `children` (background work; `subagents` on Orca builds without `children`).

| Orca | Character |
|---|---|
| `working` | Working |
| `working` + `workingMode: monitoring` + `mainAgent.state: done` | Watching background work (seated with a coffee, hourglass) |
| `blocked`, `waiting` | Waiting for you |
| `done` + `success` | Done |
| `done` + `failure` | Failed |
| `done` + `cancellation` / `interruption`, or `interrupted: true` | Interrupted |
| `done` + `superseded` / `unconfirmed` | Done, but goes to the lounge quietly without a mark |

Clicking runs `orca worktree activate --worktree id:<worktreeId>`. Remote workspaces and bots (folder workspaces, `folder:<uuid>`) can't be activated that way; see the comment on `openViaTerminal` in `src/main/orca-actions.ts`.

## Dev environment variables

| Variable | Effect |
|---|---|
| `TASKBAR_OFFICE_DEMO=1` | Demo mode with automatic random activity |
| `TASKBAR_OFFICE_DEMO=busy` | 12 fake sessions, all working |
| `TASKBAR_OFFICE_DEMO=idle` | 10 fake sessions, all resting |
| `TASKBAR_OFFICE_DEMO=showcase` | A fixed mix of every state (used for the README screenshot) |
| `TASKBAR_OFFICE_SNAPSHOT=<png path>` | Saves the scene as a PNG a few seconds after start |
| `TASKBAR_OFFICE_SNAPSHOT_DELAY=<ms>` | Delay before the snapshot. Default 7000 |

```powershell
$env:TASKBAR_OFFICE_DEMO = 'showcase'; npm start
```

## Installer

`npm run dist` produces `release\Taskbar-Office-Setup-<version>.exe` (about 115 MB, NSIS one-click, per-user install). It isn't code-signed.
