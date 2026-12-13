import { after, before } from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'

const projectRoot = path.resolve(import.meta.dirname, '..', '..')

export function useApiServer({ prepareDataDir } = {}) {
  let baseUrl = ''
  let child = null
  let testDataDir = ''
  let serverOutput = ''

  async function reservePort() {
    const probe = createServer()
    await new Promise((resolve, reject) => {
      probe.once('error', reject)
      probe.listen(0, '127.0.0.1', resolve)
    })
    const address = probe.address()
    const port = typeof address === 'object' && address ? address.port : 0
    await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()))
    return port
  }

  async function waitForHealth(timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if (child?.exitCode !== null) {
        throw new Error(`测试服务提前退出（code=${child.exitCode}）\n${serverOutput}`)
      }
      try {
        const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1_000) })
        if (response.ok && response.headers.get('x-mmg-test-pid') === String(child.pid)) return
      } catch {
        // 服务尚在启动，短暂等待后重试。
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw new Error(`等待测试服务启动超时\n${serverOutput}`)
  }

  async function request(urlPath, options = {}) {
    const response = await fetch(`${baseUrl}${urlPath}`, options)
    const contentType = response.headers.get('content-type') || ''
    const body = contentType.includes('application/json')
      ? await response.json()
      : await response.text()
    return { response, body }
  }

  before(async () => {
    testDataDir = await mkdtemp(path.join(os.tmpdir(), 'mmg-api-test-'))
    await prepareDataDir?.(testDataDir)
    const port = await reservePort()
    baseUrl = `http://127.0.0.1:${port}`
    child = spawn(process.execPath, ['server/index.js'], {
      cwd: projectRoot,
      env: {
        ...process.env,
        PORT: String(port),
        MMG_TEST_SERVER: '1',
        MMG_DATA_DIR: testDataDir,
        MMG_FORCE_LOCAL_EMBEDDING: '1',
        NO_PROXY: '127.0.0.1,localhost',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    child.stdout.on('data', (chunk) => { serverOutput += chunk.toString() })
    child.stderr.on('data', (chunk) => { serverOutput += chunk.toString() })
    await waitForHealth()
  })

  after(async () => {
    if (child && child.exitCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      let stopTimer
      await Promise.race([
        exited,
        new Promise((resolve) => { stopTimer = setTimeout(resolve, 3_000) }),
      ])
      clearTimeout(stopTimer)
    }
    if (testDataDir && path.basename(testDataDir).startsWith('mmg-api-test-')) {
      await rm(testDataDir, { recursive: true, force: true })
    }
  })

  return request
}
