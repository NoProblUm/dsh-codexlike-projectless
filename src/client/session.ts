import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { ClientConnectionRpc } from '@deepseek-ai/dsh-client-connection/client'

import { PROJECTLESS_RPC_CHANNEL, projectlessEndpoint } from '../shared/rpc.ts'

/**
 * Public DSH faces required to turn a directory into an ungrouped Session:
 * Workspace registration from `ctx.workspaces`, blank-Session connection and
 * archival from `ctx.uiWorkspace`.
 */
export interface ProjectlessSessionHost {
  list?: { getSnapshot(): WorkspaceListSlice }
  create(input: { path: string }): Promise<WorkspaceView>
  connectWorkspace(workspaceId: WorkspaceId): Promise<SessionId>
  delete(workspaceId: WorkspaceId): Promise<void>
  archiveSession(sessionId: SessionId): Promise<void>
}

/** Reference source DSH's main Conversation view retains its Session under. */
export const MAIN_VIEW_SOURCE = 'mainView'

export interface SessionRowSlice {
  blank: boolean
  retainedBy?: Readonly<Partial<Record<string, number>>> | undefined
}

export interface SessionListSlice {
  byId: Partial<Record<SessionId, SessionRowSlice>>
}

export interface SessionNavigator {
  open(sessionId: SessionId): void
  list: {
    getSnapshot(): SessionListSlice
    subscribe(listener: () => void): () => void
  }
}

export interface WorkspaceListSlice {
  items: readonly Pick<WorkspaceView, 'workspaceId' | 'path' | 'sessionIds'>[]
  phase?: string
}

/** DSH 0.2 has no `current` field; the main view holds a `mainView` reference instead. */
export function isCurrentSession(sessions: SessionListSlice, sessionId: SessionId): boolean {
  return (sessions.byId[sessionId]?.retainedBy?.[MAIN_VIEW_SOURCE] ?? 0) > 0
}

export interface ProjectlessSessionReceipt {
  sessionId: SessionId
  workspaceId: WorkspaceId
  path: string
}

/** Menu entry id for the projectless action; also its selected-state key. */
export const PROJECTLESS_ENTRY_ID = '::dsh-codexlike-projectless'

/** Temporary Workspaces this page provisioned. */
export interface ProjectlessRegistry {
  remember(workspaceId: WorkspaceId): void
  has(workspaceId: WorkspaceId): boolean
}

export function createProjectlessRegistry(): ProjectlessRegistry {
  const ids = new Set<WorkspaceId>()
  return {
    remember(workspaceId) { ids.add(workspaceId) },
    has(workspaceId) { return ids.has(workspaceId) },
  }
}

export interface PickerSelection<T> {
  /** Rows a user may meaningfully pick as a project. */
  projects: readonly T[]
  /** Value handed to the Menu: the projectless entry wins when it is active. */
  selectedId: string | undefined
  projectlessActive: boolean
}

/**
 * Hide temporary scratch workspaces from the picker and move the selected
 * state onto the projectless entry, so the active projectless session reads as
 * "Session without workspace" instead of exposing its generated directory.
 */
export function resolvePickerSelection<T extends { workspaceId: WorkspaceId }>(
  items: readonly T[],
  selectedId: WorkspaceId | undefined,
  isProjectless: (row: T) => boolean,
): PickerSelection<T> {
  const projects: T[] = []
  let projectlessActive = false
  for (const row of items) {
    if (isProjectless(row)) {
      if (selectedId !== undefined && row.workspaceId === selectedId) projectlessActive = true
      continue
    }
    projects.push(row)
  }
  return {
    projects,
    selectedId: projectlessActive ? PROJECTLESS_ENTRY_ID : selectedId,
    projectlessActive,
  }
}

function rpcValue(result: { ok: boolean, value?: unknown, error?: { message: string } }, label: string): unknown {
  if (!result.ok) throw new Error(result.error?.message ?? `${label} failed`)
  return result.value
}

function expectPathObject(value: unknown, key: 'path' | 'root', label: string): string {
  if (typeof value !== 'object' || value === null || typeof (value as Record<string, unknown>)[key] !== 'string') {
    throw new Error(`${label} returned an invalid directory response`)
  }
  return (value as Record<typeof key, string>)[key]
}

export async function requestProjectlessRoot(rpc: ClientConnectionRpc): Promise<string> {
  return (await requestProjectlessSettings(rpc)).root
}

export async function requestProjectlessSettings(rpc: ClientConnectionRpc): Promise<{ root: string, diagnosticsEnabled: boolean }> {
  const value = rpcValue(await rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint('get-root'), {}), 'projectless session Host')
  return {
    root: expectPathObject(value, 'root', 'projectless session Host'),
    diagnosticsEnabled: typeof value === 'object' && value !== null && 'diagnosticsEnabled' in value && value.diagnosticsEnabled === true,
  }
}
