import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学小数据探索与模型对照工坊（桌面端 1440px）：
// 覆盖导航、教学数据集切换、CSV 粘贴导入、留作检验切换、多模型滑块调节、Markdown 导出、深色模式与零报错。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-explorer-'))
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

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('从中学目录导航进入工坊、切换教学数据集、调节多模型并导出 Markdown', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '小数据探索工坊' }).click()
  await expect(page).toHaveURL(/#\/secondary\/explorer$/)
  await expect(page.locator('#sde-title')).toHaveText('小数据探索与模型对照工坊')

  // 不得出现「猜一猜」
  const bodyText = await page.locator('.sde-page').innerText()
  expect(bodyText).not.toContain('猜一猜')

  // 切换到「快递重量与运费」教学数据集
  await page.locator('.sde-ds-pill', { hasText: '快递重量与运费' }).click()
  await expect(page.locator('#sde-chart-heading')).toContainText('快递重量与运费')
  // 默认 queryX = 12 超出 [0.5, 10]，应显示外推阴影区
  await expect(page.locator('.sde-extrap-zone')).toHaveCount(2)
  await expect(page.locator('.sde-range-pill.is-extrap')).toContainText('外推')

  // 开启 3 个模型同屏对比（一次线性、分段折线、二次函数）
  await page.locator('.sde-model-chip', { hasText: '二次函数' }).click()
  await expect(page.locator('.sde-curve')).toHaveCount(3)

  // 调节一次线性斜率滑块
  const slopeInput = page.locator('input[aria-label="一次线性 斜率 a 数值"]')
  await slopeInput.fill('3.4')
  await expect(page.locator('.sde-param-card.sde-line-linear .sde-eq')).toContainText('3.4x')

  // 切换第 3 行的留作检验状态
  const holdoutBox = page.locator('input[aria-label="第 3 行留作检验"]')
  await expect(holdoutBox).not.toBeChecked()
  await holdoutBox.check()
  await expect(holdoutBox).toBeChecked()
  await expect(page.locator('.sde-point-holdout')).toHaveCount(3)

  // 填写观察记录并复制 Markdown
  await page.locator('.sde-note-input').fill('5 kg 之后续重单价下降，分段折线在检验点上的预测减观测更小。')
  await page.getByRole('button', { name: '复制 Markdown 实验记录' }).click()
  await expect(page.locator('.sde-export-status')).toContainText('已复制')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('快递重量与运费（教学数据集）')
  expect(copied).toContain('预测减观测')
  expect(copied).toContain('5 kg 之后续重单价下降')

  // 无横向溢出、零报错
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('粘贴自定义 CSV 数据（含错误校验与正常载入）并支持深色模式', async ({ page }) => {
  const errors = collectErrors(page)
  await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))
  await page.goto(baseURL + '/#/secondary/explorer')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // 打开粘贴面板，先输入坏数据检查报错不崩溃
  await page.getByRole('button', { name: '粘贴 CSV / TSV 数据' }).click()
  await page.locator('.sde-paste-input').fill('时间(分),水温(°C)\n0,92\n坏行,abc')
  await page.getByRole('button', { name: '解析并载入数据' }).click()
  await expect(page.locator('.sde-feedback.is-err')).toContainText('第 3 行')

  // 输入有效 CSV（含第 3 列留作检验标记）
  await page.locator('.sde-paste-input').fill([
    '时间(分),水温(°C),留作检验',
    '0,92,0',
    '2,81,0',
    '4,72,0',
    '6,64,1',
    '8,57,0',
    '10,52,1',
  ].join('\n'))
  await page.getByRole('button', { name: '解析并载入数据' }).click()
  await expect(page.locator('.sde-feedback.is-ok')).toContainText('已导入 6 行数据')
  await expect(page.locator('.sde-point-holdout')).toHaveCount(2)
  await expect(page.locator('.sde-point-obs')).toHaveCount(4)

  // 开启指数增长模型与一次线性同屏对比
  await page.locator('.sde-model-chip', { hasText: '指数增长' }).click()
  await expect(page.locator('.sde-curve.sde-line-exponential')).toHaveCount(1)

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})
