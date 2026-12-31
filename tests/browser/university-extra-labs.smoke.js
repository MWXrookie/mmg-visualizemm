import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { once } from 'node:events'

let processHandle, dataDir, baseURL
const SCREEN_DIR = path.resolve('handoff/screens')

test.beforeAll(async () => {
  await mkdir(SCREEN_DIR, { recursive: true })
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-xl-'))
  baseURL = `http://127.0.0.1:${port}`
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
    stdio: 'ignore',
  })
  await expect
    .poll(
      async () => {
        try {
          const response = await fetch(`${baseURL}/api/health`)
          return response.ok && response.headers.get('x-mmg-test-pid') === String(processHandle.pid)
        } catch {
          return false
        }
      },
      { timeout: 15000 },
    )
    .toBe(true)
})

test.afterAll(async () => {
  if (processHandle && processHandle.exitCode === null) {
    const exited = once(processHandle, 'exit')
    processHandle.kill()
    await exited
  }
  if (dataDir && path.dirname(dataDir) === path.resolve(tmpdir()) && path.basename(dataDir).startsWith('mmg-xl-')) {
    await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
  }
})

async function attachErrorGuards(page) {
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text())
  })
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message))
  return errors
}

async function assertNoHorizontalOverflow(page) {
  const ok = await page.evaluate(() => {
    const rootOk = document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
    const dialog = document.querySelector('dialog[open] .u-scroll')
    const dialogOk = !dialog || dialog.scrollWidth <= dialog.clientWidth + 1
    return rootOk && dialogOk
  })
  expect(ok).toBe(true)
}

test('3 个总纲建模实验室在 1440×900 浅/深色下渲染清晰并支持就地调整、逐步回看与多轨迹对比', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/university/experiments')

  const shelf = page.locator('.u-extra-labs-shelf')
  await expect(shelf).toBeVisible()
  await expect(shelf.locator('.u-extra-lab-card')).toHaveCount(13)

  // 1) Lab A: 贝叶斯序贯更新（就地调整、快照旧参数失效标示、逐步回看）
  await shelf.locator('.u-extra-lab-card').filter({ hasText: '贝叶斯序贯更新' }).click()
  const dialog = page.locator('dialog[open]')
  await expect(dialog.locator('[data-extra-lab="bayesian"]')).toBeVisible()
  await expect(dialog).toContainText('16.1%')
  await expect(dialog).toContainText('78.5%')

  // 记录当前观察 → 修改预设 → 确认出现「已基于旧参数 · 需重新核对」并可回溯
  await dialog.getByRole('button', { name: '+ 记录当前观察' }).click()
  await expect(dialog).toContainText('与当前参数一致')
  await dialog.getByRole('button', { name: '10% 高危人群复筛' }).click()
  await expect(dialog).toContainText('已基于旧参数 · 需重新核对')
  await dialog.getByRole('button', { name: '恢复此参数' }).click()
  await expect(dialog).toContainText('16.1%')

  // 逐步回看证据流
  await dialog.locator('.xl-playback-bar').getByRole('button', { name: '◀ 上一步' }).click()
  await expect(dialog).toContainText('第 2 步')
  await assertNoHorizontalOverflow(page)
  await dialog.locator('.u-scroll').evaluate((el) => { el.scrollTop = 285 })
  await page.screenshot({ path: path.join(SCREEN_DIR, 'uni-lab-bayesian-1440.png') })
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  // 2) Lab C: 马尔可夫链（多轨迹种子重演、逐步回看、周期振荡未收敛反例）
  await shelf.locator('.u-extra-lab-card').filter({ hasText: '马尔可夫链' }).click()
  await expect(dialog.locator('[data-extra-lab="markov-chain"]')).toBeVisible()
  await dialog.getByRole('button', { name: '初始分布无关性验证' }).click()
  await expect(dialog).toContainText('唯一稳态')
  await dialog.getByRole('button', { name: /换种子重演/ }).click()
  await dialog.getByRole('button', { name: '◀ 上一步' }).first().click()
  await expect(dialog).toContainText('t = 24')
  await dialog.getByRole('button', { name: '周期振荡反例（不收敛）' }).click()
  await expect(dialog).toContainText('周期振荡 / 未收敛')
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SCREEN_DIR, 'uni-lab-markov-1440.png') })
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  // 3) 切换深色模式 → Lab B: 正则化路径（病态爆炸反例 + 条件对照）
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await shelf.locator('.u-extra-lab-card').filter({ hasText: '正则化路径' }).click()
  await expect(dialog.locator('[data-extra-lab="ridge"]')).toBeVisible()
  await expect(dialog).toContainText('2D 参数空间')
  await dialog.getByRole('button', { name: /病态共线性爆炸反例/ }).click()
  await expect(dialog).toContainText('病态爆炸')
  await assertNoHorizontalOverflow(page)
  await dialog.locator('.u-scroll').evaluate((el) => { el.scrollTop = 310 })
  await page.screenshot({ path: path.join(SCREEN_DIR, 'uni-lab-regularization-dark-1440.png') })
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  expect(errors).toEqual([])
})

