import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { localDateName } from '../src/host/directories.ts'
import { captureDirectoryRoot, createDirectoryOperations } from '../src/host/operations.ts'

async function sandbox(t: { after(cleanup: () => Promise<void>): void }) {
  const root = await mkdtemp(join(tmpdir(), 'projectless-operations-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('uses the Host local date, allocates one directory per operation, and never adopts an existing directory', async t => {
  const root = await sandbox(t)
  const captured = await captureDirectoryRoot(join(root, 'tasks'))
  const operations = createDirectoryOperations()
  operations.register('first', 'session-1', 'SQLite建表', captured)
  operations.register('second', 'session-2', 'SQLite建表', captured)
  const [first, replay, second] = await Promise.all([
    operations.allocate('first'), operations.allocate('first'), operations.allocate('second'),
  ])
  assert.equal(replay, first)
  assert.deepEqual(new Set([first, second]), new Set([
    join(captured.path, localDateName(new Date()), 'SQLite建表'),
    join(captured.path, localDateName(new Date()), 'SQLite建表_2'),
  ]))
  assert.equal(await operations.rollback('first'), 'removed')
  assert.equal(await operations.rollback('first'), 'removed')
  assert.equal((await stat(second)).isDirectory(), true)
  await assert.rejects(operations.allocate('first'), /已结束/)
})

test('keeps committed, unowned, and nonempty directories including hidden entries', async t => {
  const root = await sandbox(t)
  const captured = await captureDirectoryRoot(root)
  const operations = createDirectoryOperations()
  operations.register('first', 'session-1', 'committed', captured)
  const committed = await operations.allocate('first')
  await operations.commit('first')
  await operations.commit('first')
  await assert.rejects(operations.rollback('first'), /已经接收/)
  await assert.rejects(createDirectoryOperations().rollback('first'), /无效/)
  assert.equal((await stat(committed)).isDirectory(), true)
  operations.register('second', 'session-2', 'files', captured)
  const nonempty = await operations.allocate('second')
  await writeFile(join(nonempty, '.DS_Store'), 'existing')
  assert.equal(await operations.rollback('second'), 'retained')
  assert.deepEqual(await readdir(nonempty), ['.DS_Store'])
})

test('keeps an empty replacement with the same path and rejects date directory junctions', async t => {
  const root = await sandbox(t)
  const captured = await captureDirectoryRoot(root)
  const operations = createDirectoryOperations()
  operations.register('first', 'session-1', 'replace', captured)
  const path = await operations.allocate('first')
  await rename(path, path + '-original')
  await mkdir(path)
  await assert.rejects(operations.allocate('first'), /已更改/)
  assert.equal(await operations.rollback('first'), 'retained')
  assert.equal((await stat(path)).isDirectory(), true)

  const date = dirname(path)
  await rename(date, date + '-original')
  const outside = join(root, 'other')
  await mkdir(outside)
  await symlink(outside, date, process.platform === 'win32' ? 'junction' : 'dir')
  operations.register('second', 'session-2', 'escape', captured)
  await assert.rejects(operations.allocate('second'), /重定向/)
  assert.deepEqual(await readdir(outside), [])
})

test('only the Session tied to a live operation can bind its prepared title', async t => {
  const root = await sandbox(t)
  const operations = createDirectoryOperations()
  operations.register('first', 'session-1', 'topic', await captureDirectoryRoot(root))
  let bound = 0
  const bind = () => { bound++ }
  await assert.rejects(operations.bind('first', 'session-1', bind), /不匹配/)
  await operations.allocate('first')
  await assert.rejects(operations.bind('first', 'session-2', bind), /不匹配/)
  await operations.bind('first', 'session-1', bind)
  assert.equal(bound, 1)
})

test('expired operations cannot allocate or remove a directory', async t => {
  const root = await sandbox(t)
  const operations = createDirectoryOperations()
  operations.register('expired', 'session-1', 'test', await captureDirectoryRoot(root), new Date(Date.now() - 310000))
  await assert.rejects(operations.allocate('expired'), /过期/)
  await assert.rejects(operations.rollback('expired'), /过期/)
  assert.deepEqual(await readdir(root), [])
})

test('rollback rechecks the bound Session even on a cleanup retry', async t => {
  const root = await sandbox(t)
  const operations = createDirectoryOperations()
  operations.register('bound', 's1', 'task', await captureDirectoryRoot(root))
  const folder = await operations.allocate('bound')
  await operations.bind('bound', 's1', () => {})
  const verify = (id: string, path: string, allowMissing: boolean) => {
    assert.deepEqual([id, path, allowMissing], ['s1', folder, false])
    throw new Error('session is no longer blank')
  }
  await assert.rejects(operations.rollback('bound', verify), /no longer blank/)
  await assert.rejects(operations.rollback('bound', verify), /no longer blank/)
  assert.ok((await stat(folder)).isDirectory())
})
