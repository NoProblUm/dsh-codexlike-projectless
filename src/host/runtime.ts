import type { Context } from '@deepseek-ai/cordis'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { NativeTitleBridge, PreparedTitle } from '../shared/native.ts'
import { ADAPTER_ID, RUNTIME_PACKAGE_VERSION, TARGET_BUILD, TARGET_DSH_VERSION, originalInstance, wrapRuntimeMethod, type RuntimeStatus } from '../shared/runtime.ts'

const installations = new WeakMap<object, { status: RuntimeStatus, title: NativeTitleBridge }>()

export function assertTargetManifest(manifest: { version?: string | undefined, dshBuildCommit?: string | undefined, dshBuildDirty?: boolean | undefined }) {
  if (manifest.version !== TARGET_DSH_VERSION || manifest.dshBuildCommit !== TARGET_BUILD || manifest.dshBuildDirty !== false) throw new Error('宿主构建不在支持范围内')
}

export function assertTargetModule(path: string, read: () => Buffer) {
  if (createHash('sha256').update(read()).digest('hex') !== TARGET_MODULES[path]) throw new Error('宿主模块不匹配或仍安装旧归档补丁：' + path)
}

export function activateHostRuntime(ctx: Context): { status: RuntimeStatus, title?: NativeTitleBridge } {
  const key = originalInstance((ctx as any).sessionTitle)
  const existing = key && installations.get(key)
  if (existing) return existing
  const status: RuntimeStatus = { state: 'checking', reason: '正在检查宿主兼容性', adapter: ADAPTER_ID, version: RUNTIME_PACKAGE_VERSION, build: TARGET_BUILD, missingCapabilities: [] }
  const disposers: (() => void)[] = []
  let active = true
  try {
    const archive = process.argv.map(arg => /^(.*?\.asar)(?:[/\\]|$)/i.exec(arg)?.[1]).find(Boolean)
    if (process.platform !== 'win32' || process.arch !== 'x64' || !archive) throw new Error(`仅支持已验证的 Windows x64 Desktop ${TARGET_DSH_VERSION} 构建`)
    const manifest = JSON.parse(readFileSync(join(archive, 'package.json'), 'utf8'))
    status.build = manifest.dshBuildCommit ?? 'unknown'
    assertTargetManifest(manifest)
    for (const path of Object.keys(TARGET_MODULES)) {
      assertTargetModule(path, () => readFileSync(join(archive, 'dsh/node_modules/@deepseek-ai', path)))
    }
    const service = originalInstance((ctx as any).sessionTitle) as any
    for (const key of ['onUserMessage', 'assertServiceActive', 'track', 'validateResult']) {
      if (typeof service[key] !== 'function') throw new Error('标题服务缺少必要能力：' + key)
    }
    const prepared = new Map<string, any>()
    const bound = new Map<string, any>()
    disposers.push(wrapRuntimeMethod(service, 'onUserMessage', (original, receiver, args) => {
      const [session, event] = args
      const item = bound.get(session.id)
      if (!item || event.data.source.kind !== 'user') return original.apply(receiver, args)
      bound.delete(session.id)
      if (item.expires < Date.now()) return original.apply(receiver, args)
      return Promise.resolve().then(() => {
        if (!active || !receiver.serviceActive() || receiver.ctx.sessions.get(session.id) !== session) return
        for (const [type, data] of item.events) session.append(type, { ...data, messageSeqs: [event.seq] })
        session.append('session/title', { title: item.title, messageSeqs: [event.seq], source: item.source })
      })
    }))
    const title: NativeTitleBridge = {
      async prepareProjectlessTitle(text, route, sessionId, signal): Promise<PreparedTitle> {
        if (!active) throw new Error('Runtime adapter disposed')
        service.assertServiceActive()
        const events: [string, unknown][] = []
        const messages = [{ seq: 0, text }]
        let result: any
        let source: any = { kind: 'fallback' }
        const registration = service.registration
        if (registration && !registration.closing) {
          try {
            const generated = await service.track(registration.provider.generate({ session: { id: sessionId, append: (type: string, data: unknown) => events.push([type, data]) }, messages, route, signal: AbortSignal.any([signal, service.lifetime.signal]) }), registration)
            result = service.validateResult(generated, messages)
            source = { kind: 'provider', provider: registration.provider.id, ...result.model ? { model: result.model } : {} }
          } catch (error) {
            signal.throwIfAborted()
            service.lifetime.signal.throwIfAborted()
            events.length = 0
            service.ctx.logger.warn('projectless title provider failed; using native fallback')
          }
        }
        signal.throwIfAborted()
        if (!active) throw new Error('Runtime adapter disposed')
        const { fallbackSessionTitle } = await import('@deepseek-ai/dsh-session-title')
        const textTitle = result?.title ?? (fallbackSessionTitle(text, service.config.fallbackMaxWords, service.config.fallbackMaxBytes) || 'Untitled')
        const token = crypto.randomUUID()
        for (const [key, item] of prepared) if (item.expires < Date.now()) prepared.delete(key)
        if (prepared.size >= 64) throw new Error('Too many pending projectless titles')
        prepared.set(token, { sessionId, title: textTitle, source, events, expires: Date.now() + 300000 })
        return { token, title: textTitle, sessionId: sessionId as PreparedTitle['sessionId'], source: source.kind }
      },
      bindProjectlessTitle(sessionId, token) {
        if (active && bound.get(sessionId)?.token === token) return
        const item = prepared.get(token)
        if (!active || !item || item.sessionId !== sessionId || item.expires < Date.now()) throw new Error('Prepared title expired or belongs to another Session')
        if (!service.ctx.sessions.get(sessionId)) throw new Error('Final Session does not exist')
        prepared.delete(token)
        for (const [id, entry] of bound) if (entry.expires < Date.now()) bound.delete(id)
        if (bound.size >= 64) throw new Error('Too many pending projectless titles')
        bound.set(sessionId, { ...item, token })
      },
    }
    ctx.effect(() => () => { active = false; prepared.clear(); bound.clear(); for (const dispose of disposers.reverse()) dispose(); installations.delete(key) })
    status.state = 'ready'
    status.reason = '宿主运行时适配已就绪'
    const runtime = { status, title }
    installations.set(key, runtime)
    return runtime
  } catch (error) {
    active = false
    for (const dispose of disposers.reverse()) dispose()
    status.state = 'unsupported'
    status.reason = error instanceof Error ? error.message : String(error)
    status.missingCapabilities = [status.reason]
    return { status }
  }
}

