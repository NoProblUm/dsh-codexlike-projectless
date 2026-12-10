import assert from 'node:assert/strict'
import test from 'node:test'
import { topicDirectoryName } from '../src/host/directories.ts'

test('sanitizes topic filenames without introducing another title algorithm', () => {
  assert.equal(topicDirectoryName('SQLite建表'), 'SQLite建表')
  assert.equal(topicDirectoryName('../CON: /建表?. '), '.._CON_ _建表_')
  assert.equal(topicDirectoryName('CON.txt'), '_CON.txt')
  assert.equal(topicDirectoryName('LPT¹'), '_LPT¹')
  assert.equal(topicDirectoryName('... ', '未命名'), '未命名')
  assert.equal(topicDirectoryName('\0\r\n'), '___')
  const long = topicDirectoryName('中'.repeat(150), '未命名', '_12')
  assert.ok(Buffer.byteLength(long) <= 240)
  assert.equal(long.endsWith('_12'), true)
  assert.equal(long.includes('\ufffd'), false)
})
