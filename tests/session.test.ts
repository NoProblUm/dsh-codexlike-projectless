import assert from 'node:assert/strict'
import test from 'node:test'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { isCurrentSession } from '../src/client/session.ts'

for (const mainView of [0, 1]) {
  test('only a main view reference selects a session, mainView=' + mainView, () => {
    const id = 'draft' as SessionId
    const byId = { [id]: { blank: true, retainedBy: { mainView, controllerOperation: 1 } } }
    assert.equal(isCurrentSession({ byId }, id), Boolean(mainView))
  })
}
