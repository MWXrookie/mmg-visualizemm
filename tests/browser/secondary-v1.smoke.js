import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学知识卡 v1：卡片地址与浏览器后退、相邻卡片导航、恢复初始状态、措辞与图例、响应式布局。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-v1-'))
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

const readerTitle = (page) => page.locator('.secondary-reader h3')
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('打开卡片写入地址，浏览器后退回到目录，前进重新打开', async ({ page }) => {
  await page.goto(baseURL + '/#/home')
  await page.getByRole('link', { name: /中学生学习/ }).click()
  await page.getByRole('button', { name: /变量与单位/ }).click()
  await expect(readerTitle(page)).toHaveText('变量与单位')
  await expect(page).toHaveURL(/#\/secondary\/purchase-variables$/)
  await page.goBack()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('.secondary-card-list')).toBeVisible()
  await expect(page.locator('#secondary-card-purchase-variables')).toBeFocused()
  await page.goForward()
  await expect(readerTitle(page)).toHaveText('变量与单位')
})

test('「返回卡片」回到目录，且不会在历史里留下重复的卡片记录', async ({ page }) => {
  await page.goto(baseURL + '/#/home')
  await page.getByRole('link', { name: /中学生学习/ }).click()
  await page.getByRole('button', { name: /一次函数与图像交点/ }).click()
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('#secondary-card-purchase-graph')).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL(/#\/home$/)
})

test('卡片链接可直接打开并在刷新后保留，未知卡片地址回到目录', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tide-cycle')
  await expect(readerTitle(page)).toHaveText('周期和周期性')
  await expect(page.getByRole('button', { name: '高中', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '中学生学习' })).toBeVisible()
  await page.reload()
  await expect(readerTitle(page)).toHaveText('周期和周期性')
  // 直接打开的链接没有目录历史，返回按钮只改地址，不离开站点。
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.getByRole('button', { name: /周期和周期性/ })).toBeVisible()
  await page.goto(baseURL + '/#/secondary/not-a-card')
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('.secondary-card-list')).toBeVisible()
  await expect(page.getByRole('heading', { name: '中学生学习' })).toBeVisible()
})

test('上一张 / 下一张按学段顺序切换，首尾不越界，后退回到目录', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await page.getByRole('button', { name: /变量与单位/ }).click()
  const pager = page.getByRole('navigation', { name: '相邻卡片' })
  await expect(pager.locator('.secondary-pager-prev')).toHaveCount(0)
  await expect(pager).toContainText('初中 1 / 12')
  await pager.getByRole('button', { name: /下一张：一次函数与图像交点/ }).click()
  await expect(readerTitle(page)).toHaveText('一次函数与图像交点')
  await expect(readerTitle(page)).toBeFocused()
  await expect(page).toHaveURL(/#\/secondary\/purchase-graph$/)
  await pager.getByRole('button', { name: /下一张：估计值、实测值与误差/ }).click()
  await expect(readerTitle(page)).toHaveText('估计值、实测值与误差')
  await expect(pager).toContainText('初中 3 / 12')
  await pager.getByRole('button', { name: /下一张：分段计费与转折点/ }).click()
  await expect(readerTitle(page)).toHaveText('分段计费与转折点')
  await expect(pager).toContainText('初中 4 / 12')
  await pager.getByRole('button', { name: /下一张：比例缩放与地图尺/ }).click()
  await expect(readerTitle(page)).toHaveText('比例缩放与地图尺')
  await pager.getByRole('button', { name: /下一张：抽样方式与样本偏差/ }).click()
  await expect(readerTitle(page)).toHaveText('抽样方式与样本偏差')
  // 扩编后每学段 12 张：第 6 张之后仍有下一张，直到第 12 张才到学段末尾。
  await expect(pager).toContainText('初中 6 / 12')
  for (const title of ['平均数、中位数与众数的选型', '极差与数据波动', '比例、换算率与单位一致性检查', '有序分类与不重不漏枚举', '频率稳定性与概率估计', '二次函数最值与现实取值范围约束']) {
    await pager.getByRole('button', { name: '下一张：' + title }).click()
    await expect(readerTitle(page)).toHaveText(title)
  }
  await expect(pager.locator('.secondary-pager-next')).toHaveCount(0)
  await expect(pager).toContainText('初中 12 / 12')
  for (const title of ['频率稳定性与概率估计', '有序分类与不重不漏枚举', '比例、换算率与单位一致性检查', '极差与数据波动', '平均数、中位数与众数的选型', '抽样方式与样本偏差']) {
    await pager.getByRole('button', { name: '上一张：' + title }).click()
    await expect(readerTitle(page)).toHaveText(title)
  }
  await pager.getByRole('button', { name: /上一张：比例缩放与地图尺/ }).click()
  await expect(readerTitle(page)).toHaveText('比例缩放与地图尺')
  await pager.getByRole('button', { name: /上一张：分段计费与转折点/ }).click()
  await expect(readerTitle(page)).toHaveText('分段计费与转折点')
  await pager.getByRole('button', { name: /上一张：估计值、实测值与误差/ }).click()
  await expect(readerTitle(page)).toHaveText('估计值、实测值与误差')
  await pager.getByRole('button', { name: /上一张：一次函数与图像交点/ }).click()
  await expect(readerTitle(page)).toHaveText('一次函数与图像交点')
  await page.goBack()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('.secondary-card-list')).toBeVisible()
})

