import type { wrapRuntimeMethod } from '../shared/runtime.ts'
import { uploadDeferredAttachments } from './attachments.ts'

export function installAttachmentRuntime(
  conversation: object, wrap: typeof wrapRuntimeMethod, localFiles: Map<string, string>,
  isLocal: (id: unknown) => boolean, requireActive: () => void,
) {
  wrap(conversation, 'beginFileUpload', (original, receiver, args) => {
    if (!isLocal(args[0])) return original.apply(receiver, args)
    requireActive()
    const attachment = args[1]
    receiver.fileUploadOperations.get(attachment.id)?.controller.abort()
    receiver.fileUploadOperations.delete(attachment.id)
    localFiles.set(attachment.id, args[0])
    receiver.fileUploads.update((state: any) => { state[attachment.id] = { status: 'projectless-pending' } })
  })
  wrap(conversation, 'releaseDraftAttachment', (original, receiver, args) => {
    localFiles.delete(args[0])
    return original.apply(receiver, args)
  })
  wrap(conversation, 'rebindDraftFiles', (original, receiver, args) => {
    const result = original.apply(receiver, args)
    if (!isLocal(args[0])) for (const id of args[1]) localFiles.delete(id)
    return result
  })
  wrap(conversation, 'sendSession', async (original, receiver, args) => {
    const [session, , attachmentIds, , signal] = args
    if (isLocal(session.sessionId)) throw new Error('Local draft cannot be sent directly')
    if (attachmentIds.some((id: string) => localFiles.has(id))) {
      requireActive()
      const owner = localFiles.get(attachmentIds[0])
      if (!owner || attachmentIds.some((id: string) => localFiles.get(id) !== owner || !receiver.draftAttachments.has(id))) {
        throw new Error('附件归属无效')
      }
      await uploadDeferredAttachments(receiver, session.sessionId, attachmentIds, localFiles, signal)
      requireActive()
      if (attachmentIds.some((id: string) => receiver.fileUploads.getSnapshot()[id]?.status !== 'ready')) throw new Error('附件上传失败')
    }
    signal?.throwIfAborted()
    return original.apply(receiver, args)
  })
}
