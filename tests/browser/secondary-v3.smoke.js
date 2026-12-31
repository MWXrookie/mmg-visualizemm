import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学 v3（桌面端 1440px）：课堂案例工作台、案例与知识卡双向跳转、两张新知识卡。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-v3-'))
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

test.use({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })

const stepHeading = (page) => page.locator('.scw-main h3')
const draftOf = (page, id) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), 'mmg_secondary_case_draft_v1:' + id)

test('从中学目录进入课堂案例工作台，可切换初中与高中案例', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await expect(page.getByText('课堂案例工作台筹备中。')).toHaveCount(0)
  await page.getByRole('link', { name: /进入课堂案例/ }).click()
  await expect(page).toHaveURL(/#\/secondary\/cases$/)
  await expect(page.getByRole('heading', { name: '课堂案例工作台' })).toBeVisible()
  await expect(page.locator('.scw-case-card')).toHaveCount(4) // v4 新增两个案例，初中、高中各两个
  await page.getByRole('link', { name: /班级秋游水果采购/ }).click()
  await expect(page.getByRole('heading', { name: '班级秋游水果采购', level: 2 })).toBeVisible()
  await expect(stepHeading(page)).toHaveText('第 1 步 · 实际问题')
  await page.getByRole('link', { name: /全部课堂案例/ }).click()
  await page.getByRole('link', { name: /港口潮汐与赶海活动/ }).click()
  await expect(page.getByRole('heading', { name: '港口潮汐与赶海活动', level: 2 })).toBeVisible()
  await expect(page.locator('.scw-steps button')).toHaveText(['1实际问题', '2抽象成数学问题', '3建立模型', '4模型求解', '5回到实际'])
  await page.getByRole('link', { name: /全部课堂案例/ }).click()
  await page.getByRole('link', { name: /返回知识卡目录/ }).click()
  await expect(page).toHaveURL(/#\/secondary$/)
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(6)
})

test('采购案例：调参数、设对照，表格给出客观读数', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=4')
  await expect(stepHeading(page)).toHaveText('第 4 步 · 模型求解')
  const table = page.locator('.scw-table')
  await expect(table).toContainText('采购 30 斤时的总价')
  await page.getByRole('button', { name: '设当前为对照' }).click()
  await expect(page.locator('.scw-baseline-note')).toContainText('采购量 30 斤')
  await page.getByRole('slider', { name: /采购量/ }).fill('18')
  await expect(table).toContainText('采购 18 斤时的总价（对照：30 斤')
  const rows = table.locator('tbody tr')
  await expect(rows.nth(0)).toContainText('72 元')
  await expect(rows.nth(2)).toContainText('64.8 元')
  await expect(rows.nth(0).locator('td').last()).toHaveText('120 元')
  await expect(page.locator('.scw-chart')).not.toContainText('最佳')
  await page.getByRole('slider', { name: /预算上限/ }).fill('60')
  await expect(rows.nth(0)).toContainText('高于预算 12 元')
  await page.getByRole('button', { name: '清除对照' }).click()
  await expect(page.locator('.scw-baseline-note')).toHaveCount(0)
})

test('潮汐案例：参数改变曲线与读数，留作检验的观测单独标出', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=4')
  const table = page.locator('.scw-table')
  await expect(table.locator('tbody tr')).toHaveCount(13)
  await expect(table.locator('tbody tr.is-holdout')).toHaveCount(2)
  const before = await page.locator('polyline.scw-line-0').getAttribute('points')
  await page.getByRole('slider', { name: /周期 T/ }).fill('12.4')
  await expect.poll(() => page.locator('polyline.scw-line-0').getAttribute('points')).not.toBe(before)
  await expect(page.locator('.scw-reading')).toContainText('活动时段 19–23 时')
  await page.getByRole('button', { name: '设当前为对照' }).click()
  await expect(page.locator('polyline.scw-line-base')).toHaveCount(1)
  await expect(table.locator('thead')).toContainText('对照预测')
})

