import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import { resolveProjectlessRoot } from './host/directories.ts'
import { captureDirectoryRoot, createDirectoryOperations, InvalidOperationError } from './host/operations.ts'
import {
  PROJECTLESS_ENDPOINTS,
  PROJECTLESS_RPC_CHANNEL,
  projectlessEndpoint,
  type ProjectlessEndpoint,
} from './shared/rpc.ts'
import { createDiagnosticLogger } from './host/diagnostics.ts'
import { diagnosticErrorCode, diagnosticPayload, noDiagnostics, type DiagnosticSink } from './shared/diagnostics.ts'
import type { NativeTitleBridge } from './shared/native.ts'
import { createRootSettings } from './host/settings.ts'
import { activateHostRuntime } from './host/runtime.ts'
import type { RuntimeStatus } from './shared/runtime.ts'

/** Host half: provides authenticated DSH endpoints for filesystem provisioning. */
export const name = 'dsh-codexlike-projectless'
export const inject = ['connection', 'sessionTitle', 'sessions', 'sessionQuery']

export interface Config {
  /** Absolute parent for date folders; defaults to ~/Documents/DSH. */
  root?: string
  /** Opt-in JSONL diagnostics at ROOT/.dsh-codexlike-projectless.log. */
  debug?: boolean
}

export interface ProjectlessRuntime {
  operations: ReturnType<typeof createDirectoryOperations>
  diagnostics: DiagnosticSink
  diagnosticsEnabled: boolean
  nativeTitle?: NativeTitleBridge
  settings?: ReturnType<typeof createRootSettings>
  verifyBlank?: (id: string, path: string, allowMissing?: boolean) => void
  preparingTitles: number
  status?: RuntimeStatus
}

export function createProjectlessRuntime(diagnostics: DiagnosticSink = noDiagnostics, enabled: boolean = false): ProjectlessRuntime {
  return { operations: createDirectoryOperations(), preparingTitles: 0, diagnostics, diagnosticsEnabled: enabled }
}

type RpcResult =
  | { ok: true, value: unknown }
  | { ok: false, error: { code: string, message: string, details: Record<string, unknown> } }

function pathPayload(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null) return undefined
  const path = (payload as { path?: unknown }).path
  return typeof path === 'string' ? path : undefined
}

function badRequest(message: string): RpcResult {
  return {
    ok: false,
    error: {
      code: 'bad-request',
      message,
      details: { issues: [] },
    },
  }
}

function internalError(message: string, code = 'internal'): RpcResult {
  return {
    ok: false,
    error: {
      code,
      message,
      details: {},
    },
  }
}

