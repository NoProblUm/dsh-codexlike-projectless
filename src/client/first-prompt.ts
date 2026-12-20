import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { diagnosticErrorCode, noDiagnostics, type DiagnosticSink } from '../shared/diagnostics.ts'
import type { ProjectlessSessionHost, ProjectlessSessionReceipt, SessionNavigator } from './session.ts'

export type PromptAcceptance = 'accepted' | 'rejected' | 'unknown'

type Cleanup = () => Promise<void>

export class RollbackIncompleteError extends Error {
  constructor(readonly retryCleanup: Cleanup, cause: unknown) {
    super('首发资源尚未清理。清理完成后可以重新发送。', { cause })
  }
}

/** Adapter to native draft input, title preparation and admission. */
export interface FirstPromptServices<Input, PreparedTitle extends { title: string, sessionId: SessionId }> {
  signal?: AbortSignal
  prepareTitle(input: Input): Promise<PreparedTitle>
  createSession(path: string, title: PreparedTitle): Promise<SessionId>
  provisionDirectory(title: PreparedTitle): Promise<string>
  verifyOwnership(title: PreparedTitle): Promise<void>
  bindPreparedTitle(sessionId: SessionId, title: PreparedTitle): Promise<void>
  send(sessionId: SessionId, input: Input): Promise<PromptAcceptance>
  removeDirectory(title: PreparedTitle): Promise<void>
  commitDirectory(title: PreparedTitle): Promise<void>
  isCurrentTarget(): boolean
  onError(error: unknown): void
}

type FirstPromptResult =
  | { acceptance: 'rejected' }
  | { acceptance: 'accepted' | 'unknown', receipt: ProjectlessSessionReceipt, accept: () => Cleanup }

/** Serialise retries and resume at the first unfinished resource operation. */
function recoverableCleanup(steps: Cleanup[]): Cleanup {
  let next = 0
  let running: Promise<void> | undefined
  return () => running ??= (async () => {
    while (next < steps.length) {
      await steps[next]!()
      next++
    }
  })().finally(() => { running = undefined })
}

export async function createAndSendProjectlessSession<Input, PreparedTitle extends { title: string, sessionId: SessionId }>(
  host: ProjectlessSessionHost,
  sessions: SessionNavigator,
  input: Input,
  services: FirstPromptServices<Input, PreparedTitle>,
  diagnostics: DiagnosticSink = noDiagnostics,
): Promise<FirstPromptResult> {
  services.signal?.throwIfAborted()
  diagnostics('title.preparation.started')
  const title = await services.prepareTitle(input)
  services.signal?.throwIfAborted()
  diagnostics('title.preparation.finished')
  let path: string | undefined
  const sessionId = title.sessionId
  let creating = false
  let conflictingId = false
  const verifyBlank = async () => {
    const row = await host.lookup(sessionId)
    if (conflictingId || !row || row.sessionId !== sessionId || row.cwd !== path || row.blank !== true || row.running
      || sessions.list.getSnapshot().byId[sessionId]?.blank === false) {
      throw new Error('无法确认空白会话及其工作目录，已保留资源和草稿。')
    }
  }
  const rollback = recoverableCleanup([
    async () => {
      if (!creating) return
      await verifyBlank()
      await services.verifyOwnership(title)
      await host.archiveSession(sessionId)
    },
    () => services.removeDirectory(title),
    async () => { diagnostics('session.abandoned') },
  ])
  const tryRollback = async () => {
    try { await rollback() } catch (error) {
      diagnostics('session.rollback.failed', { code: diagnosticErrorCode(error) })
      throw new RollbackIncompleteError(rollback, error)
    }
  }

  try {
    path = await services.provisionDirectory(title)
    services.signal?.throwIfAborted()
    diagnostics('session.creation.started', { sessionId })
    creating = true
    try {
      conflictingId = await services.createSession(path, title) !== sessionId
    } catch (error) {
      const code = (error as { rpcError?: { code?: string } })?.rpcError?.code
      if (code === 'gateway/bad-request' || code === 'agent-preset/not-found') {
        creating = false
        throw error
      }
      // The create response can be lost. Only a matching host record permits progress.
    }
    await verifyBlank()
    services.signal?.throwIfAborted()
    diagnostics('session.created', { sessionId })
    await services.bindPreparedTitle(sessionId, title)
    await services.verifyOwnership(title)
    services.signal?.throwIfAborted()
  } catch (error) {
    diagnostics('session.creation.failed', { code: diagnosticErrorCode(error) })
    await tryRollback()
    throw error
  }

  const receipt = { sessionId, path }
  let acceptance: PromptAcceptance
  try { acceptance = await services.send(sessionId, input) } catch (error) {
    // The transport may have lost a successful response.
    acceptance = 'unknown'
    services.onError(error)
  }
  diagnostics(`prompt.${acceptance}`, { sessionId })
  if (acceptance === 'rejected') {
    await tryRollback()
    return { acceptance }
  }

  const finish = recoverableCleanup([() => services.commitDirectory(title)])
  let opened = false
  const accept = () => {
    if (opened) return finish
    opened = true
    try {
      if (services.isCurrentTarget()) {
        sessions.open(receipt.sessionId)
        diagnostics('session.opened', { sessionId })
      }
    } catch (error) {
      diagnostics('client.failed', { sessionId, code: diagnosticErrorCode(error) })
      services.onError(error)
    }
    return finish
  }
  return { receipt, acceptance, accept }
}
