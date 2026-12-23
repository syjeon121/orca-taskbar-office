# Taskbar Office for Orca

**English** | [한국어](README.ko.md)

![Taskbar Office in Sunshine Loft with 80% background opacity and a faded top](docs/images/screenshot.png)

A pixel-art office that lives just above your Windows taskbar. Every [Orca](https://orca.dev) agent session is a little worker: they sit at a desk while working, wave when they need you, and wait with a green check until you look at the result. Then they head to the lounge for coffee.

> **Not an official Orca project.** Taskbar Office reads the output of the Orca CLI, so an Orca update that changes that output may break it.

## Features

- **Office theme** in the tray menu switches between Sunshine Loft (default), Rooftop Garden, Midnight Lab and Classic. The selection persists across restarts.
- **Background opacity** adjusts scenery in 10% steps from 0% to 100% (default 80%). Classic stays transparent.
- **Fade background at top** is on by default. The scenery blends into the desktop at the top and retains the selected opacity at the bottom.
- **Pass all clicks through** lets you click the window underneath even over characters and resize grips. Turn it off in the tray menu to interact with characters again.
- **Glanceable**: a thin, strip above the taskbar that stays on top, even over maximized windows. Clicks pass through everything but characters, their bubbles and labels, and the resize grips.
- **One character per session**: working, waiting for you, done, failed and interrupted each look different.
- **Results wait for you**: a finished character stays at its desk with its mark until you click it or read the session in Orca.
- **See what they're doing**: a short label above each working character shows the first line of what the agent last said, or the file or command it is working on. Waiting and finished characters keep the first line of their last reply there until you check it.
- **Background work**: each background command or subagent shows up as a small helper drone next to its character. When the agent's turn is over and only background work is left, the character leans back at the desk with a coffee.
- **Click to jump**: clicking a character opens its workspace in Orca.
- **Remote environments**: sessions from remote Orca environments show up in the same office.

## Requirements

- Windows 10 or 11
- [Orca](https://orca.dev) desktop app, running (tested with 1.4.287)

## Install

Download `Taskbar-Office-Setup-<version>.exe` from [Releases](https://github.com/syjeon121/orca-taskbar-office/releases) and run it. The installer isn't code-signed, so Windows may show an "unknown publisher" warning.

To run from source (Node.js 24):

```powershell
npm install
npm start
```

## What you see

| Session | Character | Bubble |
|---|---|---|
| Working | Types at a desk in the office | Current tool icon and `...`, with a label like `Let me run the tests` or `npm test` on top |
| Turn done, background work running | Leans back at the desk with a coffee, helper drones alongside | Hourglass |
| Waiting for you | Waves at the desk | Red `!`, with the agent's question as a label |
| Done | Cheers, then waits at the desk until you check | White check on green, with the last reply as a label |
| Failed / interrupted | Scratches head, then waits at the desk | Red `X` / gray pause, with the last reply as a label |
| Resting | Coffee, chats, sofa or gym in the lounge | Speech lines while chatting |

Hover a character for details, click it to open the workspace in Orca. Settings, including the UI language (English, Korean), live in the tray icon menu.

## Docs

- [Usage](docs/usage.md): controls, tray menu, settings, remote environments, limitations
- [Development](docs/development.md): project structure, Orca data mapping, dev flags, building the installer

## License

[MIT](LICENSE)
