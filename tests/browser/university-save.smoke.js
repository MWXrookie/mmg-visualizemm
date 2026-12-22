import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pdfTableFixture } from '../support/document-pdf.js'

const testPrefix = 'mmg-university-save-'
const projectRoot = path.resolve(import.meta.dirname, '..', '..')
const initialCode = 'print("confirmed")'
const firstEdit = 'print("first edit")'
const finalEdit = 'print("last edit")'
let server, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve, reject) => {
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', resolve)
  })
  const { port } = socket.address()
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()))
  baseURL = `http://127.0.0.1:${port}`
  dataDir = await mkdtemp(path.join(await realpath(tmpdir()), testPrefix))
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: projectRoot,
    env: {
      ...process.env,
      PORT: String(port),
      MMG_TEST_SERVER: '1',
      MMG_DATA_DIR: dataDir,
      MMG_FORCE_LOCAL_EMBEDDING: '1',
    },
    stdio: 'ignore',
    windowsHide: true,
  })
  await expect.poll(async () => {
    try {
      const response = await fetch(baseURL + '/api/health', { signal: AbortSignal.timeout(1_000) })
      return response.ok && response.headers.get('x-mmg-test-pid') === String(server.pid)
    } catch {
      return false
    }
  }, { message: '确认浏览器测试服务使用本次启动的隔离进程', timeout: 15_000 }).toBe(true)
})

test.afterAll(async () => {
  if (server?.pid && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, 'exit')
    server.kill()
    await stopped
  }
  if (!dataDir) return
  const resolved = await realpath(dataDir)
  if (path.dirname(resolved) !== await realpath(tmpdir()) || !path.basename(resolved).startsWith(testPrefix)) {
    throw new Error('测试目录已偏离隔离路径')
  }
  await rm(resolved, { recursive: true, force: true, maxRetries: 3 })
})

async function parsedFile(request, name, data) {
  const response = await request.post(baseURL + '/api/parse', { data: { name, data } })
  expect(response.ok(), `服务端应成功解析 ${name}`).toBe(true)
  return response.json()
}

async function csvContent(request) {
  const name = '观测数据.csv'
  const rows = Array.from({ length: 3100 }, (_, index) => `${index},测站${index % 25},${index / 100}`)
  const data = Buffer.from(['编号,测站,观测值', ...rows].join('\n')).toString('base64')
  const parsed = await parsedFile(request, name, data)
  expect(parsed).toMatchObject({ type: 'table', totalRows: rows.length })
  return { attachments: [{ ...parsed, id: 'observations', status: 'done' }] }
}

async function pdfContent(request) {
  const name = '题目原件.pdf'
  // Comments after the trailer increase file size while preserving all xref offsets.
  const padding = ('% ' + 'pdf commentary '.repeat(9) + '\n').repeat(520)
  const pdf = pdfTableFixture().toString('ascii').replace('\nstartxref\n', `\n${padding}startxref\n`)
  const data = Buffer.from(pdf).toString('base64')
  const parsed = await parsedFile(request, name, data)
  expect(parsed.text).toContain('Table example')
  return {
    problemText: parsed.text,
    problemSourceKind: 'pdf',
    problemPages: parsed.pages,
    problemDocument: { name, data },
  }
}

async function createWorkspace(request, id, fields) {
  const data = { id, title: '大学大文件保存验收', problemText: '观察数据并核对所用方法。', code: initialCode, ...fields }
  expect(Buffer.byteLength(JSON.stringify(data))).toBeGreaterThan(60 * 1024)
  const response = await request.post(baseURL + '/api/workspaces', { data: { ...data, expectedUpdatedAt: null } })
  expect(response.ok()).toBe(true)
  return data
}

async function readWorkspace(request, id) {
  const response = await request.get(baseURL + '/api/workspaces/' + encodeURIComponent(id))
  expect(response.ok()).toBe(true)
  return (await response.json()).workspace
}

