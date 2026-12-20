import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ClientConnectionRpc } from '@deepseek-ai/dsh-client-connection/client'

import { PROJECTLESS_RPC_CHANNEL, projectlessEndpoint } from '../shared/rpc.ts'

export interface ProjectlessSessionHost {
  lookup(id: SessionId): Promise<{ sessionId: SessionId, cwd?: string, blank: boolean, running?: boolean } | undefined>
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

export function isCurrentSession(sessions: SessionListSlice, sessionId: SessionId): boolean {
  return (sessions.byId[sessionId]?.retainedBy?.[MAIN_VIEW_SOURCE] ?? 0) > 0
}

export interface ProjectlessSessionReceipt {
  sessionId: SessionId
  path: string
}

/** Menu entry id for the projectless action; also its selected-state key. */
export const PROJECTLESS_ENTRY_ID = '::dsh-codexlike-projectless'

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
