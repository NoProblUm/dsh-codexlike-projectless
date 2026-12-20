import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkspaceId } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { StartSessionOptions } from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { DraftAttachmentId, SubmitOutcome } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ClientConnectionRpc, ConnectionGenerationState } from '@deepseek-ai/dsh-client-connection/client'
import { createAndSendProjectlessSession, RollbackIncompleteError } from './first-prompt.ts'
import { isCurrentSession, type ProjectlessSessionHost, type ProjectlessSessionReceipt } from './session.ts'
import { PROJECTLESS_RPC_CHANNEL, projectlessEndpoint } from '../shared/rpc.ts'
import type { DiagnosticSink } from '../shared/diagnostics.ts'
import type { DraftSessions, NativeConversation, PreparedTitle } from '../shared/native.ts'

import { createDraftCache, decodeSelection, SELECTION_KEY, type Selection } from './selection.ts'
import type { activateClientRuntime } from './runtime.tsx'
import { transferDraft, type TransferConversation } from './transfer.ts'
import { PROJECTLESS_LOCALE_NS, zh, type ProjectlessLocaleKey } from './locales.ts'
import { draftSelection, requireCatalogSelection } from './model.ts'
import type { ModelCatalog } from './model.ts'
interface Draft {
  model?: { provider: string, model: string, reasoningEffort?: string }
  permission: string
  preset?: string
  plan: boolean
  phase: 'editing' | 'preparing' | 'creating' | 'sending' | 'confirming' | 'cleanup'
  lastUsed: number
  receipt?: ProjectlessSessionReceipt
  accept?: () => () => Promise<void>
}

