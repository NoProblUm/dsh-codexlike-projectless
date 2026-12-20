import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const target = JSON.parse(readFileSync(new URL('../src/shared/target.json', import.meta.url)))
const [archive, version, report, installed] = process.argv.slice(2)
if (!archive || !version || !report) throw new Error('Usage: node scripts/verify-runtime-package.mjs <tgz> <expected-version> <report.json> [installed-package]')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
// Python emits ASCII JSON, avoiding the Windows tar CLI's locale-dependent names.
const entries = JSON.parse(execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', 'import tarfile,json,base64,sys\nwith tarfile.open(sys.argv[1]) as t:\n m=t.getmembers()\n assert all(x.isfile() for x in m)\n assert len(m)==len(set(x.name for x in m))\n print(json.dumps({x.name:base64.b64encode(t.extractfile(x).read()).decode("ascii") for x in m}))', archive], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }))
const names = Object.keys(entries)
const read = name => Buffer.from(entries['package/' + name], 'base64')
const required = ['LICENSE','NOTICE','SECURITY.md','THIRD_PARTY_NOTICES.md','licenses/git-graph-Apache-2.0.txt','package.json','cordis.patch.yml','README.md','README.zh-CN.md','CHANGELOG.md','lib/index.js','lib/client.js','lib/index.js.map','lib/client.js.map','lib/index.d.ts',`docs/${version}-验收报告.md`]
assert.deepEqual(names.slice().sort(), required.map(name => 'package/' + name).sort(), 'Unexpected or missing package files')
const manifest = JSON.parse(read('package.json'))
assert.equal(manifest.version, version)
assert.equal(manifest.name, 'dsh-codexlike-projectless')
assert.equal(version, target.plugin)
assert.equal(manifest.engines.dsh, target.version)
for (const [key, range] of Object.entries(manifest.peerDependencies)) {
  if (key.startsWith('@deepseek-ai/dsh-')) assert.equal(range, target.version)
}
for (const file of ['lib/client.js', 'lib/index.js']) assert.ok(read(file).includes(target.build))
assert.equal(manifest.main, 'lib/index.js')
assert.equal(manifest.types, 'lib/index.d.ts')
assert.equal(manifest.exports['.'].default, './lib/index.js')
assert.equal(manifest.exports['.'].types, './lib/index.d.ts')
assert.equal(manifest.exports['./client'], './lib/client.js')
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(manifest.license, 'MIT')
assert.match(read('LICENSE').toString(), /MIT License/)
assert.match(read('NOTICE').toString(), /jarvisluk\/dsh-projectless-session/)
assert.match(read('licenses/git-graph-Apache-2.0.txt').toString(), /Apache License/)
assert.match(read('THIRD_PARTY_NOTICES.md').toString(), /Apache-2.0/)
const files = required.map(path => {
  const bytes = read(path)
  const result = { path, bytes: bytes.length, sha256: hash(bytes) }
  if (installed) {
    assert.ok(bytes.equals(readFileSync(join(installed, path))), 'Installed bytes differ: ' + path)
    result.installedMatches = true
  }
  return result
})
const result = { passed: true, version, archive, bytes: readFileSync(archive).length, sha256: hash(readFileSync(archive)), files, installed: installed ?? null }
writeFileSync(report, JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify({ passed: true, version, sha256: result.sha256, files: files.length, installed: !!installed }))
