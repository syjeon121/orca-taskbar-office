import type { BrowserWindow } from 'electron'
import koffi from 'koffi'

// Windows can push an always-on-top window below ordinary ones while leaving its always-on-top flag set.
// Electron still believes the window is on top, so nothing brings it back and any maximized window covers it.
// This looks at the real window order and raises the window again, but only when an ordinary window got above it:
// raising it all the time would also cover context menus, the Start menu and other always-on-top windows.

const CHECK_MS = 500
/** The order can change while we walk it, so never follow it forever */
const MAX_STEPS = 5000

const GW_HWNDPREV = 3
const GWL_EXSTYLE = -20
const WS_EX_TOPMOST = 0x8
const HWND_TOPMOST = -1
/** SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE */
const KEEP_PLACE_AND_FOCUS = 0x1 | 0x2 | 0x10

const user32 = koffi.load('user32.dll')
const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32_t cmd)')
const IsWindowVisible = user32.func('int __stdcall IsWindowVisible(intptr_t hwnd)')
const GetWindowLong = user32.func('int32_t __stdcall GetWindowLongW(intptr_t hwnd, int index)')
const SetWindowPos = user32.func(
  'int __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)',
)

type Handle = number | bigint

function raise(hwnd: Handle): void {
  SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, KEEP_PLACE_AND_FOCUS)
}

/** True when a visible window that isn't always-on-top sits above this one */
function isBuried(hwnd: Handle): boolean {
  let above: Handle = GetWindow(hwnd, GW_HWNDPREV)
  for (let i = 0; above && i < MAX_STEPS; i++) {
    if (IsWindowVisible(above) && !(GetWindowLong(above, GWL_EXSTYLE) & WS_EX_TOPMOST)) return true
    above = GetWindow(above, GW_HWNDPREV)
  }
  return false
}

/** Keeps an always-on-top window above ordinary windows for as long as it exists */
export function keepOnTop(win: BrowserWindow): void {
  const hwnd = win.getNativeWindowHandle().readBigInt64LE()
  const check = (): void => {
    if (win.isVisible() && isBuried(hwnd)) raise(hwnd)
  }
  win.on('show', check)
  const timer = setInterval(check, CHECK_MS)
  win.on('closed', () => clearInterval(timer))
}
