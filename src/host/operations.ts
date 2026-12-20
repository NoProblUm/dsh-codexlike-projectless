import { lstat, mkdir, realpath, rmdir } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { localDateName, topicDirectoryName } from './directories.ts'

type Identity = { path: string, device: bigint, inode: bigint, created: bigint }
type Root = { path: string, anchor: Identity }
type Removal = 'removed' | 'absent' | 'retained'
type Operation = {
  root: Root
  title: string
  sessionId: string
  date: string
  expires: number
  queue: Promise<void>
  directory?: { root: Identity, date: Identity, task: Identity }
  bound?: boolean
  settled?: { kind: 'committed' } | { kind: 'rolled-back', result: Removal }
}

export class InvalidOperationError extends Error {}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}

function samePath(left: string, right: string): boolean {
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

async function identify(path: string): Promise<Identity> {
  const entry = await lstat(path, { bigint: true })
  if (!entry.isDirectory() || !samePath(await realpath(path), path)) {
    throw new InvalidOperationError('任务目录或其父目录已被重定向')
  }
  return { path, device: entry.dev, inode: entry.ino, created: entry.birthtimeNs }
}

async function sameDirectory(expected: Identity): Promise<boolean> {
  try {
    const actual = await identify(expected.path)
    return actual.device === expected.device && actual.inode === expected.inode && actual.created === expected.created
  } catch (error) {
    if (isErrno(error, 'ENOENT') || error instanceof InvalidOperationError) return false
    throw error
  }
}

/** Resolve the existing prefix before doing any work, including title generation. */
export async function captureDirectoryRoot(path: string): Promise<Root> {
  if (!isAbsolute(path)) throw new InvalidOperationError('工作区根目录必须是绝对路径')
  path = resolve(path)
  try {
    const canonical = await realpath(path)
    return { path: canonical, anchor: await identify(canonical) }
  } catch (error) {
    const parent = dirname(path)
    if (!isErrno(error, 'ENOENT') || parent === path) throw error
    // A dangling link is an existing path, not a missing directory to create.
    const missing = await lstat(path).then(() => false, reason => {
      if (isErrno(reason, 'ENOENT')) return true
      throw reason
    })
    if (!missing) throw new InvalidOperationError('工作区根目录已被重定向')
    const ancestor = await captureDirectoryRoot(parent)
    return { path: join(ancestor.path, basename(path)), anchor: ancestor.anchor }
  }
}

async function ensureDirectory(path: string): Promise<Identity> {
  try { await mkdir(path, { mode: 0o700 }) } catch (error) {
    if (!isErrno(error, 'EEXIST')) throw error
  }
  return identify(path)
}

async function allocate(operation: Operation): Promise<NonNullable<Operation['directory']>> {
  const { root, date, title } = operation
  if (!await sameDirectory(root.anchor)) throw new InvalidOperationError('工作区根目录已更改')
  const parents: string[] = []
  for (let current = root.path; !samePath(current, root.anchor.path); current = dirname(current)) {
    parents.unshift(current)
  }
  let rootIdentity = root.anchor
  for (const parent of parents) {
    if (!await sameDirectory(rootIdentity)) throw new InvalidOperationError('工作区根目录已更改')
    rootIdentity = await ensureDirectory(parent)
  }
  const dateIdentity = await ensureDirectory(join(root.path, date))
  for (let number = 1; ; number++) {
    if (!await sameDirectory(rootIdentity) || !await sameDirectory(dateIdentity)) {
      throw new InvalidOperationError('任务目录的父目录已更改')
    }
    const candidate = join(dateIdentity.path, topicDirectoryName(title, 'Untitled', number === 1 ? '' : '_' + number))
    try { await mkdir(candidate, { mode: 0o700 }) } catch (error) {
      if (isErrno(error, 'EEXIST')) continue
      throw error
    }
    return { root: rootIdentity, date: dateIdentity, task: await identify(candidate) }
  }
}

async function rollback(operation: Operation, verify?: (id: string, path: string, allowMissing: boolean) => void): Promise<Removal> {
  const { directory } = operation
  if (!directory) return 'absent'
  if (!await currentDirectory(directory)) return 'retained'
  verify?.(operation.sessionId, directory.task.path, !operation.bound)
  try {
    await rmdir(directory.task.path)
    return 'removed'
  } catch (error) {
    if (isErrno(error, 'ENOENT')) return 'absent'
    if (isErrno(error, 'ENOTEMPTY') || isErrno(error, 'EEXIST')) return 'retained'
    throw error
  }
}

async function currentDirectory(directory: NonNullable<Operation['directory']>): Promise<boolean> {
  return await sameDirectory(directory.root) && await sameDirectory(directory.date) && await sameDirectory(directory.task)
}

/** Each token owns one operation. Expiry only discards memory, never user files. */
export function createDirectoryOperations() {
  const operations = new Map<string, Operation>()

  const use = <T>(token: string, action: (operation: Operation) => Promise<T>): Promise<T> => {
    const operation = operations.get(token)
    if (!operation || operation.expires <= Date.now()) {
      return Promise.reject(new InvalidOperationError('首发操作已过期或无效'))
    }
    const result = operation.queue.then(() => {
      if (operation.expires <= Date.now()) throw new InvalidOperationError('首发操作已过期或无效')
      return action(operation)
    })
    operation.queue = result.then(() => {}, () => {})
    return result
  }

  return {
    register(token: string, sessionId: string, title: string, root: Root, now = new Date()) {
      for (const [key, item] of operations) {
        if (item.expires <= now.getTime()) operations.delete(key)
      }
      if (operations.size >= 256 || operations.has(token)) throw new InvalidOperationError('待处理的首发操作过多')
      operations.set(token, { root, title, sessionId, date: localDateName(now),
        expires: now.getTime() + 300_000, queue: Promise.resolve() })
    },
    allocate(token: string) {
      return use(token, async operation => {
        if (operation.settled) throw new InvalidOperationError('该首发操作已结束')
        if (!operation.directory) operation.directory = await allocate(operation)
        if (!await currentDirectory(operation.directory)) throw new InvalidOperationError('任务目录已更改')
        operation.expires = Date.now() + 86_400_000
        return operation.directory.task.path
      })
    },
    bind(token: string, sessionId: string, bindTitle: (path: string) => void) {
      return use(token, async operation => {
        if (operation.settled || !operation.directory || operation.sessionId !== sessionId) {
          throw new InvalidOperationError('标题与当前首发操作不匹配')
        }
        if (!await currentDirectory(operation.directory)) throw new InvalidOperationError('任务目录已更改')
        bindTitle(operation.directory.task.path)
        operation.bound = true
      })
    },
    rollback(token: string, verify?: (id: string, path: string, allowMissing: boolean) => void) {
      return use(token, async operation => {
        if (operation.settled?.kind === 'committed') throw new InvalidOperationError('该会话已经接收首条消息')
        if (operation.settled) return operation.settled.result
        const result = await rollback(operation, verify)
        operation.settled = { kind: 'rolled-back', result }
        operation.expires = Date.now() + 60_000
        return result
      })
    },
    commit(token: string) {
      return use(token, async operation => {
        if (!operation.directory || operation.settled?.kind === 'rolled-back') {
          throw new InvalidOperationError('该首发操作没有已分配的目录')
        }
        operation.settled = { kind: 'committed' }
        operation.expires = Date.now() + 60_000
      })
    },
  }
}
