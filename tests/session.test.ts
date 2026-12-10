import assert from 'node:assert/strict'
import test from 'node:test'
import type { WorkspaceId } from '@deepseek-ai/dsh-api-workspace-controller/client'
import { PROJECTLESS_ENTRY_ID, resolvePickerSelection } from '../src/client/session.ts'

test('resolvePickerSelection moves the check onto Session without workspace', () => {
  const project = { workspaceId: 'ws-default' as WorkspaceId }
  const scratch = { workspaceId: 'ws-scratch' as WorkspaceId }
  const result = resolvePickerSelection(
    [project, scratch],
    scratch.workspaceId,
    row => row.workspaceId === scratch.workspaceId,
  )
  assert.deepEqual(result.projects, [project])
  assert.equal(result.selectedId, PROJECTLESS_ENTRY_ID)
  assert.equal(result.projectlessActive, true)
})

test('resolvePickerSelection keeps a real project selected and hides known temporary rows', () => {
  const project = { workspaceId: 'ws-default' as WorkspaceId }
  const leftover = { workspaceId: 'ws-scratch' as WorkspaceId }
  const result = resolvePickerSelection(
    [project, leftover],
    project.workspaceId,
    row => row.workspaceId === leftover.workspaceId,
  )
  assert.deepEqual(result.projects, [project])
  assert.equal(result.selectedId, project.workspaceId)
  assert.equal(result.projectlessActive, false)
})
