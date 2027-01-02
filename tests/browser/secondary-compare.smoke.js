import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-compare-'))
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
  if (processHandle) processHandle.kill('SIGTERM')
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
})

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

test('课堂多组对比台：默认加载 3 组示例、切换 4 个案例、导入自定义小组 JSON、切换可见性与投屏模式', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/compare')

  // 默认加载高中潮汐 3 个课堂示例小组与 3 条叠加曲线
  await expect(page.locator('.sgc-header h2')).toHaveText('课堂多组模型同屏对比台')
  await expect(page.locator('.sgc-group-card')).toHaveCount(3)
  await expect(page.locator('.sgc-demo-badge').first()).toContainText('课堂示例小组')
  await expect(page.locator('.sgc-curve')).toHaveCount(3)
  await expect(page.locator('.sgc-holdout-dot')).toHaveCount(2)

  // 切换到其余 3 个案例均能正常渲染多组叠加图
  for (const label of ['班级秋游水果采购', '阶梯水费与家庭节水方案', '校园科普推文阅读量增长预测']) {
    await page.getByRole('tab', { name: new RegExp(label) }).click()
    await expect(page.locator('.sgc-curve')).toHaveCount(3)
  }

  // 切回港口潮汐，测试导入面板错误拦截 + 合法 JSON 粘贴导入
  await page.getByRole('tab', { name: /港口潮汐与赶海活动/ }).click()
  await page.getByRole('button', { name: '导入小组 JSON' }).click()

  // 先粘贴损坏 JSON -> 出现中文错误提示
  const textarea = page.locator('.sgc-import-textarea')
  await textarea.fill('{ not valid json')
  await page.getByRole('button', { name: '确认导入并叠加' }).click()
  await expect(page.locator('.sgc-import-error')).toContainText('JSON 格式有误')

  // 再粘贴合法潮汐小组 JSON -> 成功增加第 4 组与第 4 条曲线
  const validPkg = JSON.stringify({
    schema: 'mmg_secondary_group_v1',
    groupName: '自定义四组 · 精细微调',
    caseId: 'senior-tide',
    params: { mean: 2.18, amplitude: 0.82, period: 12.35, peak: 4.1, windowStart: 19, windowEnd: 23, threshold: 2 },
    assumptions: '结合全天 11 个拟合点反复微调周期与峰值时刻。',
    modelDesc: 'h(t) = 2.18 + 0.82·cos(2π(t − 4.1) / 12.35)',
    evidence: '检验点 16h 与 18h 的预测减观测均在 ±0.08m 以内。',
    conclusion: '20 时后潮高低于 2.0m，适合安排赶海活动。',
  })
  await textarea.fill(validPkg)
  await page.getByRole('button', { name: '确认导入并叠加' }).click()
  await expect(page.locator('.sgc-group-card')).toHaveCount(4)
  await expect(page.locator('.sgc-curve')).toHaveCount(4)

  // 勾选隐藏第 1 组 -> 曲线从 4 条减为 3 条
  await page.locator('.sgc-group-card').first().locator('input[type="checkbox"]').uncheck()
  await expect(page.locator('.sgc-curve')).toHaveCount(3)

  // 复制课堂讲评 Markdown
  await page.getByRole('button', { name: '复制讲评 Markdown' }).click()
  await expect(page.locator('.sgc-notice')).toContainText('已复制')
  const md = await page.evaluate(() => navigator.clipboard.readText())
  expect(md).toContain('自定义四组 · 精细微调')
  expect(md).toContain('不作评分或排序')

  // 进入投屏讲评模式并按 Esc 退出
  await page.getByRole('button', { name: '投屏讲评模式' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-scw-projection', 'on')
  await expect(page.locator('.sgc-proj-bar')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('html')).not.toHaveAttribute('data-scw-projection', 'on')

  // 1440px 与 1280px 均无横向溢出
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})

test('课堂多组对比台：深色模式正常渲染，且案例工作台提供「导出小组 JSON」入口', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))
  await page.goto(baseURL + '/#/secondary/compare/senior-growth')

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.sgc-curve')).toHaveCount(3)
  await page.getByRole('button', { name: '指数 + 线性同屏' }).click()
  await expect(page.locator('.sgc-curve-secondary')).toHaveCount(3)

  // 验证案例工作台第 5 步提供「导出小组 JSON」按钮
  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=5')
  await expect(page.getByRole('button', { name: '导出小组 JSON' })).toBeVisible()
  await page.getByRole('button', { name: '导出小组 JSON' }).click()
  await expect(page.locator('.scw-notice')).toContainText('已导出小组 JSON')

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('课堂多组对比台 2.0：一键载入 6 组演示样例、分布 SVG 联动高亮与不透明投影聚焦弹窗（浅/深双模式 + 1440/1280）', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/compare/senior-cooling')

  // 1. 一键载入 6 组课堂演示样例 + 中性声明徽章
  await page.getByRole('button', { name: '载入 6 组课堂演示样例' }).click()
  await expect(page.locator('.sgc-group-card')).toHaveCount(6)
  await expect(page.locator('.sgc-sim-banner')).toContainText('教学模拟演示数据，非真实学生提交')

  // 2. 分布 SVG 图表渲染 6 个小组圆点与全班中位数参考线
  await expect(page.locator('.sgc-dist-svg')).toBeVisible()
  await expect(page.locator('.sgc-dist-dot')).toHaveCount(6)
  await expect(page.locator('.sgc-dist-median-line')).toHaveCount(1)
  await expect(page.locator('.sgc-dist-median-pill')).toBeVisible()

  // 点击第 2 个分布圆点 -> 同步高亮下方对照表对应列 + 出现选中快捷聚焦条
  await page.locator('.sgc-dist-dot-group').nth(1).locator('.sgc-dist-dot').click()
  await expect(page.locator('.sgc-dist-selected-bar')).toBeVisible()
  await expect(page.locator('.sgc-table th.is-col-active')).toHaveCount(1)

  // 3. 点击「投影聚焦此组」-> 打开挂载在 document.body 下的全屏不透明 Portal 弹窗
  await page.getByRole('button', { name: '投影聚焦此组' }).click()
  const backdrop = page.locator('body > .sgc-spotlight-backdrop')
  await expect(backdrop).toBeVisible()
  const lightOpacity = await backdrop.evaluate((el) => {
    const bg = getComputedStyle(el).backgroundColor
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
    return m ? (m[4] === undefined ? 1 : Number(m[4])) : 0
  })
  expect(lightOpacity).toBe(1)

  // 键盘 ArrowRight 切换下一组，Esc 关闭弹窗
  const firstTitle = await page.locator('#sgc-spotlight-title').textContent()
  await page.keyboard.press('ArrowRight')
  const secondTitle = await page.locator('#sgc-spotlight-title').textContent()
  expect(secondTitle).not.toBe(firstTitle)
  await page.keyboard.press('Escape')
  await expect(backdrop).toHaveCount(0)

  // 4. 切换多个案例验证 6 组演示包均可 1 键载入并渲染分布图
  for (const label of ['班级秋游水果采购', '港口潮汐与赶海活动']) {
    await page.getByRole('tab', { name: new RegExp(label) }).click()
    await page.getByRole('button', { name: '载入 6 组课堂演示样例' }).click()
    await expect(page.locator('.sgc-group-card')).toHaveCount(6)
    await expect(page.locator('.sgc-dist-dot')).toHaveCount(6)
  }

  // 5. 1440×900 与 1280×800 浅色无横向溢出
  for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(vp)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }

  // 6. 深色模式下验证分布图 + 投影聚焦弹窗 100% 不透明与零溢出
  await page.evaluate(() => {
    localStorage.setItem('mmg_theme_v1', 'dark')
    document.documentElement.setAttribute('data-theme', 'dark')
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('.sgc-group-card .sgc-focus-btn').first().click()
  await expect(backdrop).toBeVisible()
  const darkBg = await backdrop.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(darkBg).not.toContain('rgba(0, 0, 0, 0)')
  await page.keyboard.press('Escape')
  await expect(backdrop).toHaveCount(0)

  for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(vp)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }

  expect(errors).toEqual([])
})
