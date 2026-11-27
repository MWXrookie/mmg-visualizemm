import test from 'node:test'
import assert from 'node:assert/strict'
import { useApiServer } from '../support/api-server.js'

const request = useApiServer()
const defaultLimit = 2 * 1024 * 1024

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('health reports the server and SQLite schema status', async () => {
  const { response, body } = await request('/api/health')
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.name, 'mmg-visualizemm')
  assert.equal(new Date(body.time).toISOString(), body.time)
  assert.equal(body.dbOk, true)
  assert.equal(body.schemaVersion, 1)
})

test('relay routes reject non-HTTP and malformed base URLs', async () => {
  for (const path of ['/api/test-key', '/api/chat', '/api/chat/stream']) {
    for (const baseUrl of ['file:///tmp/model', 'ftp://example.test', 'not a URL', 'https://']) {
      const { response, body } = await postJson(path, {
        baseUrl,
        apiKey: 'local-test-only',
        model: 'test-model',
        messages: [{ role: 'user', content: 'test' }],
      })
      assert.equal(response.status, 400, `${path}: ${baseUrl}`)
      assert.deepEqual(body, {
        ok: false,
        code: 'BAD_CONFIG',
        message: 'Base URL 格式不正确，请填写以 http:// 或 https:// 开头的地址',
      })
    }
  }
})

test('test-key accepts exactly 2 MiB and returns JSON 413 above the limit', async () => {
  const overhead = Buffer.byteLength(JSON.stringify({ padding: '' }))
  const padding = 'x'.repeat(defaultLimit - overhead)
  const accepted = await postJson('/api/test-key', { padding })
  assert.equal(accepted.response.status, 400)
  assert.equal(accepted.body.code, 'BAD_CONFIG')

  const rejected = await postJson('/api/test-key', { padding: padding + 'x' })
  assert.equal(rejected.response.status, 413)
  assert.deepEqual(rejected.body, {
    ok: false,
    code: 'TOO_LARGE',
    message: '文件过大：单次上传请控制在 70MB 以内（可将大表拆分为多个附件）',
  })
})

test('the four upload routes accept JSON above the default limit', async () => {
  const payload = { padding: 'x'.repeat(defaultLimit) }
  for (const [path, status] of [
    ['/api/parse', 400],
    ['/api/pdf-preview', 400],
    ['/api/workspaces', 200],
    ['/api/workspaces/import', 400],
  ]) {
    const { response, body } = await postJson(path, payload)
    assert.equal(response.status, status, path)
    assert.equal(body.ok, status === 200, path)
  }
})
