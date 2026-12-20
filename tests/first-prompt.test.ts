import assert from 'node:assert/strict'
import test from 'node:test'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { createAndSendProjectlessSession, RollbackIncompleteError, type PromptAcceptance } from '../src/client/first-prompt.ts'
import { type ProjectlessSessionHost } from '../src/client/session.ts'
import type { DiagnosticEvent, DiagnosticFields } from '../src/shared/diagnostics.ts'

function scenario(acceptance: PromptAcceptance = 'accepted') {
  const operations: string[] = []
  const events: { event: DiagnosticEvent, fields: DiagnosticFields }[] = []
  const errors: unknown[] = []
  const sessionId = 'session-1' as SessionId
  const cwd = '/root/2026-09-30/SQLite建表'
  const input = Object.freeze({ text: 'PRIVATE prompt', attachments: ['PRIVATE file'], route: { provider: 'provider-1', model: 'model-1' } })
  const prepared = { sessionId, title: 'SQLite建表', source: 'provider' }
  const host: ProjectlessSessionHost = {
    async lookup() { return { sessionId, cwd, blank: true } },
    async archiveSession() { operations.push('archive') },
  }
  const sessions = {
    open() { operations.push('open') },
    list: { getSnapshot: () => ({ byId: { [sessionId]: { blank: true } } }), subscribe: () => () => {} },
  }
  const services = {
    async createSession(path: string) {
      assert.equal(path, cwd)
      operations.push('create-session')
      return sessionId
    },
    async prepareTitle(actual: typeof input) { assert.equal(actual, input); operations.push('title'); return prepared },
    async provisionDirectory(title: typeof prepared) { assert.equal(title, prepared); operations.push('directory'); return '/root/2026-09-30/SQLite建表' },
    async verifyOwnership() {},
    async bindPreparedTitle(id: SessionId, title: typeof prepared) { assert.equal(id, sessionId); assert.equal(title, prepared); operations.push('bind-title') },
    async send(id: SessionId, actual: typeof input): Promise<PromptAcceptance> { assert.equal(id, sessionId); assert.equal(actual, input); operations.push('send'); return acceptance },
    async removeDirectory() { operations.push('remove-directory') },
    async commitDirectory() { operations.push('commit') },
    isCurrentTarget: () => true,
    onError(error: unknown) { errors.push(error) },
  }
  const run = () => createAndSendProjectlessSession(host, sessions, input, services,
    (event, fields = {}) => { events.push({ event, fields }) })
  return { host, sessions, services, run, operations, events, errors, cwd, input }
}

test('prepares and sends once, opens immediately, and commits directory ownership', async () => {
  const fixture = scenario()
  const result = await fixture.run()
  assert.equal(result.acceptance, 'accepted')
  if (result.acceptance !== 'accepted') return
  const open = result.accept()
  assert.deepEqual(fixture.operations, ['title', 'directory', 'create-session', 'bind-title', 'send', 'open'])
  await open()
  assert.deepEqual(fixture.operations.slice(-2), ['open', 'commit'])
  assert.equal(JSON.stringify(fixture.events).includes('PRIVATE'), false)
})

test('cancellation after title does not allocate a directory or create resources', async () => {
  const fixture = scenario()
  const controller = new AbortController()
  const services = { ...fixture.services, signal: controller.signal,
    async prepareTitle(input: typeof fixture.input) {
      const title = await fixture.services.prepareTitle(input)
      controller.abort(new Error('cancelled during preparation'))
      return title
    },
  }
  await assert.rejects(createAndSendProjectlessSession(fixture.host, fixture.sessions, fixture.input,
    services), /cancelled during preparation/)
  assert.deepEqual(fixture.operations, ['title'])
})

test('cancellation after allocation removes only the newly allocated unused directory', async () => {
  const fixture = scenario()
  const controller = new AbortController()
  const services = { ...fixture.services, signal: controller.signal,
    async provisionDirectory(title: Parameters<typeof fixture.services.provisionDirectory>[0]) {
      const path = await fixture.services.provisionDirectory(title)
      controller.abort(new Error('cancelled after allocation'))
      return path
    },
  }
  await assert.rejects(createAndSendProjectlessSession(fixture.host, fixture.sessions, fixture.input,
    services), /cancelled after allocation/)
  assert.deepEqual(fixture.operations, ['title', 'directory', 'remove-directory'])
})

test('background preparation finishes without taking the current view', async () => {
  const fixture = scenario()
  fixture.services.isCurrentTarget = () => false
  const result = await fixture.run()
  assert.equal(result.acceptance, 'accepted')
  if (result.acceptance === 'accepted') await result.accept()()
  assert.equal(fixture.operations.includes('send'), true)
  assert.equal(fixture.operations.includes('open'), false)
})

test('native creation receives the prepared identity instead of opening an unrelated blank Session', async () => {
  const fixture = scenario()
  const services = { ...fixture.services, async createSession(path: string, title: Parameters<typeof fixture.services.provisionDirectory>[0]) {
    assert.equal(path, fixture.cwd)
    assert.equal(title.title, 'SQLite建表')
    fixture.operations.push('native-create')
    return 'session-1' as SessionId
  } }
  const result = await createAndSendProjectlessSession(fixture.host, fixture.sessions, fixture.input,
    services)
  assert.equal(result.acceptance, 'accepted')
  assert.equal(fixture.operations.includes('create-session'), false)
  assert.equal(fixture.operations.includes('native-create'), true)
})

