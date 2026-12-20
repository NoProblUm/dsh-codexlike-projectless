import { installNativeUi, type RecoveryAction } from './native-ui.tsx'
import type { Context } from '@deepseek-ai/cordis'
import { ADAPTER_ID, RUNTIME_PACKAGE_VERSION, TARGET_BUILD, originalInstance, wrapRuntimeMethod, matchesHostRuntime, type RuntimeStatus } from '../shared/runtime.ts'
import { decodeSelection, SELECTION_KEY } from './selection.ts'
import { classifyNativeAdmission, matchesNativeSubmission, trackNativeSubmission, type NativeAdmission } from './admission.ts'
import { installAttachmentRuntime } from './attachment-runtime.ts'
import { installSessionDispatch, gitGraphTransport } from './session-dispatch.ts'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { NativeConversation } from '../shared/native.ts'
import type { PromptAcceptance } from './first-prompt.ts'

type NativeFirstSendInput = Parameters<NativeConversation['sendSession']> extends [unknown, ...infer Input] ? Input : never

interface ClientRuntime {
  getStatus(): RuntimeStatus
  subscribeStatus(listener: () => void): () => void
  confirm(host: RuntimeStatus): boolean
  admission(sessionId: string): NativeAdmission | undefined
  sendFirstPrompt(sessionId: SessionId, draftId: SessionId, onDispatch: () => void, ...input: NativeFirstSendInput): Promise<PromptAcceptance>
  endFirstSend(sessionId: string): void
  setRecovery(sessionId: string, action?: RecoveryAction): void
  fail(reason: string): void
  dispose(): void
}
const installations = new WeakMap<object, ClientRuntime>()
let activationGeneration = 0

