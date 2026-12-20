import { request } from 'node:http'
import { randomUUID } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// A scoped, non-owner Peer for an independent loopback HTTP client.
export function installRestrictedProbe(ctx, root) {
  ctx.inject(['connection', 'connection.authentication', 'webServer'], scope => {
    const file = join(root, 'peer-result.json')
    const credential = randomUUID()
    const restricted = scope.connection.createPeer({ principal: { kind: 'restricted' } })
    let matches = 0
    scope.connection.authentication.register({ authenticate(request) {
      const value = request.headers.get?.('x-test-peer') ?? request.headers['x-test-peer']
      if (value === credential) { matches++; return restricted }
    } })
    const timer = setInterval(async () => {
      if (!existsSync(join(root, 'probe-peer'))) return
      clearInterval(timer)
      const statuses = {}
      const origin = 'http://127.0.0.1:' + scope.webServer.port
      try {
        for (const endpoint of ['runtime-status', 'get-root', 'save-root', 'prepare-title', 'create-directory', 'bind-title', 'check-session', 'remove-directory', 'commit-directory', 'log-event']) {
          const method = 'dsh-codexlike-projectless/' + endpoint
          const body = JSON.stringify({ type: 'client-request', method, rpcId: randomUUID(), payload: { root: join(root, 'forbidden') } })
          const send = headers => new Promise((resolve,reject) => {
            const req = request(origin + '/api/' + method, { method: 'POST', agent: false,
              headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), ...headers } }, res => {
              res.resume()
              resolve(res.statusCode)
            })
            req.on('error', reject)
            req.setTimeout(3000, () => req.destroy(new Error('timeout')))
            req.end(body)
          })
          if (endpoint === 'runtime-status') statuses.anonymous = await send({})
          statuses[endpoint] = await send({ 'x-test-peer': credential })
        }
      } catch (error) { statuses.failure = error.cause?.code ?? error.code ?? error.name }
      writeFileSync(file, JSON.stringify({ principal: restricted.principal.kind, matches, statuses, created: existsSync(join(root, 'forbidden')) }))
    }, 250)
    scope.effect(() => () => clearInterval(timer))
  })
}
