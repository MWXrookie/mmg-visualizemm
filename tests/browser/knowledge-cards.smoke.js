import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { once } from 'node:events'

let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-kc-'))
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
  // Only our mkdtemp directory, never the product data directory.
  if (
    dataDir &&
    path.dirname(dataDir) === path.resolve(tmpdir()) &&
    path.basename(dataDir).startsWith('mmg-kc-')
  ) {
    await rm(dataDir, { recursive: true, force: true })
  }
})

async function snap(page, name) {
  if (!process.env.MMG_STUDIO_PREVIEW) return
  await mkdir(process.env.MMG_STUDIO_PREVIEW, { recursive: true })
  await page.screenshot({
    path: path.join(process.env.MMG_STUDIO_PREVIEW, name + '.png'),
    animations: 'disabled',
  })
}
const button = (host, name) => host.getByRole('button', { name, exact: typeof name === 'string' })
async function start(page) {
  await page.goto(baseURL + '/#/workbench')
  await button(page, '知识卡片').click()
  return page.getByRole('navigation', { name: '知识卡片目录' })
}
test('桌面工作台快速打开、学段切换与五篇探索实验', async ({ page }) => {
  await page.goto(baseURL + '/#/home')
  await expect(page.getByRole('heading', { name: '数学建模工作台' })).toBeVisible()
  await page.keyboard.press('Control+k')
  const input = page.getByRole('combobox', { name: /查找页面/ })
  await input.fill('线性回归')
  await input.press('Enter')
  await expect(page.getByRole('dialog').getByRole('heading', { name: '线性回归' })).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, '快速打开').click()
  await input.fill('模拟退火')
  await input.press('Enter')
  const handout = page.frameLocator('.u-explore')
  await button(handout, '揭开全图').click()
  await expect(handout.locator('#stuck')).toContainText('局部最优')
  await page.keyboard.press('Escape')
  await button(page, '中学学习').click()
  await expect(page.getByRole('heading', { name: '中学生学习' })).toBeVisible()
  await button(page, '大学').click()
  await page.getByRole('navigation', { name: '个人学习区' }).getByRole('link', { name: '实验', exact: true }).click()
  await expect(page.getByRole('navigation', {name:'知识卡片目录'}).getByRole('button')).toHaveCount(8)
  await button(page, '收起工作区侧栏').click()
  await button(page, '首页').click()
  await expect(button(page, '展开工作区侧栏')).toBeVisible()
})

