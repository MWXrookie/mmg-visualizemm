import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例（桌面端 1440px）：建模前记录假设、查看前面的分析并录入参数。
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



test('两个案例都可在建模前记录假设并在第 3 步录入参数', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [id, label, control, value] of [
    ['senior-tide', '周期 T（小时）', 'period', 12.4],
    ['junior-purchase', '采购量（斤）', 'quantity', 25],
  ]) {
    await page.goto(baseURL + '/#/secondary/cases/' + id + '?step=2')
    await expect(stepHeading(page)).toHaveText('第 2 步 · 抽象成数学问题')
    await page.getByRole('checkbox').last().check()
    await page.getByLabel('我的模型假设').fill('学生在建模前写下的假设')
    await page.getByRole('button', { name: /下一步/ }).click()
    await expect(stepHeading(page)).toHaveText('第 3 步 · 建立模型')
    const previous = page.getByRole('region', { name: '前面填写的分析' })
    await expect(previous).toContainText('学生在建模前写下的假设')
    await page.locator('.scw-initial-parameters > summary').click()
    const input = page.getByLabel(label, { exact: true })
    await input.fill(String(value))
    await expect.poll(async () => (await draftOf(page, id))?.params[control]).toBe(value)

    await input.fill('999')
    await expect(page.getByRole('alert')).toContainText('此输入未保存')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    expect((await draftOf(page, id)).params[control]).toBe(value)
    await input.fill('')
    await expect(page.getByRole('alert')).toContainText('此输入未保存')
    await input.fill(String(value))
    await expect(page.getByRole('alert')).toHaveCount(0)

    if (process.env.MMG_PREPARATION_SCREENSHOTS && id === 'senior-tide') {
      await page.locator('.scw-main').screenshot({ path: process.env.MMG_PREPARATION_SCREENSHOTS + '/preparation-light.png', animations: 'disabled' })
      await page.getByRole('button', { name: /深色模式/ }).click()
      await page.locator('.scw-main').screenshot({ path: process.env.MMG_PREPARATION_SCREENSHOTS + '/preparation-dark.png', animations: 'disabled' })
      await page.getByRole('button', { name: /浅色模式|亮色模式/ }).click()
    }

    await page.getByRole('button', { name: /下一步/ }).click()
    await expect(stepHeading(page)).toHaveText('第 4 步 · 模型求解')
    await expect(page.locator('.scw-controls input[type=range]').nth(id === 'senior-tide' ? 2 : 0)).toHaveValue(String(value))
    await page.locator('.scw-steps button').nth(4).click()
    await expect(page.getByLabel('我的模型假设')).toHaveValue('学生在建模前写下的假设')
    await expect(page.locator('.scw-report-body')).toContainText('学生在建模前写下的假设')
    await page.getByLabel('我的模型假设').fill('检验后修改的假设')
    await page.locator('.scw-steps button').nth(1).click()
    await expect(page.getByLabel('我的模型假设')).toHaveValue('检验后修改的假设')
    await page.reload()
    await expect(page.getByLabel('我的模型假设')).toHaveValue('检验后修改的假设')
    await page.locator('.scw-steps button').nth(2).click()
    await page.getByRole('button', { name: '返回第 2 步修改' }).click()
    await expect(stepHeading(page)).toHaveText('第 2 步 · 抽象成数学问题')
  }
  expect(errors).toEqual([])
})

test('旧草稿中的假设仍可在第 2 步继续填写', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mmg_secondary_case_draft_v1:junior-purchase', JSON.stringify({
      version: 1, step: 4, assumptions: '旧草稿的假设', conclusion: '原有结论',
    }))
  })
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=2')
  await expect(page.getByLabel('我的模型假设')).toHaveValue('旧草稿的假设')
  await page.getByLabel('我的模型假设').fill('修改后的假设')
  await expect(page.locator('.scw-review')).toContainText('模型假设')
  await page.locator('.scw-steps button').nth(4).click()
  await expect(page.getByLabel('我的结论')).toHaveValue('原有结论')
})
