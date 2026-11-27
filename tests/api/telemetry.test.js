import test from 'node:test'
import assert from 'node:assert/strict'
import { useApiServer } from '../support/api-server.js'

const request = useApiServer()

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('telemetry records events, strips sensitive keys, summarizes, exports CSV, and clears', async () => {
  const empty = await request('/api/telemetry/summary')
  assert.equal(empty.response.status, 200)
  assert.equal(empty.body.totalEvents, 0)

  const invalid = await postJson('/api/telemetry/event', { page: '', action: 'view_enter' })
  assert.equal(invalid.response.status, 400)

  const oversized = await postJson('/api/telemetry/event', {
    page: 'coding',
    action: 'code_run',
    meta: { blob: 'x'.repeat(3000) },
  })
  assert.equal(oversized.response.status, 400)

  const events = [
    { workspaceId: 'ws-1', page: 'modeling', action: 'thought_node_add', target: 'approach', meta: { apiKey: 'secret-123', ok: true } },
    { workspaceId: 'ws-1', page: 'modeling', action: 'tutor_ask', target: 'approach' },
    { workspaceId: 'ws-1', page: 'coding', action: 'code_run', target: 'with_plot' },
    { workspaceId: 'ws-2', page: 'coding', action: 'code_error', target: 'runtime_exception' },
  ]
  for (const event of events) {
    const res = await postJson('/api/telemetry/event', event)
    assert.equal(res.response.status, 201)
    assert.equal(res.body.ok, true)
  }

  const summary = await request('/api/telemetry/summary')
  assert.equal(summary.response.status, 200)
  assert.equal(summary.body.totalEvents, 4)
  assert.deepEqual(summary.body.byPage, { modeling: 2, coding: 2 })
  assert.deepEqual(summary.body.thoughtNodesByKind, { approach: 1 })
  assert.deepEqual(summary.body.codeRuns, { total: 2, errors: 1 })

  const scoped = await request('/api/telemetry/summary?workspaceId=ws-1')
  assert.equal(scoped.body.totalEvents, 3)

  const csv = await request('/api/telemetry/export')
  assert.equal(csv.response.status, 200)
  assert.match(csv.body, /^时间,工作区,页面,动作,对象,详情/)
  assert.match(csv.body, /thought_node_add,approach/)
  assert.doesNotMatch(csv.body, /secret-123/)

  const cleared = await request('/api/telemetry', { method: 'DELETE' })
  assert.equal(cleared.response.status, 200)
  const afterClear = await request('/api/telemetry/summary')
  assert.equal(afterClear.body.totalEvents, 0)
})
