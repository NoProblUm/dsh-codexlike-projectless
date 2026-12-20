import { useEffect, useMemo, useState } from 'react'
import { TextSearchIndex } from '@deepseek-ai/dsh-util-text-search'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { ClientConnectionRpc } from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {
  HostObservable,
  PropsHooks,
  PropsLocale,
  PropsRenderSlots,
  PropsRuntime,
  StoredEntry,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { DirectoryFlowOwnerProps } from '@deepseek-ai/dsh-client-ui-workspace/client'
import {
  Button,
  IconFolderCloseRegular,
  IconNewChatOutlineRegular,
  IconPlusOutlineRegular,
  Menu,
  Modal,
  type MenuEntry,
} from '@deepseek-ai/dsh-client-ui-primitives'
import {
  PROJECTLESS_ENTRY_ID,
  requestProjectlessSettings,
} from './session.ts'
import { PROJECTLESS_LOCALE_NS, projectlessLocales } from './locales.ts'
import { PROJECTLESS_RPC_CHANNEL, projectlessEndpoint } from '../shared/rpc.ts'
import { diagnosticErrorCode, type DiagnosticSink } from '../shared/diagnostics.ts'
import { installProjectlessDrafts } from './draft.ts'
import { ProjectlessSettings } from './settings.tsx'
import { activateClientRuntime } from './runtime.tsx'
import type { RuntimeStatus } from '../shared/runtime.ts'

const PACKAGE_ID = 'dsh-codexlike-projectless'
export { createAndSendProjectlessSession } from './first-prompt.ts'
export type { FirstPromptServices, PromptAcceptance } from './first-prompt.ts'
const PROJECTLESS = PROJECTLESS_ENTRY_ID
const ADD_WORKSPACE = '::add-workspace'
const DSH_DIRECTORY_FLOW = 'conversation.hero.workspace.directoryFlow'
const DIRECTORY_FLOW = 'dsh-codexlike-projectless.directoryFlow'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    /** This picker's own directory-flow hole, mirrored from DSH's hero hole. */
    'dsh-codexlike-projectless.directoryFlow': {
      kind: 'single'
      scope: 'root'
      owner: DirectoryFlowOwnerProps
    }
    'dsh-codexlike-projectless.entry': { kind: 'single', scope: 'root', owner: { children?: never } }
  }
}

interface PickerActions {
  createWorkspace(input: { path: string }): Promise<WorkspaceView>
  transfer(workspaceId: WorkspaceId | undefined, confirm: () => Promise<boolean>): Promise<void>
  bindClear(handler: () => void): () => void
  hooks: {
    directoryFlow: HostObservable<boolean>
  }
}

type PickerProps =
  PropsRuntime<'conversation.hero.workspace'>
  & PropsRenderSlots<typeof DIRECTORY_FLOW>
  & Omit<PickerActions, 'hooks'>
  & PropsHooks<PickerActions['hooks']>
  & PropsLocale<typeof PROJECTLESS_LOCALE_NS>

