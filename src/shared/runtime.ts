import target from './target.json' with { type: 'json' }

export const TARGET_DSH_VERSION = target.version
export const TARGET_BUILD = target.build
export const RUNTIME_PACKAGE_VERSION = target.plugin
export const ADAPTER_ID = `desktop-${target.version}-${target.build.slice(0, 8)}-runtime-3`
export const TARGET_MODULES: Record<string, string> = target.modules
export type RuntimeState = 'checking' | 'restart-required' | 'ready' | 'unsupported' | 'conflict' | 'failed'
export interface RuntimeStatus {
  state: RuntimeState
  reason: string
  adapter: string
  version: string
  build: string
  missingCapabilities: string[]
}

export function matchesHostRuntime(host: RuntimeStatus): boolean {
  return host.state === 'ready' && host.adapter === ADAPTER_ID && host.version === RUNTIME_PACKAGE_VERSION && host.build === TARGET_BUILD && host.missingCapabilities.length === 0
}
export const RUNTIME_WRAPPER = Symbol.for('dsh-codexlike-projectless.runtime-wrapper')
let wrapperGeneration = 0

/** Cordis proxies manufacture method faces; ownership belongs to the original. */
export function originalInstance<T>(value: T): T {
  return (value as T & { [key: symbol]: T })?.[Symbol.for('cordis.original')] ?? value
}

/** Restore the original property shape only while this installation still owns it. */
export function wrapRuntimeMethod(target: any, key: string, replacement: (original: (...args: any[]) => any, receiver: any, args: any[]) => any): () => void {
  target = originalInstance(target)
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  const original = target[key]
  if (typeof original !== 'function') throw new Error(`Missing runtime method: ${key}`)
  const installed = function (this: any, ...args: any[]) { return replacement(original, this, args) }
  Object.defineProperty(installed, RUNTIME_WRAPPER, { value: { target, key, original, installed, generation: ++wrapperGeneration } })
  target[key] = installed
  if (target[key] !== installed) throw new Error(`Runtime method is not writable: ${key}`)
  return () => {
    if (target[key] !== installed) return
    if (descriptor) Object.defineProperty(target, key, descriptor)
    else delete target[key]
  }
}
