import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学小数据探索与模型对照工坊 2.0（桌面端 1440px & 1280px）：
// 覆盖 6 组教学数据集、同步残差茎叶图、±20% 参数敏感性扫描、本地 CSV 上传、SVG 图表导出、深色模式与零报错。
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

test('从中学目录导航进入工坊、6 组教学数据集、残差茎叶图、敏感性扫描、SVG 与 Markdown 导出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '数据与微实验' }).click()
  await expect(page).toHaveURL(/#\/secondary\/explorer$/)
  await expect(page.locator('#sde-title')).toHaveText('小数据探索与模型对照工坊')

  // 应有 6 组教学数据集按钮，且不得出现「猜一猜」/「猜测」
  await expect(page.locator('.sde-ds-pill')).toHaveCount(6)
  const bodyText = await page.locator('.sde-page').innerText()
  expect(bodyText).not.toContain('猜一猜')
  expect(bodyText).not.toContain('猜测')

  // 切换到新增数据集「校园食堂窗口排队等待时间」
  await page.locator('.sde-ds-pill', { hasText: '校园食堂窗口排队等待时间' }).click()
  await expect(page.locator('#sde-chart-heading')).toContainText('校园食堂窗口排队等待时间')

  // 切换到「快递重量与运费」教学数据集
  await page.locator('.sde-ds-pill', { hasText: '快递重量与运费' }).click()
  await expect(page.locator('#sde-chart-heading')).toContainText('快递重量与运费')
  await expect(page.locator('.sde-extrap-zone')).toHaveCount(2)
  await expect(page.locator('.sde-range-pill.is-extrap')).toContainText('外推')

  // 残差茎叶图渲染，并区分留作检验点（空心橙圈）
  const residualPlot = page.locator('[data-testid="residual-stem-plot"]')
  await expect(residualPlot).toBeVisible()
  const holdoutStems = residualPlot.locator('.sde-stem-group[data-holdout="true"]')
  expect(await holdoutStems.count()).toBeGreaterThanOrEqual(2)
  const firstStemLine = residualPlot.locator('.sde-stem-line.sde-line-linear').first()
  const y2Before = await firstStemLine.getAttribute('y2')

  // 调节一次线性斜率，残差茎叶图应实时更新
  const slopeInput = page.locator('input[aria-label="一次线性 斜率 a 数值"]')
  await slopeInput.fill('3.8')
  await expect(page.locator('.sde-param-card.sde-line-linear .sde-eq')).toContainText('3.8x')
  const y2After = await firstStemLine.getAttribute('y2')
  expect(y2After).not.toBe(y2Before)

  // 参数敏感性扫描渲染 9 个扫描点，切换参数后曲线更新
  const sweepSection = page.locator('[data-testid="sensitivity-sweep"]')
  await expect(sweepSection).toBeVisible()
  await expect(sweepSection.locator('.sde-sweep-pt')).toHaveCount(9)
  const calCurve = sweepSection.locator('.sde-sweep-curve-cal')
  const calPathBefore = await calCurve.getAttribute('d')
  await sweepSection.locator('select[aria-label="敏感性扫描参数"]').selectOption('b')
  const calPathAfter = await calCurve.getAttribute('d')
  expect(calPathAfter).not.toBe(calPathBefore)

  // 一键导出 SVG 图表
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '导出 SVG 图表' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.svg$/)
  const svgPath = await download.path()
  if (svgPath) {
    const svgText = await readFile(svgPath, 'utf8')
    expect(svgText).toContain('<svg')
    expect(svgText).toContain('http://www.w3.org/2000/svg')
  }
  await expect(page.locator('.sde-chart-export-status')).toContainText('已导出')

  // 开启 3 个模型同屏对比（一次线性、分段折线、二次函数）
  await page.locator('.sde-model-chip', { hasText: '二次函数' }).click()
  await expect(page.locator('.sde-curve')).toHaveCount(3)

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

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('粘贴与本地上传 CSV 数据、深色模式与 1280px 视口零溢出零报错', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))
  await page.goto(baseURL + '/#/secondary/explorer')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // 本地上传 CSV 文件
  const csvPayload = [
    '时长(分),心率(次/分),留作检验',
    '1,88,0',
    '3,104,0',
    '5,118,1',
    '7,129,0',
    '9,138,1',
  ].join('\n')
  await page.locator('input[type="file"][aria-label="上传 CSV 或 TSV 文件"]').setInputFiles({
    name: 'campus-run.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csvPayload, 'utf8'),
  })
  await expect(page.locator('.sde-upload-feedback.is-ok')).toContainText('已从「campus-run.csv」导入 5 行数据')
  await expect(page.locator('.sde-point-holdout')).toHaveCount(2)
  await expect(page.locator('.sde-point-obs')).toHaveCount(3)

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

  // 切换到「社区共享单车逐月骑行量」验证深色模式残差图与敏感性图
  await page.locator('.sde-ds-pill', { hasText: '社区共享单车逐月骑行量' }).click()
  await expect(page.locator('[data-testid="residual-stem-plot"]')).toBeVisible()
  await expect(page.locator('[data-testid="sensitivity-sweep"]')).toBeVisible()

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('Explorer 3.0 双模型同图对照、调参/外推分割滑块与客观指标卡（浅色 1440px & 深色 1280px）', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/explorer')

  await page.locator('.sde-ds-pill', { hasText: '社区共享单车逐月骑行量' }).click()
  const studioBar = page.locator('[data-testid="explorer-studio-bar"]')
  await expect(studioBar).toBeVisible()

  await studioBar.locator('select[aria-label="主模型 A"]').selectOption('linear')
  await studioBar.locator('select[aria-label="对照模型 B"]').selectOption('exponential')
  await studioBar.locator('[data-testid="fit-ab-btn"]').click()

  await expect(page.locator('.sde-curve.sde-role-primary')).toHaveCount(1)
  await expect(page.locator('.sde-curve.sde-role-compare')).toHaveCount(1)

  const metrics = page.locator('[data-testid="multimodel-metrics"]')
  await expect(metrics.locator('[data-testid="metric-card-primary"]')).toContainText('一次线性')
  await expect(metrics.locator('[data-testid="metric-card-compare"]')).toContainText('指数增长')
  await expect(metrics.locator('[data-testid="complexity-note"]')).toBeVisible()

  const splitSlider = studioBar.locator('input[aria-label="留作外推检验点数"]')
  await splitSlider.fill('3')
  await expect(studioBar.locator('[data-testid="holdout-split-readout"]')).toContainText('调参区 7 点 · 留作检验 3 点')
  await expect(page.locator('[data-testid="holdout-extrap-zone"]')).toBeVisible()
  await expect(page.locator('.sde-point-holdout')).toHaveCount(3)
  await expect(page.locator('.sde-point-obs')).toHaveCount(7)

  await studioBar.locator('select[aria-label="对照模型 B"]').selectOption('none')
  await expect(metrics.locator('[data-testid="metric-card-compare"]')).toHaveCount(0)
  await expect(page.locator('.sde-curve.sde-role-primary')).toHaveCount(1)

  const lightOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(lightOverflow).toBeLessThanOrEqual(1)
  const textLight = await page.locator('.sde-page').innerText()
  expect(textLight).not.toContain('猜一猜')
  expect(textLight).not.toContain('猜测')
  expect(textLight).not.toContain('最佳模型')

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.evaluate(() => {
    localStorage.setItem('mmg_theme_v1', 'dark')
    document.documentElement.setAttribute('data-theme', 'dark')
  })
  await page.locator('.sde-ds-pill', { hasText: '操场单摆摆长与摆动周期' }).click()
  await studioBar.locator('select[aria-label="主模型 A"]').selectOption('power')
  await studioBar.locator('select[aria-label="对照模型 B"]').selectOption('quadratic')
  await splitSlider.fill('2')
  await expect(page.locator('[data-testid="holdout-extrap-zone"]')).toBeVisible()
  await expect(metrics.locator('[data-testid="metric-card-primary"]')).toContainText('幂函数')

  const darkOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(darkOverflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})
