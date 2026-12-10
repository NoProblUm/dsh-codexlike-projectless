import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply, createProjectlessFetch, createProjectlessRuntime } from '../src/index.ts'
import { projectlessEndpoint, PROJECTLESS_ENDPOINTS, type ProjectlessEndpoint } from '../src/shared/rpc.ts'

function fixture(root: string, diagnostics?: Parameters<typeof createProjectlessRuntime>[0]) {
  const runtime = createProjectlessRuntime(diagnostics, true)
  runtime.status = { state: 'ready', reason: '', version: '', adapter: '', build: '', missingCapabilities: [] }
  runtime.nativeTitle = {
    async prepareProjectlessTitle(_text, _route, sessionId) {
      return { title: 'SQLite建表', token: 'token-' + sessionId, sessionId: sessionId as never, source: 'fallback' }
    },
    bindProjectlessTitle() {},
  }
  return {
    fetch: async (endpoint: ProjectlessEndpoint, payload: unknown, method = projectlessEndpoint(endpoint)) => {
      const response = await createProjectlessFetch(root, endpoint, runtime)(new Request('http://dsh.internal/api/' + method, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'client-request', rpcId: 'test-rpc', method, payload }),
      }))
      return response.json()
    },
  }
}

const input = { text: 'PRIVATE', sessionId: 'session-1', route: { provider: 'fixture', model: 'fixture' } }

test('round-trips the Connection envelope and uses live tokens across prepare, allocate, bind and rollback', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-projectless-host-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { fetch } = fixture(root)
  const prepared = await fetch('prepare-title', input)
  assert.equal(prepared.type, 'server-response')
  assert.equal(prepared.rpcId, 'test-rpc')
  const { token } = prepared.result.value
  const created = await fetch('create-directory', { token })
  const { path } = created.result.value
  assert.ok(path.endsWith('SQLite建表'))
  assert.deepEqual(await fetch('create-directory', { token }), created)
  assert.equal((await fetch('bind-title', { token, sessionId: 'other' })).result.ok, false)
  assert.equal((await fetch('bind-title', { token, sessionId: input.sessionId })).result.ok, true)
  assert.equal((await fixture(root).fetch('remove-directory', { token })).result.error.code, 'projectless/invalid-operation')
  assert.equal((await fetch('remove-directory', { path })).result.error.code, 'bad-request')
  assert.equal((await stat(path)).isDirectory(), true)
  assert.equal((await fetch('remove-directory', { token })).result.value.result, 'removed')
  await assert.rejects(stat(path))
})

test('keeps exact authenticated streaming routes and gates write operations on host readiness', async () => {
  const routes: { path: string, methods: string[], requestBody: string }[] = []
  const root = tmpdir()
  const ctx = {
    effect(execute: () => unknown) { execute() },
    connection: { fetch: { register(route: typeof routes[number]) { routes.push(route); return async () => {} } } },
  }
  apply(ctx as never, { root })
  assert.deepEqual(routes.map(route => route.path), PROJECTLESS_ENDPOINTS.map(endpoint => '/api/' + projectlessEndpoint(endpoint)))
  assert.ok(routes.every(route => route.requestBody === 'streaming' && route.methods.join() === 'POST'))
  const method = projectlessEndpoint('create-directory')
  const response = await createProjectlessFetch(root, 'create-directory')(new Request('http://dsh.internal/api/' + method, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: 'test-rpc', method, payload: { token: 'unknown' } }),
  }))
  assert.equal((await response.json()).result.error.code, 'projectless/not-ready')
})

test('enforces stream and declared size limits before parsing', async () => {
  const fetch = createProjectlessFetch(tmpdir(), 'create-directory')
  let pulls = 0
  const body = new ReadableStream({
    pull(controller) {
      if (++pulls <= 4) controller.enqueue(new Uint8Array(32 * 1024))
      else controller.close()
    },
  })
  const streamed = new Request('http://dsh.internal/api/test', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half',
  } as RequestInit & { duplex: 'half' })
  assert.equal((await fetch(streamed)).status, 413)
  assert.ok(pulls < 5)
  const declared = new Request('http://dsh.internal/api/test', {
    method: 'POST', headers: { 'content-type': 'application/json', 'content-length': '10485760' }, body: '{}',
  })
  assert.equal((await fetch(declared)).status, 413)
})

test('validates endpoint and title payloads and strips paths and prompts from logged metadata', async () => {
  const entries: unknown[] = []
  const { fetch } = fixture(tmpdir(), (event, fields) => { entries.push({ event, fields }) })
  assert.equal((await fetch('get-root', {}, 'incorrect')).result.error.code, 'bad-request')
  assert.equal((await fetch('prepare-title', { ...input, route: null })).result.error.code, 'bad-request')
  const logged = await fetch('log-event', { event: 'prompt.accepted', fields: { sessionId: 'session-1', path: 'PRIVATE', prompt: 'PRIVATE' } })
  assert.equal(logged.result.value.accepted, true)
  assert.deepEqual(entries.at(-1), { event: 'prompt.accepted', fields: { sessionId: 'session-1' } })
  assert.equal(JSON.stringify(entries).includes('PRIVATE'), false)
})
