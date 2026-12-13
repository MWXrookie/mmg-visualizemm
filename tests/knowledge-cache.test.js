import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'

test('检索按正文和模型隔离缓存，并发共建，部分失败时整批使用本地向量', async t => {
  // 只使用临时语料及回环地址，隔离真实模型配置和缓存。
  const root = await mkdtemp(path.join(tmpdir(), 'mmg-index-'))
  const original = { ...process.env }
  t.after(async () => {
    for (const name of ['MMG_DATA_DIR', 'MMG_FORCE_LOCAL_EMBEDDING', 'NO_PROXY']) {
      if (original[name] === undefined) delete process.env[name]
      else process.env[name] = original[name]
    }
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  })
  process.env.MMG_DATA_DIR = path.join(root, 'data')
  process.env.MMG_FORCE_LOCAL_EMBEDDING = '0'
  process.env.NO_PROXY = '127.0.0.1'
  const dir = path.join(root, 'server')
  const papers = path.join(root, 'docs', '07-论文库')
  await mkdir(dir)
  await mkdir(papers, { recursive: true })
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}')
  for (const file of ['knowledge.js', 'upstream.js']) {
    await copyFile(path.join(import.meta.dirname, '..', 'server', file), path.join(dir, file))
  }
  const fixture = path.join(papers, '方法库-测试.md')
  const corpus = text => writeFile(fixture, '## 预算\n' + text.repeat(30) + '\n## 时间\n' + '排队等待'.repeat(16))
  await corpus('总成本')
  const load = n => import(pathToFileURL(path.join(dir, 'knowledge.js')).href + '?run=' + n)
  let calls = 0
  const server = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const { model, input } = JSON.parse(body)
    calls++
    const failed = input === '总成本' || (model === 'partial' && input.startsWith('排队'))
    if (failed) { res.writeHead(503); res.end(); return }
    const embedding = Array(512).fill(0)
    embedding[input.startsWith('排队') ? 0 : 1] = 1
    res.end(JSON.stringify({ data: [{ embedding }] }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const provider = { baseUrl: 'http://127.0.0.1:' + server.address().port, apiKey: 'fixture-only', embedModel: 'first' }
  const k = await load(1)
  const originalChunks = k.loadAllChunks()
  assert.deepEqual(originalChunks.map(c => c.section), ['预算', '时间'])
  await writeFile(fixture, (await readFile(fixture, 'utf8')).replaceAll('\n', '\r\n'))
  assert.deepEqual(k.loadAllChunks(), originalChunks)
  assert.equal(k.knowledgeStats().vecsReady, false)
  const [a, b] = await Promise.all([k.ensureKnowledgeBase(provider), k.ensureKnowledgeBase(provider)])
  assert.equal(a.source, 'api')
  assert.equal(a.fingerprint, b.fingerprint)
  assert.equal(calls, 2)
  const reloaded = await load(2)
  await reloaded.ensureKnowledgeBase(provider)
  assert.equal(calls, 2)
  const hits = await reloaded.searchKnowledge('总成本', provider)
  assert.equal(hits[0].section, '预算')
  assert.ok(hits[0].score > 0.8)
  await corpus('总收益')
  const changed = await load(3)
  const fresh = await changed.ensureKnowledgeBase(provider)
  assert.notEqual(fresh.fingerprint, a.fingerprint)
  assert.equal(calls, 5)
  const fallback = await changed.ensureKnowledgeBase({ ...provider, embedModel: 'partial' })
  assert.equal(fallback.source, 'local')
  const callsAfterFailure = calls
  await changed.ensureKnowledgeBase({ ...provider, embedModel: 'partial' })
  assert.equal(calls, callsAfterFailure)
  assert.deepEqual(fallback.vecs, (await changed.ensureKnowledgeBase()).vecs)
  assert.ok(fallback.vecs.every(vec => vec.filter(Boolean).length > 1))
  const cache = await readFile(path.join(root, 'data', 'knowledge_cache.json'), 'utf8')
  assert.ok(!cache.includes(provider.apiKey) && !cache.includes(provider.baseUrl))
})