/** Uses the native browser draft, title provider, controls and submission sink. */
export function installProjectlessDrafts(ctx: Context, host: ProjectlessSessionHost,
  diagnostics: DiagnosticSink, onError: (error: unknown) => void,
  adapter: Pick<ReturnType<typeof activateClientRuntime>, 'admission' | 'sendFirstPrompt' | 'endFirstSend' | 'setRecovery'>) {
  const t = ctx.locale?.bind(PROJECTLESS_LOCALE_NS) ?? ((key: ProjectlessLocaleKey) => zh[key])
  const sessions = ctx.sessions as DraftSessions
  if (typeof sessions.createProjectlessDraft !== 'function') {
    throw new Error('无项目运行时适配尚未就绪')
  }
  const conversation = ctx.conversation as NativeConversation
  const rpc = ctx.connection.rpc as unknown as ClientConnectionRpc
  const drafts = new Map<SessionId, Draft>()
  const cache = createDraftCache<SessionId>()
  const held = new Map<SessionId, ReturnType<DraftSessions['retain']>>()
  let disposed = false
  const lifetime = new AbortController()
  let initialized = false
  let navigationQueue: Promise<void> = Promise.resolve()
  const schedule = <T>(action: () => Promise<T>): Promise<T> => {
    const result = navigationQueue.then(action)
    navigationQueue = result.then(() => {}, () => {})
    return result
  }
  let editorUse = 0
  let selection: Selection
  try { selection = decodeSelection(localStorage.getItem(SELECTION_KEY)) } catch { selection = { kind: 'unset' } }
  const readSelection = (): WorkspaceId | undefined => {
    return selection.kind === 'project' ? selection.workspaceId as WorkspaceId : undefined
  }
  const select = (workspaceId?: WorkspaceId): void => {
    selection = workspaceId === undefined ? { kind: 'projectless' } : { kind: 'project', workspaceId }
    try { localStorage.setItem(SELECTION_KEY, JSON.stringify(selection)) } catch { /* Navigation still works with storage disabled. */ }
  }
  const keyOf = (workspaceId?: WorkspaceId) => workspaceId ?? '::dsh-codexlike-projectless'
  const currentId = () => {
    const snapshot = sessions.list.getSnapshot()
    return (snapshot.ids as SessionId[]).find(id => isCurrentSession(snapshot, id))
  }
  const workspaceOf = (id: SessionId) => ctx.workspaces.list.getSnapshot().items.find(item => item.sessionIds.includes(id))?.workspaceId
  const isProjectlessSession = (id: SessionId) => drafts.has(id)
    || (sessions.list.getSnapshot().byId[id] !== undefined && ctx.workspaces.list.getSnapshot().phase === 'ready' && workspaceOf(id) === undefined)
  const rememberBlank = (id: SessionId, workspaceId?: WorkspaceId) => {
    cache.remember(keyOf(workspaceId), id)
    const draft = drafts.get(id)
    if (draft) draft.lastUsed = ++editorUse
    if (!held.has(id)) held.set(id, sessions.retain(id, { source: 'controllerOperation' }))
  }
  type Result<T> = { ok: true, value: T } | { ok: false, error: { code: string, message: string } }
  const nativeCall = async <T>(namespace: string, method: string, ...args: unknown[]): Promise<T> => {
    const remote = (ctx as unknown as { remote: Record<string, Record<string, (...args: unknown[]) => Promise<Result<T>>>> }).remote
    const action = remote[namespace]?.[method]
    if (action === undefined) throw new Error(`Native ${namespace}/${method} is unavailable`)
    const result = await action(...args)
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
    return result.value
  }
  const pluginCall = async <T>(endpoint: 'prepare-title' | 'check-session' | 'bind-title' | 'create-directory' | 'remove-directory' | 'commit-directory', payload: unknown, signal?: AbortSignal): Promise<T> => {
    const result = await rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint(endpoint), payload, signal)
    if (!result.ok) throw new Error(result.error.message)
    return result.value as T
  }
  const createDraft = async (requestedPreset?: string): Promise<SessionId> => {
    let model: Draft['model']
    try {
      const catalog = await nativeCall<ModelCatalog>('models', 'catalog')
      model = draftSelection(catalog)
    } catch { /* The native picker can select a model after the draft is open. */ }
    const presets = await nativeCall<{ presets: { id: string, isDefault?: boolean }[] }>('agentPresets', 'list')
    const permissions = await nativeCall<{ defaultPreset: string }>('permissionPresets', 'catalog')
    if (disposed) throw new Error('Projectless plugin unloaded')
    const preset = requestedPreset ?? presets.presets.find(item => item.isDefault)?.id
    const draft: Draft = { ...model ? { model } : {}, permission: permissions.defaultPreset,
      ...preset === undefined ? {} : { preset }, plan: false, phase: 'editing', lastUsed: 0 }
    const id = sessions.createProjectlessDraft({ modelSelection: model ? { next: model } : {}, permissions: { currentValue: draft.permission },
      agentPreset: preset, plan: { active: false }, inbox: { 'next-turn': [], 'next-step': [] } })
    drafts.set(id, draft)
    rememberBlank(id)
    return id
  }

  const openEditor = async (workspaceId?: WorkspaceId, options?: StartSessionOptions): Promise<SessionId | undefined> => {
    const previous = currentId()
    if (previous !== undefined && sessions.list.getSnapshot().byId[previous]?.blank) {
      rememberBlank(previous, isProjectlessSession(previous) ? undefined : workspaceOf(previous))
    }
    if (workspaceId === undefined) {
      const snapshot = sessions.list.getSnapshot()
      const target = [...drafts].filter(([id, draft]) => {
        const summary = snapshot.byId[id]
        const preset = summary?.projectionValues?.agentPreset
        return summary?.blank && draft.phase === 'editing'
          && (options?.agentPreset === undefined || typeof preset !== 'string' || preset === options.agentPreset)
      }).sort((a, b) => b[1].lastUsed - a[1].lastUsed)[0]?.[0] ?? await createDraft(options?.agentPreset)
      if (disposed) throw new Error('Projectless plugin unloaded')
      select()
      rememberBlank(target)
      if (previous !== target) ctx.uiWorkspace.openSession(target)
      const initialize = options !== undefined && (options.prompt !== undefined
        || (options.whenDraftExists ?? (options.clearPreviousDraft === true ? 'replace' : 'keep')) === 'replace')
      if (initialize) {
        const reference = held.get(target)
        if (reference === undefined) throw new Error('草稿输入作用域不可用')
        const binding = await reference.ready
        if (disposed) throw new Error('Projectless plugin unloaded')
        if (conversation.input.requestDraftInitialization(binding, options) === 'blocked') throw new Error('输入已锁定，无法初始化新草稿')
      }
      return target
    }
    const target = cache.find(keyOf(workspaceId))
    const workspace = ctx.workspaces.list.getSnapshot()
    if (target !== undefined && sessions.list.getSnapshot().byId[target]?.blank
      && !workspace.archivedSessionIds?.includes(target)
      && workspace.items.some(item => item.workspaceId === workspaceId && item.sessionIds.includes(target))) {
      select(workspaceId)
      if (previous !== target) ctx.uiWorkspace.openSession(target)
      return target
    }
    select(workspaceId)
    await ctx.uiWorkspace.openWorkspace(workspaceId)
    return currentId()
  }
  let switching = false
  const transfer = (workspaceId: WorkspaceId | undefined, confirm: () => Promise<boolean>) => {
    const from = currentId()
    if (switching || disposed) return Promise.resolve()
    switching = true
    return schedule(async () => {
      if (disposed || currentId() !== from) return
      if (!from || !sessions.list.getSnapshot().byId[from]?.blank) {
        await openEditor(workspaceId)
        return
      }
      if (workspaceId === workspaceOf(from) && (workspaceId || drafts.has(from))) return
      const checkIdle = (id: SessionId) => {
        const draft = drafts.get(id)
        if (disposed || !sessions.list.getSnapshot().byId[id]?.blank || (draft && draft.phase !== 'editing')) {
          throw new Error('会话正在发送或已包含消息，无法迁移')
        }
      }
      checkIdle(from)
      const to = workspaceId ? await ctx.uiWorkspace.connectWorkspace(workspaceId)
        : [...drafts].filter(([, d]) => d.phase === 'editing')
          .sort((a, b) => b[1].lastUsed - a[1].lastUsed)[0]?.[0] ?? await createDraft()
      if (disposed) return
      rememberBlank(from, workspaceOf(from))
      rememberBlank(to, workspaceId)
      await Promise.all([held.get(from)!.ready, held.get(to)!.ready])
      const check = () => {
        checkIdle(from)
        checkIdle(to)
        if (ctx.workspaces.list.getSnapshot().phase !== 'ready' || currentId() !== from || workspaceOf(to) !== workspaceId) throw new Error('当前会话或目标项目已变化')
      }
      check()
      const catalog = await nativeCall<ModelCatalog>('models', 'catalog').catch(() => undefined)
      const read = (id: SessionId) => {
        const values = sessions.list.getSnapshot().byId[id]?.projectionValues as {
          agentPreset?: string, permissions?: { currentValue: string }, plan?: { active: boolean },
          modelSelection?: { next?: Draft['model'], lastUsed?: Draft['model'] }
        }
        const model = draftSelection(catalog, values.modelSelection?.next ?? values.modelSelection?.lastUsed)
        if (!values.permissions || !values.agentPreset || !values.plan) throw new Error('无法确认当前控制项')
        return { model, preset: values.agentPreset, permission: values.permissions.currentValue, plan: values.plan.active }
      }
      const desired = read(from)
      const original = read(to)
      const controls = async (restore: boolean) => {
        if (!sessions.list.getSnapshot().byId[to]?.blank || disposed) throw new Error(t('transfer.failed'))
        const next = restore ? original : desired
        const local = drafts.get(to)
        if (local) {
          Object.assign(local, next)
          sessions.updateProjectlessDraft(to, 'modelSelection', { next: next.model })
          sessions.updateProjectlessDraft(to, 'permissions', { currentValue: next.permission })
          sessions.updateProjectlessDraft(to, 'agentPreset', next.preset)
          sessions.updateProjectlessDraft(to, 'plan', { active: next.plan })
          return
        }
        const command = async (line: string) => {
          const response = await nativeCall<{ result: { kind: string } }>('commands', 'execute', to, line, [])
          if (response?.result.kind !== 'success') throw new Error('目标项目不支持原控制项')
        }
        if (restore) await sessions.refreshProjections(to)
        const previous = read(to)
        if (!restore && JSON.stringify(previous) !== JSON.stringify(original)) throw new Error(t('transfer.failed'))
        if (previous.preset !== next.preset) {
          await nativeCall('agentPresets', 'select', to, next.preset)
          await sessions.refreshProjections(to)
        }
        const current = read(to)
        if (current.permission !== next.permission) await command('/permission ' + next.permission)
        if (current.plan !== next.plan) await command(next.plan ? '/plan' : '/plan off')
        // Native selectModel also persists the profile default. Defer it until uploads succeed.
        const finish = async () => {
          await sessions.refreshProjections(to)
          const applied = read(to)
          if (applied.permission !== next.permission || applied.plan !== next.plan || applied.preset !== next.preset) {
            throw new Error(t('transfer.failed'))
          }
          if (JSON.stringify(applied.model) !== JSON.stringify(next.model)) {
            if (!next.model) throw new Error('无法保留原模型')
            await nativeCall('session', 'selectModel', { sessionId: to, ...next.model })
            await sessions.refreshProjections(to)
          }
          if (JSON.stringify(read(to)) !== JSON.stringify(next)) throw new Error('无法确认目标控制项，已保留原草稿')
        }
        if (restore) await finish()
        else return finish
      }
      if (conversation.blocks.storeFor(from).getSnapshot() || conversation.blocks.storeFor(to).getSnapshot()) {
        throw new Error(t('transfer.failed'))
      }
      const lock = { reason: t('progress.create') }
      conversation.blocks.set(from, lock)
      conversation.blocks.set(to, lock)
      try {
        await transferDraft(conversation as unknown as TransferConversation, from, to, confirm, check, controls, () => {
          ctx.uiWorkspace.openSession(to)
          select(workspaceId)
        })
      } finally {
        for (const id of [from, to]) {
          if (conversation.blocks.storeFor(id).getSnapshot() === lock) conversation.blocks.set(id, undefined)
        }
      }
    }).finally(() => { switching = false })
  }
  const switchProjectless = () => schedule(async () => {
    const id = await openEditor()
    if (id === undefined) throw new Error('无项目草稿不可用')
    return id
  })
  const restore = switchProjectless
  ctx.on('projectless/new-session', (workspaceId, currentSessionId, options) => {
    const current = currentSessionId ?? currentId()
    if (workspaceId !== undefined || current !== undefined && workspaceOf(current) !== undefined) return undefined
    void schedule(() => openEditor(undefined, options)).catch(onError)
    return true
  })

  // Native Gateway supplies validated positional args. Draft identities never reach Host execution.
  ctx.on('projectless/draft-rpc', async (endpoint, args, signal) => {
    const input = args[0]
    const id = (typeof input === 'string' ? input : typeof input === 'object' && input !== null
      ? (input as { sessionId?: string }).sessionId : undefined) as SessionId | undefined
    const draft = id === undefined ? undefined : drafts.get(id)
    if (draft === undefined || id === undefined) return undefined
    if ((switching || draft.phase !== 'editing') && endpoint !== 'commands/list') {
      return { ok: false, error: { code: 'projectless/locked', message: '草稿正在处理', details: {} } }
    }
    const success = (value: unknown) => Promise.resolve({ ok: true, value })
    if (endpoint === 'commands/list') return success([
      { name: 'permission', description: '选择权限模式', input: { hint: '权限模式' } },
      { name: 'plan', description: '切换规划模式' },
    ])
    if (endpoint === 'session/selectModel') {
      const model = input as NonNullable<Draft['model']>
      const catalog = await nativeCall<ModelCatalog>('models', 'catalog')
      signal.throwIfAborted()
      if (disposed || switching || draft.phase !== 'editing') throw new Error('草稿已锁定')
      requireCatalogSelection(catalog, model)
      draft.model = { provider: model.provider, model: model.model,
        ...model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort } }
      sessions.updateProjectlessDraft(id, 'modelSelection', { next: draft.model })
      return success({})
    }
    if (endpoint === 'agentPresets/select') {
      draft.preset = String(args[1])
      sessions.updateProjectlessDraft(id, 'agentPreset', draft.preset)
      return success(draft.preset)
    }
    if (endpoint === 'commands/execute') {
      const line = String(args[1])
      const permission = /^\/permission\s+(\S+)\s*$/.exec(line)?.[1]
      if (permission !== undefined) {
        draft.permission = permission
        sessions.updateProjectlessDraft(id, 'permissions', { currentValue: permission })
        return success({ commandId: `draft-${crypto.randomUUID()}`, result: { kind: 'success' } })
      }
      if (/^\/plan(?:\s+(?:on|off))?\s*$/.test(line)) {
        draft.plan = line.endsWith(' off') ? false : line.endsWith(' on') ? true : !draft.plan
        sessions.updateProjectlessDraft(id, 'plan', { active: draft.plan })
        return success({ commandId: `draft-${crypto.randomUUID()}`, result: { kind: 'success' } })
      }
    }
    return Promise.resolve({ ok: false, error: { code: 'projectless/draft-only',
      message: '此操作需要已创建的会话。先发送首条消息，再使用该命令。', details: {} } })
  })

  ctx.on('projectless/first-send', (session, text, attachments, mode, signal) => {
    const draft = drafts.get(session.sessionId)
    if (draft === undefined) return undefined
    if (switching || draft.phase !== 'editing') return Promise.resolve({ kind: 'error', text: t('progress.busy') })
    if (!draft.model) return Promise.resolve({ kind: 'error', text: t('progress.model') })
    const generation = (ctx.connection as unknown as { generation: ConnectionGenerationState }).generation
    const current = generation.getSnapshot()?.id
    if (current === undefined) return Promise.resolve({ kind: 'error', text: t('progress.failed') })
    const disconnected = new AbortController()
    const unsubscribe = generation.subscribe(() => {
      if (generation.getSnapshot()?.id !== current) disconnected.abort()
    })
    signal = AbortSignal.any([signal, lifetime.signal, disconnected.signal])
    const choice = { ...draft, model: { ...draft.model } }
    draft.phase = 'preparing'
    conversation.blocks.set(session.sessionId, { reason: t('progress.title') })
    const reference = sessions.retain(session.sessionId, { source: 'controllerOperation' })
    return (async (): Promise<SubmitOutcome> => {
      try {
        const result = await createAndSendProjectlessSession(host, {
          list: sessions.list, open: id => ctx.uiWorkspace.openSession(id),
        }, { text, attachments, mode, signal }, {
          prepareTitle: async input => {
            signal.throwIfAborted()
            const catalog = await nativeCall<ModelCatalog>('models', 'catalog')
            signal.throwIfAborted()
            requireCatalogSelection(catalog, choice.model)
            return pluginCall<PreparedTitle>('prepare-title', {
              text: input.text.trim() || t('progress.attachment'), attachmentsOnly: !input.text.trim(), route: choice.model, sessionId: crypto.randomUUID(),
            }, signal)
          },
          provisionDirectory: async title => {
            draft.phase = 'creating'
            conversation.blocks.set(session.sessionId, { reason: t('progress.create') })
            return (await pluginCall<{ path: string }>('create-directory', { token: title.token })).path
          },
          createSession: async (cwd, title) => {
            return sessions.create({ cwd, sessionId: title.sessionId, ...choice.preset ? { agentPreset: choice.preset } : {} })
          },
          verifyOwnership: async title => {
            await pluginCall('check-session', { token: title.token, sessionId: title.sessionId })
          },
          bindPreparedTitle: async (id, title) => {
            signal.throwIfAborted()
            await pluginCall('bind-title', { sessionId: id, token: title.token }, signal)
            await nativeCall('session', 'selectModel', { sessionId: id, ...choice.model })
            const applyCommand = async (line: string) => {
              const result = await nativeCall<{ result: { kind: string, text?: string } } | undefined>('commands', 'execute', id, line, [])
              if (result === undefined) throw new Error(`当前 Agent 预设不支持设置：${line}`)
              if (result.result.kind !== 'success') throw new Error(result.result.text ?? `设置失败：${line}`)
            }
            await applyCommand(`/permission ${choice.permission}`)
            // Native /plan accepts an optional MESSAGE; "on" is not a flag.
            if (choice.plan) await applyCommand('/plan')
          },
          send: (id, input) => {
            draft.phase = 'sending'
            conversation.blocks.set(session.sessionId, { reason: input.attachments.length ? t('progress.upload') : t('progress.send') })
            return adapter.sendFirstPrompt(id, session.sessionId, () => {
              if (!disposed) conversation.blocks.set(session.sessionId, { reason: t('progress.send') })
            }, input.text, input.attachments, input.mode, input.signal)
          },
          removeDirectory: async title => {
            await pluginCall('remove-directory', { token: title.token })
          },
          commitDirectory: title => pluginCall('commit-directory', { token: title.token }).then(() => {}),
          isCurrentTarget: () => isCurrentSession(sessions.list.getSnapshot(), session.sessionId),
          signal,
          onError,
        }, diagnostics)
        if (result.acceptance === 'unknown') {
          draft.phase = 'confirming'
          draft.receipt = result.receipt
          draft.accept = result.accept
          conversation.blocks.set(session.sessionId, { reason: t('progress.pending') })
          adapter.setRecovery(session.sessionId, { label: t('progress.view'), run: async () => { ctx.uiWorkspace.openSession(result.receipt.sessionId) } })
          reconcile()
          return { kind: 'error', text: t('progress.unknown') }
        }
        if (result.acceptance === 'accepted') {
          finishAccepted(session.sessionId, result.receipt.sessionId, result.accept())
        }
        return result.acceptance === 'accepted' ? { kind: 'success' } : { kind: 'error' }
      } catch (error) {
        if (error instanceof RollbackIncompleteError && !disposed) {
          draft.phase = 'cleanup'
          conversation.blocks.set(session.sessionId, { reason: t('progress.cleanup') })
          adapter.setRecovery(session.sessionId, { label: t('progress.retry'), run: async () => {
            await error.retryCleanup()
            if (disposed) return
            draft.phase = 'editing'
            adapter.setRecovery(session.sessionId)
            conversation.blocks.set(session.sessionId, undefined)
          } })
        }
        onError(error)
        return { kind: 'error', text: t('progress.failed') }
      } finally {
        unsubscribe()
        if (!disposed && drafts.has(session.sessionId) && draft.phase !== 'confirming' && draft.phase !== 'cleanup') {
          draft.phase = 'editing'
          conversation.blocks.set(session.sessionId, undefined)
        }
        reference.release()
      }
    })()
  })

  const releaseDraft = (id: SessionId): void => {
    const draft = drafts.get(id)
    drafts.delete(id)
    cache.remove(id)
    const reference = held.get(id)
    held.delete(id)
    reference?.release()
    if (draft) sessions.discardProjectlessDraft(id)
  }

  const finishAccepted = (draftId: SessionId, sessionId: SessionId, cleanup: () => Promise<void>): void => {
    adapter.endFirstSend(sessionId)
    adapter.setRecovery(draftId)
    if (!disposed) {
      conversation.blocks.set(draftId, undefined)
      releaseDraft(draftId)
    }
    const retry = async () => {
      await cleanup()
      adapter.setRecovery(sessionId)
    }
    void retry().catch(error => {
      if (disposed) return
      onError(error)
      adapter.setRecovery(sessionId, { label: t('progress.commit'), run: retry })
    })
  }

  const reconcile = (): void => {
    for (const [id, draft] of drafts) {
      const receipt = draft.receipt
      const accept = draft.accept
      if (draft.phase !== 'confirming' || receipt === undefined || accept === undefined || !adapter.admission(receipt.sessionId)?.observed) continue
      // Match the native request identity, never another message's nonblank summary.
      delete draft.receipt
      finishAccepted(id, receipt.sessionId, accept())
    }
  }
  ctx.on('projectless/reconcile', reconcile)
  let observing = false
  const observe = (): void => {
    if (observing || disposed || !initialized || sessions.list.getSnapshot().phase !== 'ready' || ctx.workspaces.list.getSnapshot().phase !== 'ready') return
    observing = true
    try {
      reconcile()
      for (const id of held.keys()) {
        if (!drafts.has(id) && sessions.list.getSnapshot().byId[id]?.blank === false) releaseDraft(id)
      }
      const id = currentId()
      if (id !== undefined) {
        const workspaceId = isProjectlessSession(id) ? undefined : workspaceOf(id)
        select(workspaceId)
        if (sessions.list.getSnapshot().byId[id]?.blank) rememberBlank(id, workspaceId)
      } else if (readSelection() !== undefined && !ctx.workspaces.list.getSnapshot().items.some(item => item.workspaceId === readSelection())) select()
    } finally { observing = false }
  }
  ctx.effect(() => {
    const offSessions = sessions.list.subscribe(observe)
    const offWorkspaces = ctx.workspaces.list.subscribe(observe)
    return () => { offSessions(); offWorkspaces() }
  }, 'projectless: follow selection and retain browser drafts')
  ctx.effect(() => {
    const initialize = (): void => {
      if (initialized || sessions.list.getSnapshot().phase !== 'ready' || ctx.workspaces.list.getSnapshot().phase !== 'ready') return
      initialized = true
      const current = currentId()
      if (selection.kind !== 'unset' && (current === undefined || sessions.list.getSnapshot().byId[current]?.blank)) {
        const selected = readSelection()
        const target = selected !== undefined && ctx.workspaces.list.getSnapshot().items.some(item => item.workspaceId === selected) ? selected : undefined
        void schedule(() => openEditor(target)).catch(onError)
      } else observe()
    }
    const offSessions = sessions.list.subscribe(initialize)
    const offWorkspaces = ctx.workspaces.list.subscribe(initialize)
    initialize()
    return () => { offSessions(); offWorkspaces() }
  }, 'projectless: restore the empty project choice')
  ctx.effect(() => () => {
    disposed = true
    lifetime.abort(new Error('Projectless plugin unloaded'))
    for (const reference of held.values()) reference.release()
    held.clear()
    for (const id of drafts.keys()) sessions.discardProjectlessDraft(id)
  }, 'projectless: draft lifetime')
  return { transfer, start: switchProjectless, restore, select, switchWorkspace: (id: WorkspaceId) => schedule(() => openEditor(id)).then(() => {}), isProjectlessSession }
}
