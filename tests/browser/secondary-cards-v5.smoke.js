import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学知识卡 v5（桌面端 1440px 与 1280px）：新增 4 张互动知识卡，初中、高中各 6 张，共 12 张。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-cards-v5-'))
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

test.use({ viewport: { width: 1440, height: 900 } })

const readerTitle = (page) => page.locator('.secondary-reader h3')
const NEW_CARDS = [
  ['ratio-scale', '比例缩放与地图尺', '初中'],
  ['sample-bias', '抽样方式与样本偏差', '初中'],
  ['optimization-tradeoff', '双目标权衡与可行域', '高中'],
  ['periodic-phase', '相位平移与叠加波动', '高中'],
]

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('目录按学段各显示 12 张卡片，包含 4 张新卡', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await expect(page.locator('.secondary-card-list')).toContainText('比例缩放与地图尺')
  await expect(page.locator('.secondary-card-list')).toContainText('抽样方式与样本偏差')
  await expect(page.locator('.secondary-card-list .lesson-cover svg path').first()).toBeVisible()
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await expect(page.locator('.secondary-card-list')).toContainText('双目标权衡与可行域')
  await expect(page.locator('.secondary-card-list')).toContainText('相位平移与叠加波动')
  expect(await page.locator('.secondary-card-list .lesson-cover svg').evaluateAll((svgs) => svgs.every((svg) => svg.querySelector('path')))).toBe(true)
  expect(errors).toEqual([])
})

for (const [id, title, level] of NEW_CARDS) {
  test('新卡「' + title + '」可按地址打开，图形与封面正常', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto(baseURL + '/#/secondary/' + id)
    await expect(readerTitle(page)).toHaveText(title)
    await expect(page.locator('.secondary-reader .secondary-topic')).toContainText(level + ' · ')
    await expect(page.locator('.secondary-demo')).toHaveAttribute('data-demo', id)
    await expect(page.locator('.secondary-demo svg.demo-svg')).toBeVisible()
    expect(await page.locator('.secondary-demo svg.demo-svg *').count()).toBeGreaterThan(10)
    await expect(page.locator('.secondary-demo')).not.toContainText('暂不可用')
    await expect(page.locator('.secondary-library')).not.toContainText('猜一猜')
    await expect(page.locator('.secondary-library')).not.toContainText('猜测')
    await expect(page.getByRole('navigation', { name: '相邻卡片' })).toContainText(level)
    expect(await noOverflow(page)).toBe(true)
    expect(errors).toEqual([])
  })
}

test('比例缩放与地图尺：边长倍数与面积倍数分别读出，恢复初始', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/ratio-scale')
  const status = page.locator('.secondary-demo [role=status]')
  const slider = page.getByRole('slider', { name: /缩放倍数/ })
  await expect(slider).toHaveValue('1')
  await expect(status).toContainText('边长变为原来的 1 倍，面积变为原来的 1 倍')
  await slider.fill('2')
  await expect(status).toContainText('边长变为原来的 2 倍，面积变为原来的 4 倍（2 × 2 = 4）')
  await expect(page.locator('.secondary-v5-table')).toContainText('192 平方米')
  await slider.fill('0.5')
  await expect(status).toContainText('面积变为原来的 0.25 倍')
  await expect(status).toContainText('k 小于 1 时图形缩小')
  await slider.fill('3')
  await expect(status).toContainText('面积变为原来的 9 倍')
  await expect(page.locator('.secondary-demo svg')).toContainText('缩放后 432 平方米')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('1')
  expect(errors).toEqual([])
})

