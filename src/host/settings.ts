import { mkdir, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join } from 'node:path'
import { randomUUID } from 'node:crypto'

/** Host-owned override; configuration remains the initial fallback. */
export function createRootSettings(initialRoot: string, file: string) {
  let root = initialRoot
  let ready: Promise<void> | undefined
  const load = () => ready ??= readFile(file, 'utf8').then(text => {
    const saved = JSON.parse(text) as { root?: unknown }
    if (typeof saved.root !== 'string' || !isAbsolute(saved.root)) throw new Error('Invalid saved projectless root')
    root = saved.root
  }).catch(error => { if (error.code !== 'ENOENT') throw error })
  let saving = Promise.resolve()
  return {
    async get() { await load(); return root },
    save(candidate: string): Promise<string> {
      const operation = saving.then(async () => {
        await load()
        if (!isAbsolute(candidate)) throw new Error('projectless session root must be an absolute path')
        await mkdir(candidate, { recursive: true })
        const canonical = await realpath(candidate)
        const probe = join(canonical, `.projectless-write-${randomUUID()}`)
        await writeFile(probe, '', { flag: 'wx' })
        await unlink(probe)
        await mkdir(dirname(file), { recursive: true })
        const temporary = `${file}.${randomUUID()}.tmp`
        await writeFile(temporary, JSON.stringify({ root: canonical }) + '\n', { flag: 'wx', mode: 0o600 })
        try {
          await rename(temporary, file)
        } finally { await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error }) }
        root = canonical
        return root
      })
      saving = operation.then(() => {}, () => {})
      return operation
    },
  }
}
