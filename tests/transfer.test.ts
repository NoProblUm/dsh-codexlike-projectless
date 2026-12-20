import assert from 'node:assert/strict'
import test from 'node:test'
import { transferDraft, type TransferConversation } from '../src/client/transfer.ts'

function editor(text: string, ids: string[]) {
  return {
    draftSnapshot: { text, references: [], quotes: [] },
    snapshot: { phase: 'plain', attachmentIds: ids },
    removeAttachment(id: string) {
      this.snapshot.attachmentIds = this.snapshot.attachmentIds.filter(item => item !== id)
      return true
    },
    addAttachments(ids: string[]) { this.snapshot.attachmentIds.push(...ids); return true },
    setDraft(value: { text: string, references: never[], quotes: never[] }) { this.draftSnapshot = value },
    focus() {},
  }
}

function setup() {
  const from = editor('first\nsecond', ['image', 'file'])
  const to = editor('keep', ['old'])
  const log: string[] = []
  const conversation = {
    input: { shell: (id: string) => id === 'from' ? from : to },
    draftAttachments: new Map(['image', 'file', 'old'].map(id => [id, {}])),
    fileUploadOperations: new Map(),
    fileUploads: { getSnapshot: () => ({ file: { status: 'ready' }, image: { status: 'ready' } }) },
    rebindDraftFiles(id: string) { log.push('bind:' + id) },
    releaseDraftAttachment(id: string) { log.push('release:' + id) },
  }
  const run = (confirm = async () => true, controls: Parameters<typeof transferDraft>[5] = async (restore: boolean) => { log.push(restore ? 'restore' : 'copy') }) =>
    transferDraft(conversation as unknown as TransferConversation, 'from' as never, 'to' as never, confirm, () => {}, controls, () => log.push('open'))
  return { from, to, conversation, log, run }
}

test('conflict cancellation preserves both editors and all attachment references', async () => {
  const { from, to, log, run } = setup()
  await run(async () => false)
  assert.deepEqual(log, [])
  assert.equal(to.draftSnapshot.text, 'keep')
  assert.deepEqual(from.snapshot.attachmentIds, ['image', 'file'])
})

test('an edit during confirmation invalidates the switch', async () => {
  const { from, log, run } = setup()
  await assert.rejects(run(async () => { from.draftSnapshot.text = 'changed'; return true }), /变化/)
  assert.deepEqual(log, [])
  assert.equal(from.draftSnapshot.text, 'changed')
})

test('duplicate attachment ownership aborts before changing controls', async () => {
  const { to, log, run } = setup()
  to.snapshot.attachmentIds = ['file']
  await assert.rejects(run(), /归属/)
  assert.deepEqual(log, [])
})

test('control rejection restores target controls without transferring files', async () => {
  const { from, to, log, run } = setup()
  await assert.rejects(run(undefined, async restore => {
    if (!restore) throw new Error('unavailable')
    log.push('restore')
  }), /unavailable/)
  assert.deepEqual(log, ['restore'])
  assert.equal(to.draftSnapshot.text, 'keep')
  assert.equal(from.snapshot.attachmentIds.length, 2)
})

test('failed upload rebinds the source and retains both ordered snapshots', async () => {
  const { conversation, from, to, log, run } = setup()
  conversation.fileUploads.getSnapshot = () => ({ file: { status: 'error' }, image: { status: 'ready' } })
  await assert.rejects(run(), /附件转移失败/)
  assert.deepEqual(log, ['copy', 'bind:to', 'bind:from', 'restore'])
  assert.equal(to.draftSnapshot.text, 'keep')
  assert.deepEqual(from.snapshot.attachmentIds, ['image', 'file'])
})

test('replacement transfers the native snapshot and releases the displaced files once', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame')
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: (cb: () => void) => cb() })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'requestAnimationFrame', previous)
    else Reflect.deleteProperty(globalThis, 'requestAnimationFrame')
  })
  const { from, to, log, run } = setup()
  const original = from.draftSnapshot
  await run()
  assert.equal(to.draftSnapshot, original)
  assert.deepEqual(to.snapshot.attachmentIds, ['image', 'file'])
  assert.equal(from.draftSnapshot.text, '')
  assert.deepEqual(from.snapshot.attachmentIds, [])
  assert.deepEqual(log, ['copy', 'bind:to', 'open', 'release:old'])
})

test('failed rebind never commits the profile model selection', async () => {
  const { conversation, log, run } = setup()
  conversation.fileUploads.getSnapshot = () => ({ file: { status: 'error' }, image: { status: 'ready' } })
  await assert.rejects(run(undefined, async restore => {
    if (restore) { log.push('restore'); return }
    return async () => { log.push('selectModel') }
  }), /附件转移失败/)
  assert.deepEqual(log, ['bind:to', 'bind:from', 'restore'])
})
