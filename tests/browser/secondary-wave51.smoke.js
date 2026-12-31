import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学板块交互式数学原理微实验室（全部 6 个微实验，桌面端 1440px / 1280px，浅色 + 深色）：
// 覆盖导航入口、6 个微实验切换与参数联动、直接点击图论道路切换状态、快照对照、关联知识卡跳转、零溢出与零报错。
let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-labs-'))
  baseURL = 'http://127.0.0.1:' + port
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      MMG_TEST_SERVER: '1',
      MMG_LOCAL_ONLY: '1',
      MMG_DATA_DIR: dataDir,
      MMG_FORCE_LOCAL_EMBEDDING: '1',
    },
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

test.use({ viewport: { width: 1440, height: 900 } })


function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push('console: ' + message.text())
  })
  return errors
}

async function assertNoOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}


const temperature = '一天气温变化'

test('Wave 5.1 排队图例、临界状态与两档桌面视口标注不重叠', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/queueing')
  const lab = page.locator('[data-lab="queueing"]')
  await expect(page.getByTestId('queue-lq-legend')).toHaveText('稳态平均排队人数 Lq（长期平均，单次 60 分钟曲线不必贴近）')
  await expect(page.getByTestId('queue-status')).toContainText('增开 1 个窗口后，Wq 变为多少？')

  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport)
    await page.getByRole('button', { name: /过载积压/ }).click()
    await expect(page.getByTestId('queue-status')).toContainText('队列持续积压')
    await expect(lab.locator('.sml-callout-label').filter({ hasText: '仿真峰值' })).toHaveCount(1)
    await expect(page.getByTestId('queue-lq-legend')).toHaveCount(0)
    for (const critical of [false, true]) {
      if (critical) {
        await lab.getByRole('button', { name: '2 窗', exact: true }).click()
        await page.locator('#q-mu').fill('2.5')
        await page.locator('#q-lambda').fill('5')
        await expect(page.getByTestId('queue-rho')).toHaveText('100%')
        await expect(page.getByTestId('queue-status')).toContainText('长期无稳定平均队长，队列会随机起伏')
        await expect(page.getByTestId('queue-status')).not.toContainText('持续积压')
        await expect(lab).not.toContainText('净积压')
      }
      const svg = lab.locator('svg.sml-svg').first()
      const knee = await svg.locator('text').filter({ hasText: /^拐点区$/ }).boundingBox()
      const red = await svg.locator('text.sml-point-label').filter({ hasText: /^ρ=/ }).boundingBox()
      expect(knee).not.toBeNull()
      expect(red).not.toBeNull()
      const overlap = knee.x < red.x + red.width && red.x < knee.x + knee.width &&
        knee.y < red.y + red.height && red.y < knee.y + knee.height
      expect(overlap).toBe(false)
      await assertNoOverflow(page)
      if (process.env.MMG_WAVE51_SCREENSHOTS) {
        await lab.locator('.sml-stage-card').screenshot({
          path: process.env.MMG_WAVE51_SCREENSHOTS + '/queue-' + viewport.width + '-' + (critical ? 'critical' : 'overload') + '.png',
        })
      }
    }
    await page.getByRole('button', { name: /临界拐点/ }).click()
    await expect(page.getByTestId('queue-lq-legend')).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Wave 5.1 探索工坊显示排除点数、对数拟合说明并按模型限制分割', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/explorer')
  await page.locator('.sde-ds-pill', { hasText: temperature }).click()
  const primary = page.locator('select[aria-label="主模型 A"]')
  const compare = page.locator('select[aria-label="对照模型 B"]')
  await expect(page.getByTestId('log-fit-note')).toHaveCount(0)

  await primary.selectOption('power')
  await compare.selectOption('linear')
  await expect(page.getByTestId('log-fit-note')).toContainText('对数坐标最小二乘，非原尺度直接 OLS')
  await page.getByTestId('fit-ab-btn').click()
  await expect(page.locator('.sde-studio-notice[role="status"]')).toContainText('幂函数（已排除 1 个 x≤0 或 y≤0 的点）')
  await expect(page.getByTestId('metric-card-primary').locator('.is-holdout')).toContainText('留作留出检验区')

  await page.locator('input[type="file"][aria-label="上传 CSV 或 TSV 文件"]').setInputFiles({
    name: 'small.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('x,y\n1,2\n2,4\n3,5\n4,8\n5,10\n6,12', 'utf8'),
  })
  await primary.selectOption('linear')
  await compare.selectOption('none')
  await expect(page.getByTestId('log-fit-note')).toHaveCount(0)
  const slider = page.locator('#sde-tail-holdout-slider')
  await expect(slider).toHaveAttribute('max', '4')
  await slider.fill('4')
  await expect(page.getByTestId('metric-card-primary').locator('.is-holdout')).toContainText('留作外推检验区')
  await compare.selectOption('quadratic')
  await expect(slider).toHaveAttribute('max', '3')
  await expect(page.getByTestId('holdout-split-readout')).toContainText('调参区 3 点 · 留作检验 3 点')
  await compare.selectOption('piecewise')
  await expect(slider).toHaveAttribute('max', '2')
  await expect(page.getByTestId('holdout-split-readout')).toContainText('调参区 4 点 · 留作检验 2 点')
  expect(errors).toEqual([])
})

test('Wave 5.1 对比台分布图扩大圆点交互区域', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/compare/senior-cooling')
  await page.getByRole('button', { name: '载入 6 组课堂演示样例' }).click()
  const hits = page.locator('.sgc-dist-dot-group .sgc-dist-dot-hit')
  await expect(hits).toHaveCount(6)
  await expect(hits.first()).toHaveAttribute('r', '16')
  await expect(hits.first()).toHaveAttribute('fill', 'transparent')
  await hits.first().scrollIntoViewIfNeeded()
  const point = await hits.first().evaluate((el) => {
    const p = new DOMPoint(Number(el.getAttribute('cx')), Number(el.getAttribute('cy')) - 13).matrixTransform(el.getScreenCTM())
    return { x: p.x, y: p.y }
  })
  await page.mouse.move(point.x, point.y)
  await expect(page.locator('.sgc-dist-tooltip')).toHaveCount(1)
  await page.mouse.click(point.x, point.y)
  await expect(page.locator('.sgc-dist-selected-bar')).toBeVisible()
  expect(errors).toEqual([])
})
