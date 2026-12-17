import { makeSurface } from './pixel'
import type { Geometry } from './scene'
import type { SceneArt } from './scene-art'

type Ctx = CanvasRenderingContext2D
type Palette = [string, string, string, string[], string]
const palettes: Record<string, Palette> = {
  loft: ['#503733', '#ffc37b', '#b7724c', ['#215956', '#378564', '#78b958', '#b5dc69'], '#77513b'],
  rooftop: ['#46304e', '#ffa668', '#b65b58', ['#1d4254', '#236461', '#439473', '#8ebd66'], '#663f60'],
  midnight: ['#16172f', '#9fa7ec', '#515580', ['#12304a', '#176469', '#29b69d', '#98f8ba'], '#292a53'],
}

// Ease into both ends so neither the ceiling nor the transition to the floor leaves a seam.
// Measure from the visible top, including when the label lane has been cropped off.
function sceneryMask(ctx: Ctx, floorY: number): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, 1, 0, floorY * 0.85)
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    const alpha = t * t * (3 - 2 * t)
    gradient.addColorStop(t, `rgba(255,255,255,${alpha})`)
  }
  return gradient
}

// Author all pixel art on the full 48px strip. Without labels, crop from the ceiling.
const F = 45
export function renderTheme(g: Geometry): SceneArt {
  const { theme, w: W } = g
  const back = makeSurface(W, g.h),
    front = makeSurface(W, g.h)
  for (const layer of [back, front]) layer.ctx.translate(0, g.floorY - F)
  let c = back.ctx
  const [ink, wood, edge, grass, frame] = palettes[theme]
  const night = theme === 'midnight'

  function r(x: number, y: number, w: number, h: number, color: string | CanvasGradient): void {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }

  function box(x: number, y: number, w: number, h: number, a: string, b = ink): void {
    r(x, y, w, h, b)
    r(x + 1, y + 1, w - 2, h - 2, a)
  }

  function dot(x: number, y: number, a: string): void {
    r(x, y, 1, 1, a)
  }

  function oval(x: number, y: number, rx: number, ry: number, a: string): void {
    for (let j = -ry; j <= ry; j++) {
      let z = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.25)) ** 2))
      r(x - z, y + j, 2 * z + 1, 1, a)
    }
  }

  function line(x: number, y: number, x2: number, y2: number, a: string): void {
    let n = Math.max(Math.abs(x2 - x), Math.abs(y2 - y), 1)
    for (let i = 0; i <= n; i++) dot(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, a)
  }

  function grad(x: number, y: number, w: number, h: number, ...colors: string[]): void {
    let g = c.createLinearGradient(0, y, 0, y + h)
    colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a))
    r(x, y, w, h, g)
  }

  function glow(x: number, y: number, rad: number, color: string): void {
    let g = c.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    r(x - rad, y - rad, 2 * rad, 2 * rad, g)
  }

  function pix(x: number, y: number, rows: string[], colors: Record<string, string>): void {
    rows.forEach((s, j) =>
      [...s].forEach((v, i) => {
        if (v != '.') dot(x + i, y + j, colors[v])
      }),
    )
  }

  function rnd(a: number): number {
    return (((Math.sin(a * 98.45) * 39123) % 1) + 1) % 1
  }

  function cloud(x: number, y: number, col: string): void {
    r(x, y, 22, 1, col)
    r(x + 3, y - 1, 16, 1, col)
    r(x + 6, y - 3, 7, 2, col)
    r(x + 8, y - 4, 4, 1, col)
    r(x + 15, y - 2, 2, 1, col)
    r(x + 24, y, 4, 1, col)
  }

  function skyline(f: number, hi: number, pal: string[], lit: string[], start = 0, end = W): void {
    for (let i = 0; i < 2; i++)
      for (let x = start - 6; x < end;) {
        let a = x * 14 + 43 * i,
          w = 5 + Math.floor(rnd(a) * 10),
          h = 4 + Math.floor(rnd(a + 5) * (hi - i * 4)),
          color = pal[i]
        r(x, f - h, w, h, color)
        if (rnd(a + 8) > 0.5) {
          r(x + 2, f - h - 2, 3, 2, color)
          r(x + 3, f - h - 4, 1, 4, color)
        }
        for (let m = 2; m < w - 1; m += 3)
          for (let j = 2; j < h; j += 3)
            if (rnd(a + m * 7 + j * 4) > 0.62) r(x + m, f - h + j, 2, 1, lit[Math.floor(rnd(a + m + j) * lit.length)])
        x += w + Math.floor(rnd(a + 7) * 4)
      }
  }

  function floor(): void {
    r(0, F, W, 3, frame)
    r(0, F, W, 1, wood)
    for (let i = 0; i < W; i += 13) {
      dot(i, F, edge)
      r(i + 5, F + 1, 6, 1, edge)
    }
    if (night) {
      r(0, F + 1, W, 2, '#121529')
      for (let i = 0; i < W; i += 32) r(i, F + 1, 10, 1, '#5250a4')
    }
  }

  function plant(x: number, y = F, s = 1): void {
    let a = grass
    let dst = c
    if (s !== 1) {
      c = makeSurface(17, 20).ctx
      c.translate(8, 20)
    } else {
      c.save()
      c.translate(x, y)
    }
    r(-1, -15, 1, 12, a[0])
    line(0, -6, -5, -11, a[0])
    line(0, -9, 4, -14, a[0])
    for (let [dx, dy, i] of [
      [-5, -11, 1],
      [3, -14, 1],
      [-2, -16, 2],
      [4, -9, 2],
      [-2, -8, 1],
    ]) {
      let d = dx < 0 ? -1 : 1
      r(dx - 2, dy - 1, 5, 3, a[0])
      r(dx - 1, dy - 2, 3, 1, a[i])
      r(dx - 2, dy - 1, 4, 2, a[i])
      r(dx - 1, dy - 2, 2, 1, a[i + 1])
      dot(dx + 2 * d, dy - 2, a[i])
      dot(dx - d, dy + 2, a[0])
    }
    box(-4, -6, 8, 6, night ? '#7971b9' : '#d98a68')
    r(-3, -5, 4, 4, night ? '#aaa7ed' : '#ffe1a7')
    r(-4, -6, 8, 1, ink)
    r(-3, -5, 6, 1, wood)
    if (s === 1) c.restore()
    else {
      dst.imageSmoothingEnabled = false
      dst.drawImage(c.canvas, x - Math.round(8 * s), y - Math.round(20 * s), Math.round(17 * s), Math.round(20 * s))
      c = dst
    }
  }

  function succulent(x: number, y: number): void {
    box(x - 2, y - 3, 5, 3, wood)
    r(x, y - 7, 1, 4, grass[1])
    r(x - 2, y - 5, 2, 2, grass[2])
    r(x + 1, y - 6, 2, 2, grass[2])
    dot(x, y - 7, grass[3])
  }

  function pendant(x: number, h: number): void {
    r(x, 0, 1, h, frame)
    glow(x, h + 5, 10, '#ffcf6244')
    r(x - 4, h + 2, 9, 2, ink)
    r(x - 3, h, 7, 3, frame)
    r(x - 1, h - 1, 3, 1, ink)
    r(x - 2, h + 4, 5, 1, '#ffe68f')
    r(x - 1, h + 4, 3, 2, '#fffada')
  }

  function vine(x: number, y: number, h: number): void {
    for (let i = 0; i < h; i++) {
      let a = x + Math.round(Math.sin(i / 2))
      dot(a, y + i, grass[0])
      if (i % 3 === 0) {
        let d = i % 2 ? 1 : -2
        r(a + d, y + i, 2, 2, grass[(i % 2) + 1])
        dot(a + d, y + i, grass[3])
      }
    }
  }

  function rug(x: number, w: number, color: string): void {
    r(x, F, w, 1, ink)
    r(x + 1, F, w - 2, 1, color)
    r(x + 3, F + 1, w - 6, 1, color)
    for (let a = x + 4; a < x + w - 3; a += 6) r(a, F + 1, 2, 1, ink)
  }

  function sofa(x: number, w: number, p: string[]): void {
    let [d, m, l] = p
    r(x + 3, F - 2, 2, 2, ink)
    r(x + w - 5, F - 2, 2, 2, ink)
    box(x + 2, 33, w - 4, 11, d)
    r(x + 3, 34, w - 6, 6, m)
    r(x + 4, 34, w - 8, 1, l)
    for (let i = x + 12; i < x + w - 4; i += 10) r(i, 35, 1, 5, d)
    r(x + 2, 40, w - 4, 2, m)
    r(x + 3, 40, w - 6, 1, l)
    for (let a of [x, x + w - 5]) {
      box(a, 37, 5, 7, d)
      r(a + 1, 38, 3, 3, m)
      r(a + 1, 38, 3, 1, l)
    }
    r(x + w - 10, 36, 5, 4, '#fff2c2')
    r(x + w - 9, 36, 1, 4, '#ffc677')
    r(x + w - 6, 37, 1, 3, '#eb9957')
  }

  function chair(x: number, d = 1): void {
    let a = d === 1 ? x - 3 : x + 7
    box(a, 34, 4, 8, edge)
    box(x - 1, 41, 10, 3, frame)
    r(x + 2, 43, 3, 2, ink)
    r(x, 44, 8, 1, ink)
  }

  function desk(x: number, w: number, y = 40): void {
    for (let a of [x + 2, x + w - 5]) {
      r(a, y, 3, F - y, ink)
      r(a + 1, y + 2, 1, F - y - 2, edge)
    }
    r(x, y, w, 3, ink)
    r(x + 1, y + 1, w - 2, 1, wood)
    r(x + 1, y + 2, w - 2, 1, edge)
  }

  function monitor(x: number, y: number, wide = 12): void {
    r(x + 4, y - 3, 2, 3, ink)
    r(x + 2, y - 1, 6, 1, ink)
    box(x, y - 10, wide, 8, night ? '#202054' : '#29405b')
  }

  function mug(x: number, y: number): void {
    box(x, y - 4, 5, 4, '#fff8cb')
    r(x + 4, y - 3, 2, 2, ink)
    dot(x + 2, y - 5, '#fff9')
  }

  function board(x: number): void {
    for (let a of [x + 3, x + 19]) {
      r(a, 39, 2, 6, ink)
      r(a - 1, 44, 4, 1, ink)
    }
    box(x, 24, 24, 17, '#fffae2')
    r(x + 2, 26, 11, 1, frame)
    r(x + 1, 39, 22, 1, edge)
    for (let i = 0; i < 8; i++)
      r(x + 3 + (i % 4) * 5, 29 + Math.floor(i / 4) * 5, 4, 3, ['#fb8275', '#ffc653', '#7ad6bf', '#9cb7fa'][i % 4])
    r(x + 16, 39, 5, 1, '#5e668b')
  }

  function coffee(x: number): void {
    box(x, 37, 28, 8, edge)
    r(x + 1, 38, 26, 1, wood)
    for (let i = 2; i < 27; i += 4) r(x + i, 40, 2, 4, wood)
    box(x + 2, 27, 13, 10, frame)
    r(x + 3, 28, 11, 2, edge)
    r(x + 4, 31, 9, 5, ink)
    r(x + 4, 31, 4, 1, wood)
    r(x + 5, 34, 3, 2, '#fff6cf')
    dot(x + 12, 29, '#a9ff91')
    r(x + 5, 26, 5, 1, ink)
    r(x + 6, 24, 3, 2, frame)
    mug(x + 16, 37)
    succulent(x + 24, 37)
  }

  function cat(x: number): void {
    pix(x, 40, ['..k.k......', '..oooykkk..', '.koooooook.', '.kkyyyoyyok', '..kkkkkkkk.'], {
      k: ink,
      o: '#ec9151',
      y: '#fff2bb',
    })
    r(x + 9, 43, 4, 1, ink)
    dot(x + 12, 42, ink)
  }

  function bean(x: number, a: string, b: string): void {
    oval(x + 9, 40, 10, 5, ink)
    oval(x + 7, 37, 8, 6, ink)
    oval(x + 7, 37, 7, 5, a)
    oval(x + 9, 40, 9, 4, a)
    r(x + 4, 32, 6, 1, b)
    r(x + 1, 34, 3, 4, b)
    r(x + 4, 43, 11, 1, b)
  }

  function fairyLights(x: number, w: number): void {
    for (let i = 0; i < w; i++) {
      let y = 4 + Math.round(Math.sin((Math.PI * i) / w) * 7)
      dot(x + i, y, frame)
      if (i % 14 === 6) {
        r(x + i, y, 1, 3, ink)
        r(x + i - 1, y + 3, 3, 2, '#ffea88')
        dot(x + i, y + 4, '#fff')
        glow(x + i, y + 4, 5, '#ffea91aa')
      }
    }
  }

  function flowers(x: number, w: number): void {
    box(x, 40, w, 5, edge)
    r(x + 1, 41, w - 2, 1, wood)
    for (let i = 1; i < w - 1; i++) {
      let h = 1 + Math.floor(rnd(i + x) * 5)
      r(x + i, 40 - h, 1, h, grass[i % 3])
      if (i % 3 === 0) r(x + i, 39 - h, 2, 2, i % 2 ? '#ffe477' : '#ff9182')
    }
  }

  function arcade(x: number): void {
    box(x, 23, 16, 22, '#634eaa')
    r(x + 1, 24, 14, 3, '#fc7caa')
    r(x + 4, 25, 8, 1, '#fff69a')
    box(x + 2, 28, 12, 9, '#24264c')
    pix(x + 5, 30, ['.a..a.', 'aaaaaa', 'a.aa.a', 'aaaaaa', '.a..a.'], { a: '#8cf0c1' })
    r(x, 37, 17, 2, ink)
    r(x + 2, 37, 3, 1, '#fd6599')
    r(x + 11, 37, 3, 1, '#9fffcf')
    box(x + 5, 40, 6, 4, frame)
    glow(x + 7, 31, 11, '#926eff42')
  }

  function loft(): void {
    grad(0, 0, W, 45, '#f7debd', '#fff3d9', '#f6d2aa')
    r(0, 42, W, 3, '#e7b88c')
    for (let x = 14; x < W; x += x % 134 === 14 ? 47 : 87) {
      c.save()
      c.beginPath()
      for (let j = 0; j < 33; j++) {
        let d = j > 10 ? 0 : [12, 8, 6, 4, 3, 2, 2, 1, 1, 0, 0][j]
        c.rect(x + d, 5 + j, 39 - 2 * d, 1)
      }
      c.clip()
      grad(x, 5, 39, 33, '#7ec9de', '#fff6cb')
      cloud(x + 4 + Math.round(rnd(x) * 10), 18, '#ffffef')
      skyline(38, 8, ['#b2d6d6', '#93c3c2'], ['#e1f3dd'], x, x + 39)
      for (let j = 0; j < 10; j++) {
        let d = [12, 8, 6, 4, 3, 2, 2, 1, 1, 0][j]
        r(x + d, 5 + j, 4, 1, '#a57152')
        r(x + 35 - d, 5 + j, 4, 1, '#a57152')
      }
      r(x, 5, 39, 1, edge)
      for (let a of [0, 13, 25, 37]) r(x + a, 14, 2, 24, '#bb8767')
      r(x, 15, 39, 1, '#b27c57')
      r(x, 30, 39, 1, '#bb8767')
      c.restore()
      r(x - 1, 37, 41, 2, '#c18a5f')
      r(x, 37, 39, 1, '#fff7d5')
    }

    for (let x = 0; x < W; x += 134) {
      vine(x + 3, 0, 16)
      vine(x + 7, 0, 9)
      vine(x + 10, 0, 12)
      for (let j = 0; j < 5; j++) r(x + 110 + Math.floor(rnd(j + x) * 6), 11 + j * 4, 5, 1, '#eac29b')
    }
  }

  function rooftop(): void {
    grad(0, 0, W, 45, '#7556a3', '#e686a0', '#ffc78e', '#ffd58c')
    const sun = Math.round(W * 0.58)
    glow(sun, 23, 26, '#fff89492')
    oval(sun, 23, 9, 9, '#ffffbc')
    for (let i = 0; i < W / 67; i++) cloud(i * 67 - 9, 12 + (i % 3) * 6, '#ffb8a8')
    skyline(43, 11, ['#b77391', '#795786'], ['#ffb778', '#ffd7a6'])
    for (let i = 0; i < W; i += 16) r(i, 34, 1, 11, '#5a4265')
    r(0, 34, W, 1, '#443455')
    r(0, 36, W, 1, '#835770')

    const span = Math.round(W / Math.max(1, Math.round(W / 90)))
    for (let x = 0; x < W; x += span) {
      r(x, 3, 2, 42, frame)
      fairyLights(x, span)
    }
    for (let x of [sun - 54, sun - 25, sun + 13]) {
      line(x, 20, x + 2, 22, frame)
      line(x + 2, 22, x + 4, 20, frame)
    }
  }

  function parasol(x: number): void {
    r(x, 12, 2, 32, frame)
    for (let i = -29; i < 30; i++) {
      let y = 9 + Math.floor(Math.abs(i) * 0.32),
        a = Math.floor((i + 29) / 8) % 2 ? '#ff6d52' : '#fff1c3'
      r(i + x, y, 1, 21 - y, ink)
      r(i + x, y + 1, 1, 19 - y, a)
      if ((i + 29) % 8 < 7) r(i + x, 20, 1, 2, a)
    }
    r(x - 1, 8, 4, 2, ink)
    r(x - 28, 22, 57, 1, frame)
  }

  function midnight(): void {
    grad(0, 0, W, 45, '#151630', '#292650', '#434382')
    for (let x = 4; x < W; x += 109) {
      r(x, 5, 98, 35, '#10132c')
      c.save()
      c.beginPath()
      c.rect(x + 2, 7, 94, 31)
      c.clip()
      grad(x, 6, 98, 31, '#151b48', '#3951af', '#bf76b4')
      for (let j = 0; j < 45; j++) dot(x + rnd(j) * 97, rnd(j + 6) * 20 + 7, '#b4c7ff')
      skyline(38, 11, ['#464b91', '#222952'], ['#36bfc9', '#906ddd', '#f8af7c'], x, x + 98)
      for (let a = 0; a < 97; a += 24) r(x + a, 6, 2, 34, '#171636')
      r(x, 14, 98, 1, '#141531')
      c.restore()
    }

    oval(69, 13, 4, 4, '#ffebb7')
    oval(67, 12, 4, 4, '#273579')
    for (let x = 12; x < W; x += 109) {
      r(x, 3, 77, 1, '#8666db')
      r(x + 6, 3, 65, 1, '#c9baff')
      glow(x + 37, 3, 25, '#7a45ff41')
    }
  }

  function neon(x: number): void {
    glow(x, 18, 24, '#ba32fc77')
    glow(x, 18, 13, '#34eff76b')
    pix(
      x - 11,
      12,
      [
        '....aaaaaaa...........',
        '..aaaaaaaaaaa.....a..a',
        '.aaaaaaaawwwaa....aaaa',
        'aaaaaaaaawwwaaa...aaa.',
        'aa.aaaaaaaaaaaaaaa.a..',
        'aaaaaaaaaaaaaaaaaaaa..',
        '.wwwwwwwwwwwaaaaaa...',
        '..wwwwwwwwwwwww.......',
        '....wwwwwwww..........',
      ],
      { a: '#64eaff', w: '#fff6ff' },
    )

    r(x - 12, 26, 25, 1, '#fc85cc')
    glow(x, 26, 23, '#fc389c3d')
  }

  // Compose all scenery first. Fading each stroke separately would make overlapping
  // windows, walls and lights more opaque than the chosen percentage.
  if (g.backgroundOpacity > 0) {
    if (theme === 'loft') loft()
    else if (theme === 'rooftop') rooftop()
    else midnight()
    floor()
    for (const { x, kind } of g.zones) {
      if (kind === 'arcade') neon(x + 11)
      if (kind === 'bar' && theme === 'loft') {
        r(x - 2, 21, 35, 2, edge)
        succulent(x + 26, 21)
        for (let j = 0; j < 6; j++) r(x + j * 3, 15 + (j % 3), 2, 6 - (j % 3), [frame, '#db784f', '#64866b'][j % 3])
      }
      if (kind === 'pair' && theme === 'loft') pendant(x + 34, 12)
      if (kind === 'booth' && night) {
        box(x, 17, 39, 28, '#343460')
        box(x + 2, 19, 35, 26, '#181835')
        glow(x + 20, 21, 17, '#a954ff60')
      }
    }
    if (g.fadeBackground || g.backgroundOpacity < 100) {
      c.save()
      c.resetTransform()
      c.globalCompositeOperation = 'destination-in'
      c.globalAlpha = g.backgroundOpacity / 100
      r(0, 0, W, g.h, g.fadeBackground ? sceneryMask(c, g.floorY) : '#fff')
      c.restore()
    }
  }
  const upholstery = night ? ['#2a6f79', '#33a590', '#67edc3'] : ['#b55336', '#ed7843', '#ffad5d']
  for (const { x, kind, station } of g.zones) {
    c = back.ctx
    switch (kind) {
      case 'plant':
        plant(x + 9, F, 1.24)
        break
      case 'flowers':
        flowers(x, 22)
        break
      case 'cat':
        cat(x)
        break
      case 'board':
        board(x)
        break
      case 'bean': {
        const colors = [
          ['#488cbf', '#80dbdd'],
          ['#db4b65', '#ff8b74'],
          ['#e4843e', '#ffc459'],
        ][(station + 1) % 3]
        bean(x + 1, colors[0], colors[1])
        break
      }
      case 'arcade':
        arcade(x + 3)
        break
      case 'bar':
        coffee(x)
        break
      case 'chat':
        desk(x + 8, 8, 37)
        mug(x + 9, 37)
        break
      case 'sofa':
        sofa(x, 31, upholstery)
        break
      case 'booth':
        if (night) {
          if (g.backgroundOpacity < 100) {
            // Keep the neon frame but leave the wall behind the sofa transparent.
            r(x + 2, 19, 35, 1, ink)
            for (const side of [x + 2, x + 36]) r(side, 20, 1, 25, edge)
          }
          r(x + 4, 20, 31, 1, '#ab8bff')
        }
        rug(x, 39, upholstery[1])
        sofa(x + 3, 33, upholstery)
        break
      case 'pair':
        if (theme === 'rooftop') parasol(x + 34)
        rug(x, 68, night ? '#fa70b1' : '#76b4a4')
        chair(x + 3)
        chair(x + 57, -1)
        c = front.ctx
        desk(x + 10, 48)
        monitor(x + 14, 40)
        monitor(x + 42, 40)
        succulent(x + 36, 40)
        mug(x + 28, 40)
        break
      case 'dual':
        c = front.ctx
        desk(x + 9, 38, 38)
        monitor(x + 11, 38, 14)
        monitor(x + 27, 38, 15)
        if (night) r(x + 10, 40, 36, 1, '#72f6fa')
        break
    }
  }
  for (const layer of [back, front]) layer.ctx.resetTransform()
  return { back, front }
}

// Only paint the displays of occupied desks on each frame.
export function drawThemeScreens(ctx: Ctx, g: Geometry, lit: (station: number) => boolean, now: number): void {
  const screen = (x: number, y: number, width: number) => {
    ctx.fillStyle = '#4cdada'
    ctx.fillRect(x + 2, y + 2, width - 6, 1)
    ctx.fillStyle = '#ffbc77'
    ctx.fillRect(x + 3, y + 4, 3, 1)
    ctx.fillStyle = '#83b0fa'
    ctx.fillRect(x + 2, y + 5, width - 5, 1)
    if (now % 1200 < 720) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(x + width - 2, y + 5, 1, 1)
    }
  }
  for (const { kind, x, station } of g.zones) {
    if (kind === 'pair') {
      if (lit(station)) screen(x + 14, g.floorY - 15, 12)
      if (lit(station + 1)) screen(x + 42, g.floorY - 15, 12)
    } else if (kind === 'dual' && lit(station)) {
      screen(x + 11, g.floorY - 17, 14)
      screen(x + 27, g.floorY - 17, 15)
    }
  }
}
