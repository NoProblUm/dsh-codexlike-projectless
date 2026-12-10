import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRootSettings } from '../src/host/settings.ts'
import { captureDirectoryRoot, createDirectoryOperations } from '../src/host/operations.ts'

test('root override persists and failed validation keeps the previous setting', async t => {
  const area = await mkdtemp(join(tmpdir(), 'projectless-settings-'))
  t.after(() => rm(area, { recursive: true, force: true }))
  const file = join(area, 'settings.json')
  const initial = join(area, 'initial')
  const next = join(area, 'next')
  const settings = createRootSettings(initial, file)
  assert.equal(await settings.get(), initial)
  await settings.save(next)
  const canonicalNext = await realpath(next)
  assert.equal(await settings.get(), canonicalNext)
  assert.equal(await createRootSettings(initial, file).get(), canonicalNext)
  await assert.rejects(settings.save('relative'), /absolute path/)
  const blocked = join(area, 'file')
  await writeFile(blocked, 'existing file')
  await assert.rejects(settings.save(blocked))
  assert.equal(await settings.get(), canonicalNext)
  assert.equal(JSON.parse(await readFile(file, 'utf8')).root, canonicalNext)
})

test('a setting change only affects subsequent operations and rollback still uses the original directory', async t => {
  const area = await mkdtemp(join(tmpdir(), 'projectless-settings-'))
  t.after(() => rm(area, { recursive: true, force: true }))
  const initial = join(area, 'initial')
  const next = join(area, 'next')
  const settings = createRootSettings(initial, join(area, 'settings.json'))
  const operations = createDirectoryOperations()
  operations.register('first', 'session-1', 'First', await captureDirectoryRoot(await settings.get()))
  await settings.save(next)
  operations.register('second', 'session-2', 'Second', await captureDirectoryRoot(await settings.get()))
  const first = await operations.allocate('first')
  const second = await operations.allocate('second')
  assert.ok(first.startsWith(await realpath(initial)))
  assert.ok(second.startsWith(await realpath(next)))
  assert.equal(await operations.rollback('first'), 'removed')
  await assert.rejects(stat(first))
  assert.equal((await stat(second)).isDirectory(), true)
})