/** Run one decoded endpoint against the configured root. */
export async function dispatchProjectlessEndpoint(
  root: string,
  endpoint: ProjectlessEndpoint,
  payload: unknown,
  runtime: ProjectlessRuntime = createProjectlessRuntime(),
  signal: AbortSignal = AbortSignal.timeout(60000),
): Promise<RpcResult> {
  try {
    if (endpoint === 'runtime-status') return { ok: true, value: runtime.status ?? { state: 'unsupported', reason: '运行时适配未安装' } }
    if (endpoint === 'get-root') {
      const configured = await runtime.settings?.get() ?? root
      return { ok: true, value: { root: await resolveProjectlessRoot(configured), diagnosticsEnabled: runtime.diagnosticsEnabled, nativeReady: runtime.status?.state === 'ready' } }
    }
    if (runtime.status?.state !== 'ready' || runtime.nativeTitle === undefined) {
      return internalError('无项目运行时适配尚未就绪', 'projectless/not-ready')
    }
    signal.throwIfAborted()
    const input = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {}
    if (endpoint === 'save-root') {
      const candidate = pathPayload(payload)
      if (candidate === undefined || candidate.length > 32768) return badRequest('save-root requires a valid path')
      if (runtime.settings === undefined) return internalError('Root settings are unavailable')
      return { ok: true, value: { root: await runtime.settings.save(candidate) } }
    }
    if (endpoint === 'prepare-title') {
      if (!isOperationId(input.sessionId)) return badRequest('Invalid final Session identity')
      if (typeof input.text !== 'string' || input.text.length > 1000000) return badRequest('Invalid title input')
      const route = input.route as { provider?: unknown, model?: unknown } | null | undefined
      if (!route || typeof route.provider !== 'string' || !route.provider || route.provider.length > 256
        || typeof route.model !== 'string' || !route.model || route.model.length > 256) return badRequest('A selected native model is required')
      if (runtime.preparingTitles >= 8) return internalError('待生成的主题过多', 'projectless/busy')
      runtime.preparingTitles++
      try {
        const started = new Date()
        const captured = await captureDirectoryRoot(await runtime.settings?.get() ?? root)
        const title = await runtime.nativeTitle.prepareProjectlessTitle(input.text, {
          provider: route.provider, model: route.model,
        }, input.sessionId, signal, input.attachmentsOnly === true)
        signal.throwIfAborted()
        runtime.operations.register(title.token, input.sessionId, title.title, captured, started)
        return { ok: true, value: title }
      } finally {
        runtime.preparingTitles--
      }
    }
    if (endpoint === 'log-event') {
      const record = diagnosticPayload(payload)
      if (record === undefined) return badRequest('log-event requires a supported event and metadata fields')
      const { sessionId, code } = record.fields
      runtime.diagnostics(record.event, {
        ...isOperationId(sessionId) ? { sessionId } : {},
        ...typeof code === 'string' && /^[\w/-]{1,80}$/.test(code) ? { code } : {},
      })
      return { ok: true, value: { accepted: runtime.diagnosticsEnabled } }
    }
    const { token } = input
    if (!isOperationId(token)) return badRequest('Invalid first-send token')
    if (endpoint === 'create-directory') {
      const path = await runtime.operations.allocate(token)
      runtime.diagnostics('directory.created')
      return { ok: true, value: { path } }
    }
    if (endpoint === 'bind-title' || endpoint === 'check-session') {
      const { sessionId } = input
      if (!isOperationId(sessionId)) return badRequest('Invalid final Session identity')
      const bridge = runtime.nativeTitle
      await runtime.operations.bind(token, sessionId, path => {
        runtime.verifyBlank?.(sessionId, path)
        if (endpoint === 'bind-title') bridge.bindProjectlessTitle(sessionId, token)
      })
      return { ok: true, value: { bound: true } }
    }
    if (endpoint === 'commit-directory') {
      await runtime.operations.commit(token)
      return { ok: true, value: { committed: true } }
    }
    const result = await runtime.operations.rollback(token, runtime.verifyBlank)
    runtime.diagnostics(result === 'retained' ? 'directory.retained' : 'directory.removed')
    return { ok: true, value: { result } }
  } catch (reason) {
    if (reason instanceof InvalidOperationError) return internalError(reason.message, 'projectless/invalid-operation')
    if (signal.aborted) return internalError('首发操作已经取消', 'projectless/aborted')
    runtime.diagnostics('rpc.failed', { endpoint, code: diagnosticErrorCode(reason) })
    return internalError(endpoint === 'save-root' ? '无法验证或保存工作区根目录' : '无法完成无项目会话操作')
  }
}

function isOperationId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(value)
}

class BodyTooLargeError extends Error {}

async function readLimitedJson(request: Request, limit: number, signal: AbortSignal): Promise<unknown> {
  const length = request.headers.get('content-length')
  if (length !== null && Number(length) > limit) throw new BodyTooLargeError()
  if (!request.body) throw new Error('Missing JSON body')
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  const cancel = () => { void reader.cancel().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) throw new BodyTooLargeError()
      chunks.push(value)
    }
    signal.throwIfAborted()
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size)))
  } finally {
    signal.removeEventListener('abort', cancel)
    reader.releaseLock()
  }
}

