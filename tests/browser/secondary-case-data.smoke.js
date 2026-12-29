import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例（桌面端 1440px）：建模前查看原始数据，并在当前页阅读关联知识卡。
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



test('潮汐案例在建模前展示原始观测，不提前显示预测', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=2')
  await expect(stepHeading(page)).toHaveText('第 2 步 · 抽象成数学问题')
  const data = page.locator('.scw-observations')
  await expect(data).toHaveAttribute('open', '')
  await expect(data).toContainText('教学模拟数据')
  const image = data.getByRole('img', { name: /原始潮高观测散点图/ })
  await expect(image).toBeVisible()
  await expect(image.locator('circle')).toHaveCount(11)
  await expect(image.locator('rect')).toHaveCount(2)
  await expect(image.locator('polyline')).toHaveCount(0)
  const values = await data.locator('tbody tr').allTextContents()
  expect(values).toHaveLength(4)
  expect(values[1]).toContain('1.85')
  expect(values[3]).toContain('2.98检验')
  expect(values[3]).toContain('2.75检验')
  await expect(data).not.toContainText('预测减观测')
  await expect.poll(async () => (await draftOf(page, 'senior-tide'))?.step).toBe(1)
  const before = await draftOf(page, 'senior-tide')
  if (process.env.MMG_CASE_DATA_SCREENSHOTS) {
    await data.screenshot({ path: process.env.MMG_CASE_DATA_SCREENSHOTS + '/observations-light.png', animations: 'disabled' })
    await page.getByRole('button', { name: /深色模式/ }).click()
    await data.screenshot({ path: process.env.MMG_CASE_DATA_SCREENSHOTS + '/observations-dark.png', animations: 'disabled' })
  }
  expect(await draftOf(page, 'senior-tide')).toEqual(before)

  await data.locator('summary').click()
  await expect(data.locator('svg')).toHaveCount(0)
  await page.locator('.scw-steps button').nth(2).click()
  await expect(data).not.toHaveAttribute('open', '')
  await page.getByLabel('我的模型').fill('学生自己提出的模型')
  await data.locator('summary').click()
  await expect(data.locator('svg')).toBeVisible()
  await expect(page.getByLabel('我的模型')).toHaveValue('学生自己提出的模型')

  await page.locator('.scw-steps button').nth(3).click()
  await expect(data).toHaveCount(0)
  await expect(page.locator('.scw-table tbody tr')).toHaveCount(13)
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=2')
  await expect(page.locator('.scw-main')).toContainText('案例给出的条件')
  await expect(page.locator('.scw-observations')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('两个案例都能在当前页展开关联知识卡并保留填写内容', async ({ page }) => {
  for (const [id, title] of [['junior-purchase', '变量与单位'], ['senior-tide', '周期和周期性']]) {
    await page.goto(baseURL + '/#/secondary/cases/' + id + '?step=3')
    await page.getByLabel('我的模型').fill('保留这份模型')
    const card = page.locator('.scw-side details').filter({ has: page.locator('summary', { hasText: title }) })
    await card.locator('summary').press('Enter')
    await expect(card.getByText('使用时注意')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(id + '\\?step=3$'))
    await expect(page.getByLabel('我的模型')).toHaveValue('保留这份模型')
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    if (process.env.MMG_CASE_DATA_SCREENSHOTS && id === 'senior-tide') {
      await page.locator('.scw-body').screenshot({ path: process.env.MMG_CASE_DATA_SCREENSHOTS + '/inline-card.png', animations: 'disabled' })
    }
    await card.getByRole('link', { name: /打开完整知识卡/ }).click()
    await expect(page.locator('.secondary-reader h3')).toHaveText(title)
    await page.getByRole('link', { name: /返回课堂案例/ }).click()
    await expect(stepHeading(page)).toHaveText('第 3 步 · 建立模型')
    await expect(page.getByLabel('我的模型')).toHaveValue('保留这份模型')
  }
})