test('填写的内容与环节在刷新后保留，两个案例草稿互不影响，清空只影响本案', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase')
  await page.getByLabel('我要回答的问题').fill('30 斤苹果在预算内怎样买？')
  await page.getByRole('button', { name: '下一步 →' }).click()
  await page.getByRole('checkbox', { name: /计划采购量/ }).check()
  await page.getByRole('button', { name: '下一步 →' }).click()
  await page.getByLabel('我的模型').fill('总价 = 单价 × 采购量 + 配送费')
  await expect(stepHeading(page)).toHaveText('第 3 步 · 建立模型')
  await page.reload()
  await expect(stepHeading(page)).toHaveText('第 3 步 · 建立模型')
  await expect(page.getByLabel('我的模型')).toHaveValue('总价 = 单价 × 采购量 + 配送费')
  await page.getByRole('button', { name: /实际问题/ }).click()
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('30 斤苹果在预算内怎样买？')

  await page.goto(baseURL + '/#/secondary/cases/senior-tide')
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('')
  await page.getByLabel('我要回答的问题').fill('潮汐案例的问题')
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase')
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('30 斤苹果在预算内怎样买？')

  await page.getByRole('button', { name: '清空本案草稿' }).click()
  await page.getByRole('button', { name: '确认清空' }).click()
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('')
  await page.reload()
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('')
  expect((await draftOf(page, 'senior-tide')).problem).toBe('潮汐案例的问题')
})

test('清空草稿可以取消', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase')
  await page.getByLabel('我要回答的问题').fill('保留我')
  await page.getByRole('button', { name: '清空本案草稿' }).click()
  await page.getByRole('button', { name: '取消' }).click()
  await expect(page.getByLabel('我要回答的问题')).toHaveValue('保留我')
})

test('课堂小报告汇总学生填写内容，可复制 Markdown 并下载 .md', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase')
  await page.getByLabel('我要回答的问题').fill('哪家供应商的总价在预算内？')
  await page.goto(baseURL + '/#/secondary/cases/junior-purchase?step=5')
  await page.getByLabel('我的模型假设').fill('三家的单价在采购期间不变')
  await page.getByLabel('我的结论').fill('我的结论由我自己写。')
  const report = page.locator('.scw-report-body')
  await expect(report).toContainText('# 课堂小报告 · 班级秋游水果采购')
  await expect(report).toContainText('哪家供应商的总价在预算内？')
  await expect(report).toContainText('三家的单价在采购期间不变')
  await expect(report).toContainText('我的结论由我自己写。')
  await page.getByRole('button', { name: '复制 Markdown' }).click()
  await expect(page.getByText('报告已复制')).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('哪家供应商的总价在预算内？')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载 .md' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('junior-purchase-课堂小报告.md')
  const text = await readFile(await download.path(), 'utf8')
  expect(text).toContain('我的结论由我自己写。')
})

test('本机存储不可用时，案例页照常使用并提示草稿只保留在当前页面', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError') } })
  })
  await page.goto(baseURL + '/#/secondary/cases/senior-tide')
  await expect(page.getByText('本机存储不可用，草稿只保留在当前页面')).toBeVisible()
  await page.getByLabel('我要回答的问题').fill('仍然可以填写')
  await page.getByRole('button', { name: '下一步 →' }).click()
  await expect(stepHeading(page)).toHaveText('第 2 步 · 抽象成数学问题')
  expect(errors).toEqual([])
})

