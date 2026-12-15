import type { Context } from '@deepseek-ai/cordis'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { NativeTitleBridge, PreparedTitle } from '../shared/native.ts'
import { ADAPTER_ID, RUNTIME_PACKAGE_VERSION, TARGET_BUILD, originalInstance, wrapRuntimeMethod, type RuntimeStatus } from '../shared/runtime.ts'

const installations = new WeakMap<object, { status: RuntimeStatus, title: NativeTitleBridge }>()

export function assertTargetManifest(manifest: { version?: string | undefined, dshBuildCommit?: string | undefined, dshBuildDirty?: boolean | undefined }) {
  if (manifest.version !== '0.3.0-rc.2' || manifest.dshBuildCommit !== void 0 && manifest.dshBuildCommit !== TARGET_BUILD || manifest.dshBuildDirty === true) throw new Error('宿主构建不在支持范围内')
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
    let archive = process.argv.map(arg => /^(.*?\.asar)(?:[/\\]|$)/i.exec(arg)?.[1]).find(Boolean)
    if (archive === undefined) {
      // 桌面端被解包（resources/app 目录）后 argv 里不再有 .asar，回退到 resources/app
      const candidate = join(process.resourcesPath ?? '', 'app')
      try {
        readFileSync(join(candidate, 'package.json'))
        archive = candidate
      } catch {}
    }
    if (process.platform !== 'win32' || !archive) throw new Error('仅支持已验证的 Windows Desktop 0.3.0-rc.2 构建')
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
      if (!item) return original.apply(receiver, args)
      bound.delete(session.id)
      Promise.resolve().then(() => {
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
            result = await service.track(registration.provider.generate({ session: { id: sessionId, append: (type: string, data: unknown) => events.push([type, data]) }, messages, route, signal: AbortSignal.any([signal, service.lifetime.signal]) }), registration)
            result = service.validateResult(result, messages)
            source = { kind: 'provider', provider: registration.provider.id, ...result.model ? { model: result.model } : {} }
          } catch (error) {
            signal.throwIfAborted()
            service.lifetime.signal.throwIfAborted()
            service.ctx.logger.warn('projectless title provider failed; using native fallback: ' + String(error))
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
        const item = prepared.get(token)
        if (!active || !item || item.sessionId !== sessionId || item.expires < Date.now()) throw new Error('Prepared title expired or belongs to another Session')
        if (!service.ctx.sessions.get(sessionId)) throw new Error('Final Session does not exist')
        prepared.delete(token)
        bound.set(sessionId, item)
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

// Byte fingerprints of the original modules in the verified 0.3.0-rc.2 archive.
// Regenerated from the shipped app.asar (dshBuildCommit 7196f87a0274d73be3e5317f856286ca0487a298).
const TARGET_MODULES: Record<string, string> = {
"dsh-client-file-upload/lib/client.js": "f11ff8420f16e9f0b8ed3749332dccb03fd9c06deb5efb5b3f6abef8352b3638",
  "dsh-api-gateway/lib/client.browser.js": "f4ff736cb9eba31499c95eecdaadb87969b46a5edcff310d9009aa32ef032441",
  "dsh-api-session-controller/lib/client.js": "342d90e4843ff89d91e6fba1d7ad9749f102bb375480667a6197025466230054",
  "dsh-api-gateway/lib/index.js": "9040b94bf15da33ff8a0756e7cd408b269c149657d5ca3a1b1692892a22bf1b0",
  "dsh-client-ui-conversation/lib/client.js": "d1d427a7d8012fca7f5f6757a1ecaa0d3547576217cbbf8903b2f7010591481b",
  "dsh-client-ui-workspace/lib/client.js": "b8a77e44b833d2d5893201fdef8ffb3b210eb227032f72b946c3fd86eb466227",
  "dsh-session-title/lib/index.js": "ce9aa7dbadd91cae0fc8c348d228951f2cf8b768ef724e973db03f8b2f3c8446"
}