test('1280×800 下卡片 ⇄ 实验室原位往返保持实验进度并展示返回条（总纲 §1.3）', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(baseURL + '/#/university')

  await page.locator('.u-entry').filter({ hasText: '条件概率与贝叶斯公式' }).first().click()
  const dialog = page.locator('dialog[open]')
  await expect(dialog).toContainText('进入建模实验室 →')
  await expect(dialog).toContainText('可跳过 · 不强制打分')

  await dialog.getByRole('button', { name: '进入建模实验室 →' }).click()
  await expect(dialog.locator('[data-extra-lab="bayesian"]')).toBeVisible()
  await dialog.getByRole('button', { name: '10% 高危人群复筛' }).click()
  await expect(dialog).toContainText('67.9%')
  await assertNoHorizontalOverflow(page)

  // 跳回知识卡片并验证保留实验进度返回条
  await dialog.getByRole('button', { name: '← 返回知识卡片查看公式' }).click()
  await expect(dialog.locator('[data-extra-lab="bayesian"]')).toHaveCount(0)
  await expect(dialog.locator('.u-lab-return-banner')).toBeVisible()

  // 一键回到刚才的实验位置，验证状态完整保留
  await dialog.getByRole('button', { name: '回到刚才的实验位置 →' }).click()
  await expect(dialog.locator('[data-extra-lab="bayesian"]')).toBeVisible()
  await expect(dialog.getByRole('button', { name: '10% 高危人群复筛' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog).toContainText('67.9%')

  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await assertNoHorizontalOverflow(page)
  expect(errors).toEqual([])
})

test('prefers-reduced-motion 静态对照视图与 390×844 窄屏无横向溢出', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL + '/#/university/experiments')

  const shelf = page.locator('.u-extra-labs-shelf')
  await shelf.locator('.u-extra-lab-card').filter({ hasText: '马尔可夫链' }).click()
  const dialog = page.locator('dialog[open]')
  await expect(dialog.locator('[data-extra-lab="markov-chain"]')).toBeVisible()
  // reduced-motion 下自动呈现静态关键步对照视图且不提供自动播放按钮
  await expect(dialog.locator('[data-reduced-motion-view="markov-chain"]')).toBeVisible()
  await expect(dialog.getByRole('button', { name: '▶ 播放演化' })).toHaveCount(0)
  await assertNoHorizontalOverflow(page)
  expect(errors).toEqual([])
})


test('第四批 4 个实验室可从目录打开并返回知识卡片，保留实验进度入口', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/university/experiments')
  const shelf = page.locator('.u-extra-labs-shelf')
  const dialog = page.locator('dialog[open]')
  const batch4 = [
    { match: '整数规划', cardId: 'integer-programming', expectText: '分支定界' },
    { match: '微分方程', cardId: 'differential-equation', expectText: 'SIR' },
    { match: '离散事件仿真', cardId: 'discrete-events', expectText: '离散事件' },
    { match: '决策树', cardId: 'decision-tree', expectText: '决策树' },
  ]
  for (const item of batch4) {
    await shelf.locator('.u-extra-lab-card').filter({ hasText: item.match }).first().click()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(item.expectText)
    await assertNoHorizontalOverflow(page)
    await dialog.getByRole('button', { name: '← 返回知识卡片查看公式' }).click()
    await expect(dialog.locator('[data-rich-card="' + item.cardId + '"]')).toBeVisible()
    await expect(dialog.locator('.u-lab-return-banner')).toBeVisible()
    await dialog.getByRole('button', { name: '回到刚才的实验位置 →' }).click()
    await expect(dialog).toContainText(item.expectText)
    await dialog.getByRole('button', { name: /返回卡片/ }).click()
    await expect(dialog).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
