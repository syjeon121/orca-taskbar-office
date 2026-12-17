import assert from 'node:assert/strict'
import test from 'node:test'
import { themedGeometry } from '../src/renderer/theme-layout.ts'
import { DEFAULT_APPEARANCE } from '../src/shared/types.ts'

test('new offices start in Sunshine Loft with 80% opacity and a faded top', () => {
  assert.deepEqual(DEFAULT_APPEARANCE, { theme: 'loft', backgroundOpacity: 80, fadeBackground: true })
})

function layout(theme, sceneWidth, labels = true, backgroundOpacity = DEFAULT_APPEARANCE.backgroundOpacity, fadeBackground = true) {
  const labelLane = labels ? 13 : 0
  return themedGeometry({
    theme, sceneWidth, sceneHeight: 35 + labelLane, labelLane, scale: 4, backgroundOpacity, fadeBackground, clickThroughAll: false,
  }, theme)
}

for (const theme of ['loft', 'rooftop', 'midnight']) {
  test(`${theme} keeps seats within the strip as the edges are dragged`, () => {
    for (let width = 32; width <= 1024; width++) {
      const g = layout(theme, width)
      assert.ok(g.stations.length > 0)
      const spots = [
        ...g.stations.map((s) => s.x),
        ...g.coffeeSpots,
        ...g.sofas.flatMap((x) => [x + 2, x + 12]),
        ...g.tables.flatMap((x) => [x, x + 14]),
        ...g.overflow,
      ]
      if (g.gym) spots.push(g.gym.treadmillX + 3, g.gym.liftX)
      spots.sort((a, b) => a - b)
      for (const [i, x] of spots.entries()) {
        assert.ok(x >= 0 && x + 8 <= width, `off-screen at ${width}`)
        if (i) assert.ok(x >= spots[i - 1] + 8, `overlap at ${width}`)
      }
    }
  })

  test(`${theme} keeps seating when the label lane or backdrop changes`, () => {
    const full = layout(theme, 360)
    const compact = layout(theme, 360, false, 0)
    for (let opacity = 0; opacity <= 100; opacity += 10) {
      for (const fade of [true, false]) {
        const scene = layout(theme, 360, true, opacity, fade)
        assert.equal(scene.backgroundOpacity, opacity)
        assert.equal(scene.fadeBackground, fade)
        assert.deepEqual(full.stations, scene.stations)
      }
    }
    assert.deepEqual(full.stations, compact.stations)
    assert.deepEqual(full.zones, compact.zones)
    assert.equal(full.floorY - compact.floorY, 13)
    assert.ok(full.stations.length >= 5)
    assert.ok(full.stations.length + full.overflow.length >= 12)
    assert.ok(layout(theme, 480).gym)
  })
}
