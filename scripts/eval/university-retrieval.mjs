import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { matches, normalize, queries, unrelated, version } from '../../tests/support/university-retrieval.js'

// Deliberately different from the built-in bigram hash. No labels or expected answers in the mock.
function mockVector(input) {
  const text = normalize(input)
  const vector = Array(512).fill(0)
  for (let i = 0; i < text.length; i++) {
    const gram = text.slice(i, i + 3)
    let key = 0
    for (const c of gram) key = Math.imul(key, 131) + c.charCodeAt(0)
    vector[key & 511] = 1
  }
  return vector
}

const elapsed = start => Math.round((performance.now() - start) * 10) / 10
async function evaluate(k, provider, calls) {
  const before = calls()
  const start = performance.now()
  const index = await k.ensureKnowledgeBase(provider)
  const buildMs = elapsed(start)
  const buildRequests = calls() - before
  const rows = []
  for (const item of queries) {
    const began = performance.now()
    const hits = await k.searchKnowledge(item.query, provider, 5)
    const ms = elapsed(began)
    const rank = hits.findIndex(hit => matches(hit, item)) + 1
    rows.push({ id:item.id, type:item.type, rank, ms, top:hits.map(hit => ({
      file:hit.file, section:hit.section, type:hit.type, score:hit.score,
      evidence:matches(hit, item),
    })) })
  }
  const controls = []
  for (const query of unrelated) controls.push((await k.searchKnowledge(query, provider, 5)).length)
  const summary = {}
  for (const type of ['method', 'card', 'paper', 'all']) {
    const part = rows.filter(row => type === 'all' || row.type === type)
    summary[type] = {
      n:part.length, first:part.filter(r => r.rank === 1).length,
      top3:part.filter(r => r.rank && r.rank <= 3).length, top5:part.filter(r => r.rank).length,
      firstType:part.filter(r => r.top[0]?.type === r.type).length,
      returned:part.flatMap(r => r.top).length,
      withoutRequiredEvidence:part.flatMap(r => r.top).filter(h => !h.evidence).length,
    }
  }
  return { source:index.source, buildMs, buildRequests, queriesMs:Math.round(rows.reduce((sum,r) => sum+r.ms,0)),
    queryRequests:calls()-before-buildRequests, summary, controls, rows }
}

// Isolate both module-relative configuration and the cache. Never import the configured production module.
async function run(root, mock) {
  const repo = path.resolve(import.meta.dirname, '../..')
  const src = path.join(repo, 'docs', '07-论文库')
  const papers = path.join(root, 'docs', '07-论文库')
  const server = path.join(root, 'server')
  await mkdir(papers, { recursive:true })
  await mkdir(server)
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}')
  for (const f of ['knowledge.js','upstream.js']) await copyFile(path.join(repo,'server',f), path.join(server,f))
  for (const f of await readdir(src)) {
    if (f.endsWith('.md') && !/^[_.]/.test(f)) await copyFile(path.join(src,f), path.join(papers,f))
  }
  process.env.MMG_DATA_DIR = path.join(root,'data')
  process.env.MMG_FORCE_LOCAL_EMBEDDING = '0'
  process.env.NO_PROXY = '127.0.0.1'
  const moduleUrl = pathToFileURL(path.join(server, 'knowledge.js')).href
  const k = await import(moduleUrl)
  const corpus = k.knowledgeStats()
  let requests = 0
  let fail = false
  mock.on('request', async (req,res) => {
    requests++
    if (fail) { res.writeHead(503).end(); return }
    let body = ''
    for await (const chunk of req) body += chunk
    const { input } = JSON.parse(body)
    res.end(JSON.stringify({data:[{embedding:mockVector(input)}]}))
  })
  mock.listen(0, '127.0.0.1')
  await once(mock, 'listening')
  const provider = {baseUrl:'http://127.0.0.1:' + mock.address().port, apiKey:'fixture', embedModel:'mock-trigram'}
  const local = await evaluate(k, null, () => requests)
  const simulated = await evaluate(k, provider, () => requests)
  assert.equal(local.buildRequests, 0)
  assert.equal(simulated.source, 'api')
  assert.equal(simulated.buildRequests, corpus.chunkCount)
  const before = requests
  const reloaded = await import(moduleUrl + '?warm')
  await reloaded.ensureKnowledgeBase(provider)
  const warmRequests = requests - before
  assert.equal(warmRequests, 0)
  fail = true
  const query = queries[0].query
  const failedQuery = await k.searchKnowledge(query, provider, 5)
  assert.equal(k.knowledgeStats().source, 'api')
  const broken = { ...provider, embedModel:'unavailable' }
  const failedBuild = await k.ensureKnowledgeBase(broken)
  assert.equal(failedBuild.source,'local')
  assert.deepEqual(failedQuery, await k.searchKnowledge(query, null, 5))
  const afterFailure = requests
  await k.ensureKnowledgeBase(broken)
  assert.equal(requests, afterFailure)
  return {version, corpus, local, simulated, fallback:{warmRequests, failedQueryMatchesLocal:true,
    failedBuild:failedBuild.source, failedBuildRequests:afterFailure-before-1, cooldownRequests:requests-afterFailure}}
}

const root = await mkdtemp(path.join(tmpdir(), 'mmg-university-retrieval-'))
const mock = createServer()
try {
  const result = await run(root, mock)
  if (process.argv.includes('--json')) console.log(JSON.stringify(result,null,2))
  else {
    console.log(version, result.corpus.byType)
    for (const [mode, {rows,summary,...data}] of Object.entries({local:result.local, simulated:result.simulated})) {
      console.log(mode, data)
      console.table(summary)
      for (const r of rows) console.log(r.id, r.rank || 'miss', r.top.map(h => (h.evidence ? '*' : '') +
        (h.type === 'paper' ? h.file + '/' + h.section : h.section)).join(' | '))
    }
    console.log(result.fallback)
  }
} finally {
  if (mock.listening) { mock.close(); mock.closeAllConnections() }
  await rm(root, { recursive:true, force:true, maxRetries:3 })
}
