import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { build } from 'esbuild'

// Runs the real poller against a fake Orca CLI: this PC answers at once, the remote never does.
const stubs = {
  './orca-cli': 'export const callOrca = (args) => globalThis.fakeOrca(args)',
  './session-hub': 'export const publishSessions = (sessions) => globalThis.published.push(sessions)',
  './settings': 'export const getSettings = () => ({ retireMinutes: 0, maxCharacters: 12, disabledEnvironments: [] })',
}
const { outputFiles } = await build({
  entryPoints: [process.env.POLLER ?? 'src/main/orca-poller.ts'],
  bundle: true, write: false, platform: 'node', format: 'cjs',
  plugins: [{
    name: 'stubs',
    setup(b) {
      b.onResolve({ filter: /^\.\/(orca-cli|session-hub|settings)$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path] }))
    },
  }],
})
const module = { exports: {} }
new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, createRequire(import.meta.url))
const { startPoller, stopPoller } = module.exports

test('an unreachable remote does not delay this PC, and live background work of every kind is listed', async () => {
  const child = (kind, state) => ({ kind, state, description: `${kind} ${state}` })
  const agent = {
    paneKey: 'a', state: 'working',
    children: [child('monitor', 'monitoring'), child('command', 'working'), child('agent', 'waiting'), child('command', 'done')],
  }
  const localCalls = []
  let remoteCalls = 0
  globalThis.published = []
  globalThis.fakeOrca = (args) => {
    if (args[0] === 'environment') return Promise.resolve(JSON.stringify({ ok: true, result: { environments: [{ id: 'down', name: 'down' }] } }))
    if (args.includes('--environment')) {
      remoteCalls++
      return new Promise(() => {})
    }
    localCalls.push(Date.now())
    return Promise.resolve(JSON.stringify({ ok: true, result: { worktrees: [{ worktreeId: 'w', agents: [agent] }] } }))
  }
  startPoller(() => {})
  await new Promise((resolve) => setTimeout(resolve, 9500))
  stopPoller()

  // Polls at about 0, 5.5 (waited 2.5 s for the remote once) and 8.5 s
  assert.equal(localCalls.length, 3)
  assert.ok(localCalls[2] - localCalls[1] < 3500, 'later polls no longer wait for the remote')
  assert.equal(remoteCalls, 1, 'queries to one target never overlap')
  assert.deepEqual(globalThis.published[0][0].background.map((b) => b.description), ['monitor monitoring', 'command working', 'agent waiting'])
})