/** Shadow-compatible replacement for the built-in WorkspacePicker. */
function ProjectlessWorkspacePicker({
  open,
  anchorRef,
  selectedId,
  onPick,
  onClose,
  useWorkspaces,
  createWorkspace,
  transfer,
  bindClear,
  useDirectoryFlow,
  renderSlot,
  t,
}: PickerProps) {
  const workspaceState = useWorkspaces((state: { items: readonly WorkspaceView[] }) => state)
  const [busy, setBusy] = useState(false)
  const [flowOpen, setFlowOpen] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  useEffect(() => { if (!open) setQuery('') }, [open])
  const projects: readonly WorkspaceView[] = workspaceState.items
  const index = useMemo(() => open && projects.length > 1
    ? new TextSearchIndex(projects, row => ({ fuzzy: [row.title], substring: [row.path] }))
    : undefined, [open, projects])
  const label = (row: WorkspaceView) => {
    const peers = projects.filter(other => other.workspaceId !== row.workspaceId && other.title === row.title)
    if (!peers.length) return row.title
    const parts = row.path.split(/[\\/]/)
    let suffix = parts.pop()!
    while (parts.length && peers.some(peer => peer.path.replaceAll('\\', '/').endsWith(suffix))) suffix = parts.pop() + '/' + suffix
    return <span title={row.path}>{row.title} · {suffix}</span>
  }
  const workspaceItems: MenuEntry[] = (index?.search(query) ?? projects).map(workspace => ({
    id: workspace.workspaceId,
    label: label(workspace),
    icon: <IconFolderCloseRegular size={16} />,
    disabled: busy,
  }))
  const flowAvailable = useDirectoryFlow((occupied: boolean) => occupied)
  useEffect(() => {
    if (flowOpen && !flowAvailable) setFlowOpen(false)
  }, [flowOpen, flowAvailable])
  const footer: MenuEntry[] = [
    {
      id: PROJECTLESS,
      label: t('picker.projectless'),
      icon: <IconNewChatOutlineRegular size={16} />,
      disabled: busy,
    },
    ...flowAvailable ? [
      { type: 'separator' as const, id: 'projectless-separator' },
      {
      id: ADD_WORKSPACE,
      label: t('picker.addWorkspace'),
      icon: <IconPlusOutlineRegular size={16} />,
      disabled: busy,
      },
    ] : [],
  ]

  const run = (operation: () => Promise<void>): void => {
    if (busy) return
    setBusy(true)
    void operation().catch(() => {
      setModalError(t('transfer.failed'))
    }).finally(() => {
      setBusy(false)
    })
  }

  const [resolveConflict, setConflict] = useState<((yes: boolean) => void) | null>(null)
  const choose = (id?: WorkspaceId) => transfer(id, () => new Promise<boolean>(resolve => setConflict(() => resolve)))
  useEffect(() => bindClear(() => run(() => choose())), [bindClear, busy])
  useEffect(() => () => resolveConflict?.(false), [resolveConflict])
  const settle = (replace: boolean) => { resolveConflict?.(replace); setConflict(null) }
  const handleSelect = (id: string): void => {
    if (id === PROJECTLESS) {
      onClose()
      run(() => choose())
      return
    }
    if (id === ADD_WORKSPACE) {
      onClose()
      setModalError(null)
      setFlowOpen(true)
      return
    }
    onClose()
    run(() => choose(id as WorkspaceId))
  }

  const directoryFlowOwner: DirectoryFlowOwnerProps = {
    open: flowOpen,
    busy,
    onPicked: path => {
      run(async () => {
        try {
          const workspace = await createWorkspace({ path })
          await choose(workspace.workspaceId)
        } finally {
          setFlowOpen(false)
        }
      })
    },
    onCancel: () => { setFlowOpen(false) },
    onError: message => {
      setFlowOpen(false)
      setModalError(message)
    },
  }

  return (
    <>
      <Modal open={resolveConflict !== null} onClose={() => settle(false)} closeLabel={t('transfer.cancel')}
        title={t('transfer.title')} footer={<>
          <Button variant="outline" autoFocus onClick={() => settle(false)}>{t('transfer.cancel')}</Button>
          <Button variant="primary" onClick={() => settle(true)}>{t('transfer.replace')}</Button>
        </>}>
        {t('transfer.warning')}
      </Modal>
      <Menu
        open={open}
        anchor={null}
        items={workspaceItems}
        footer={footer}
        maxVisibleRows={6}
        search={projects.length > 1 ? { label: t('picker.search'), value: query, onChange: setQuery, emptyMessage: t('picker.empty'), skipAutoFocusOnTouch: true } : undefined}
        selectedId={selectedId ?? PROJECTLESS}
        onSelect={handleSelect}
        onClose={onClose}
        side="bottom"
        portal
        anchorRef={anchorRef}
      />
      {renderSlot(DIRECTORY_FLOW, directoryFlowOwner)}
      <Modal
        open={modalError !== null}
        onClose={() => { setModalError(null) }}
        closeLabel={t('modal.close')}
        title={t('modal.createFailed')}
        footer={(
          <Button variant="primary" onClick={() => { setModalError(null) }}>
            {t('modal.close')}
          </Button>
        )}
      >
        <div className="dsh-codexlike-projectless-error" role="alert">{modalError}</div>
      </Modal>
    </>
  )
}