test('lost creation response continues only with the matching host record', async () => {
  const fixture = scenario()
  fixture.services.createSession = async () => { throw new Error('lost') }
  assert.equal((await fixture.run()).acceptance, 'accepted')
  assert.equal(fixture.operations.filter(op => op === 'send').length, 1)
})

test('conflicting returned identity never binds or archives another session', async () => {
  const fixture = scenario()
  fixture.services.createSession = async () => 'other' as SessionId
  await assert.rejects(fixture.run(), RollbackIncompleteError)
  assert.deepEqual(fixture.operations, ['title', 'directory'])
})

for (const invalid of [undefined, { cwd: '/other' }, { blank: false }, { running: true }, { sessionId: 'other' as SessionId }]) {
  test('uncertain ownership retains all resources ' + JSON.stringify(invalid), async () => {
    const fixture = scenario()
    fixture.host.lookup = async sessionId => invalid && { sessionId, cwd: fixture.cwd, blank: true, ...invalid }
    await assert.rejects(fixture.run(), RollbackIncompleteError)
    assert.deepEqual(fixture.operations, ['title', 'directory', 'create-session'])
  })
}

test('explicit rejection archives and rolls back; unknown admission retains resources', async () => {
  const rejected = scenario('rejected')
  assert.equal((await rejected.run()).acceptance, 'rejected')
  assert.deepEqual(rejected.operations.slice(-2), ['archive', 'remove-directory'])
  const unknown = scenario('unknown')
  assert.equal((await unknown.run()).acceptance, 'unknown')
  assert.equal(unknown.operations.includes('archive'), false)
  assert.equal(unknown.operations.includes('remove-directory'), false)
})

test('a thrown send is unknown admission, never grounds for directory removal or automatic resend', async () => {
  const fixture = scenario()
  fixture.services.send = async () => { throw new Error('connection lost') }
  assert.equal((await fixture.run()).acceptance, 'unknown')
  assert.equal(fixture.errors.length, 1)
  assert.equal(fixture.operations.includes('archive'), false)
})

test('binding failure rolls back an unused session before the first prompt', async () => {
  const fixture = scenario()
  fixture.services.bindPreparedTitle = async () => { throw new Error('native bind failed') }
  await assert.rejects(fixture.run(), /native bind failed/)
  assert.equal(fixture.operations.includes('send'), false)
  assert.deepEqual(fixture.operations.slice(-2), ['archive', 'remove-directory'])
})

test('commit failure after admission preserves success and never removes output or repeats sending', async () => {
  const fixture = scenario()
  fixture.services.commitDirectory = async () => { throw new Error('commit failed') }
  const result = await fixture.run()
  assert.equal(result.acceptance, 'accepted')
  if (result.acceptance !== 'accepted') return
  const cleanup = result.accept()
  await assert.rejects(cleanup(), /commit failed/)
  fixture.services.commitDirectory = async () => { fixture.operations.push('commit') }
  await Promise.all([cleanup(), result.accept()()])
  assert.equal(fixture.operations.filter(op => op === 'commit').length, 1)
  assert.equal(fixture.operations.includes('remove-directory'), false)
  assert.equal(fixture.operations.filter(op => op === 'send').length, 1)
})

test('a UI opening failure cannot change an accepted prompt into an unknown or rejected prompt', async () => {
  const fixture = scenario()
  fixture.sessions.open = () => { throw new Error('view disposed') }
  const result = await fixture.run()
  assert.equal(result.acceptance, 'accepted')
  if (result.acceptance === 'accepted') await result.accept()()
  assert.equal(fixture.errors.length, 1)
})

test('failed session rollback never removes a directory still referenced by the session', async () => {
  const fixture = scenario('rejected')
  fixture.host.archiveSession = async () => { throw new Error('archive failed') }
  let retry: (() => Promise<void>) | undefined
  await assert.rejects(fixture.run(), error => {
    assert.ok(error instanceof RollbackIncompleteError)
    retry = error.retryCleanup
    return true
  })
  assert.equal(fixture.operations.includes('remove-directory'), false)
  fixture.host.archiveSession = async () => { fixture.operations.push('archive') }
  assert.ok(retry)
  await retry()
  assert.equal(fixture.operations.filter(op => op === 'archive').length, 1)
  assert.equal(fixture.operations.filter(op => op === 'send').length, 1)
  assert.equal(fixture.operations.includes('remove-directory'), true)
})

test('a failed ownership recheck prevents archive and directory removal', async () => {
  const fixture = scenario('rejected')
  let calls = 0
  fixture.services.verifyOwnership = async () => { if (++calls > 1) throw new Error('token expired') }
  await assert.rejects(fixture.run(), RollbackIncompleteError)
  assert.equal(fixture.operations.includes('archive'), false)
  assert.equal(fixture.operations.includes('remove-directory'), false)
})

test('explicit invalid creation input cleans up only the fresh directory', async () => {
  const fixture = scenario()
  fixture.services.createSession = async () => { throw Object.assign(new Error('bad input'), { rpcError: { code: 'gateway/bad-request' } }) }
  await assert.rejects(fixture.run(), /bad input/)
  assert.deepEqual(fixture.operations, ['title', 'directory', 'remove-directory'])
})
