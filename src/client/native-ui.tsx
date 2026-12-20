import { createPortal } from 'react-dom'
import { IconCloseOutlineRegular, IconNewChatOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { createElement, Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { RUNTIME_WRAPPER, type RuntimeStatus } from '../shared/runtime.ts'

export interface RecoveryAction {
  label: string
  run(): Promise<void>
}

type Subscribe = (listener: () => void) => () => void

export function installNativeUi(ctx: Context, options: {
  core: any
  generation: number
  status: RuntimeStatus
  disposers: (() => void)[]
  isDraft(id: unknown): boolean
  requireActive(): void
  readyForBusiness(): boolean
  installed(): boolean
  localFiles: Map<string, string>
  recoveries: Map<string, RecoveryAction>
  subscribeRecovery: Subscribe
  subscribeStatus: Subscribe
}) {
  const { core, generation, status, disposers, isDraft, requireActive, readyForBusiness, installed,
    localFiles, recoveries, subscribeRecovery, subscribeStatus } = options
  const conversation = ctx.conversation
  const inputDefinition = core.entries('conversation.composer.bar')[0]
  if (!inputDefinition) throw new Error('Native input factory missing')
  if (core.entries('conversation.composer.bar').length !== 1) throw new Error('输入插槽存在其他接管，本组合尚未验证')
  const OriginalInput = inputDefinition.component
  function AdaptedInput(props: any) {
    const useFileUploads = (selector: any) => {
      const source = props.useFileUploads((value: any) => value)
      const display = useMemo(() => Object.fromEntries(Object.entries(source).map(([id, value]: any) => [id,
        isDraft(props.sessionId) && localFiles.get(id) === props.sessionId && value.status === 'projectless-pending'
          ? { status: 'ready' } : value])), [source, props.sessionId])
      return selector(display)
    }
    return createElement(OriginalInput, { ...props, useFileUploads })
  }
  Object.defineProperty(AdaptedInput, RUNTIME_WRAPPER, { value: { target: inputDefinition, original: OriginalInput, installed: AdaptedInput, generation } })
  disposers.push(() => {
    if (inputDefinition.component !== AdaptedInput) return
    inputDefinition.component = OriginalInput
    core.markDirty('conversation.composer.bar', core.record('conversation.composer.bar'))
  })
  inputDefinition.component = AdaptedInput
  core.markDirty('conversation.composer.bar', core.record('conversation.composer.bar'))
  const sidebar = core.entries('sidebar.workspaces')[0]
  if (!sidebar || core.entries('sidebar.workspaces').length !== 1) throw new Error('原生侧栏组件边界不匹配')
  const OriginalSidebar = sidebar.component
  function AdaptedSidebar(props: any) {
    const root = useRef<HTMLDivElement>(null)
    const [actions, setActions] = useState<HTMLElement | null>(null)
    const ready = useSyncExternalStore(subscribeStatus, () => status.state === 'ready')
    useLayoutEffect(() => {
      const container = root.current
      if (!container || !ready) return
      // rc.3 retains the ungrouped row's action strip but renders it empty.
      const refresh = () => setActions(container.querySelector<HTMLSpanElement>('[data-row-key="workspace:"] > span[class$="_rowActions"]'))
      refresh()
      const observer = new MutationObserver(refresh)
      observer.observe(container, { childList: true, subtree: true })
      return () => observer.disconnect()
    }, [ready])
    const label = props.t('actions.newSession.aria', { name: props.t('group.ungrouped') })
    return (
      <div ref={root} style={{ display: 'contents' }}>
        <OriginalSidebar {...props} />
        {ready && actions && createPortal(
          <button type="button" className="dsh-projectless-sidebar-new" aria-label={label} title={label}
            onClick={event => {
              event.stopPropagation()
              requireActive()
              void ctx.bail('projectless/restore-draft')
            }}>
            <IconNewChatOutlineRegular size={14} />
          </button>,
          actions,
        )}
      </div>
    )
  }
  disposers.push(() => {
    if (sidebar.component !== AdaptedSidebar) return
    sidebar.component = OriginalSidebar
    core.markDirty('sidebar.workspaces', core.record('sidebar.workspaces'))
  })
  sidebar.component = AdaptedSidebar
  core.markDirty('sidebar.workspaces', core.record('sidebar.workspaces'))
  const installFactory = () => {
    const definition = core.factory('conversation.content')
    if (!definition) return
    const Original = definition.component
    function AdaptedContent(props: any) {
      const renderSlot = (name: string, owner: any, ...rest: any[]) => {
        if (!readyForBusiness()) return props.renderSlot(name, owner, ...rest)
        if (name === 'conversation.hero.workspace') return createElement(Fragment, null,
          props.renderSlot(name, owner, ...rest),
          createElement(NativeProjectExtras, { owner, ctx, requireActive }))
        if (name !== 'conversation.composer.bar') return props.renderSlot(name, owner, ...rest)
        let input = owner
        if (isDraft(props.sessionId)) {
          const block = conversation.blocks.storeFor(props.sessionId).getSnapshot()
          input = { ...owner, disabled: false, placeholder: block?.reason ?? props.t('placeholder.hero'), ...block ? { blocked: block } : {} }
        }
        return createElement(Fragment, null,
          props.renderSlot(name, input, ...rest),
          createElement(RecoveryControl, { sessionId: props.sessionId, getAction: () => recoveries.get(props.sessionId), subscribe: subscribeRecovery, requireActive }))
      }
      const workspaces = props.useWorkspaces((state: any) => state)
      const project = workspaces.items.find((item: any) => item.sessionIds.includes(props.sessionId))
      const t = (key: string, ...args: any[]) => key === 'hero.chooseWorkspace' && !project && readyForBusiness()
        ? ctx.bail('projectless/label') ?? '无项目' : props.t(key, ...args)
      return createElement(Original, { ...props, renderSlot, t })
    }
    Object.defineProperty(AdaptedContent, RUNTIME_WRAPPER, { value: { target: definition, original: Original, installed: AdaptedContent, generation } })
    disposers.push(() => {
      if (definition.component !== AdaptedContent) return
      definition.component = Original
      core.markFactoryDirty(core.factoryRecord('conversation.content'))
    })
    definition.component = AdaptedContent
    core.markFactoryDirty(core.factoryRecord('conversation.content'))
  }
  installFactory()
  // A recreated native factory gets a new definition and therefore its own wrapper.
  let known = core.factory('conversation.content')
  disposers.push(core.subscribeFactory('conversation.content', () => {
    const next = core.factory('conversation.content')
    if (next === known || !installed()) return
    known = next
    installFactory()
  }))
}

/** Supplement the native chip in place, without moving its DOM or layout seat. */
function NativeProjectExtras({ owner, ctx, requireActive }: any) {
  const [seat, setSeat] = useState<HTMLElement | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const anchor = owner.anchorRef?.current as HTMLButtonElement | undefined
    if (!anchor || owner.selectedId === undefined) { setSeat(null); return }
    const row = anchor.parentElement!
    const position = row.style.position
    row.style.position = 'relative'
    anchor.dataset.projectlessChip = ''
    setSeat(row)
    const place = () => {
      const icon = (anchor.querySelector('svg') ?? anchor).getBoundingClientRect()
      const bounds = row.getBoundingClientRect()
      if (!button.current) return
      button.current.style.left = (icon.left - bounds.left) + 'px'
      button.current.style.top = (icon.top - bounds.top) + 'px'
    }
    const observer = new ResizeObserver(place)
    observer.observe(row)
    return () => { observer.disconnect(); delete anchor.dataset.projectlessChip; row.style.position = position }
  }, [owner.anchorRef, owner.selectedId])
  return seat && owner.selectedId !== undefined ? createPortal(
    <button type="button" ref={button} className="dsh-projectless-entry" aria-label={ctx.locale.bind('dsh-codexlike-projectless')('entry.new')} title={ctx.locale.bind('dsh-codexlike-projectless')('entry.new')}
      onClick={event => { event.stopPropagation(); requireActive(); void ctx.bail('projectless/open-draft') }}>
      <IconCloseOutlineRegular size={16} />
    </button>, seat) : null
}

function RecoveryControl({ sessionId, getAction, subscribe, requireActive }: {
  sessionId: string
  getAction(): RecoveryAction | undefined
  subscribe(listener: () => void): () => void
  requireActive(): void
}) {
  const action = useSyncExternalStore(subscribe, getAction)
  const [retrying, setRetrying] = useState(false)
  const [error, setError] = useState('')
  useLayoutEffect(() => { setError('') }, [sessionId, action])
  if (!action) return null
  return <div className="dsh-projectless-recovery">
    <button type="button" disabled={retrying} onClick={() => {
      requireActive()
      setRetrying(true)
      setError('')
      void action.run().catch(() => setError('操作尚未完成，可以重试。')).finally(() => setRetrying(false))
    }}>{action.label}</button>
    {error && <span role="status">{error}</span>}
  </div>
}
