# Usage

## The scene

The diagram shows Classic. In **Office theme**, choose Sunshine Loft for a shared table and coffee bar, Rooftop Garden for outdoor seating, or Midnight Lab for a dual-monitor desk and neon arcade. These open layouts mix work and rest areas. Characters enter and leave at the left edge. Narrow strips keep fewer furnishings, with extra standing positions for busy sessions.

```
| shared table  whiteboard  beanbag  standing desk  desk |door| coffee  chat table  sofa  plant  gym |
|            office (working sessions)                   |    |        lounge (resting sessions)    |
```

- **Looks** (skin, hair, clothes, hats, beards) are generated per session. The same session always looks the same. The agent type is shown by the badge color in the tooltip.
- **Result marks stay until acknowledged.** Clicking the character or reading the session in Orca clears the mark, and the character then walks to the lounge.
- **Finished but unread sessions** never go home.
- **Finished sessions** leave after the go-home time. In Classic, characters arrive and leave through the door.
- Tool icons: terminal, edit, read, search, web and agent.
- **Background work**: every running background task gets a helper drone hovering behind its character, up to three per character. The color tells the kind: gray for commands, orange for subagents, purple for workflows, teal for monitors. Hover the character for the full list. When the agent's turn has ended and only background work is left, the character stays at the desk sipping coffee under an hourglass instead of typing; the label shows its last reply.
- **Work labels**: a lane at the top of the strip shows what each working character is doing. It shows the first line of what the agent last said (in whatever language the agent writes), cut short with `…` when it doesn't fit. Characters waiting for you, or done, failed or interrupted with the result not yet checked, keep a label with the first line of their last reply, led by a dot in the color of their mark; it goes away together with the mark. Until the agent says something in the current turn, it shows the tool instead: the file name for edits and reads, the first words of a command (wrappers like `cd dir &&` or `bash -lc` are skipped), the host for web fetches. With no tool running, the conversation title is shown. When characters stand too close for every label, the most recently started work keeps its label; hover a character to bring its label back. The labels come from the agent's messages and Orca's tool input, so they can show commands and paths: turn them off in the tray menu before sharing your screen if that matters.

## Controls

| Action | Result |
|---|---|
| Hover a character | Yellow outline and a tooltip with workspace, conversation title, status and last reply |
| Click a character, its bubble or its label | Brings Orca to the front, opens the session's workspace and clears the result mark |
| Drag the left/right end of the strip | Resizes the strip. Saved on release |
| Left-click the tray icon | Show/hide the strip |
| Right-click the tray icon | Menu |

By default, only characters (with their bubbles and labels) and the 8 px resize handles at the bottom corners take clicks. Everything else passes through to the windows behind, regardless of opacity. Enable **Pass all clicks through** to use the entire strip as a display only. The tray menu stays accessible.

Clicking opens the workspace, not the session tab: Orca has no CLI command to open a chat tab, so pick the tab yourself if the workspace has several sessions.

## Tray menu

| Item | Description |
|---|---|
| Show office | Toggle the strip |
| Office theme | Sunshine Loft (default), Rooftop Garden, Midnight Lab or Classic. Changes apply immediately and survive restart |
| Background opacity | Shared by the three new themes. From 0% (transparent) to 100% (opaque) in 10% steps. Defaults to 80%. A previously hidden background stays at 0%. Classic is always transparent |
| Fade background at top | On by default. Scenery fades smoothly from the selected opacity near the floor to transparent at the top. Turn off for uniform opacity. Unavailable for Classic and at 0% opacity |
| Pass all clicks through | Disable character hover, workspace clicks and resize grips until switched off in the tray |
| Size | Pixel scale 2x to 6x. Strip height is 48 px × scale with work labels, 35 px × scale without |
| Width | Full, 3/4, half, 1/3 |
| Position | Left, center, right, or custom (set by dragging the ends) |
| Monitor | Which monitor shows the strip. Falls back to the primary monitor if it's disconnected |
| Go home after | How long finished sessions stay: 10 min, 30 min, 1 h, 3 h, 1 day, never |
| Max characters | Limit including resting sessions: 6, 12, 20, 30. Busy and unread sessions are always shown |
| Show current work above characters | Toggle the work label lane. Off makes the strip shorter |
| Launch at Windows startup | Start at login |
| Language | UI language: English (default) or 한국어 |
| (status line) | Orca connection, remotes, working count, shown/total |
| Remote environments | Toggle each remote environment saved in Orca |
| Demo mode | Use fake sessions instead of Orca |
| Demo controls | In demo mode: add, start, wait, finish, fail, interrupt and remove sessions one by one |
| Quit | Exit the app |

Settings are stored in `%APPDATA%\orca-taskbar-office\settings.json`. Settings from the old name (`%APPDATA%\agent-office\settings.json`) are imported once if present.

## Remote environments

Sessions from remote environments saved in Orca (`orca environment list`) appear in the same office. The environment list is refreshed every minute, and the tooltip shows the environment name next to the workspace.

Clicking a remote character briefly opens a temporary terminal named "Taskbar Office" in that workspace and closes it after a second or two. Switching terminals is the only way the Orca CLI can move this PC's view to a remote workspace.

## Known limitations

- Windows only.
- Status changes show up with up to 3 seconds of delay, so tool calls shorter than that may never appear as a label.
- Clicking opens the workspace, not the specific session tab.
- Remote environments have no per-session read state, so the most recently finished session in an unread workspace is treated as unread.
- The 8 px handles at each end of the strip don't pass clicks through.
- The strip doesn't hide automatically for full-screen apps. Left-click the tray icon to hide it.