function installStyles(): () => void {
  const style = document.createElement('style')
  style.dataset.plugin = PACKAGE_ID
  style.textContent = `
    .dsh-projectless-entry { position: absolute; z-index: 1; width: 16px; height: 16px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 4px;
      background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      font: inherit; line-height: 1; cursor: pointer; opacity: 0; pointer-events: none; }
    [data-projectless-chip]:hover ~ .dsh-projectless-entry,
    [data-projectless-chip]:focus-visible ~ .dsh-projectless-entry,
    .dsh-projectless-entry:hover, .dsh-projectless-entry:focus-visible { opacity: 1; pointer-events: auto; }
    [data-projectless-chip]:is(:hover, :focus-visible) > svg,
    :has(> .dsh-projectless-entry:is(:hover, :focus-visible)) > [data-projectless-chip] > svg { visibility: hidden; }
    /* Keep Tab access at rest. The native row's hover rule takes precedence over display: contents. */
    :where([data-row-key="workspace:"]) > span:has(> .dsh-projectless-sidebar-new) { display: contents; }
    [data-row-key="workspace:"] > span:has(> .dsh-projectless-sidebar-new:focus-visible) { display: inline-flex; }
    .dsh-projectless-sidebar-new { position: absolute; flex: none; display: inline-flex;
      align-items: center; justify-content: center; opacity: 0; pointer-events: none;
      width: 24px; height: 24px; margin: -4px; padding: 0; border: 0; border-radius: var(--dsw-radius-xs);
      background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; }
    .dsh-projectless-sidebar-new:focus-visible { position: static; opacity: 1; pointer-events: auto; outline-offset: -2px; }
    @media (hover: hover) {
      [data-row-key="workspace:"]:hover .dsh-projectless-sidebar-new { position: static; opacity: 1; pointer-events: auto; }
      .dsh-projectless-sidebar-new:hover { color: var(--dsw-alias-label-primary); }
    }
    .dsh-projectless-settings { display: grid; gap: 8px; padding: 12px 0; }
    .dsh-projectless-settings-controls { display: flex; gap: 8px; }
    .dsh-projectless-settings input { flex: 1; min-width: 0; padding: 8px; color: inherit;
      background: transparent; border: 1px solid var(--dsw-alias-border-primary, #888); border-radius: 6px; }
    .dsh-projectless-settings small { overflow-wrap: anywhere; }
    .dsh-codexlike-projectless-error {
      margin-top: 8px;
      color: var(--dsw-alias-state-error-primary);
      font-size: 12px;
      line-height: 18px;
      overflow-wrap: anywhere;
    }
  `
  document.head.appendChild(style)
  return () => { style.remove() }
}

type LooseRegister = (options: Record<string, unknown>, component: unknown) => () => void

function mirrorDirectoryFlow(slots: SlotRegistry): () => void {
  const register = slots.register.bind(slots) as unknown as LooseRegister
  let mirrored: readonly StoredEntry[] | undefined
  let disposers: (() => void)[] = []
  const release = (): void => {
    for (const dispose of disposers) dispose()
    disposers = []
  }
  const sync = (): void => {
    const entries = slots.entries(DSH_DIRECTORY_FLOW)
    if (entries === mirrored) return
    mirrored = entries
    release()
    disposers = entries.map(entry => register({
      name: DIRECTORY_FLOW,
      ...entry.options.priority === undefined ? {} : { priority: entry.options.priority },
      ...entry.inject === undefined ? {} : { inject: entry.inject },
      ...entry.locale === undefined ? {} : { locale: entry.locale },
    }, entry.component))
  }
  const unsubscribe = slots.subscribe(DSH_DIRECTORY_FLOW, sync)
  sync()
  return () => {
    unsubscribe()
    release()
  }
}

export const name = PACKAGE_ID
export const inject = ['connection', 'locale', 'slots', 'sessions', 'workspaces', 'uiWorkspace', 'conversation', 'remote']

/** Install a priority -1 picker; DSH's built-in priority 0 picker remains the automatic fallback. */
export function apply(ctx: Context): void {
  ctx.effect(installStyles, `${PACKAGE_ID}: styles`)
  ctx.effect(
    () => ctx.locale.register(PROJECTLESS_LOCALE_NS, projectlessLocales),
    `${PACKAGE_ID}: dictionaries`,
  )
  const adapter = activateClientRuntime(ctx)
  const rpc = ctx.connection.rpc as unknown as ClientConnectionRpc
  ctx.effect(() => (ctx.slots.register.bind(ctx.slots) as unknown as LooseRegister)({
    name: 'settings.general.item', id: PACKAGE_ID, order: 0,
    locale: PROJECTLESS_LOCALE_NS,
    inject: () => ({ rpc, browse: () => ctx.uiWorkspace.pickDirectory(), adapter }),
  }, RuntimeSettings), `${PACKAGE_ID}: settings and runtime status`)
  // Do not return an RPC promise to the initial loader: transport starts after it.
  ctx.inject(['remote.models', 'remote.session', 'remote.agentPresets', 'remote.permissionPresets', 'remote.commands'], scope => {
    let active = true
    scope.effect(() => () => { active = false })
    void rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint('runtime-status'), {}).then(result => {
      if (!active) return
      if (!result.ok) throw new Error(result.error.message)
      if (adapter.confirm(result.value as RuntimeStatus)) installBusiness(scope, adapter)
    }).catch(error => { if (active) adapter.fail(String(error)) })
  })
}

