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

test('导航直达微实验室（6 枚 3×2 卡片），帕累托前沿滑块、预设与对照快照联动正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '原理微实验室' }).click()
  await expect(page.locator('.sml-page h1')).toHaveText('数学原理微实验室')
  await expect(page.locator('.sml-switch-card')).toHaveCount(6)
  await expect(page.locator('[data-lab="pareto"]')).toBeVisible()

  const initCost = await page.getByTestId('pareto-cost').textContent()
  await page.getByRole('button', { name: '设为对照快照' }).click()
  await expect(page.locator('.sml-snapshot-note')).toBeVisible()

  await page.getByRole('button', { name: '偏科被支配示例' }).click()
  await expect(page.getByTestId('pareto-status')).toContainText('被既有方案支配')
  const domCost = await page.getByTestId('pareto-cost').textContent()
  expect(domCost).not.toBe(initCost)

  await page.getByRole('button', { name: '恢复初始' }).click()
  await expect(page.getByTestId('pareto-cost')).toHaveText(initCost)
  await assertNoOverflow(page)
  expect(errors).toEqual([])
})

test('辛普森悖论微实验：默认触发反转，均衡抽样后平稳消解，且关联知识卡可跳转', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/simpson')
  await expect(page.locator('[data-lab="simpson"]')).toBeVisible()
  await expect(page.getByTestId('simpson-paradox-banner')).toContainText('辛普森悖论反转')
  await expect(page.getByTestId('simpson-combined-diff')).toContainText('-')

  await page.getByRole('button', { name: /均衡抽样/ }).click()
  await expect(page.getByTestId('simpson-paradox-banner')).toContainText('方向一致')
  await expect(page.getByTestId('simpson-combined-diff')).toContainText('+')

  await page.locator('.sml-card-link', { hasText: '抽样方式与样本偏差' }).click()
  await expect(page).toHaveURL(/#\/secondary\/sample-bias$/)
  expect(errors).toEqual([])
})

test('双波叠加与 Logistic 增长分叉切换正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/wave-growth')
  await expect(page.locator('[data-lab="wave-growth"]')).toBeVisible()

  await page.getByRole('button', { name: /同频相消干涉/ }).click()
  const destructivePeak = Number(await page.getByTestId('wave-peak').textContent())
  expect(destructivePeak).toBeLessThan(0.3)

  await page.getByRole('tab', { name: '有上限的增长（S 型与波动）' }).click()
  await expect(page.getByTestId('logistic-regime')).toContainText('S 型')
  await page.getByRole('button', { name: /周期 2 分叉振荡/ }).click()
  await expect(page.getByTestId('logistic-regime')).toContainText('周期 2')
  await assertNoOverflow(page)
  expect(errors).toEqual([])
})

test('微实验 4（蒙特卡洛收敛）：预设切换、1/√N 半宽缩小与池塘模式切换正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/monte-carlo')
  await expect(page.locator('[data-lab="monte-carlo"]')).toBeVisible()

  await page.getByRole('button', { name: /小样本剧烈波动/ }).click()
  const smallHalf = parseFloat((await page.getByTestId('mc-ci-half').textContent()).replace(/[^0-9.]/g, ''))
  await page.getByRole('button', { name: /高样本收敛/ }).click()
  const largeHalf = parseFloat((await page.getByTestId('mc-ci-half').textContent()).replace(/[^0-9.]/g, ''))
  expect(largeHalf).toBeLessThan(smallHalf * 0.25)

  // 切换到不规则池塘面积估算
  await page.getByRole('tab', { name: '不规则池塘面积' }).click()
  await expect(page.getByTestId('mc-estimate')).toContainText('m²')
  await assertNoOverflow(page)
  expect(errors).toEqual([])
})

test('微实验 5（食堂排队论）：临界拐点、过载失稳警示与增开窗口对照正常（含深色 1280px 校验）', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/queueing')
  await expect(page.locator('[data-lab="queueing"]')).toBeVisible()
  await expect(page.getByTestId('queue-status')).toContainText('临界拐点')

  // 过载积压预设触发发散警告
  await page.getByRole('button', { name: /过载积压/ }).click()
  await expect(page.getByTestId('queue-wq')).toHaveText('持续发散')
  await expect(page.getByTestId('queue-status')).toContainText('过载失稳')

  // 增开 1 个窗口恢复顺畅
  await page.getByRole('button', { name: /增开 1 个窗口/ }).click()
  await expect(page.getByTestId('queue-wq')).toContainText('分钟')

  // 深色模式 + 1280x800 零溢出
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.setViewportSize({ width: 1280, height: 800 })
  await assertNoOverflow(page)
  expect(errors).toEqual([])
})

test('微实验 6（校园应急路网）：直接点击边切换拥堵/封闭实时更新最短路与断联告警，全页零禁用词', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/network-flow')
  await expect(page.locator('[data-lab="network-flow"]')).toBeVisible()
  await expect(page.getByTestId('net-best-time')).toHaveText('9 分钟')

  // 直接点击中心主干道 e2（畅通 -> 拥堵 -> 封闭）
  const edgeE2 = page.locator('[data-edge-id="e2"]')
  await edgeE2.click()
  await expect(edgeE2).toHaveAttribute('data-edge-state', 'congested')
  await edgeE2.click()
  await expect(edgeE2).toHaveAttribute('data-edge-state', 'blocked')
  const reroutedTime = await page.getByTestId('net-best-time').textContent()
  expect(reroutedTime).not.toBe('9 分钟')

  // 点击 e13 与 e14 各两次将其封闭，验证全网断联告警
  await page.locator('[data-edge-id="e13"]').click()
  await page.locator('[data-edge-id="e13"]').click()
  await page.locator('[data-edge-id="e14"]').click()
  await page.locator('[data-edge-id="e14"]').click()
  await expect(page.getByTestId('net-best-time')).toHaveText('路径中断')
  await expect(page.getByTestId('net-status')).toContainText('网络已中断')

  // 恢复畅通
  await page.getByRole('button', { name: '恢复全部道路畅通' }).click()
  await expect(page.getByTestId('net-best-time')).toHaveText('9 分钟')

  // 1280x800 零溢出 & 零禁用词
  await page.setViewportSize({ width: 1280, height: 800 })
  await assertNoOverflow(page)
  const bodyText = await page.locator('.sml-page').innerText()
  expect(bodyText).not.toContain('猜一猜')
  expect(bodyText).not.toContain('猜测')
  expect(errors).toEqual([])
})
