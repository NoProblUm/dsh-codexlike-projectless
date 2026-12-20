/** Exact /api Fetch routes run behind rc.4 Connection's owner-only check. */
export const PROJECTLESS_RPC_CHANNEL = '/api'
export const PROJECTLESS_RPC_PREFIX = 'dsh-codexlike-projectless'
export const PROJECTLESS_ENDPOINTS = ['create-directory', 'get-root', 'remove-directory', 'commit-directory', 'log-event', 'prepare-title', 'bind-title', 'check-session', 'save-root', 'runtime-status'] as const
export type ProjectlessEndpoint = typeof PROJECTLESS_ENDPOINTS[number]

/** Channel-relative endpoint passed to `ClientConnectionRpc.call`. */
export function projectlessEndpoint(endpoint: ProjectlessEndpoint): string {
  return `${PROJECTLESS_RPC_PREFIX}/${endpoint}`
}