function RuntimeSettings(props: Parameters<typeof ProjectlessSettings>[0] & { adapter: ReturnType<typeof activateClientRuntime> }) {
  const [status, setStatus] = useState(props.adapter.getStatus)
  useEffect(() => props.adapter.subscribeStatus(() => setStatus(props.adapter.getStatus())), [props.adapter])
  return <><p role="status">{status.reason}</p><ProjectlessSettings {...props} enabled={status.state === 'ready'} /></>
}

function installBusiness(ctx: Context, adapter: ReturnType<typeof activateClientRuntime>): void {
  const host = {
    async lookup(id: SessionId) {
      const session = ctx.get('remote.session') as { list(input: object): Promise<{ ok: boolean, value: { items: { sessionId: SessionId, cwd?: string, blank: boolean, running: boolean }[] } }> }
      const result = await session.list({})
      if (!result.ok) throw new Error('无法核对宿主会话')
      return result.value.items.find(row => row.sessionId === id)
    },
    archiveSession: (id: SessionId) => ctx.uiWorkspace.archiveSession(id),
  }
  const rpc = ctx.connection.rpc as unknown as ClientConnectionRpc
  let diagnosticsEnabled = false
  let loggingFailed = false
  const diagnostics: DiagnosticSink = (event, fields = {}) => {
    if (!diagnosticsEnabled || loggingFailed) return
    const { path: _path, ...metadata } = fields
    console.debug(`[${PACKAGE_ID}] ${event}`, metadata)
    try {
      void rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint('log-event'), { event, fields: metadata }).then(result => {
        if (!result.ok) throw new Error('diagnostic RPC failed')
      }).catch(() => { loggingFailed = true })
    } catch { loggingFailed = true }
  }
  const onError = (error: unknown): void => {
    console.error(PACKAGE_ID, diagnosticErrorCode(error))
    diagnostics('client.failed', { code: diagnosticErrorCode(error) })
  }
  const directoryFlow: HostObservable<boolean> = {
    getSnapshot: () => ctx.slots.entries(DIRECTORY_FLOW).length > 0,
    subscribe: (listener: () => void) => ctx.slots.subscribe(DIRECTORY_FLOW, listener),
  }
  ctx.effect(() => {
    let disposed = false
    void requestProjectlessSettings(rpc).then(settings => {
      if (disposed) return
      diagnosticsEnabled = settings.diagnosticsEnabled
    }).catch(onError)
    // A previous page may have lost an admission response. Never infer permission
    // to archive its Sessions merely from an empty-looking workspace.
    return () => { disposed = true }
  }, `${PACKAGE_ID}: diagnostics settings`)
  const drafts = installProjectlessDrafts(ctx, host, diagnostics, onError, adapter)
  ctx.on('projectless/is-session', drafts.isProjectlessSession)
  ctx.on('projectless/label', () => ctx.locale.bind(PROJECTLESS_LOCALE_NS)('picker.projectless'))
  let clear: (() => void) | undefined
  ctx.on('projectless/open-draft', async () => { clear?.() })
  ctx.on('projectless/restore-draft', () => drafts.restore().then(() => {}))
  const actions = (): PickerActions => ({
    createWorkspace: input => ctx.workspaces.create(input),
    transfer: drafts.transfer,
    bindClear(handler) {
      clear = handler
      return () => { if (clear === handler) clear = undefined }
    },
    hooks: { directoryFlow },
  })

  ctx.slots.inject('conversation.hero.workspace', () => ctx.slots.register(
    {
      name: 'conversation.hero.workspace',
      priority: -1,
      children: {
        [DIRECTORY_FLOW]: { kind: 'single', scope: 'root' },
      },
      inject: actions,
      locale: PROJECTLESS_LOCALE_NS,
    },
    ProjectlessWorkspacePicker,
  ))
  ctx.slots.inject(DIRECTORY_FLOW, () => mirrorDirectoryFlow(ctx.slots))
}