test('抽样方式与样本偏差：切换抽取方式与样本量，给出样本与全班的客观比例', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/sample-bias')
  const status = page.locator('.secondary-demo [role=status]')
  const slider = page.getByRole('slider', { name: /样本量/ })
  await expect(page.getByRole('button', { name: '只问前排' })).toHaveAttribute('aria-pressed', 'true')
  await expect(status).toContainText('样本 12 人中有 10 人步行上学，占 83.3%；全班 40%')
  await expect(page.locator('.secondary-demo .secondary-v5-picked')).toHaveCount(12)
  await slider.fill('24')
  await expect(status).toContainText('样本 24 人中有 19 人步行上学')
  await page.getByRole('button', { name: '按时段抽样' }).click()
  await expect(status).toContainText('样本 24 人中有 17 人步行上学，占 70.8%')
  await page.getByRole('button', { name: '分散抽样' }).click()
  await expect(status).toContainText('样本 24 人中有 13 人步行上学，占 54.2%')
  await expect(page.locator('.secondary-demo .secondary-v5-picked')).toHaveCount(24)
  await slider.fill('4')
  await expect(status).toContainText('样本 4 人')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('12')
  await expect(page.getByRole('button', { name: '只问前排' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.secondary-demo')).not.toContainText('最好')
  expect(errors).toEqual([])
})

test('双目标权衡与可行域：目标线随权重移动，顶点与并列情况如实读出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/optimization-tradeoff')
  const status = page.locator('.secondary-demo [role=status]')
  const slider = page.getByRole('slider', { name: /手册权重/ })
  await expect(status).toContainText('目标线最后接触可行域的位置：(4, 4)，目标值 8')
  await slider.fill('0.25')
  await expect(status).toContainText('位置：(6, 0)，目标值 6')
  await slider.fill('0.5')
  await expect(status).toContainText('(6, 0) 和 (4, 4)')
  await expect(status).toContainText('目标值相同')
  await slider.fill('4')
  await expect(status).toContainText('位置：(0, 6)，目标值 24')
  const table = page.locator('.secondary-v5-table')
  await expect(table).toContainText('可行，位于内部')
  await expect(table).toContainText('不可行，超出时间，超出材料')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('1')
  expect(errors).toEqual([])
})

test('相位平移与叠加波动：相位、振幅、周期与叠加曲线', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/periodic-phase')
  const status = page.locator('.secondary-demo [role=status]')
  const phase = page.getByRole('slider', { name: /相位平移/ })
  await expect(status).toContainText('第一个波峰在第 3 小时，与参照波的第一个波峰在同一时刻')
  await phase.fill('2')
  await expect(status).toContainText('第一个波峰在第 5 小时，比参照波的第一个波峰晚 2 小时')
  await phase.fill('-3')
  await expect(status).toContainText('第一个波峰在第 0 小时，比参照波的第一个波峰早 3 小时')
  await page.getByRole('slider', { name: /周期 T/ }).fill('8')
  await expect(status).toContainText('周期不同')
  await page.getByRole('slider', { name: /振幅 A/ }).fill('2')
  await expect(status).toContainText('y = 2 × sin')
  await page.getByRole('button', { name: '显示叠加曲线' }).click()
  await expect(page.locator('.secondary-demo .secondary-v5-overlay')).toHaveCount(1)
  await expect(status).toContainText('叠加曲线在每个时刻等于参照波与当前波的高度之和')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(phase).toHaveValue('0')
  await expect(page.getByRole('slider', { name: /周期 T/ })).toHaveValue('12')
  await expect(page.locator('.secondary-demo .secondary-v5-overlay')).toHaveCount(0)
  expect(errors).toEqual([])
})

for (const width of [1440, 1280]) {
  test('4 张新卡在 ' + width + 'px 深色主题下正常显示且无横向溢出', async ({ page }) => {
    const errors = collectErrors(page)
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))
    for (const [id] of NEW_CARDS) {
      await page.goto(baseURL + '/#/secondary/' + id)
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await expect(page.locator('.secondary-demo svg.demo-svg')).toBeVisible()
      expect(await noOverflow(page), id).toBe(true)
      const fill = await page.locator('.secondary-demo svg .kc-plot-label').first().evaluate((el) => getComputedStyle(el).fill)
      expect(fill).not.toBe('rgb(24, 47, 48)')
    }
    expect(errors).toEqual([])
  })
}