// Both verified Windows x64 0.2.2-rc.5 archives carry this build and module set.
const TARGET_MODULES: Record<string, string> = {
  'dsh-client-file-upload/lib/client.js': '57e8b8c03c98f1a59b03a0a7b9c8fd0b70d48724961dd68a4aef49c4bf860b96',
  'dsh-api-gateway/lib/client.browser.js': '3b505de5bca1cd96de580895ce752384e572eb4ffefbe1684f0c65b1c6ade7c8',
  'dsh-api-session-controller/lib/client.js': 'e9af25a01168a8405730c107471cbd6befccfab3294e793b10e1467c57255852',
  'dsh-api-workspace-controller/lib/client.js': '70b58daaf44c3c3e7cd0bf9674a1c8a68d612e53338f59eaa891c7bac588021b',
  'dsh-client-connection/lib/index.js': '0ebcca7583e082716f79b0b55bc1749d48269cc8db2989b043b321b57abd3684',
  'dsh-api-gateway/lib/index.js': '91abae7edfaa2bf3154680829e77b1f341aa01ba9094795aa70b96ff3e15f52b',
  'dsh-client-ui-conversation/lib/client.js': '2c3c39fddb37df9ee1168c279259aebb7cf484651a7e978ce9baaaf24d142a60',
  'dsh-client-ui-workspace/lib/client.js': '9695de66609c6fbe0857da1d1b4b7456a543b962bf1c19ab210ec5ef688cf9c7',
  'dsh-session-title/lib/index.js': '30fce2347da124b1d37e5fe4d1c423cd9ace06daf31f2329ca91e1a6201b0b73',
}
