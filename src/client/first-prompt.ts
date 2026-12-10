import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkspaceId } from '@deepseek-ai/dsh-api-workspace-controller/client'
import { diagnosticErrorCode, noDiagnostics, type DiagnosticSink } from '../shared/diagnostics.ts'
import type { ProjectlessRegistry, ProjectlessSessionHost, ProjectlessSessionReceipt, SessionNavigator } from './session.ts'

export type PromptAcceptance = 'accepted' | 'rejected' | 'unknown'

type Cleanup = () => Promise<void>

export class RollbackIncompleteError extends Error {
  constructor(readonly retryCleanup: Cleanup, cause: unknown) {
    super('首发资源尚未清理。清理完成后可以重新发送。', { cause })
  }
}

/** Adapter to native draft input, title preparation and admission. */
export interface FirstPromptServices<Input, PreparedTitle extends { title: string }> {
  signal?: AbortSignal
  prepareTitle(input: Input): Promise<PreparedTitle>
  createSession?(workspaceId: WorkspaceId, title: PreparedTitle): Promise<SessionId>
  provisionDirectory(title: PreparedTitle): Promise<string>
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

function workspaceRegistrationRejected(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('rpcError' in error)) return false
  const failure = error.rpcError
  return typeof failure === 'object' && failure !== null && 'code' in failure
    && typeof failure.code === 'string' && failure.code.startsWith('workspace/')
    && !failure.code.endsWith('/internal')
}

export async function createAndSendProjectlessSession<Input, PreparedTitle extends { title: string }>(
  host: ProjectlessSessionHost,
  sessions: SessionNavigator,
  input: Input,
  services: FirstPromptServices<Input, PreparedTitle>,
  registry: Pick<ProjectlessRegistry, 'remember'>,
  pending: Set<WorkspaceId>,
  diagnostics: DiagnosticSink = noDiagnostics,
): Promise<FirstPromptResult> {
  services.signal?.throwIfAborted()
  diagnostics('title.preparation.started')
  const title = await services.prepareTitle(input)
  services.signal?.throwIfAborted()
  diagnostics('title.preparation.finished')
  let path: string | undefined
  let registeredPath: string | undefined
  let workspaceId: WorkspaceId | undefined
  let sessionId: SessionId | undefined
  let workspaceUnconfirmed = false
  const deleteWorkspace = async () => {
    if (workspaceId === undefined) return
    const snapshot = host.list?.getSnapshot()
    if (snapshot?.phase === 'ready') {
      const current = snapshot.items.find(item => item.workspaceId === workspaceId)
      if (current === undefined) return
      if (current.path !== registeredPath || current.sessionIds.some(id => id !== sessionId)) {
        throw new Error('临时工作区已关联其他会话或目录，已保留')
      }
    }
    await host.delete(workspaceId)
  }
  const rollback = recoverableCleanup([
    async () => {
      if (sessionId === undefined) return
      if (sessions.list.getSnapshot().byId[sessionId]?.blank === false) {
        throw new Error('会话已包含消息，已保留')
      }
      await host.archiveSession(sessionId)
    },
    deleteWorkspace,
    async () => { await services.removeDirectory(title) },
    async () => {
      if (workspaceId !== undefined) pending.delete(workspaceId)
      diagnostics('session.abandoned')
    },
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
    workspaceUnconfirmed = true
    const workspace = await host.create({ path }).catch(error => {
      workspaceUnconfirmed = !workspaceRegistrationRejected(error)
      throw error
    })
    if (workspace.sessionIds.length > 0) throw new Error('分配的工作区已有关联的会话')
    workspaceUnconfirmed = false
    workspaceId = workspace.workspaceId
    registeredPath = workspace.path
    registry.remember(workspaceId)
    pending.add(workspaceId)
    diagnostics('workspace.registered', { workspaceId })
    services.signal?.throwIfAborted()
    sessionId = services.createSession === undefined
      ? await host.connectWorkspace(workspaceId)
      : await services.createSession(workspaceId, title)
    diagnostics('session.created', { sessionId, workspaceId })
    await services.bindPreparedTitle(sessionId, title)
    services.signal?.throwIfAborted()
  } catch (error) {
    diagnostics('session.creation.failed', { code: diagnosticErrorCode(error) })
    if (workspaceUnconfirmed) {
      // A lost registration response can leave a real Workspace using this directory.
      await services.commitDirectory(title).catch(services.onError)
      throw new Error('无法确认临时工作区的归属，已保留目录及草稿。', { cause: error })
    }
    await tryRollback()
    throw error
  }

  const receipt = { sessionId, workspaceId, path }
  let acceptance: PromptAcceptance
  try { acceptance = await services.send(sessionId, input) } catch (error) {
    // The transport may have lost a successful response.
    acceptance = 'unknown'
    services.onError(error)
  }
  diagnostics(`prompt.${acceptance}`, { sessionId, workspaceId })
  if (acceptance === 'rejected') {
    await tryRollback()
    return { acceptance }
  }

  const finish = recoverableCleanup([
    () => services.commitDirectory(title),
    async () => {
      await deleteWorkspace()
      pending.delete(receipt.workspaceId)
      diagnostics('workspace.detached', { sessionId, workspaceId })
    },
  ])
  let opened = false
  const accept = () => {
    if (opened) return finish
    opened = true
    try {
      if (services.isCurrentTarget()) {
        sessions.open(receipt.sessionId)
        diagnostics('session.opened', { sessionId, workspaceId })
      }
    } catch (error) {
      diagnostics('client.failed', { sessionId, code: diagnosticErrorCode(error) })
      services.onError(error)
    }
    return finish
  }
  return { receipt, acceptance, accept }
}
