import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例（桌面端 1440px）：分步提示、手算记录与续学。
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




test('两个案例可按需查看提示并记录手算，案例列表显示续学位置', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(baseURL + '/#/secondary/cases')
  const tideCard = page.locator('.scw-case-card').filter({ hasText: '港口潮汐与赶海活动' })
  const purchaseCard = page.locator('.scw-case-card').filter({ hasText: '班级秋游水果采购' })
  await expect(tideCard).toContainText('进入案例')

  for (const id of ['senior-tide', 'junior-purchase']) {
    await page.goto(baseURL + '/#/secondary/cases/' + id + '?step=1')
    for (let i = 0; i < 5; i++) {
      await page.locator('.scw-steps button').nth(i).click()
      const hints = page.locator('.scw-step-hints')
      await expect(hints).not.toHaveAttribute('open', '')
      await hints.locator('summary').press('Enter')
      await expect(hints).toHaveAttribute('open', '')
      await expect(hints.locator('li')).toHaveCount(2)
    }
  }

  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=4')
  await page.reload()
  const manual = page.locator('.scw-manual')
  await manual.locator('summary').click()
  const note = '采购 30 斤：甲超市 4 × 30 = 120 元。'
  await page.getByLabel('我的计算过程或读图说明').fill(note)
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.manualCalculation).toBe(note)
  await page.reload()
  await expect(page.getByLabel('我的计算过程或读图说明')).toHaveValue(note)

  if (process.env.MMG_HINTS_SCREENSHOTS) {
    await page.locator('.scw-step-hints > summary').click()
    await page.screenshot({ path: process.env.MMG_HINTS_SCREENSHOTS + '/manual-light.png', animations: 'disabled' })
    await page.locator('.scw-step-hints > summary').click()
  }

  await page.locator('.scw-steps button').nth(4).click()
  await page.locator('.scw-final-results > summary').click()
  await expect(page.locator('.scw-final-results')).toContainText('120 元')
  await expect(page.locator('.scw-final-results')).toContainText(note)
  await expect(page.locator('.scw-report-body')).toContainText('我的手算与读图记录：' + note)
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.step).toBe(4)

  await page.getByRole('link', { name: '← 全部课堂案例' }).click()
  await expect(purchaseCard).toContainText('上次所在环节：第 5 步 · 回到实际')
  await expect(purchaseCard).toContainText('继续这个案例')
  await expect(tideCard).toContainText('上次所在环节：第 5 步 · 回到实际')
  if (process.env.MMG_HINTS_SCREENSHOTS) {
    await page.locator('.scw-list').screenshot({ path: process.env.MMG_HINTS_SCREENSHOTS + '/resume-light.png', animations: 'disabled' })
    await page.getByRole('button', { name: /深色模式/ }).click()
    await page.locator('.scw-list').screenshot({ path: process.env.MMG_HINTS_SCREENSHOTS + '/resume-dark.png', animations: 'disabled' })
  }
  await purchaseCard.click()
  await expect(stepHeading(page)).toHaveText('第 5 步 · 回到实际')
  await page.getByRole('button', { name: '清空本案草稿' }).click()
  await page.getByRole('button', { name: '确认清空' }).click()
  await expect.poll(async () => (await draftOf(page, 'junior-purchase'))?.manualCalculation ?? null).toBe(null)
  await page.getByRole('link', { name: '← 全部课堂案例' }).click()
  await expect(purchaseCard).toContainText('进入案例')
  await expect(purchaseCard.locator('.scw-case-progress')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('潮汐图在当前曲线或对照曲线超出默认范围时扩展纵轴', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mmg_secondary_case_draft_v1:senior-tide', JSON.stringify({
      version: 1, step: 3,
      params: { mean: 3, amplitude: 1.5, period: 12, peak: 4, windowStart: 19, windowEnd: 23 },
      baseline: { mean: 1.5, amplitude: 1.5, period: 12, peak: 4, windowStart: 19, windowEnd: 23 },
    }))
  })
  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=4')
  const svg = page.getByRole('img', { name: /潮高观测点与模型曲线/ })
  await expect(svg).toBeVisible()
  const points = await svg.locator('polyline').evaluateAll((lines) => lines.flatMap((line) =>
    line.getAttribute('points').trim().split(/\s+/).map((p) => Number(p.split(',')[1]))))
    expect(points.length).toBeGreaterThan(0)
    expect(Math.min(...points)).toBeGreaterThanOrEqual(24 - 0.001)
    expect(Math.max(...points)).toBeLessThanOrEqual(290 + 0.001)
  await expect(svg.locator('.scw-tick').filter({ hasText: /^4\.5$/ })).toHaveCount(1)
  await expect(svg.locator('.scw-tick').filter({ hasText: /^0$/ })).toHaveCount(2)
})