test('案例 → 关联知识卡 → 返回课堂案例，环节与填写内容保持不变', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/senior-tide?step=3')
  await page.getByLabel('我的模型').fill('h(t) = D + A cos(2π(t − t₀)/T)')
  await page.locator('.scw-main').getByRole('link', { name: '周期和周期性' }).click()
  await expect(page).toHaveURL(/#\/secondary\/tide-cycle\?from=case:senior-tide&step=3$/)
  await expect(page.locator('.secondary-reader h3')).toHaveText('周期和周期性')
  await expect(page.getByRole('button', { name: /返回卡片/ })).toHaveCount(0)
  await page.getByRole('link', { name: '← 返回课堂案例：港口潮汐与赶海活动' }).click()
  await expect(page).toHaveURL(/#\/secondary\/cases\/senior-tide\?step=3$/)
  await expect(stepHeading(page)).toHaveText('第 3 步 · 建立模型')
  await expect(page.getByLabel('我的模型')).toHaveValue('h(t) = D + A cos(2π(t − t₀)/T)')
})

test('知识卡 → 在课堂案例里用一用，进入引用它的案例', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/tiered-pricing')
  const links = page.locator('.secondary-case-links')
  await expect(links).toContainText('在课堂案例里用一用')
  await links.getByRole('link', { name: /班级秋游水果采购/ }).click()
  await expect(page).toHaveURL(/#\/secondary\/cases\/junior-purchase$/)
  await expect(page.getByRole('heading', { name: '班级秋游水果采购', level: 2 })).toBeVisible()
  await page.goto(baseURL + '/#/secondary/growth-compare')
  await page.locator('.secondary-case-links').getByRole('link', { name: /港口潮汐与赶海活动/ }).click()
  await expect(page.getByRole('heading', { name: '港口潮汐与赶海活动', level: 2 })).toBeVisible()
})

test('新卡「分段计费与转折点」：互动读数、恢复初始、翻页显示 n / 4', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary')
  await expect(page.getByRole('button', { name: /分段计费与转折点/ })).toBeVisible()
  await page.getByRole('button', { name: /分段计费与转折点/ }).click()
  await expect(page.locator('.secondary-reader h3')).toHaveText('分段计费与转折点')
  await expect(page.locator('.secondary-demo')).toHaveAttribute('data-demo', 'tiered-pricing')
  const status = page.locator('.secondary-demo [role=status]')
  await expect(status).toContainText('用水 15 吨：前 15 吨 × 3 元 = 45 元，总价 45 元。')
  const slider = page.getByRole('slider', { name: /用水量/ })
  await slider.fill('30')
  await expect(status).toContainText('超出的 10 吨 × 4.5 元 = 45 元，总价 105 元。')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('15')
  const pager = page.getByRole('navigation', { name: '相邻卡片' })
  await expect(pager).toContainText('初中 4 / 6')
  await expect(pager.getByRole('button', { name: /下一张：比例缩放与地图尺/ })).toBeVisible()
  await expect(page.locator('.secondary-library')).not.toContainText('猜测')
})

test('新卡「线性增长与指数增长」：互动读数、恢复初始、翻页显示 n / 4', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/growth-compare')
  await expect(page.locator('.secondary-reader h3')).toHaveText('线性增长与指数增长')
  const status = page.locator('.secondary-demo [role=status]')
  await expect(status).toContainText('第 6 个月：方案甲 250，方案乙 231.31')
  const slider = page.getByRole('slider', { name: /时间/ })
  await slider.fill('24')
  await expect(status).toContainText('方案甲 700，方案乙 2862.52')
  await expect(page.getByRole('list', { name: '线型图例' })).toContainText('虚线：方案乙，指数增长')
  await page.getByRole('button', { name: '恢复初始状态' }).click()
  await expect(slider).toHaveValue('6')
  const pager = page.getByRole('navigation', { name: '相邻卡片' })
  await expect(pager).toContainText('高中 4 / 6')
  await pager.getByRole('button', { name: /上一张：误差与阈值判断/ }).click()
  await expect(page.locator('.secondary-reader h3')).toHaveText('误差与阈值判断')
  await expect(pager).toContainText('高中 3 / 6')
})

test('未知案例地址回到案例列表，桌面宽度下无横向溢出', async ({ page }) => {
  await page.goto(baseURL + '/#/secondary/cases/not-a-case')
  await expect(page.getByRole('heading', { name: '课堂案例工作台' })).toBeVisible()
  for (const hash of ['#/secondary', '#/secondary/cases', '#/secondary/cases/junior-purchase?step=4', '#/secondary/cases/senior-tide?step=4', '#/secondary/tiered-pricing', '#/secondary/growth-compare']) {
    await page.goto(baseURL + '/' + hash)
    await page.reload()
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), hash).toBe(true)
  }
})
