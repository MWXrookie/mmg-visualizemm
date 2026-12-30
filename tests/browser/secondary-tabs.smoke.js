import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例（桌面端 1440px）：多个标签页之间的草稿同步。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-revisions-'))
  baseURL = 'http://127.0.0.1:' + port
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_LOCAL_ONLY: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
    stdio: 'ignore',
  })
  await expect
    .poll(async () => {
      try {
        const response = await fetch(baseURL + '/api/health')
        return response.ok && response.headers.get('x-mmg-test-pid') === String(processHandle.pid)
      } catch {
        return false
      }
    })
    .toBe(true)
})
test.afterAll(async () => {
  processHandle?.kill()
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
})

test.use({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })

const draftOf = (page, id) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), 'mmg_secondary_case_draft_v1:' + id)




const url = (id, step = 1) => baseURL + '/#/secondary/cases/' + id + '?step=' + step

test('同一案例的多个标签页同步内容，切换环节或打开其他案例不覆盖内容', async ({ page, context }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(url('junior-purchase'))
  const first = page.getByLabel('我要回答的问题')
  await first.fill('第一页的问题')
  const secondPage = await context.newPage()
  secondPage.on('pageerror', (e) => errors.push(e.message))
  await secondPage.goto(url('junior-purchase', 5))
  await expect(secondPage.getByLabel('我的结论')).toHaveValue('')

  await first.fill('第一页修改后的问题')
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.problem).toBe('第一页修改后的问题')
  await expect(secondPage.locator('.scw-report-body')).toContainText('第一页修改后的问题')
  await secondPage.getByLabel('我的结论').fill('第二页的结论')
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.conclusion).toBe('第二页的结论')
  expect((await draftOf(page, 'junior-purchase')).problem).toBe('第一页修改后的问题')

  await secondPage.getByLabel('我的结论').fill('第二页再次修改的结论')
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.conclusion).toBe('第二页再次修改的结论')
  await expect(page.locator('.scw-notice')).toContainText('已同步另一个页面保存的本案草稿')
  await page.locator('.scw-steps button').nth(4).click()
  await expect(page.getByLabel('我的结论')).toHaveValue('第二页再次修改的结论')

  const other = await context.newPage()
  await other.goto(url('senior-tide'))
  await other.getByLabel('我要回答的问题').fill('潮汐问题')
  await expect.poll(async () => (await draftOf(other, 'senior-tide'))?.problem).toBe('潮汐问题')
  await expect(page.getByLabel('我的结论')).toHaveValue('第二页再次修改的结论')

  await secondPage.getByRole('button', { name: '清空本案草稿' }).click()
  await secondPage.getByRole('button', { name: '确认清空' }).click()
  await expect(page.getByLabel('我的结论')).toHaveValue('')
  await expect(page.locator('.scw').getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('两个标签页同时修改时保留两份内容，学生可下载并选择', async ({ page, context }) => {
  await page.goto(url('junior-purchase'))
  await page.getByLabel('我要回答的问题').fill('初始问题')
  const secondPage = await context.newPage()
  await secondPage.goto(url('junior-purchase'))
  await expect(secondPage.getByLabel('我要回答的问题')).toHaveValue('初始问题')

  // 在同一轮输入中模拟另一页已保存、存储事件尚未到达的情况。
  async function diverge(remote, local) {
    const stored = await draftOf(secondPage, 'junior-purchase')
    await page.evaluate(({ stored, remote, local }) => {
      const key = 'mmg_secondary_case_draft_v1:junior-purchase'
      localStorage.setItem(key, JSON.stringify({ ...stored, problem: remote }))
      const input = [...document.querySelectorAll('.scw-field')].find((el) => el.textContent.includes('我要回答的问题')).querySelector('textarea')
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, local)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, { stored, remote, local })
  }

  await diverge('另一页的问题', '本页的问题')
  const alert = page.locator('.scw').getByRole('alert')
  await expect(alert).toContainText('另一个页面已修改本案草稿')
  await expect(page.locator('.scw-save')).toHaveText('草稿保存已暂停')
  expect((await draftOf(page, 'junior-purchase')).problem).toBe('另一页的问题')
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('本页的问题')

  await page.locator('.scw-steps button').nth(1).click()
  expect((await draftOf(page, 'junior-purchase')).problem).toBe('另一页的问题')
  await page.locator('.scw-steps button').nth(0).click()

  const downloadPromise = page.waitForEvent('download')
  await alert.getByRole('button', { name: '下载当前页面的报告' }).click()
  const download = await downloadPromise
  expect(await readFile(await download.path(), 'utf8')).toContain('本页的问题')

  if (process.env.MMG_TABS_SCREENSHOTS) {
    await page.screenshot({ path: process.env.MMG_TABS_SCREENSHOTS + '/conflict-light.png', animations: 'disabled' })
    await page.getByRole('button', { name: /深色模式/ }).click()
    await page.screenshot({ path: process.env.MMG_TABS_SCREENSHOTS + '/conflict-dark.png', animations: 'disabled' })
    await page.getByRole('button', { name: /浅色模式/ }).click()
  }

  await alert.getByRole('button', { name: '载入另一个页面的草稿' }).click()
  await alert.getByRole('button', { name: '确认载入' }).click()
  await expect(alert).toHaveCount(0)
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('另一页的问题')

  await diverge('另一页的新问题', '本页要保留的问题')
  await expect(alert).toBeVisible()
  await alert.getByRole('button', { name: '保留当前页面的内容' }).click()
  await expect(alert.getByRole('button', { name: '确认覆盖' })).toBeVisible()
  expect((await draftOf(page, 'junior-purchase')).problem).toBe('另一页的新问题')
  await alert.getByRole('button', { name: '确认覆盖' }).click()
  await expect(alert).toHaveCount(0)
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.problem).toBe('本页要保留的问题')
  await expect(secondPage.getByLabel('我要回答的问题')).toHaveValue('本页要保留的问题')
})

test('本机存储不可用时仍可填写当前页面', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage disabled') } })
  })
  await page.goto(url('junior-purchase'))
  await page.getByLabel('我要回答的问题').fill('仅当前页面')
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('仅当前页面')
  await expect(page.locator('.scw-save')).toContainText('本机存储不可用')
})
