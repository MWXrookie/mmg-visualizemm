import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学知识卡 v2（桌面端 1440px）：模块化渲染、采购图线型图例、周期卡不等间隔反馈、目录「上次看到」、v1 回归。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-v2-'))
  baseURL = `http://127.0.0.1:${port}`
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_LOCAL_ONLY: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
    stdio: 'ignore',
  })
  await expect
    .poll(async () => {
      try {
        const response = await fetch(`${baseURL}/api/health`)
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

const readerTitle = (page) => page.locator('.secondary-reader h3')
const CARDS = [
  ['purchase-variables', '变量与单位', '初中', 'comparison'],
  ['purchase-graph', '一次函数与图像交点', '初中', 'purchase-graph'],
  ['water-check', '估计值、实测值与误差', '初中', 'comparison'],
  ['budget-constraints', '约束与可行解', '高中', 'budget-constraints'],
  ['tide-cycle', '周期和周期性', '高中', 'tide-cycle'],
  ['tide-check', '误差与阈值判断', '高中', 'tide-check'],
]

test('模块化后原有 6 张卡片都能按地址打开，学段、正文与对应互动示例完整', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  for (const [id, title, level, demo] of CARDS) {
    await page.goto(baseURL + '/#/secondary/' + id)
    await expect(readerTitle(page)).toHaveText(title)
    await expect(page.locator('.secondary-reader .secondary-topic')).toContainText(level + ' · ')
    await expect(page.getByRole('button', { name: level, exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.secondary-reader .secondary-definition')).not.toBeEmpty()
    await expect(page.locator('.secondary-reader .lesson-check')).toBeVisible()
    const expectedDemo = demo === 'tide-check' ? 'comparison' : demo
    await expect(page.locator('.secondary-demo')).toHaveAttribute('data-demo', expectedDemo)
    await expect(page.locator('.secondary-demo')).not.toContainText('暂不可用')
    await expect(page.getByRole('navigation', { name: '相邻卡片' })).toBeVisible()
  }
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  expect(errors).toEqual([])
})

test('采购图有线型图例，区分甲的实线与乙的虚线', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/purchase-graph')
  const legend = page.getByRole('list', { name: '线型图例' })
  await expect(legend).toBeVisible()
  await expect(legend.locator('li')).toHaveText(['实线：甲的总价（圆点标记）', '虚线：乙的总价（方块标记）'])
  await expect(legend.locator('.secondary-line-solid')).toHaveCount(1)
  await expect(legend.locator('.secondary-line-dashed')).toHaveCount(1)
  // 图例样式与图中线型一致：甲为实线，乙为虚线
  const styles = await page.locator('.secondary-demo svg line').evaluateAll((lines) => lines.slice(0, 2).map((line) => getComputedStyle(line).strokeDasharray))
  expect(styles[0]).toBe('none')
  expect(styles[1]).not.toBe('none')
  const legendDash = await legend.locator('.secondary-line-dashed').evaluate((el) => getComputedStyle(el).borderTopStyle)
  expect(legendDash).toBe('dashed')
})

test('周期卡不等间隔模式只描述第二条标线的位置，随滑块变化', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tide-cycle')
  const status = page.locator('.secondary-demo [role=status]')
  const slider = page.getByRole('slider', { name: /标线间隔/ })
  await page.getByRole('button', { name: '不等间隔起伏' }).click()
  await expect(status).toHaveText('标线相隔 6 小时。第二条标线落在第 10 小时的观测点上，这里不是观测峰。')
  await slider.fill('4')
  await expect(status).toHaveText('标线相隔 4 小时。第二条标线落在第 8 小时的观测峰上。')
  await slider.fill('7')
  await expect(status).toHaveText('标线相隔 7 小时。第二条标线落在第 11 小时，位于第 10 小时和第 12 小时的两个观测点之间。')
  await slider.fill('10')
  await expect(status).toHaveText('标线相隔 10 小时。第二条标线落在第 14 小时的观测峰上。')
  await expect(page.locator('.secondary-demo')).not.toContainText('不足以支持固定周期')
  await expect(page.locator('.secondary-demo')).not.toContainText('相邻峰分别相隔')
  // 规则重复模式的反馈保持 v1 原样
  await page.getByRole('button', { name: '规则重复' }).click()
  await slider.fill('8')
  await expect(status).toHaveText('标线相隔 8 小时。两条标线对齐相邻的两个观测峰。')
  // 恢复初始状态同时还原曲线类型与滑块
  await page.getByRole('button', { name: '不等间隔起伏' }).click()
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('6')
  await expect(page.getByRole('button', { name: '规则重复' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '恢复初始状态' })).toBeDisabled()
})

test('目录「上次看到」标示最近打开的卡片，刷新后保留，且只出现一次', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(0)
  await page.getByRole('button', { name: /估计值、实测值与误差/ }).click()
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(page.locator('#secondary-card-water-check .secondary-last-viewed')).toHaveText('上次看到')
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(1)
  expect(await page.evaluate(() => localStorage.getItem('mmg_secondary_last_viewed_v1'))).toBe('water-check')

  await page.reload()
  await expect(page.locator('#secondary-card-water-check .secondary-last-viewed')).toHaveText('上次看到')

  // 通过「下一张」切换后，标示跟着移到新卡片
  await page.goto(baseURL + '/#/secondary/budget-constraints')
  await page.getByRole('navigation', { name: '相邻卡片' }).getByRole('button', { name: /下一张：周期和周期性/ }).click()
  await expect(readerTitle(page)).toHaveText('周期和周期性')
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('#secondary-card-tide-cycle .secondary-last-viewed')).toHaveText('上次看到')
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(1)
  await page.getByRole('button', { name: '初中', exact: true }).click()
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(0)
})

test('存储不可用或记录损坏时，目录照常显示且不出现「上次看到」', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.addInitScript(() => {
    const fail = () => { throw new DOMException('blocked', 'SecurityError') }
    Object.defineProperty(window, 'localStorage', { configurable: true, get: fail })
  })
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await page.getByRole('button', { name: /变量与单位/ }).click()
  await expect(readerTitle(page)).toHaveText('变量与单位')
  await page.getByRole('button', { name: '收藏卡片' }).click()
  await expect(page.getByRole('button', { name: '已收藏' })).toBeVisible()
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  // 存储写不进去时，本次打开期间仍可用内存中的记录标示；刷新后记录消失，页面不报错。
  await page.reload()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('记录指向不存在的卡片时不显示「上次看到」', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await page.evaluate(() => localStorage.setItem('mmg_secondary_last_viewed_v1', 'deleted-card'))
  await page.reload()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(0)
})

test('v1 回归：地址、浏览器后退、相邻卡片与收藏', async ({ page }) => {
  await page.goto(baseURL + '/#/home')
  await page.getByRole('link', { name: /中学生学习/ }).click()
  await page.getByRole('button', { name: /一次函数与图像交点/ }).click()
  await expect(page).toHaveURL(/#\/secondary\/purchase-graph$/)
  const quantity = page.getByRole('slider', { name: /采购量/ })
  for (let i = 0; i < 10; i++) await quantity.press('ArrowRight')
  await expect(page.locator('.secondary-demo [role=status]')).toContainText('甲 120 元，乙 120 元')
  await page.getByRole('button', { name: '收藏卡片' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mmg_secondary_favs_v1')))).toEqual(['purchase-graph'])
  await page.goBack()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('#secondary-card-purchase-graph')).toBeFocused()
  await page.getByRole('button', { name: /一次函数与图像交点/ }).click()
  await page.getByRole('navigation', { name: '相邻卡片' }).getByRole('button', { name: /下一张：估计值、实测值与误差/ }).click()
  await expect(readerTitle(page)).toHaveText('估计值、实测值与误差')
  await page.goBack()
  await expect(page.locator('.secondary-card-list')).toBeVisible()
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(1)
  expect(await page.evaluate(() => localStorage.getItem('mmg_secondary_last_viewed_v1'))).toBe('water-check')
  await expect(page.locator('.secondary-last-viewed')).toHaveCount(0)
  await page.goto(baseURL + '/#/secondary/tide-check')
  await expect(page.locator('.secondary-legend')).toHaveText('虚线：题设界线 2 米')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
