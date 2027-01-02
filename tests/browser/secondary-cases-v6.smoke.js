import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例 v6（桌面端 1440px / 1280px）：6 个课堂案例（初中 3 + 高中 3）、两个新案例交互与教师教案同步。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-v6-'))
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
  await new Promise((r) => setTimeout(r, 250))
  if (dataDir) await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 }).catch(() => {})
})

test.use({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('案例列表展示 6 个课堂案例（初中 3 + 高中 3）且学生入口已收敛', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.sow-case-card')).toHaveCount(6)
  await expect(page.locator('.secondary-hub-bar')).not.toContainText('教师备课')

  await page.goto(baseURL + '/#/secondary/cases')
  await expect(page.locator('.scw-case-card')).toHaveCount(6)
  for (const title of ['上学通勤路线与候车时间权衡', '教室敞口杯热水冷却规律检验']) {
    await expect(page.locator('.scw-case-card').filter({ hasText: title })).toHaveCount(1)
  }
  expect(errors).toEqual([])
})

test('初中新案例 junior-commute：原始记录、交互图交点、滑块调参、报告导出与知识卡双向跳转', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/cases/junior-commute?step=2')
  await expect(page.locator('.scw-observations')).toBeVisible()
  await expect(page.locator('.scw-observations summary')).toContainText('6 条记录')
  await expect(page.locator('.scw-observations svg .scw-holdout')).toHaveCount(2)
  await expect(page.locator('.scw-original-data')).toContainText('当天候车（分钟）')

  await page.goto(baseURL + '/#/secondary/cases/junior-commute?step=4')
  await expect(page.locator('.scw-chart-commute svg')).toBeVisible()
  await expect(page.locator('.scw-chart-commute svg .scw-intersect')).toHaveCount(3)
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('骑行与公交（4 公里，20 分钟）')

  // 调整候车时间到 7 分钟，骑行与公交交点右移至 6 公里
  await page.getByRole('slider', { name: /公交候车时间/ }).fill('7')
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('骑行与公交（6 公里，28 分钟）')

  // 检查不含禁用词与代判词
  const text = await page.locator('.scw').innerText()
  for (const word of ['猜一猜', '猜测', '最佳方案', '最优方案']) expect(text).not.toContain(word)

  // 第 5 步导出课堂小报告
  await page.goto(baseURL + '/#/secondary/cases/junior-commute?step=5')
  await page.getByRole('button', { name: '复制 Markdown' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('上学通勤路线与候车时间权衡')
  expect(copied).toContain('骑行与公交')

  // 关联知识卡双向联动
  await page.goto(baseURL + '/#/secondary/purchase-variables')
  await expect(page.locator('.secondary-case-links')).toContainText('上学通勤路线与候车时间权衡')
  expect(errors).toEqual([])
})

test('高中新案例 senior-cooling：原始测温、适口区间带、留作检验残差、外推跌破室温提醒与导出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/cases/senior-cooling?step=2')
  await expect(page.locator('.scw-observations')).toBeVisible()
  await expect(page.locator('.scw-observations summary')).toContainText('10 条记录')
  await expect(page.locator('.scw-observations svg .scw-holdout')).toHaveCount(3)

  await page.goto(baseURL + '/#/secondary/cases/senior-cooling?step=4')
  await expect(page.locator('.scw-chart-cooling svg')).toBeVisible()
  await expect(page.locator('.scw-chart-cooling svg .scw-comfort-band')).toHaveCount(1)
  await expect(page.locator('.scw-chart-cooling svg .scw-extrap')).toHaveCount(1)
  await expect(page.locator('.scw-chart-cooling svg .scw-holdout')).toHaveCount(3)
  await expect(page.locator('.scw-table tbody tr.is-holdout')).toHaveCount(3)
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('经过 30 分钟')
  await expect(page.locator('.scw-reading[role="status"]')).not.toContainText('属于外推')

  // 拖到 55 分钟进入外推区，再拉到 60 分钟线性模型跌破 22 °C 室温并给出物理边界提示
  await page.getByRole('slider', { name: /查看时刻/ }).fill('55')
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('属于外推')
  await page.getByRole('slider', { name: /查看时刻/ }).fill('60')
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('15 °C')
  await expect(page.locator('.scw-reading[role="status"]')).toContainText('低于室温 22 °C')

  // 第 5 步导出课堂小报告
  await page.goto(baseURL + '/#/secondary/cases/senior-cooling?step=5')
  await page.getByRole('button', { name: '复制 Markdown' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('教室敞口杯热水冷却规律检验')
  expect(copied).toContain('牛顿冷却模型')

  // 关联知识卡双向联动
  await page.goto(baseURL + '/#/secondary/growth-compare')
  await expect(page.locator('.secondary-case-links').first()).toContainText('教室敞口杯热水冷却规律检验')
  expect(errors).toEqual([])
})

test('教师备课台包含两个新案例的 45 分钟教案与核对表，深浅色及 1280px 无横向溢出', async ({ page }) => {
  const errors = collectErrors(page)
  for (const [id, keyword] of [['junior-commute', '上学通勤路线与候车时间权衡'], ['senior-cooling', '教室敞口杯热水冷却规律检验']]) {
    await page.goto(baseURL + '/#/secondary/teacher/' + id + '?mode=teacher')
    await expect(page.locator('.stg')).toContainText(keyword)
    await expect(page.locator('.stg')).toContainText('45 分钟')
    await expect(page.locator('.stg-table-num tbody tr').first()).toBeVisible()
  }

  // 深色主题与 1280px 检查
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const hash of ['#/secondary/cases', '#/secondary/cases/junior-commute?step=4', '#/secondary/cases/senior-cooling?step=4']) {
      await page.goto(baseURL + '/' + hash)
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, hash + ' at ' + width).toBeLessThanOrEqual(1)
    }
  }
  expect(errors).toEqual([])
})