test('个人学习区无需建题即可查阅、收藏、切换实验与返回', async ({ page }) => {
  const writes = []
  page.on('request', r => {
    if (r.url().includes('/api/workspaces') && r.method() !== 'GET') writes.push(r.url())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/university')
  const nav = page.getByRole('navigation', { name: '知识卡片目录' })
  await expect(nav.getByRole('button')).toHaveCount(76)
  await snap(page, 'study')
  await page.getByRole('searchbox').fill('回归')
  await button(nav, /^实验.*线性回归/).first().click()
  await button(page, '收藏方法').click()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '实验', exact: true }).click()
  await expect(nav.getByRole('button')).toHaveCount(8)
  await snap(page, 'labs')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('searchbox').fill('分层抽样')
  await expect(nav.getByRole('button')).toHaveCount(0)
  await page.getByRole('searchbox').fill('线性回归')
  await button(nav, /线性回归/).click()
  const guide = page.frameLocator('.u-explore')
  await button(guide,'揭开五组观测').click()
  await expect(guide.locator('#pred')).toContainText('182')
  await button(page,'进阶实验与 Python').click()
  await expect(page.locator('dialog .u-study > :first-child')).toHaveClass('u-bench')
  await button(page, '拟合最优直线').click()
  await button(page, '先看原理').click()
  await expect(page.locator('dialog .u-study > :first-child')).toHaveClass('u-exposition')
  await expect(page.locator('dialog .u-lab')).toContainText('81.7')
  await button(page,'引导探索').click()
  await expect(guide.locator('#pred')).toContainText('182')
  await expect(button(page, /加入思路树/)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('回归')
  await button(page, '我的收藏').click()
  await expect(nav.getByRole('button')).toHaveCount(1)
  await page.goto(baseURL + '/#/university/experiments')
  await page.reload()
  await expect(nav.getByRole('button')).toHaveCount(8)
  await snap(page, 'labs-mobile')
  expect(await page.locator('.personal-space').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(writes).toEqual([])
})

test('大学实验按深度与关键词筛选，交叉前后可追溯且不改题目', async ({ page }) => {
  const writes = []
  page.on('request', r => {
    if (r.url().includes('/api/workspaces') && r.method() !== 'GET') writes.push(r.url())
  })
  await page.goto(baseURL + '/#/university/experiments')
  const entries = page.getByRole('navigation', { name: '知识卡片目录' }).getByRole('button')
  const depth = page.getByLabel('按学习深度筛选实验')
  for (const [value, count] of [['foundation', 3], ['deep', 5]]) {
    await depth.selectOption(value)
    await expect(entries).toHaveCount(count)
  }
  await expect(depth.locator('option[value="brief"]')).toHaveCount(0)
  await page.getByRole('searchbox').fill('中位数')
  await expect(entries).toHaveCount(0)
  await depth.selectOption('')
  await expect(entries).toHaveCount(1)
  await expect(entries.filter({ hasText: '方差与标准差' })).toHaveCount(1)
  await expect(entries.filter({ hasText: /^中位数/ })).toHaveCount(0)
  await page.getByRole('searchbox').fill('')
  await expect(entries).toHaveCount(8)
  await snap(page, 'depth')
  await entries.filter({ hasText: '遗传算法' }).click()
  const guide = page.frameLocator('.u-explore')
  const change = guide.locator('#cutChange')
  await expect(guide.locator('h1')).toHaveText('遗传算法，到底“遗传”了什么？')
  await expect(guide.locator('#g2 h2')).toHaveText('四个人各装一次，谁的办法值得借鉴？')
  await expect(guide.locator('#g3')).not.toContainText('17 kg')
  await expect(guide.locator('#g4')).toContainText('无论切在哪里，它都不会出现')
  await expect(guide.locator('#g5 h2')).toHaveText('哪些方案留下来，成为下一轮的起点？')
  await button(guide, 'D 后').click()
  await expect(change).toContainText('装入帐篷')
  await expect(change).toContainText('12 → 17 kg')
  await expect(change).toContainText('24 → 33 分')
  await expect(change).toContainText('超重 5 kg')
  await expect(guide.locator('#g3 .changed')).toHaveText('D 帐篷装入')
  await expect(guide.locator('#review')).toContainText('超过容量，不能入选')
  await snap(page, 'cut')
  await button(guide, 'D 后').hover()
  await expect(button(guide, 'D 后')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await button(guide, '帐篷 已装，点击取出').click()
  await expect(guide.locator('#review')).toContainText('帐篷改为不装')
  await button(guide, '加入我的方案').press('Enter')
  await expect(button(guide, '让电脑再试一代')).toBeFocused()
  await expect(guide.locator('#ev')).toContainText(/第 1 代.*最高 24 分/)
  await button(guide, '让电脑再试一代').click()
  await expect(guide.locator('#ev')).toContainText('第 2 代')
  await button(guide, '退回一代').click()
  await expect(guide.locator('#ev')).toContainText('第 1 代')
  await button(guide, '核对全部 64 种').click()
  await expect(guide.locator('#ev')).toContainText('28 种没有超重')
  await expect(guide.locator('#review .mapping a')).toHaveCount(5)
  await expect(guide.locator('.transfer')).toContainText('如果装进“背包”的是晚会节目呢？')
  await button(guide, '还要检查节目间的冲突').click()
  await expect(guide.locator('#practice [role=status]')).toContainText('判断正确')
  await button(guide, 'D 后').click()
  await button(guide, '你作为甲').click()
  await expect(guide.locator('#review')).toContainText('它进入了第一代')
  await expect(guide.locator('#review')).toContainText('达到全局最高分')
  await button(guide, 'C 后').click()
  await expect(change).toContainText('取出帐篷')
  await expect(guide.locator('#ev')).toContainText('第 0 代')
  await button(guide, 'B 后').click()
  await expect(change).toContainText('重量和分数都没变')
  await expect(guide.locator('#g3 .changed')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page, '深色模式').click()
  await entries.filter({ hasText: '遗传算法' }).click()
  await button(guide, 'D 后').click()
  await expect(guide.locator('html')).toHaveAttribute('data-theme', 'dark')
  await snap(page, 'cut-dark')
  expect(writes).toEqual([])
})

test('大学分层：无题查残差，往返方差实验保留原位置、读数与焦点', async ({ page }) => {
  const writes = []
  page.on('request', r => {
    if (r.url().includes('/api/workspaces') && r.method() !== 'GET') writes.push(r.url())
  })
  await page.goto(baseURL + '/#/home')
  await page.getByRole('link', { name: /大学生学习/ }).click()
  const search = page.getByRole('searchbox')
  await search.fill('残差')
  const entries = page.getByRole('navigation', {name:'知识卡片目录'}).getByRole('button')
  await expect(entries.first().locator('b')).toHaveText('残差')
  await expect(entries.filter({hasText:'残差诊断与影响点'})).toHaveCount(1)
  await entries.first().click()
  const dialog = page.getByRole('dialog')
  const position = () => dialog.locator('.u-scroll').evaluate(el => el.scrollTop)
  const value = dialog.locator('.u-difference')
  const change = dialog.locator('.u-residual .u-observe')
  await expect(change).toHaveCount(0)
  await button(dialog,'设为对照').click()
  await expect(change).not.toContainText('残差从')
  await expect(value).toContainText('+6 分')
  await expect(value).toContainText('估低')
  await snap(page, 'residual')
  await button(dialog, '70 分').click()
  await expect(value).toContainText('= 0 分')
  await expect(change).toContainText('残差从 +6 分变为 0 分')
  await expect(change).toContainText('实际成绩正好等于预测值')
  await button(dialog, '64 分').click()
  await expect(change).toContainText('残差从 +6 分变为 −6 分')
  await expect(change).toContainText('两次都相差 6 分，只是方向相反')
  await snap(page, 'residual-change')
  await expect(value).toContainText('−6 分')
  await expect(value).toContainText('估高')
  await expect(value.locator('.u-baseline')).toHaveText('对照 76 − 70 = +6 分')
  await button(dialog, '先做实验').click()
  await button(dialog, '先看原理').click()
  await expect(dialog.getByRole('slider', { name: '实际成绩' })).toHaveValue('64')
  await button(dialog, '做实验').click()
  const before = await position()
  expect(before).toBeGreaterThan(0)
  const menu = button(dialog, /关联查阅/)
  await menu.click()
  await button(dialog.locator('.u-reading-links'), '方差与标准差').click()
  await expect(dialog.locator('h2')).toHaveText('方差与标准差')
  const spread = dialog.getByRole('slider', { name: '两端各偏离均值' })
  await spread.press('End')
  await expect(dialog.locator('article:visible .u-observe')).toContainText('14.80 分钟²')
  await snap(page, 'variance')
  await button(dialog, '上一张').click()
  await expect(menu).toBeFocused()
  await expect.poll(position).toBe(before)
  await expect(value).toContainText('−6 分')
  await expect(change).toContainText('残差从 +6 分变为 −6 分')
  await expect(value.locator('.u-baseline')).toHaveText('对照 76 − 70 = +6 分')
  await button(dialog,'清除对照').click()
  await expect(change).toHaveCount(0)
  await expect(value.locator('.u-baseline')).toHaveCount(0)
  await expect(value).toContainText('−6 分')
  await button(dialog, /返回卡片/).click()
  await expect(search).toHaveValue('残差')
  await expect(entries.first()).toBeFocused()
  await page.keyboard.press('Control+k')
  const quick = page.getByRole('combobox', {name:/查找页面/})
  await quick.fill('残差')
  await quick.press('Enter')
  await expect(dialog.locator('h2')).toHaveText('残差')
  await expect(value).toContainText('+6 分')
  await page.keyboard.press('Escape')
  expect(writes).toEqual([])
})

test('大学分层：遗传算法查定义、回实验、从关联速查返回不丢代际记录', async ({ page }) => {
  await page.goto(baseURL + '/#/home')
  await button(page, '大学').click()
  await page.getByRole('navigation', { name: '个人学习区' }).getByRole('link', { name: '实验', exact: true }).click()
  await page.getByLabel('按学习深度筛选实验').selectOption('deep')
  const entry = page.locator('.u-entry').filter({hasText:'遗传算法'})
  await entry.click()
  const dialog = page.getByRole('dialog')
  const frame = dialog.frameLocator('iframe.u-explore')
  await expect(frame.locator('#definition')).toBeVisible()
  await button(dialog, '查定义').click()
  await expect(frame.locator('#definition')).toBeInViewport()
  await button(dialog, '做实验').click()
  await expect(frame.locator('#g1')).toBeInViewport()
  await button(frame, 'D 后').click()
  await button(frame, '加入我的方案').click()
  await expect(frame.locator('#ev')).toContainText('第 1 代')
  const position = () => dialog.locator('.u-scroll').evaluate(el => el.scrollTop)
  const before = await position()
  await button(dialog, /关联查阅/).click()
  await snap(page, 'ga-menu')
  await button(dialog.locator('.u-reading-links'), /整数/).click()
  await expect(dialog.locator('h2')).toContainText('整数')
  const relatedExample = dialog.locator('.u-brief .u-example, .u-rich-case.u-example').first()
  await expect(relatedExample).toBeVisible()
  const relatedExampleText = await relatedExample.innerText()
  expect(relatedExampleText.includes('至少需要 3 辆') || relatedExampleText.includes('四舍五入')).toBe(true)
  await snap(page, 'integer')
  await button(dialog, '上一张').click()
  await expect(frame.locator('#ev')).toContainText('第 1 代')
  await expect(frame.locator('#cutChange')).toContainText('超重 5 kg')
  await expect.poll(position).toBe(before)
  await snap(page, 'ga-back')
  await button(dialog, /返回卡片/).click()
  await expect(entry).toBeFocused()
  await expect(page.getByLabel('按学习深度筛选实验')).toHaveValue('deep')
  await entry.click()
  await expect(frame.locator('#ev')).toContainText('第 0 代')
  await expect(button(frame, 'C 后')).toHaveAttribute('aria-pressed','true')
})

test('方差实验：只用已设对照解释变化，偏离为零时仍有两人偏离均值', async ({page}) => {
  await page.setViewportSize({width:320,height:760})
  await page.goto(baseURL + '/#/university/experiments')
  await page.getByRole('searchbox').fill('方差与标准差')
  await page.locator('.u-entry').filter({hasText:'方差与标准差'}).click()
  const dialog = page.getByRole('dialog')
  const slider = dialog.getByRole('slider', {name:'两端各偏离均值'})
  const reading = dialog.locator('.u-observe')
  const noChange = async () => expect(reading).not.toContainText(/增至|降至|仍是/)
  await slider.press('End')
  await noChange()
  await button(dialog,'重置').click()
  await button(dialog,'设为对照').click()
  await noChange()
  await slider.press('End')
  await expect(reading).toContainText('从 3 分钟增至 6 分钟')
  await expect(reading).toContainText('第 1 人少等 3 分钟，第 5 人多等 3 分钟，均值仍是 6 分钟')
  await expect(reading).toContainText('各从 9 增至 36')
  await expect(reading).toContainText('总体方差从 4.00 增至 14.80 分钟²，标准差从 2.00 增至 3.85 分钟')
  await reading.scrollIntoViewIfNeeded()
  await snap(page,'variance-change')
  await dialog.getByText('查看当前计算过程').click()
  const calculation = dialog.locator('.u-lab details[open] p')
  await expect(calculation).toContainText('乙队等了 0、5、6、7、12 分钟')
  await expect(calculation).toContainText('(36 + 1 + 0 + 1 + 36) ÷ 5 = 14.80')
  await slider.press('Home')
  await expect(calculation).toContainText('(0 + 1 + 0 + 1 + 0) ÷ 5 = 0.40')
  await dialog.getByText('查看当前计算过程').click()
  await expect(reading).toContainText('第 1 人多等 3 分钟，第 5 人少等 3 分钟')
  await expect(reading).toContainText('总体方差从 4.00 降至 0.40 分钟²，标准差从 2.00 降至 0.63 分钟')
  await expect(reading).toContainText('分别等了 5 和 7 分钟，各偏离均值 1 分钟，所以方差不为零')
  await reading.scrollIntoViewIfNeeded()
  await snap(page,'variance-zero')
  for (const el of [dialog, dialog.locator('.u-scroll'), reading]) {
    expect(await el.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThanOrEqual(1)
  }
  for (let i=0;i<3;i++) await slider.press('ArrowRight')
  await noChange()
  await slider.press('Home')
  await button(dialog,'清除对照').click()
  await noChange()
  await expect(slider).toHaveValue('0')
  await button(dialog,'设为对照').click()
  await slider.press('ArrowRight')
  await expect(reading).toContainText('总体方差从 0.40 增至 0.80 分钟²')
  await button(dialog,'重置').click()
  await noChange()
  await expect(dialog.locator('.u-baseline')).toHaveCount(0)
})

test('大学分层：窄屏键盘查阅，返回后保留方差参数和展开的迁移题', async ({ page }) => {
  await page.setViewportSize({width: 390, height: 844})
  await page.goto(baseURL + '/#/university/experiments')
  const depth = page.getByLabel('按学习深度筛选实验')
  await depth.selectOption('foundation')
  await page.getByRole('searchbox').fill('标准差')
  const entry = page.locator('.u-entry').filter({hasText: '方差与标准差'})
  await entry.click()
  const dialog = page.getByRole('dialog')
  const slider = dialog.getByRole('slider', { name: '两端各偏离均值' })
  await slider.press('Home')
  await button(dialog, '先看原理').click()
  await expect(slider).toHaveValue('0')
  await button(dialog, '查定义').click()
  await expect(dialog.locator('.u-principle')).toBeInViewport()
  await button(dialog, '做实验').click()
  await expect(dialog.locator('.u-bench')).toBeInViewport()
  await expect(dialog.locator('.u-observe')).toContainText('0.40 分钟²')
  const jump = button(dialog, /关联查阅/)
  await jump.press('Enter')
  await expect(dialog.locator('.u-reading-links')).toBeInViewport({ratio: 1})
  await page.keyboard.press('Escape')
  await expect(jump).toHaveAttribute('aria-expanded', 'false')
  await dialog.locator('.u-case summary').click()
  const next = button(dialog, '残差 ↗')
  await next.scrollIntoViewIfNeeded()
  const top = () => dialog.locator('.u-scroll').evaluate(el => el.scrollTop)
  const before = await top()
  await next.press('Enter')
  await expect(dialog.locator('h2')).toHaveText('残差')
  await button(dialog, '做实验').click()
  await expect(dialog.locator('.u-difference')).toBeInViewport()
  await snap(page, 'residual-mobile')
  await button(dialog, '上一张').press('Enter')
  await expect(slider).toHaveValue('0')
  await expect(next).toBeFocused()
  await expect.poll(top).toBe(before)
  await expect(dialog.locator('.u-case details')).toHaveAttribute('open', '')
  expect(await dialog.locator('.u-scroll').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(depth).toHaveValue('foundation')
  await expect(entry).toBeFocused()
})

test('大学查阅：保留关键词跨库查找，例子与练习可键盘定位，答案默认收起',async({page})=>{
  await page.setViewportSize({width:360,height:740})
  await page.goto(baseURL+'/#/university/experiments')
  const search=page.getByRole('searchbox')
  const term='总体、样本与抽样框'
  await search.fill(term)
  await page.getByRole('link',{name:/在方法库搜索/}).click()
  await expect(search).toHaveValue(term)
  await page.locator('.u-entry').first().click()
  const dialog=page.locator('dialog.u-dialog')
  await button(dialog,'看例子').press('Enter')
  await expect(dialog.locator('.u-example')).toBeFocused()
  await expect(dialog.locator('.u-example')).toBeInViewport()
  await button(dialog,'看练习').press('Enter')
  await expect(dialog.locator('.u-case')).toBeFocused()
  await expect(dialog.locator('.u-case details')).not.toHaveAttribute('open','')
  await expect(dialog.locator('.u-apply')).toHaveCount(0)
  await expect(dialog.locator('.u-assistant-slot button')).toBeVisible()
  await snap(page,'practice-mobile')
  await page.keyboard.press('Escape')
  await search.fill('中位数')
  await page.locator('.u-entry').first().click()
  const practice=dialog.locator('#rich-practice, .u-case, .u-rich-practice').first()
  await expect(practice).not.toBeEmpty()
  await button(dialog,'看练习').click()
  await expect(practice).toBeInViewport()
})

test('大学速查：68 条均可从学习目录打开并独立查阅概念、例子和推演', async ({ page }) => {
  test.setTimeout(120_000)
  const writes = []
  page.on('request', r => {
    if (r.url().includes('/api/workspaces') && r.method() !== 'GET') writes.push(r.url())
  })
  await page.goto(baseURL + '/#/university')
  const list = page.locator('.u-entry:not(.is-lab)')
  await expect(list).toHaveCount(68)
  const dialog = page.getByRole('dialog')
  for (const item of await list.all()) {
    const title = await item.locator('b').innerText()
    await item.click()
    await expect(dialog.locator('h2')).toHaveText(title)
    const concept = dialog.locator('.u-brief > p:first-of-type, .u-rich-lead').first()
    await expect(concept).not.toBeEmpty()
    const example = dialog.locator('.u-example').first()
    await expect(example).not.toBeEmpty()
    if (await dialog.locator('.u-brief').count()) {
      await expect(example).toHaveText(/^例子.+/)
    }
    await expect(dialog.getByRole('heading', { name: /^(适用边界|选型边界)$/ })).toBeVisible()
    const solution = dialog.locator('.u-case details').first()
    await expect(solution).not.toHaveAttribute('open', '')
    await solution.locator('summary').click()
    await expect(solution.locator('p').first()).not.toBeEmpty()
    await page.keyboard.press('Escape')
    await expect(item).toBeFocused()
  }
  expect(writes).toEqual([])
})

test('相关性实验：四种图形双向比较，区分零相关、未定义和未设对照', async ({page}) => {
  await page.setViewportSize({width:320,height:850})
  await page.goto(baseURL + '/#/university/experiments')
  await page.getByRole('searchbox').fill('相关性分析')
  await page.locator('.u-entry').filter({hasText:'相关性分析'}).click()
  const dialog = page.locator('dialog.u-dialog')
  const choose = name => button(dialog,name).click()
  await choose('进阶实验与 Python')
  const text = dialog.locator('.u-observe')
  const metrics = dialog.locator('.u-metrics')
  const shapes = ['线性关系','单调弯曲','U 形关系','水平直线']
  const values = [['1.000','1.000'],['0.919','1.000'],['0.000','0.000'],['未定义','未定义']]
  const options = dialog.getByRole('group',{name:'关系形状'}).getByRole('button')
  await expect(options).toHaveCount(4)
  const rows = await options.evaluateAll(buttons => buttons.map(b=>b.offsetTop))
  expect(rows[0]).toBe(rows[1])
  expect(rows[2]).toBe(rows[3])
  expect(rows[2]).toBeGreaterThan(rows[0])
  for (const [i,from] of shapes.entries()) {
    await choose(from)
    await expect(text).toContainText('未设对照')
    if (i===3) await expect(text).toContainText('均未定义')
    await expect(text).not.toContainText(/升至|降至|保持|→/)
    await choose('设为对照')
    for (const [j,to] of shapes.entries()) {
      await choose(to)
      await expect(metrics.locator('strong')).toHaveText(values[j])
      await expect(metrics.locator('.u-baseline')).toHaveText(values[i].map(v=>'对照 '+v))
      if (j===2) await expect(text).toContainText('零相关不能推出独立')
      if (j===3) await expect(text).toContainText('分母都为零')
      if (i===j || i===3 || j===3) {
        await expect(text).toContainText(i===j ? '当前形状与对照相同' : /未定义，无法/)
        await expect(text).not.toContainText(/升至|降至|保持/)
      } else {
        await expect(text).toContainText(from+' → '+to)
        for (const [k,label] of ['Pearson r','Spearman ρ'].entries()) {
          const a=values[i][k], b=values[j][k]
          await expect(text).toContainText(label+(a===b ? ' 保持 '+b : ' 从 '+a+(+a>+b?' 降至 ':' 升至 ')+b))
        }
      }
      expect(await dialog.locator('.u-scroll').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
      if (i===0 && j>0) {
        await text.evaluate(el=>el.scrollIntoView({block:'center'}))
        await snap(page,'correlation-'+j)
      }
    }
    await choose('清除对照')
    await expect(metrics.locator('.u-baseline')).toHaveCount(0)
  }
  await choose('设为对照')
  await choose('重置')
  await expect(text).toContainText('未设对照')
  await expect(metrics.locator('strong')).toHaveText(values[0])
})

test('线性回归：改观测、手调与重新拟合分别解释，窄屏保留逐点残差', async ({page}) => {
  await page.setViewportSize({width:320,height:840})
  await page.goto(baseURL + '/#/university/experiments')
  await page.getByRole('searchbox').fill('线性回归')
  await page.locator('.u-entry').filter({hasText:'线性回归'}).click()
  const dialog=page.locator('dialog.u-dialog')
  const click=name=>button(dialog,name).click()
  await click('进阶实验与 Python')
  const text=dialog.locator('.u-observe')
  const values=dialog.locator('.u-metrics strong')
  const slope=dialog.getByRole('slider',{name:'斜率 a'})
  const intercept=dialog.getByRole('slider',{name:'截距 b'})
  await expect(values).toHaveText(['74.0','6.0','58.00','1.90'])
  await expect(text).toContainText('未设对照')
  await click('设为对照')
  await expect(text).toContainText('当前数据和直线与对照相同')
  await click('把第 5 点移到 91 分')
  await expect(values).toHaveText(['74.0','21.0','463.00','97.90'])
  await expect(text).toContainText('第 5 点从 76 分改为 91 分，直线不变')
  await expect(text).toContainText('6 小时预测仍为 74.0 分')
  await expect(text).toContainText('残差从 6.0 变为 21.0')
  await expect(text).toContainText('平方和从 58.00 变为 463.00')
  await expect(text).toContainText('当前直线未达到最小值')
  await click('拟合最优直线')
  await expect(values).toHaveText(['93.7','6.2','97.90','97.90'])
  await expect(text).toContainText('第 5 点从 76 分改为 91 分，重新拟合')
  await expect(text).toContainText('若只改数据、保留对照直线，平方和为 463.00')
  await expect(text).toContainText('当前直线已达到')
  await dialog.getByText('查看 5 个点的残差').click()
  const table=dialog.getByRole('table',{name:'当前直线的残差计算'})
  await expect(table.locator('tbody tr')).toHaveCount(5)
  await expect(table.locator('tbody tr').last().locator('td')).toHaveText(['91','84.8','6.2','38.44'])
  await table.scrollIntoViewIfNeeded()
  await snap(page,'line-details')
  await click('清除对照')
  await click('设为对照')
  await slope.press('ArrowRight')
  await expect(values).toHaveText(['94.3','5.7','98.45','97.90'])
  await expect(text).toContainText('第 5 点更靠近直线')
  await expect(text).toContainText('当前直线未达到最小值')
  await expect(table.locator('tbody tr').last().locator('td')).toHaveText(['91','85.3','5.7','32.49'])
  await click('重置')
  await click('设为对照')
  await slope.press('ArrowRight')
  for (let i=0;i<6;i++) await intercept.press('ArrowLeft')
  await expect(text).toContainText('观测数据不变，手调直线')
  await expect(text).toContainText('6 小时预测仍为 74.0')
  await expect(text).toContainText('在 6 小时处恰好抵消')
  await expect(text).toContainText('残差从 6.0 变为 6.1')
  await expect(text).toContainText('当前直线未达到最小值')
  await click('拟合最优直线')
  await expect(text).toContainText('观测数据不变，重新拟合')
  await expect(values).toHaveText(['81.7','0.2','1.90','1.90'])
  await click('清除对照')
  await intercept.press('ArrowLeft')
  await expect(text).not.toContainText(/变为|仍为|重新拟合/)
  await click('设为对照')
  await intercept.press('ArrowRight')
  await expect(text).toContainText('手调直线')
  await expect(text).toContainText('当前直线已达到')
  await intercept.press('ArrowRight')
  await expect(text).toContainText('平方和仍为 1.95')
  await expect(text).toContainText('当前直线未达到最小值')
  await slope.press('Home')
  await intercept.press('Home')
  await dialog.getByText('查看 5 个点的残差').click()
  for (const loc of [dialog.locator('.u-scroll'),dialog.locator('.u-metrics'),table]) {
    expect(await loc.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await click('重置')
  await expect(text).toContainText('未设对照')
})

test('大学实验：七个模型、键盘操作、公式和计算反馈', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const nav = await start(page)
  const dialog = page.locator('dialog.u-dialog')
  await expect(nav.getByRole('button')).toHaveCount(8)
  await snap(page, 'library')
  for (const [name, control, value, expected] of [
    ['方差与标准差', '两端各偏离均值', 'End', '3.85'],
    ['相关性分析', 'U 形关系', null, '0.000'],
    ['线性回归', '拟合最优直线', null, '81.7'],
    ['假设检验', '样本量', 'End', '0.0455'],
    ['线性规划', '甲的单位收益', 'ArrowLeft', '一个顶点'],
    ['遗传算法', '进化一代', null, '21 → 24'],
    ['灵敏度分析', '对齐交点', null, '并列'],
  ]) {
    const entry = button(nav, new RegExp(name))
    await entry.press('Enter')
    if (name === '线性回归') await snap(page, 'regression-start')
    if (['相关性分析','遗传算法','线性回归'].includes(name)) await button(dialog,'进阶实验与 Python').click()
    await expect(dialog.locator('.katex')).toHaveCount(1)
    await dialog.locator('.u-exposition button').first().click()
    await expect(dialog.locator('.u-feedback')).toBeVisible()
    const metrics=dialog.locator('.u-metrics')
    const before=await metrics.locator('strong').allTextContents()
    await button(dialog,'设为对照').click()
    if (value) await dialog.getByRole('slider', { name: control }).press(value)
    else await button(dialog, control).click()
    await expect(dialog.locator('.u-lab')).toContainText(expected)
    await expect(metrics.locator('.u-baseline')).toHaveText(before.map(v=>'对照 '+v))
    await expect(metrics.locator('strong')).not.toHaveText(before)
    await button(dialog,'清除对照').click()
    await expect(metrics.locator('.u-baseline')).toHaveCount(0)
    if (name === '线性规划') {
      await dialog.getByRole('slider', { name: control }).press('ArrowLeft')
      await button(dialog, '推到最优位置').click()
      await expect(dialog.locator('.u-metrics')).toContainText('整条边')
    }
    if (name === '方差与标准差') {
      const box = await dialog.locator('.u-plot').boundingBox()
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(dialog.getByRole('slider')).toHaveValue('0')
      await button(dialog, '重置').click()
      await expect(dialog.getByRole('slider')).toHaveValue('3')
    }
    await snap(page, name)
    await dialog.locator('.u-case summary').click()
    await expect(dialog.locator('.u-case details p')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(entry).toBeFocused()
  }
  expect(errors).toEqual([])
})
test('大学实验真实 Python 复算七组数据', async ({ page }) => {
  test.skip(process.env.MMG_REAL_PYODIDE !== '1', '需要真实 Pyodide')
  test.setTimeout(180000)
  const nav = await start(page)
  for (const [name, expected] of [
    ['方差与标准差', '4 2.0'],
    ['相关性分析', '1.0'],
    ['线性回归', '5.9'],
    ['假设检验', '0.3173'],
    ['线性规划', '21'],
    ['遗传算法', '24'],
    ['灵敏度分析', '72.0'],
  ]) {
    await button(nav, new RegExp(name)).click()
    const dialog = page.locator('dialog.u-dialog')
    if (['相关性分析','遗传算法','线性回归'].includes(name)) await button(dialog,'进阶实验与 Python').click()
    await dialog.locator('.u-code summary').click()
    await button(dialog, '运行示例').click()
    const result = dialog.locator('.u-code pre[aria-live]')
    await expect(result).toBeVisible({ timeout: 100000 })
    await expect(result).toContainText(expected)
    if (name==='线性回归') {
      await expect(result).toContainText('6 小时预测 74.0 第 5 点残差 6.0 残差平方和 58.00')
      await button(dialog,'把第 5 点移到 91 分').click()
      await button(dialog,'拟合最优直线').click()
      await dialog.locator('.u-code summary').click()
      await button(dialog,'运行示例').click()
      await expect(result).toContainText('6 小时预测 93.7 第 5 点残差 6.2 残差平方和 97.90')
    }
    if (name==='相关性分析') {
      for (const [shape,values] of [['单调弯曲',['0.919','1.0']],['U 形关系',['0.0','0.0']],['水平直线',['未定义','未定义']]]) {
        await button(dialog,shape).click()
        await dialog.locator('.u-code summary').click()
        await button(dialog,'运行示例').click()
        await expect(result).toContainText('Pearson r: '+values[0]+' Spearman ρ: '+values[1])
      }
    }
    await button(dialog, /返回卡片/).click()
  }
})
test('五篇探索可在工作台内连续阅读、跳转和交互', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL + '/#/university/experiments')
  for (const title of ['遗传算法', '线性回归', '相关性分析', '模拟退火']) {
    await page.locator('.u-entry').filter({ hasText: title }).first().click()
    const frame = page.frameLocator('.u-explore')
    await expect(frame.locator('#tabs')).toBeHidden()
    await expect(frame.locator('#definition')).toBeVisible()
    await expect.poll(() => page.locator('.u-explore').evaluate(el =>
      el.clientWidth >= el.contentDocument.body.scrollWidth &&
      el.clientHeight >= el.contentDocument.body.scrollHeight
    )).toBe(true)
    if (title === '中位数') {
      await button(frame, '小赵涨到 10 万').click()
      await expect(frame.locator('#medStats')).toContainText('23,600')
    }
    await frame.locator('a[href="#definition"]').first().click()
    await expect(frame.locator('#definition')).toBeInViewport()
    await button(page, /返回卡片/).click()
  }
})

test('大学速查：章节、搜索、旧收藏、关联阅读和窄屏深色模式', async ({ page }) => {
  await page.addInitScript(() => {
    // Playwright also runs init scripts in lesson frames, which share the parent storage.
    if (window !== window.top) return
    localStorage.setItem('mmg_theme_v1', 'dark')
    localStorage.setItem('mmg_favs_v1', JSON.stringify(['multi-objective', 'correlation']))
  })
  await page.setViewportSize({ width: 390, height: 844 })
  const nav = await start(page)
  await button(page, '我的收藏').click()
  await expect(page.locator('.u-library')).toContainText('多目标规划')
  await button(nav, /相关性分析/).click()
  const dialog = page.locator('dialog.u-dialog')
  await button(dialog, '已收藏').click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mmg_favs_v1')))).toEqual(['multi-objective'])
  await button(dialog,'进阶实验与 Python').click()
  await button(dialog, 'U 形关系').click()
  await snap(page, 'narrow')
  expect(await dialog.locator('.u-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await button(dialog, /线性回归/).click()
  await expect(dialog.locator('h2')).toHaveText('线性回归')
  await button(dialog, '上一张').click()
  await button(dialog, '收藏方法').click()
  await button(dialog, /返回卡片/).click()
  await button(page, '全部方法').click()
  await expect(nav.getByRole('button')).toHaveCount(76)
  await page.getByLabel('按章节筛选').selectOption('4')
  await expect(nav.getByRole('button')).toHaveCount(6)
  await page.getByPlaceholder('搜索知识卡片…').fill('卡方')
  await button(nav, /卡方独立性/).click()
  await expect(dialog).toContainText('期望频数')
  await dialog.locator('.u-case summary').first().click()
  await expect(dialog.locator('.u-case details p').first()).toBeVisible()
  await snap(page, 'quick')
  await button(dialog, /返回卡片/).click()
  await page.reload()
  await button(page, '知识卡片').click()
  await page.getByPlaceholder('搜索知识卡片…').clear()
  await button(page, '我的收藏').click()
  await expect(button(nav, /相关性分析/)).toBeVisible()
})

test('窄屏从大学实验回题不写入，补充到已有卡片保留原判断和新依据', async ({ page, request }) => {
  const id = 'return-from-lab'
  const title = '校园步行时间与预测偏差'
  const original = { id:'plan', kind:'approach', title:'检验预测', idea:'先留出一天', unlinked:true, steps:[{action:'核对当天记录', method:''}] }
  const url = baseURL + '/api/workspaces'
  expect((await request.post(url, {data:{id, title, problemText:'比较实测时间和拟合值。', breakdown:[original]}})).ok()).toBe(true)
  const read = async () => (await (await request.get(url + '/' + id)).json()).workspace.breakdown
  await page.setViewportSize({ width:390, height:844 })
  await page.addInitScript(value => localStorage.setItem('mmg_current_ws_v1', value), id)
  const open = async () => {
    await page.goto(baseURL + '/#/university')
    await page.getByRole('searchbox').fill('残差')
    await page.locator('.u-entry').filter({ has: page.locator('b', { hasText: /^残差$/ }) }).click()
    await expect(page.locator('.u-target')).toHaveText(title)
  }
  await open()
  await button(page, '回到题目').click()
  await expect(page.locator('.page-view.active .ws-body')).toContainText('比较实测时间')
  expect(await read()).toEqual([original])
  await open()
  const note = '正残差说明模型低估了实际用时'
  await button(page,'写依据').click()
  await expect(page.getByLabel('我的选择依据')).toBeFocused()
  await page.getByLabel('我的选择依据').fill(note)
  await expect(button(page,'编辑依据')).toBeVisible()
  await snap(page, 'return-mobile')
  await button(page, '预览加入思路树').click()
  const preview = page.getByRole('dialog', {name:'加入思路树'})
  await expect(button(preview, '加入思路树')).toBeInViewport({ratio:1})
  await button(preview, '补充到已有卡片').click()
  await expect(preview.getByRole('textbox', {name:'补充选择依据'})).toHaveValue(note)
  await snap(page, 'append-mobile')
  await button(preview, '加入思路树').click()
  await expect.poll(read).toMatchObject([{...original, idea:original.idea + '\n' + note, refs:['知识卡片：残差']}])
})

test('大学实验判断可加入思路树并恢复', async ({ page }) => {
  let modelRequests = 0
  await page.route('**/api/chat**', (route) => {
    modelRequests++
    return route.abort()
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const id = `kc-${Date.now()}`
  await page.request.post(`${baseURL}/api/workspaces`, {
    data: { id, title: id, problemText: '分析成对变量关系。' },
  })
  await page.addInitScript((id) => localStorage.setItem('mmg_current_ws_v1', id), id)
  await page.goto(`${baseURL}/#/modeling`)
  await page.getByRole('button', { name: '建模思路梳理', exact: true }).click()
  await page.getByRole('button', { name: '知识卡片', exact: true }).click()
  await page.locator('.kl-entry').filter({ hasText: '相关性分析' }).click()
  const card = page.locator('dialog.u-dialog')
  await card.getByLabel('我的选择依据').fill('先按月份分层，再检查散点形状')
  await card.getByRole('button', { name: '加入思路树', exact: true }).click()
  await expect(page.getByRole('button', { name: '确认新建', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '确认新建', exact: true }).click()
  await expect(page.getByRole('button', { name: '相关性分析', exact: true })).toBeVisible()
  await expect
    .poll(async () => {
      const { workspace: ws } = await (await page.request.get(`${baseURL}/api/workspaces/${id}`)).json()
      const step = ws?.breakdown.find((block) => block.title === '相关性分析')?.steps[0]
      return (
        ws.breakdown.find((b) => b.title === '相关性分析')?.idea === '先按月份分层，再检查散点形状' &&
        step?.action.includes('散点') &&
        step?.method === ''
      )
    })
    .toBe(true)
  await page.reload()
  await expect(page.getByRole('button', { name: '相关性分析', exact: true })).toBeVisible()
  expect(modelRequests).toBe(0)
  expect(errors).toEqual([])
})

test('小墨和读题解读打开同一大学实验', async ({ page }) => {
  let requests = 0
  const id = 'recall-' + Date.now()
  await page.request.post(baseURL + '/api/workspaces', {
    data: {
      id,
      title: id,
      problemText: '分析变量关系。',
      overview: '先用相关性分析判断变量关系，暂不使用线性规划。',
    },
  })
  await page.addInitScript((id) => {
    localStorage.setItem('mmg_current_ws_v1', id)
    localStorage.setItem(
      'mmg_modeling_panel_state_v1:' + id,
      JSON.stringify({
        panel: 'chat',
        msgs: [{ role: 'ai', text: '先用相关性分析判断成对变量的关系。' }],
        kcQuery: '',
      }),
    )
  }, id)
  await page.route('**/api/chat**', (route) => {
    requests++
    return route.abort()
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(baseURL + '/#/modeling')
  await page.getByRole('button', { name: '建模思路梳理', exact: true }).click()
  await page.getByRole('button', { name: '小墨', exact: true }).click()
  const card = page.locator('.page-view.active .u-recall').filter({ hasText: '相关性分析' })
  await expect(card).toHaveCount(1)
  await card.getByRole('button').click()
  const reader = page.locator('dialog.u-dialog')
  await button(reader, '收藏方法').click()
  await button(reader, /返回卡片/).click()
  await button(page, '读题工作台').click()
  const recalled = page.locator('.page-view.active .u-recall')
  await expect(recalled).toHaveCount(1)
  await recalled.getByRole('button').click()
  await expect(button(reader, '已收藏')).toBeVisible()
  await expect(button(reader, '加入思路树')).toBeVisible()
  expect(requests).toBe(0)
  expect(errors).toEqual([])
})

test('中学通用知识独立于示例，图随操作变化，收藏独立', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL)
  await page.getByRole('link', { name: /中学生建模学习/ }).click()
  await page.getByRole('link', { name: '中学知识卡片' }).click()
  await page.getByRole('button', { name: /一次函数与图像交点/ }).click()
  const reader = page.locator('.secondary-reader')
  await expect(reader.getByRole('heading', { name: '一次函数与图像交点' })).toBeVisible()
  await expect(reader.getByText(/每分钟匀速注水、按固定速度行驶/)).toBeVisible()
  await expect(reader.getByRole('heading', { name: '容易混淆的地方' })).toBeVisible()
  const quantity = page.getByRole('slider', { name: /采购量/ })
  await expect(quantity).toHaveValue('20')
  for (let i = 0; i < 10; i++) await quantity.press('ArrowRight')
  await expect(page.getByRole('status')).toContainText('甲 120 元，乙 120 元')
  await page.getByRole('button', { name: '收藏卡片' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mmg_secondary_favs_v1')))).toEqual([
    'purchase-graph',
  ])
  expect(await page.evaluate(() => localStorage.getItem('mmg_favs_v1'))).toBeNull()
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await page.getByRole('button', { name: /周期和周期性/ }).click()
  const period = page.getByRole('slider', { name: /标线间隔/ })
  await expect(period).toHaveValue('6')
  await period.focus()
  await page.keyboard.press('ArrowRight')
  await expect(period).toHaveValue('7')
  await expect(period).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(period).toHaveValue('8')
  await expect(page.getByRole('status')).toContainText('两条标线对齐')
  await page.getByRole('button', { name: '不等间隔起伏' }).click()
  await expect(page.getByRole('status')).toContainText('第二条标线落在第 12 小时的观测点上，这里不是观测峰。')
  await expect(page.getByRole('status')).not.toContainText('不足以支持固定周期')
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.getByRole('button', { name: /一次函数与图像交点/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /周期和周期性/ })).toHaveCount(0)
})

test('中学卡片打开后下一帧不会抢走滑块焦点，返回恢复列表焦点', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cards')
  await page.getByRole('button', { name: '高中', exact: true }).click()
  const entry = page.getByRole('button', { name: /周期和周期性/ })
  // 在点击提交后的微任务中立即移到滑块，覆盖下一个动画帧到来前开始操作的场景。
  await entry.evaluate(async (button) => {
    button.click()
    await Promise.resolve()
    document.querySelector('.secondary-reader input[type=range]').focus()
    await new Promise((resolve) => requestAnimationFrame(resolve))
  })
  const slider = page.getByRole('slider', { name: /标线间隔/ })
  await expect(slider).toBeFocused({ timeout: 1500 })
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveValue('7')
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await expect(entry).toBeFocused()
})

test('中学迁移练习与窄屏布局', async ({ page }) => {
  async function capture(name) {
    if (process.env.MMG_LESSON_PREVIEW)
      await page.screenshot({
        path: path.join(process.env.MMG_LESSON_PREVIEW, name + '.png'),
        animations: 'disabled',
      })
  }
  await page.goto(baseURL + '/#/secondary/cards')
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('.lesson-cover')).toHaveCount(12)
  await capture('catalog')
  await page.getByRole('button', { name: /出现两次相同的高度/ }).click()
  const check = page.locator('.lesson-check:visible')
  await expect(check.locator('details p')).toBeHidden()
  await check.locator('summary').press('Enter')
  await expect(check).toContainText('变化方向却不同')
  await capture('cycle')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: /返回卡片/ }).click()
  await capture('phone')
  await page.getByRole('button', { name: '切换深色' }).click()
  await page.getByRole('button', { name: /周期和周期性/ }).click()
  await expect(page.getByRole('button', { name: /返回卡片/ })).toBeInViewport()
  expect(await page.locator('.secondary-reader').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await capture('night')
  await page.getByRole('button', { name: '切换浅色' }).click()
})

test('大学 v3：按问题特征筛方法、Ctrl+K 全量检索、AI 面板鼠标拖拽调宽与深色模式零溢出', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/university')

  // 1. Starter ribbon updated subtitle + trait filter bar
  await expect(page.locator('.u-starter-sub')).toContainText('可按此顺序入门，四张卡相互独立，按题目需要选用')
  const traitBar = page.locator('.u-trait-bar')
  await expect(traitBar).toBeVisible()
  await expect(page.locator('.u-count-meta')).toContainText('已匹配 76 / 76 项')

  // Filter by 优化与决策 (chapter 9 -> 8 cards)
  await traitBar.getByRole('button', { name: /优化与决策/ }).click()
  await expect(page.locator('.u-count-meta')).toContainText('已匹配 8 / 76 项')
  await expect(page.getByRole('navigation', { name: '知识卡片目录' }).getByRole('button')).toHaveCount(8)
  await expect(page.locator('.u-starter-ribbon')).toHaveCount(0)

  // 1-click reset restores all 76 cards and starter ribbon
  await page.getByRole('button', { name: '重置筛选' }).click()
  await expect(page.locator('.u-count-meta')).toContainText('已匹配 76 / 76 项')
  await expect(page.getByRole('navigation', { name: '知识卡片目录' }).getByRole('button')).toHaveCount(76)
  await expect(page.locator('.u-starter-ribbon')).toBeVisible()

  // 2. Ctrl+K QuickOpen from Workbench searches by chapter & opens university card directly
  await page.goto(baseURL + '/#/workbench')
  await page.keyboard.press('Control+k')
  const quickInput = page.getByRole('combobox', { name: /查找页面/ })
  await quickInput.fill('时间序列与预测')
  await expect(page.locator('#quick-options [role=option]').first()).toBeVisible()
  await expect(page.locator('#quick-options .quick-meta').first()).toContainText('时间序列与预测')
  await quickInput.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')

  // 3. ResizeHandle mouse drag on Workbench .ai-panel (regression check: never snap to 320px)
  const panel = page.locator('.ai-panel')
  const handle = page.locator('.ai-panel .resize-handle')
  await expect(handle).toBeVisible()
  const handleLeft = await handle.evaluate((el) => getComputedStyle(el).left)
  expect(handleLeft).toBe('0px')
  const beforeBox = await panel.boundingBox()
  const handleBox = await handle.boundingBox()
  expect(beforeBox && handleBox).toBeTruthy()
  const startX = handleBox.x + handleBox.width / 2
  const startY = handleBox.y + handleBox.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX - 80, startY, { steps: 6 })
  await page.mouse.up()
  const afterBox = await panel.boundingBox()
  expect(afterBox.width).toBeGreaterThan(beforeBox.width + 40)

  // 4. Coding page Ctrl+Enter shortcut hint visible
  await page.goto(baseURL + '/#/coding')
  await expect(page.locator('.coding-kbd')).toContainText('Ctrl+Enter')

  // 5. Dark mode zero horizontal overflow at 1440x900 & 1280x800 across #/university and #/workbench
  const themeBtn = page.getByRole('button', { name: /深色模式|切换深色/ })
  await themeBtn.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(vp)
    for (const hash of ['/#/university', '/#/workbench', '/#/coding']) {
      await page.goto(baseURL + hash)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(overflow, `horizontal overflow at ${vp.width}x${vp.height} on ${hash}`).toBe(false)
    }
  }
})

test('中位数与残差迁回知识卡：旧实验室深链平滑重定向、原生微交互与旧收藏零断链', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mmg_favs_v1', JSON.stringify(['median', 'residual-basics', 'linear-regression']))
  })
  await page.goto(baseURL + '/#/university/experiments?cardId=median')
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('h2')).toHaveText('中位数')
  await expect(dialog.locator('.u-migrated-notice')).toContainText('已迁回知识卡片')
  await expect(dialog.locator('iframe')).toHaveCount(0)
  await expect(dialog.locator('.u-median')).toBeVisible()
  await button(dialog, '小赵涨到 10 万').click()
  await expect(dialog.locator('.u-median .u-metrics')).toContainText('5,000 元')
  await expect(dialog.locator('.u-median .u-metrics')).toContainText('23,600 元')
  await button(dialog, /返回卡片/).click()
  await button(page, '我的收藏').click()
  const favEntries = page.getByRole('navigation', { name: '知识卡片目录' }).getByRole('button')
  await expect(favEntries).toHaveCount(3)
  await expect(page.getByText('已归档收藏')).toHaveCount(0)
})
