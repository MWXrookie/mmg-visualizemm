import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例（桌面端 1440px）：修订记录与修改后的复核提示。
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

const stepHeading = (page) => page.locator('.scw-main h3')
const draftOf = (page, id) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), 'mmg_secondary_case_draft_v1:' + id)



test('保存初版和修订记录，修改后提示复核，刷新与报告保留记录', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=3')
  await page.locator('.scw-main > .scw-field').first().locator('textarea').fill('初版：按单价乘以数量计算')
  await page.locator('.scw-revisions > summary').click()
  const save = page.getByRole('button', { name: '保存当前内容为修订记录' })
  await save.click()
  await expect(save).toBeDisabled()

  await page.locator('.scw-steps button').nth(4).click()
  await page.getByLabel('我的结论').fill('原来的结论')
  await page.locator('.scw-steps button').nth(3).click()
  await page.getByRole('slider', { name: /采购量/ }).fill('18')
  await expect(page.locator('.scw-review')).toContainText('采购量')
  await page.locator('.scw-steps button').nth(2).click()
  await page.locator('.scw-main > .scw-field').first().locator('textarea').fill('修订：比较三家报价')
  await page.getByLabel('本次记录的说明（选填）').fill('采购量改变，重新比较报价')

  await page.locator('.scw-steps button').nth(4).click()
  await expect(page.getByLabel('我的结论')).toHaveValue('原来的结论')
  await expect(page.locator('.scw-review')).toContainText('模型')
  await expect(page.locator('.scw-report-body')).toContainText('待复核')
  await save.click()
  await expect(page.locator('.scw-revision')).toHaveCount(2)
  await page.getByRole('button', { name: '已复核当前内容' }).click()
  await expect(page.locator('.scw-review')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('.scw-revision')).toHaveCount(2)
  await expect(page.getByLabel('我的结论')).toHaveValue('原来的结论')
  await page.locator('.scw-revision > summary').first().click()
  await expect(page.locator('.scw-revision').first()).toContainText('初版：按单价乘以数量计算')
  await expect(page.locator('.scw-revision').first()).toContainText('修订：比较三家报价')
  const report = await page.locator('.scw-report-body').innerText()
  expect(report).toContain('采购量改变，重新比较报价')
  expect(report).toContain('## 修订记录')
  expect(report).not.toContain('待复核')

  if (process.env.MMG_REVISION_SCREENSHOTS) {
    await page.locator('.scw-revisions').screenshot({ path: process.env.MMG_REVISION_SCREENSHOTS + '/revisions-light.png' })
    await page.getByRole('button', { name: /深色模式/ }).click()
    await page.locator('.scw-revisions').screenshot({ path: process.env.MMG_REVISION_SCREENSHOTS + '/revisions-dark.png', animations: 'disabled' })
  }

  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=3')
  await expect(page.locator('.scw-revision')).toHaveCount(0)
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=5')
  await expect(page.locator('.scw-revision')).toHaveCount(2)

  await page.locator('.scw-revision > summary').first().click()
  await page.getByRole('button', { name: '删除记录 1' }).click()
  await page.getByRole('button', { name: '确认删除' }).click()
  await expect(page.locator('.scw-revision')).toHaveCount(1)
  await page.getByRole('button', { name: '清空本案草稿' }).click()
  await page.getByRole('button', { name: '确认清空' }).click()
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.revisions?.length || 0).toBe(0)
  await expect(page.locator('.scw-revision')).toHaveCount(0)
  expect(errors).toEqual([])
})
