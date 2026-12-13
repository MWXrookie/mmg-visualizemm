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
  await button(page, '大学实验').click()
  await expect(page.getByRole('navigation', {name:'知识卡片目录'}).getByRole('button')).toHaveCount(9)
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
  await expect(nav.getByRole('button')).toHaveCount(75)
  await snap(page, 'study')
  await page.getByRole('searchbox').fill('回归')
  await button(nav, /^实验.*线性回归/).first().click()
  await button(page, '收藏方法').click()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '实验', exact: true }).click()
  await expect(nav.getByRole('button')).toHaveCount(9)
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
  await expect(nav.getByRole('button')).toHaveCount(9)
  await snap(page, 'labs-mobile')
  expect(await page.locator('.personal-space').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(writes).toEqual([])
})

test('大学实验：七个模型、键盘操作、公式和计算反馈', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const nav = await start(page)
  const dialog = page.locator('dialog.u-dialog')
  await expect(nav.getByRole('button')).toHaveCount(9)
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
    if (value) await dialog.getByRole('slider', { name: control }).press(value)
    else await button(dialog, control).click()
    await expect(dialog.locator('.u-lab')).toContainText(expected)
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
    await button(dialog, /返回卡片/).click()
  }
})
test('五篇探索可在工作台内连续阅读、跳转和交互', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL + '/#/university/experiments')
  for (const title of ['遗传算法', '中位数', '线性回归', '相关性分析', '模拟退火']) {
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
  await expect(nav.getByRole('button')).toHaveCount(75)
  await page.getByLabel('按章节筛选').selectOption('4')
  await expect(nav.getByRole('button')).toHaveCount(6)
  await page.getByPlaceholder('搜索知识卡片…').fill('卡方')
  await button(nav, /卡方独立性/).click()
  await expect(dialog).toContainText('期望频数')
  await dialog.locator('.u-case summary').click()
  await expect(dialog.locator('.u-case details p')).toBeVisible()
  await snap(page, 'quick')
  await button(dialog, /返回卡片/).click()
  await page.reload()
  await button(page, '知识卡片').click()
  await page.getByPlaceholder('搜索知识卡片…').clear()
  await button(page, '我的收藏').click()
  await expect(button(nav, /相关性分析/)).toBeVisible()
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
  await page.getByRole('link', { name: /中学生学习/ }).click()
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
  const period = page.getByRole('slider', { name: /猜测的间隔/ })
  await expect(period).toHaveValue('6')
  await period.focus()
  await page.keyboard.press('ArrowRight')
  await expect(period).toHaveValue('7')
  await expect(period).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(period).toHaveValue('8')
  await expect(page.getByRole('status')).toContainText('两条标线对齐')
  await page.getByRole('button', { name: '不等间隔起伏' }).click()
  await expect(page.getByRole('status')).toContainText('相邻峰分别相隔 4 小时和 6 小时')
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.getByRole('button', { name: /一次函数与图像交点/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /周期和周期性/ })).toHaveCount(0)
})

test('中学卡片打开后下一帧不会抢走滑块焦点，返回恢复列表焦点', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await page.getByRole('button', { name: '高中', exact: true }).click()
  const entry = page.getByRole('button', { name: /周期和周期性/ })
  // 在点击提交后的微任务中立即移到滑块，覆盖下一个动画帧到来前开始操作的场景。
  await entry.evaluate(async (button) => {
    button.click()
    await Promise.resolve()
    document.querySelector('.secondary-reader input[type=range]').focus()
    await new Promise((resolve) => requestAnimationFrame(resolve))
  })
  const slider = page.getByRole('slider', { name: /猜测的间隔/ })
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
  await page.goto(baseURL + '/#/secondary')
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('.lesson-cover')).toHaveCount(3)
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
