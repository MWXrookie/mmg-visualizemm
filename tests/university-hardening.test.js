import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { useApiServer } from './support/api-server.js'
import { correlation, ztest, evolve } from '../web/src/university/models.js'
import {
  loadFavorites,
  loadSettings,
  loadSession,
  loadSessionList,
  clearSession,
} from '../web/src/store.js'
import { searchKnowledge } from '../server/knowledge.js'

function withMockLocalStorage(initial = {}) {
  const store = new Map(Object.entries(initial))
  const original = globalThis.localStorage
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
    removeItem: (k) => { store.delete(k) },
    clear: () => { store.clear() },
  }
  return {
    store,
    restore() {
      if (original === undefined) delete globalThis.localStorage
      else globalThis.localStorage = original
    },
  }
}

test('store: recovers cleanly from malformed localStorage payloads', async () => {
  const mock = withMockLocalStorage({
    mmg_favs_v1: JSON.stringify(['variance', 123, null, '', 'variance', 'correlation', {}]),
    mmg_visualizemm_settings_v1: JSON.stringify(['not', 'an', 'object']),
    mmg_session_v1: JSON.stringify([1, 2, 3]),
    mmg_sessions_v1: JSON.stringify({ corrupt: true }),
  })
  try {
    assert.deepEqual(loadFavorites(), ['variance', 'correlation'])
    const settings = await loadSettings()
    assert.equal(settings.providerId, 'dashscope')
    assert.equal(settings.apiKey, '')
    assert.equal(loadSession(), null)
    assert.deepEqual(loadSessionList(), [])
  } finally {
    mock.restore()
  }
})

test('store: handles broken JSON and throwing storage gracefully', async () => {
  const original = globalThis.localStorage
  globalThis.localStorage = {
    getItem: () => '{broken json',
    setItem: () => { throw new Error('QuotaExceededError') },
    removeItem: () => { throw new Error('SecurityError') },
  }
  try {
    assert.deepEqual(loadFavorites(), [])
    assert.equal(loadSession(), null)
    assert.deepEqual(loadSessionList(), [])
    assert.doesNotThrow(() => clearSession())
    const settings = await loadSettings()
    assert.equal(settings.providerId, 'dashscope')
  } finally {
    if (original === undefined) delete globalThis.localStorage
    else globalThis.localStorage = original
  }
})

test('university models: defensive bounds on invalid/out-of-range inputs', () => {
  // correlation falls back to default curve on invalid shape index
  const fallback = correlation(-1)
  const linear = correlation(0)
  assert.deepEqual(fallback.y, linear.y)
  assert.equal(fallback.r, linear.r)

  // ztest guards n <= 0 and NaN
  const z0 = ztest(0, 102)
  assert.ok(Number.isFinite(z0.z) && Number.isFinite(z0.p) && z0.p >= 0 && z0.p <= 1)
  const zNan = ztest(NaN, NaN)
  assert.equal(zNan.z, 0)
  assert.ok(Number.isFinite(zNan.p))

  // evolve clamps negative/NaN/oversized generations & rates
  const eNeg = evolve(-5, NaN, 6)
  assert.equal(eNeg.history.length, 1)
  assert.equal(eNeg.population.length, 8)
  const eHigh = evolve(10, 999, 6)
  assert.equal(eHigh.history.length, 11)
})

test('server/knowledge: searchKnowledge handles non-string, empty, huge queries, and invalid topK', async () => {
  assert.deepEqual(await searchKnowledge(null), [])
  assert.deepEqual(await searchKnowledge('   '), [])
  const huge = '线性回归残差分析 '.repeat(3000)
  const hits = await searchKnowledge(huge, {}, 999)
  assert.ok(Array.isArray(hits))
  assert.ok(hits.length <= 8)
  const hitsNeg = await searchKnowledge('线性回归是什么', {}, -5)
  assert.ok(Array.isArray(hitsNeg))
  assert.ok(hitsNeg.length >= 1 && hitsNeg.length <= 4)
})

test('frontend structural hardening: InlineErrorBoundary and Pyodide abort safety present', () => {
  const root = path.resolve(import.meta.dirname, '..')
  const cardsSrc = readFileSync(path.join(root, 'web/src/pages/Cards.jsx'), 'utf8')
  const labSrc = readFileSync(path.join(root, 'web/src/university/Lab.jsx'), 'utf8')
  const pyoSrc = readFileSync(path.join(root, 'web/src/lib/pyodide.js'), 'utf8')
  assert.match(cardsSrc, /InlineErrorBoundary/)
  assert.ok(cardsSrc.includes('throwOnError: false'))
  assert.match(cardsSrc, /CARD_SEARCH_HAYSTACK/)
  assert.match(labSrc, /isCurrent/)
  assert.ok(labSrc.includes('useMemo(() => evolve(gen, rate, seed)'))
  assert.match(pyoSrc, /PYODIDE_SCRIPT_TIMEOUT_MS/)
})

test('university API hardening: knowledge search & workspace boundary inputs', async (t) => {
  const request = useApiServer()

  await t.test('POST /api/knowledge/search returns 400 JSON on malformed JSON body', async () => {
    const { response, body } = await request('/api/knowledge/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"query": "broken',
    })
    assert.equal(response.status, 400)
    assert.equal(body.ok, false)
    assert.equal(body.code, 'INVALID_JSON')
  })

  await t.test('POST /api/knowledge/search handles oversized query and out-of-range topK safely', async () => {
    const { response, body } = await request('/api/knowledge/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '什么是线性回归 '.repeat(500), topK: 999 }),
    })
    assert.equal(response.status, 200)
    assert.equal(body.ok, true)
    assert.ok(Array.isArray(body.hits) && body.hits.length <= 8)
  })

  await t.test('POST /api/workspaces rejects non-object body, invalid ID, and corrupt breakdown string', async () => {
    const rArr = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(['bad']),
    })
    assert.equal(rArr.response.status, 400)
    assert.equal(rArr.body.code, 'INVALID_BODY')

    const rBadId = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: '   ', title: 't' }),
    })
    assert.equal(rBadId.response.status, 400)
    assert.equal(rBadId.body.code, 'INVALID_WORKSPACE_ID')

    const rSlashId = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: '../escape', title: 't' }),
    })
    assert.equal(rSlashId.response.status, 400)
    assert.equal(rSlashId.body.code, 'INVALID_WORKSPACE_ID')

    const rBadBreakdown = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'valid-ws-1', breakdown: '{not valid json' }),
    })
    assert.equal(rBadBreakdown.response.status, 400)
    assert.equal(rBadBreakdown.body.code, 'INVALID_BREAKDOWN')
  })

  await t.test('GET /api/workspaces/:id/attachments/:idx rejects non-integer idx with 400', async () => {
    const created = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'att-check-ws',
        title: 'test',
        attachments: [{ type: 'table', name: 'a.csv', headers: ['x'], rows: [[1]] }],
      }),
    })
    assert.equal(created.response.status, 200)

    const badCsv = await request('/api/workspaces/att-check-ws/attachments/+0/data.csv')
    assert.equal(badCsv.response.status, 400)

    const badJson = await request('/api/workspaces/att-check-ws/attachments/abc/data.json')
    assert.equal(badJson.response.status, 400)

    const okCsv = await request('/api/workspaces/att-check-ws/attachments/0/data.csv')
    assert.equal(okCsv.response.status, 200)
  })
})
