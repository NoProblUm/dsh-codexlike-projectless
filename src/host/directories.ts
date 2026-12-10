import { realpath } from 'node:fs/promises'
import { isAbsolute } from 'node:path'

/** Filesystem safety only; the caller obtains the title from DSH's title service. */
export function topicDirectoryName(title: string, untitled: string = 'Untitled', suffix: string = ''): string {
  const clean = (value: string): string => value.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '_').trim().replace(/[. ]+$/, '')
  let name = clean(title) || clean(untitled) || 'Untitled'
  if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name)) name = '_' + name
  // Reserve space for the suffix below common 255-byte component limits.
  let truncated = ''
  let bytes = 0
  const budget = 240 - Buffer.byteLength(suffix, 'utf8')
  for (const character of name) {
    const size = Buffer.byteLength(character, 'utf8')
    if (bytes + size > budget) break
    truncated += character
    bytes += size
  }
  return (truncated.replace(/[. ]+$/, '') || 'Untitled') + suffix
}

/** Use the Host's local calendar fields because it owns the target filesystem. */
export function localDateName(now: Date): string {
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Prefer the Host-resolved root so Workspace realpaths still match. */
export async function resolveProjectlessRoot(root: string): Promise<string> {
  if (!isAbsolute(root)) throw new Error('projectless session root must be an absolute path')
  try {
    return await realpath(root)
  } catch (reason) {
    if (typeof reason === 'object' && reason !== null && 'code' in reason && reason.code === 'ENOENT') return root
    throw reason
  }
}
