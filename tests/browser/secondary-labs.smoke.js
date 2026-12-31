import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学板块交互式数学原理微实验室（桌面端 1440px / 1280px，浅色 + 深色）：
// 覆盖导航入口、3 个微实验切换与参数联动、辛普森悖论反转与消解、快照对照、关联知识卡跳转、零溢出与零报错。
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

test('导航直达微实验室，帕累托前沿滑块、预设与对照快照联动正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '原理微实验室' }).click()
  await expect(page.locator('.sml-page h1')).toHaveText('数学原理微实验室')
  await expect(page.locator('[data-lab="pareto"]')).toBeVisible()

  const initCost = await page.getByTestId('pareto-cost').textContent()
  await page.getByRole('button', { name: '设为对照快照' }).click()
  await expect(page.locator('.sml-snapshot-note')).toBeVisible()

  // 切换到「偏科被支配示例」，应明确显示被支配
  await page.getByRole('button', { name: '偏科被支配示例' }).click()
  await expect(page.getByTestId('pareto-status')).toContainText('被既有方案支配')
  const domCost = await page.getByTestId('pareto-cost').textContent()
  expect(domCost).not.toBe(initCost)

  // 恢复初始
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

  // 点击均衡抽样预设，悖论消解
  await page.getByRole('button', { name: /均衡抽样/ }).click()
  await expect(page.getByTestId('simpson-paradox-banner')).toContainText('方向一致')
  await expect(page.getByTestId('simpson-combined-diff')).toContainText('+')

  // 点击关联知识卡跳转
  await page.locator('.sml-card-link', { hasText: '抽样方式与样本偏差' }).click()
  await expect(page).toHaveURL(/#\/secondary\/sample-bias$/)
  expect(errors).toEqual([])
})

test('双波相位叠加与 Logistic 增长分叉切换、深色主题与 1280px 零溢出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/labs/wave-growth')
  await expect(page.locator('[data-lab="wave-growth"]')).toBeVisible()

  // 双波同频相消干涉
  await page.getByRole('button', { name: /同频相消干涉/ }).click()
  const destructivePeak = Number(await page.getByTestId('wave-peak').textContent())
  expect(destructivePeak).toBeLessThan(0.3)

  // 切换到 Logistic 增长分叉
  await page.getByRole('tab', { name: 'Logistic 增长分叉' }).click()
  await expect(page.getByTestId('logistic-regime')).toContainText('S 型')
  await page.getByRole('button', { name: /周期 2 分叉振荡/ }).click()
  await expect(page.getByTestId('logistic-regime')).toContainText('周期 2')

  // 深色模式 + 1280x800 零溢出校验
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.setViewportSize({ width: 1280, height: 800 })
  await assertNoOverflow(page)

  // 切回辛普森悖论在深色 1280px 下校验零溢出
  await page.locator('[data-lab-tab="simpson"]').click()
  await expect(page.locator('[data-lab="simpson"]')).toBeVisible()
  await assertNoOverflow(page)

  // 页面全文不得出现禁用词
  const bodyText = await page.locator('.sml-page').innerText()
  expect(bodyText).not.toContain('猜一猜')
  expect(bodyText).not.toContain('猜测')
  expect(errors).toEqual([])
})
