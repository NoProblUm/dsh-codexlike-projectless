import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { DraftSnapshot, DraftAttachmentId } from '@deepseek-ai/dsh-client-ui-conversation/client'

interface Editor {
  readonly draftSnapshot: DraftSnapshot
  readonly snapshot: { phase: string, attachmentIds: readonly DraftAttachmentId[] }
  setDraft(draft: DraftSnapshot | string): void
  addAttachments(ids: readonly DraftAttachmentId[]): boolean
  removeAttachment(id: DraftAttachmentId): boolean
  focus(): void
}

export interface TransferConversation {
  input: { shell(id: SessionId): Editor }
  draftAttachments: ReadonlyMap<DraftAttachmentId, unknown>
  fileUploadOperations: ReadonlyMap<DraftAttachmentId, { done: Promise<void> }>
  fileUploads: { getSnapshot(): Record<string, { status: string } | undefined> }
  rebindDraftFiles(id: SessionId, ids: readonly DraftAttachmentId[], images: boolean): void
  releaseDraftAttachment(id: DraftAttachmentId): void
}

function snapshot(editor: Editor) {
  if (!['plain', 'claimed'].includes(editor.snapshot.phase)) throw new Error('草稿已锁定')
  return { draft: editor.draftSnapshot, ids: [...editor.snapshot.attachmentIds] }
}

function replace(editor: Editor, { draft, ids }: ReturnType<typeof snapshot>) {
  for (const id of editor.snapshot.attachmentIds) {
    if (!editor.removeAttachment(id)) throw new Error('无法移除附件')
  }
  if (!editor.addAttachments(ids)) throw new Error('无法转移附件')
  editor.setDraft(draft)
}

/** Keep both editors intact until the destination owns every attachment. */
export async function transferDraft(
  conversation: TransferConversation, from: SessionId, to: SessionId,
  confirm: () => Promise<boolean>, check: () => void,
  controls: (restore: boolean) => Promise<void | (() => Promise<void>)>, open: () => void,
) {
  if (from === to) return
  const source = conversation.input.shell(from)
  const destination = conversation.input.shell(to)
  const a = snapshot(source)
  const b = snapshot(destination)
  const before = JSON.stringify([a, b])
  const all = [...a.ids, ...b.ids]
  if (new Set(all).size !== all.length || all.some(id => !conversation.draftAttachments.has(id))) {
    throw new Error('附件归属不明确，已保留两个草稿')
  }
  if ((b.draft.text || b.draft.references.length || b.draft.quotes?.length || b.ids.length) && !await confirm()) return
  const unchanged = () => {
    check()
    if (before !== JSON.stringify([snapshot(source), snapshot(destination)])) {
      throw new Error('草稿已变化，请重新切换')
    }
  }
  unchanged()
  let rebound = false
  let editing = false
  try {
    const finishControls = await controls(false)
    unchanged()
    if (a.ids.length) {
      rebound = true
      conversation.rebindDraftFiles(to, a.ids, true)
      await Promise.all(a.ids.map(id => conversation.fileUploadOperations.get(id)?.done))
      unchanged()
      const expected = to.startsWith('projectless-draft-') ? 'projectless-pending' : 'ready'
      if (a.ids.some(id => conversation.fileUploads.getSnapshot()[id]?.status !== expected)) {
        throw new Error('附件转移失败，请重试')
      }
    }
    if (finishControls) {
      await finishControls()
      unchanged()
    }
    editing = true
    replace(destination, a)
    replace(source, { draft: { text: '', references: [] }, ids: [] })
    open()
  } catch (error) {
    if (editing) {
      replace(source, a)
      replace(destination, b)
    }
    if (rebound) conversation.rebindDraftFiles(from, a.ids, true)
    await controls(true)
    throw error
  }
  for (const id of b.ids) conversation.releaseDraftAttachment(id)
  requestAnimationFrame(() => destination.focus())
}