test('阅读中切换学段回到该学段目录', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/budget-constraints')
  await expect(readerTitle(page)).toHaveText('约束与可行解')
  await page.getByRole('button', { name: '初中', exact: true }).click()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.getByRole('button', { name: /变量与单位/ })).toBeVisible()
  await expect(page.locator('.secondary-reader')).toHaveCount(0)
})

test('收藏目录里的相邻卡片按收藏顺序排列', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await page.evaluate(() => localStorage.setItem('mmg_secondary_favs_v1', JSON.stringify(['purchase-variables', 'tide-check'])))
  await page.reload()
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await page.getByRole('button', { name: /变量与单位/ }).click()
  const pager = page.getByRole('navigation', { name: '相邻卡片' })
  await expect(pager).toContainText('收藏 1 / 2')
  await pager.getByRole('button', { name: /下一张：误差与阈值判断/ }).click()
  await expect(readerTitle(page)).toHaveText('误差与阈值判断')
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(page.getByRole('button', { name: '收藏', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(2)
})

test('周期卡滑块使用「标线间隔」，页面不再出现「猜测」措辞', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tide-cycle')
  const slider = page.getByRole('slider', { name: /标线间隔/ })
  await expect(slider).toHaveValue('6')
  await expect(slider).toHaveAttribute('aria-valuetext', '6 小时')
  await expect(page.locator('.secondary-library')).not.toContainText('猜测')
  await page.goto(baseURL + '/#/secondary')
  await expect(page.locator('.secondary-library')).not.toContainText('猜测')
})

test('恢复初始状态：重置选项、滑块与曲线类型，初始时不可用', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tide-cycle')
  const reset = page.getByRole('button', { name: '恢复初始状态' })
  const slider = page.getByRole('slider', { name: /标线间隔/ })
  await expect(reset).toBeDisabled()
  await slider.fill('8')
  await page.getByRole('button', { name: '不等间隔起伏' }).click()
  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(slider).toHaveValue('6')
  await expect(page.getByRole('button', { name: '规则重复' })).toHaveAttribute('aria-pressed', 'true')
  await expect(reset).toBeDisabled()

  await page.goto(baseURL + '/#/secondary/tide-check')
  await expect(reset).toBeDisabled()
  await page.getByRole('button', { name: '时刻二' }).click()
  await expect(page.locator('.secondary-demo [role=status]')).toContainText('预测达标，实测未达标')
  await reset.click()
  await expect(page.getByRole('button', { name: '时刻一' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.secondary-demo [role=status]')).toContainText('两者均达到题设的 2 米')
})

test('阈值与预算图例标明虚线含义，预算数值随滑块更新', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tide-check')
  await expect(page.locator('.secondary-legend')).toHaveText('虚线：题设界线 2 米')
  await page.goto(baseURL + '/#/secondary/budget-constraints')
  await expect(page.locator('.secondary-legend')).toHaveText('虚线：当前预算上限 120 元')
  await page.locator('.secondary-reader input[type=range]').fill('135')
  await expect(page.locator('.secondary-legend')).toHaveText('虚线：当前预算上限 135 元')
  await expect(page.locator('.secondary-comparison')).toContainText('可行')
})

for (const width of [1440, 768, 390]) {
  test(`中学卡片在 ${width}px 下无横向溢出，导航与控件可用`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto(baseURL + '/#/secondary')
    await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
    expect(await noOverflow(page)).toBe(true)
    for (const id of ['purchase-variables', 'purchase-graph', 'water-check', 'budget-constraints', 'tide-cycle', 'tide-check']) {
      await page.goto(baseURL + '/#/secondary/' + id)
      await expect(page.locator('.secondary-reader')).toBeVisible()
      expect(await noOverflow(page), id + ' 页面横向溢出').toBe(true)
      expect(await page.locator('.secondary-reader').evaluate((el) => el.scrollWidth <= el.clientWidth), id + ' 阅读区横向溢出').toBe(true)
      const pager = page.getByRole('navigation', { name: '相邻卡片' })
      await expect(pager).toBeVisible()
      const box = await pager.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1)
    }
    if (width === 390) {
      await page.goto(baseURL + '/#/secondary/tide-cycle')
      for (const target of [
        page.getByRole('button', { name: '规则重复' }),
        page.getByRole('button', { name: '不等间隔起伏' }),
        page.getByRole('button', { name: '恢复初始状态' }),
        page.locator('.secondary-reader input[type=range]'),
      ]) {
        const box = await target.boundingBox()
        expect(box.height).toBeGreaterThanOrEqual(40)
      }
    }
  })
}