function editor(page) {
  return page.getByRole('textbox', { name: 'Python 代码' })
}

async function openCoding(page, id) {
  if (id) await page.addInitScript(value => localStorage.setItem('mmg_current_ws_v1', value), id)
  await page.goto(baseURL + '/#/coding')
  await expect(editor(page)).toContainText(initialCode)
}

for (const [name, makeContent] of [['CSV', csvContent], ['PDF', pdfContent]]) {
  test(`超过 60 KiB 的 ${name} 工作区保存期间提示离页，取消后可继续保存并刷新`, async ({ page, request, context }) => {
    const id = `large-save-${name}`
    const record = await createWorkspace(request, id, await makeContent(request))
    await openCoding(page, id)
    await page.reload()
    await expect(editor(page)).toContainText(initialCode)

    let release
    let interceptedBytes = 0
    const untilRelease = new Promise(resolve => { release = resolve })
    await page.route(baseURL + '/api/workspaces', async route => {
      if (route.request().method() === 'POST' && route.request().postDataJSON().code === firstEdit) {
        interceptedBytes = route.request().postDataBuffer().length
        await untilRelease
      }
      await route.continue()
    })
    try {
      await editor(page).click()
      await editor(page).fill(firstEdit)
      await expect.poll(() => interceptedBytes).toBeGreaterThan(60 * 1024)
      await editor(page).fill(finalEdit)
      const pendingDialog = page.waitForEvent('dialog', { timeout: 6_000 })
      await page.evaluate(() => { setTimeout(() => location.reload(), 0) })
      const dialog = await pendingDialog
      const kind = dialog.type()
      await dialog.dismiss()
      expect(kind).toBe('beforeunload')
      await expect(editor(page)).toContainText(finalEdit)
      expect((await readWorkspace(request, id)).code).toBe(initialCode)
    } finally {
      release()
    }

    await expect.poll(async () => (await readWorkspace(request, id)).code).toBe(finalEdit)
    expect(await readWorkspace(request, id)).toMatchObject({ ...record, code: finalEdit })
    await expect(page.getByText('Python · 已保存', { exact: true })).toBeVisible()
    await page.reload()
    await expect(editor(page)).toContainText(finalEdit)
    await page.close({ runBeforeUnload: true })
    await expect.poll(() => page.isClosed()).toBe(true)
    const reopened = await context.newPage()
    await reopened.goto(baseURL + '/#/coding')
    await expect(editor(reopened)).toContainText(finalEdit)
    expect(await readWorkspace(request, id)).toMatchObject({ ...record, code: finalEdit })
  })
}

test('大表格和 PDF 双标签冲突后可另存，原工作区和副本均保留完整输入', async ({ page, context, request }) => {
  const id = 'large-save-conflict'
  const fields = { ...await csvContent(request), ...await pdfContent(request) }
  const record = await createWorkspace(request, id, fields)
  await openCoding(page, id)
  const other = await context.newPage()
  await openCoding(other)
  await editor(page).fill(firstEdit)
  await expect.poll(async () => (await readWorkspace(request, id)).code).toBe(firstEdit)

  await editor(other).fill(finalEdit)
  await expect(other.getByRole('alert')).toContainText('本页修改尚未保存')
  await other.getByRole('button', { name: '另存为副本' }).click()
  await expect(other.getByText('本页修改已另存，原工作区未改动')).toBeVisible()
  const copyId = await other.evaluate(() => localStorage.getItem('mmg_current_ws_v1'))
  expect(copyId).toBeTruthy()
  expect(copyId).not.toBe(id)
  expect(await readWorkspace(request, id)).toMatchObject({ ...record, code: firstEdit })
  expect(await readWorkspace(request, copyId)).toMatchObject({ ...fields, code: finalEdit })
  await other.reload()
  await expect(editor(other)).toContainText(finalEdit)
})