function envelope(rpcId: string, result: RpcResult): Response {
  return Response.json({ type: 'server-response', rpcId, result })
}

/**
 * Decode Connection's `client-request` envelope for one exact endpoint and
 * answer with its `server-response` envelope, so the browser half keeps using
 * `ctx.connection.rpc.call`.
 */
export function createProjectlessFetch(root: string, endpoint: ProjectlessEndpoint, runtime: ProjectlessRuntime = createProjectlessRuntime()) {
  const method = projectlessEndpoint(endpoint)
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return new Response('method not allowed', { status: 405 })
    if (request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
      return new Response('content type must be application/json', { status: 415 })
    }
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(60000)])
    let body: unknown
    try {
      body = await readLimitedJson(request, endpoint === 'prepare-title' ? 8 * 1024 * 1024 : 64 * 1024, signal)
    } catch (error) {
      if (error instanceof BodyTooLargeError) return new Response('request body too large', { status: 413 })
      return new Response('body is not JSON', { status: 400 })
    }
    const message = body as { type?: unknown, rpcId?: unknown, method?: unknown, payload?: unknown } | null
    if (typeof message !== 'object' || message === null || message.type !== 'client-request' || !isOperationId(message.rpcId)) {
      return new Response('invalid client-request envelope', { status: 400 })
    }
    if (message.method !== method) {
      return envelope(message.rpcId, badRequest('Method does not match endpoint'))
    }
    const fields = { rpcId: message.rpcId, endpoint }
    if (endpoint !== 'log-event') runtime.diagnostics('rpc.started', fields)
    const result = await dispatchProjectlessEndpoint(root, endpoint, message.payload, runtime, signal)
    if (endpoint !== 'log-event') {
      runtime.diagnostics(result.ok ? 'rpc.finished' : 'rpc.failed', {
        ...fields,
        ...result.ok ? {} : { code: result.error.code },
      })
    }
    return envelope(message.rpcId, result)
  }
}

/** Register the least-privilege endpoints used by the browser half. */
export function apply(ctx: Context, config: Config = {}): void {
  const root = config.root ?? join(homedir(), 'Documents', 'DSH')
  const logger = createDiagnosticLogger(join(root, '.dsh-codexlike-projectless.log'), config.debug === true, error => {
    console.warn(`${name}: diagnostic logging disabled (${diagnosticErrorCode(error)})`)
  })
  const runtime = createProjectlessRuntime(logger.emit, config.debug === true)
  runtime.settings = createRootSettings(root, join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'storages', 'dsh-codexlike-projectless-settings.json'))
  const adapter = activateHostRuntime(ctx)
  runtime.status = adapter.status
  if (adapter.title) {
    runtime.nativeTitle = adapter.title
    const host = ctx as unknown as {
      sessions: { get(id: string): { id: string, header: { cwd?: string } } | undefined }
      sessionQuery: { getListMetadata(session: object): { blank: boolean } }
    }
    runtime.verifyBlank = (id, path, allowMissing) => {
      const session = host.sessions.get(id)
      if (!session && allowMissing) return
      if (!session || session.id !== id || session.header.cwd !== path || !host.sessionQuery.getListMetadata(session).blank) {
        throw new InvalidOperationError('会话身份、目录或空白状态无法确认')
      }
    }
  }
  logger.emit('diagnostics.enabled')
  ctx.effect(() => () => logger.flush(), 'dsh-codexlike-projectless: flush diagnostics')
  for (const endpoint of PROJECTLESS_ENDPOINTS) {
    const path = `${PROJECTLESS_RPC_CHANNEL}/${projectlessEndpoint(endpoint)}`
    ctx.effect(() => ctx.connection.fetch.register({
      path,
      methods: ['POST'],
      requestBody: 'streaming',
      fetch: createProjectlessFetch(root, endpoint, runtime),
    }), `dsh-codexlike-projectless: ${path}`)
  }
}