/** Wrap the verified Desktop's internal client services. */
export function activateClientRuntime(ctx: Context): ClientRuntime {
  const key = originalInstance(ctx.sessions)
  const existing = installations.get(key)
  if (existing) return existing
  const generation = ++activationGeneration
  const status: RuntimeStatus = { state: 'checking', reason: '正在检查运行时兼容性', adapter: ADAPTER_ID, version: RUNTIME_PACKAGE_VERSION, build: TARGET_BUILD, missingCapabilities: [] }
  const listeners = new Set<() => void>()
  const subscribeStatus = (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }
  const disposers: (() => void)[] = []
  const ownership: (() => boolean)[] = []
  const drafts = new Map<string, { summary: { sessionId: string, updatedAt: number, blank: boolean, running: boolean, agentAvailable: boolean }, values: Record<string, unknown> }>()
  const localFiles = new Map<string, string>()
  const submissions = new Map<string, NativeAdmission>()
  const pendingReferences = new Map<string, ReturnType<typeof ctx.sessions.retain>>()
  const recoveries = new Map<string, RecoveryAction>()
  const recoveryListeners = new Set<() => void>()
  const subscribeRecovery = (listener: () => void) => {
    recoveryListeners.add(listener)
    return () => { recoveryListeners.delete(listener) }
  }
  let active = true
  let business = false
  let restored = false
  let restoreNativeSelection: (() => unknown) | undefined
  const sessions = originalInstance(ctx.sessions) as any
  const manager = originalInstance(sessions.manager) as any
  const navigation = originalInstance(ctx.uiWorkspace) as any
  const conversation = originalInstance(ctx.conversation) as any
  const gateway = originalInstance(ctx.remote) as any
  const core = originalInstance((ctx.slots as any)._core) as any
  const isDraft = (id: unknown): id is string => typeof id === 'string' && drafts.has(id)
  const isLocal = (id: unknown) => typeof id === 'string' && /^projectless-draft-[0-9a-f-]{36}$/.test(id)
  const updateStatus = (state: RuntimeStatus['state'], reason: string) => {
    Object.assign(status, { state, reason, missingCapabilities: state === 'ready' ? [] : [reason] })
    for (const listener of listeners) listener()
  }
  const requireActive = () => {
    if (active && business && ownership.some(check => !check())) disable('conflict', '关键运行时方法已被覆盖，请停用冲突功能后正常重启')
    if (!active || !business || status.state !== 'ready') throw new Error(status.reason)
  }
  const wrap = (target: any, key: string, fn: Parameters<typeof wrapRuntimeMethod>[2]) => {
    target = originalInstance(target)
    const restore = wrapRuntimeMethod(target, key, fn)
    const installed = target[key]
    const check = () => target[key] === installed
    let released = false
    const release = () => {
      if (released) return
      released = true
      const index = disposers.indexOf(release)
      if (index >= 0) disposers.splice(index, 1)
      const ownerIndex = ownership.indexOf(check)
      if (ownerIndex >= 0) ownership.splice(ownerIndex, 1)
      restore()
    }
    disposers.push(release)
    ownership.push(check)
    return release
  }
  const deny = () => ({ ok: false, error: { code: 'projectless/draft-only', message: '此操作需要真实会话，草稿身份不会发送到宿主。', details: {} } })
  const removeHooks = () => {
    active = false
    business = false
    if (isDraft(navigation.mainReference?.sessionId)) navigation.clearMain()
    for (const id of drafts.keys()) {
      manager.handleSessionRemoved(id)
      conversation.blocks.forget(id)
    }
    drafts.clear()
    for (const id of localFiles.keys()) conversation.releaseDraftAttachment(id)
    for (const release of disposers.splice(0).reverse()) release()
    localFiles.clear()
    submissions.clear()
    for (const reference of pendingReferences.values()) reference.release()
    pendingReferences.clear()
    recoveries.clear()
    for (const listener of recoveryListeners) listener()
  }
  const disable = (state: RuntimeStatus['state'], reason: string) => {
    removeHooks()
    const restore = restoreNativeSelection
    restoreNativeSelection = undefined
    if (restore) void Promise.resolve().then(restore).catch(() => {})
    updateStatus(state, reason)
  }
  const localIdentity = (value: unknown): boolean => isLocal(value)
    || typeof value === 'object' && value !== null && Object.values(value).some(localIdentity)
  try {
    if (sessions.createProjectlessDraft || /projectless\/new-session/.test(Function.prototype.toString.call(navigation.startSession))) throw new Error('检测到旧归档补丁；请先明确恢复原版后再启用')
    for (const method of ['shellFor', 'sink']) {
      if (typeof conversation.input?.[method] !== 'function') throw new Error('输入服务缺少必要能力')
    }
    if (typeof conversation.blocks?.forget !== 'function') throw new Error('缺少草稿状态释放接口')
    if (typeof navigation.connectWorkspace !== 'function' || typeof sessions.create !== 'function') throw new Error('会话接口不匹配')
    if (!core || typeof core.factory !== 'function' || !conversation.input) throw new Error('原生视图或输入服务不匹配')
    wrap(navigation, 'restoreSelection', (original, receiver, args) => {
      restored = true
      const saved = receiver.selection.getSnapshot()
      const history = args[1].byId[saved.sessionId]
      const choice = decodeSelection(localStorage.getItem(SELECTION_KEY))
      // Valid native history (including a subagent address) takes precedence.
      if (active && !saved.subagentAddress && (!history || history.blank) && choice.kind === 'projectless') {
        if (!business) restoreNativeSelection = () => original.apply(receiver, args)
        return Promise.resolve()
      }
      if (active && business && !saved.subagentAddress && (!history || history.blank) && choice.kind === 'project' && args[0].items.some((item: any) => item.workspaceId === choice.workspaceId)) return receiver.openWorkspace(choice.workspaceId)
      return original.apply(receiver, args)
    })
    const dispatch = installSessionDispatch(navigation, originalInstance(ctx.workspaces), gitGraphTransport(), (workspaceId, options) => {
      if (!active || !business) return false
      requireActive()
      return ctx.bail('projectless/new-session', workspaceId as any, navigation.mainReference?.sessionId, options) === true
    }, {
      async version() {
        const service = (ctx as any).get('remote.pluginManager')
        if (!service) throw new Error('无法读取 Git Graph 插件版本，拒绝未验证组合')
        const result = await service.listBundles({})
        if (!result.ok) throw new Error('无法确认 Git Graph 版本：' + result.error.message)
        const graph = result.value.find((item: any) => item.name === '@linxin666/dsh-client-ui-git-graph')
        if (!graph?.enabled || graph.version !== '0.4.6') throw new Error('仅验证 Git Graph 0.4.6；当前版本：' + (graph?.version ?? '未知'))
      },
      conflict(reason) { disable('conflict', reason) },
    })
    disposers.push(dispatch.dispose)
    ownership.push(dispatch.owns)
  } catch (error) {
    for (const dispose of disposers.splice(0).reverse()) dispose()
    active = false
    updateStatus('conflict', String(error))
  }
  try {
    if (!active) throw new Error(status.reason)
    wrap(manager, 'buildListSnapshot', (original, receiver, args) => {
      if (active) for (const item of drafts.values()) if (!receiver.summaries.some((row: any) => row.sessionId === item.summary.sessionId)) receiver.summaries.push(item.summary)
      return original.apply(receiver, args)
    })
    wrap(manager, 'refreshProjections', (original, receiver, args) => isLocal(args[0]) ? Promise.resolve() : original.apply(receiver, args))
    wrap(manager, 'handleConnected', (original, receiver, args) => {
      const result = original.apply(receiver, args)
      if (active) for (const [id, item] of drafts) receiver.projectionStore(id).seed({ asOfSeq: 0, values: item.values })
      receiver.notifier.markDirty()
      return result
    })
    wrap(manager, 'createSession', (original, receiver, args) => {
      const session = original.apply(receiver, args)
      if (!isDraft(args[0])) return session
      const releases: (() => void)[] = []
      const wrapSession = (key: string, replacement: Parameters<typeof wrapRuntimeMethod>[2]) => releases.push(wrap(session, key, replacement))
      wrapSession('doOpen', () => {
        if (!active) throw new Error('Local draft adapter disposed')
        session.openState = 'open'
        session.notifier.markDirty()
        return Promise.resolve()
      })
      wrapSession('dispose', async (dispose, owner, values) => {
        try { return await dispose.apply(owner, values) }
        finally { for (const release of releases.reverse()) release() }
      })
      return session
    })
    const methods: Record<string, (...args: any[]) => any> = {
      createProjectlessDraft(values) {
        requireActive()
        const sessionId = 'projectless-draft-' + crypto.randomUUID()
        const summary = { sessionId, updatedAt: Date.now(), running: false, blank: true, agentAvailable: true }
        drafts.set(sessionId, { summary, values })
        manager.recordMutation({ kind: 'placeholder', summary })
        manager.projectionStore(sessionId).seed({ asOfSeq: 0, values })
        sessions.projectList()
        return sessionId
      },
      isProjectlessDraft: isDraft,
      updateProjectlessDraft(id, key, value) {
        requireActive()
        const draft = drafts.get(id)
        if (!draft) throw new Error('Not a live projectless draft')
        draft.values[key] = value
        const store = manager.projectionStore(id)
        store.apply(key, value, (store.seqOf(key) ?? 0) + 1)
      },
      discardProjectlessDraft(id) {
        if (!drafts.delete(id)) return
        manager.handleSessionRemoved(id)
        conversation.blocks.forget(id)
        for (const [file, owner] of localFiles) if (owner === id) localFiles.delete(file)
      },
    }
    for (const [key, method] of Object.entries(methods)) {
      if (key in sessions) throw new Error('Draft method already installed: ' + key)
      sessions[key] = method
      disposers.push(() => { if (sessions[key] === method) delete sessions[key] })
    }
    wrap(gateway, 'invoke', async (original, receiver, args) => {
      if (!args[2].active) return original.apply(receiver, args)
      const prepared = receiver.prepareInvocation(...args)
      if (!localIdentity(prepared.args)) return original.apply(receiver, args)
      if (!active || !business || status.state !== 'ready') return deny()
      prepared.signal.throwIfAborted()
      if (!args[2].active) return deny()
      const id = Object.values(prepared.args).find(isLocal) ?? Object.values(prepared.args).map((value: any) => value?.sessionId).find(isLocal)
      const positional = args[1]?.parameterIndex === 0 && id ? [id, ...args[4]] : args[4]
      const result = (await ctx.bail('projectless/draft-rpc', prepared.endpoint, positional, prepared.signal) ?? deny()) as any
      prepared.signal.throwIfAborted()
      if (!active || !args[2].active) return deny()
      if (!result.ok) return result
      const descriptor = args[0]
      return { ok: true, value: descriptor.result.mode === 'strict' && descriptor.result.decode ? descriptor.result.decode(result.value) : result.value }
    })
    wrap(gateway, 'invokeStream', (original, receiver, args) => {
      const prepared = receiver.prepareInvocation(...args)
      if (localIdentity(prepared.args)) throw new Error('本地草稿不支持会话流式端点')
      return original.apply(receiver, args)
    })
    const localShells = new WeakSet<object>()
    wrap(conversation.input, 'shellFor', (original, receiver, args) => {
      const shell = original.apply(receiver, args)
      if (isLocal(args[0].sessionId) && !localShells.has(shell)) {
        localShells.add(shell)
        const release = wrap(shell, 'bindDraftPersistence', () => () => {})
        args[0].ctx.effect(() => release)
      }
      return shell
    })
    wrap(conversation.input, 'sink', (original, receiver, args) => {
      const [session, text, attachments, mode, signal] = args
      if (!isLocal(session.sessionId)) return original.apply(receiver, args)
      if (text === '' && attachments.length === 0) return Promise.resolve({ kind: 'success' })
      requireActive()
      // Settle the local editor after the first-send transaction finishes.
      return ctx.bail('projectless/first-send', session, text, attachments, mode, signal) ?? Promise.resolve({ kind: 'error', text: '首次发送服务尚未就绪' })
    })
    installAttachmentRuntime(conversation, wrap, localFiles, isLocal, requireActive)
    installNativeUi(ctx, {
      core, generation, status, disposers, isDraft, requireActive, localFiles, recoveries, subscribeRecovery, subscribeStatus,
      installed: () => active, readyForBusiness: () => active && business,
    })
    if (sessions.list.getSnapshot().phase === 'ready' && !restored) disable('restart-required', '适配加载晚于原生启动恢复，请正常重启应用')
  } catch (error) {
    if (status.state !== 'conflict') disable('failed', String(error))
  }
  const dispose = () => {
    if (!active && installations.get(key) !== runtime) return
    removeHooks()
    if (installations.get(key) === runtime) installations.delete(key)
    listeners.clear()
    recoveryListeners.clear()
  }
  ctx.effect(() => dispose)
  const observers = new Map<string, () => void>()
  const endFirstSend = (id: string) => {
    submissions.delete(id)
    observers.get(id)?.()
    observers.delete(id)
    pendingReferences.get(id)?.release()
    pendingReferences.delete(id)
  }
  const observeSend = (id: string, session: object, onDispatch: () => void) => {
    const releases: (() => void)[] = []
    observers.set(id, () => { for (const release of releases.reverse()) release() })
    const wrapSession = (key: string, replacement: Parameters<typeof wrapRuntimeMethod>[2]) => releases.push(wrap(session, key, replacement))
    // Associate admission and its durable retirement with this operation only.
    wrapSession('beginSubmission', (begin, owner, values) => {
      const operation = submissions.get(owner.sessionId)
      if (!operation || operation.requestId !== undefined) return begin.apply(owner, values)
      return trackNativeSubmission(operation, input => begin.call(owner, input), values[0])
    })
    wrapSession('prompt', async (prompt, owner, values) => {
      const operation = submissions.get(owner.sessionId)
      if (operation?.requestId === undefined || operation.requestId !== values[3]) return prompt.apply(owner, values)
      onDispatch()
      operation.dispatched = true
      const result = await prompt.apply(owner, values)
      if (result.ok) operation.accepted = true
      else operation.errorCode = result.error.code
      return result
    })
    const observeMessages = (owner: any, messages: any[]) => {
      const operation = submissions.get(owner.sessionId)
      if (operation && !operation.observed && messages.some(message => matchesNativeSubmission(operation.requestId, message))) {
        operation.observed = true
        queueMicrotask(() => { if (active) ctx.bail('projectless/reconcile') })
      }
    }
    wrapSession('observeSubmissionEvent', (observe, owner, values) => {
      const event = values[0]
      if (event.type === 'user/message') observeMessages(owner, [event.data])
      if (event.type === 'agent/inbox/spliced') observeMessages(owner, event.data.inserted)
      return observe.apply(owner, values)
    })
    wrapSession('observeSubmissionInsertions', (observe, owner, values) => {
      observeMessages(owner, values[1])
      return observe.apply(owner, values)
    })
  }
  const runtime: ClientRuntime = {
    getStatus: () => ({ ...status, missingCapabilities: [...status.missingCapabilities] }),
    subscribeStatus,
    confirm(host: RuntimeStatus) {
      if (!active || status.state === 'restart-required') return false
      if (!matchesHostRuntime(host)) {
        disable('unsupported', host.reason || 'Host 与客户端适配版本不匹配')
        return false
      }
      restoreNativeSelection = undefined
      business = true
      updateStatus('ready', '无项目运行时适配已就绪')
      return true
    },
    admission(sessionId: string) { return submissions.get(sessionId) },
    async sendFirstPrompt(sessionId, draftId, onDispatch, ...input) {
      const operation = { dispatched: false, accepted: false, observed: false }
      submissions.set(sessionId, operation)
      let outcome: { kind: string }
      try {
        requireActive()
        // Keep the observed binding alive across a lost acknowledgement.
        const reference = ctx.sessions.retain(sessionId, { source: 'controllerOperation' })
        pendingReferences.set(sessionId, reference)
        const binding = await reference.ready
        requireActive()
        if (input[1].some(id => localFiles.get(id) !== draftId)) throw new Error('附件不属于当前草稿')
        observeSend(sessionId, binding.session, onDispatch)
        outcome = await (ctx.conversation as NativeConversation).sendSession(binding.session, ...input)
      } catch {
        outcome = { kind: 'error' }
      }
      const acceptance = classifyNativeAdmission(operation, outcome)
      if (acceptance !== 'unknown') endFirstSend(sessionId)
      return acceptance
    },
    endFirstSend,
    setRecovery(sessionId: string, action?: RecoveryAction) {
      if (!active) return
      if (action) recoveries.set(sessionId, action)
      else recoveries.delete(sessionId)
      for (const listener of recoveryListeners) listener()
    },
    fail(reason: string) { disable('failed', reason) },
    dispose,
  }
  installations.set(key, runtime)
  return runtime
}
