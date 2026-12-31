import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 教师备课台 2.0：45 分钟课堂计时器、整班客观汇总矩阵与讲台教案卡打印的浏览器验收。
let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-teacher-v2-'))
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

test.use({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })

const CASES = [
  { id: 'junior-purchase', title: '班级秋游水果采购' },
  { id: 'junior-water', title: '阶梯水费与家庭节水方案' },
  { id: 'junior-commute', title: '上学通勤路线与候车时间权衡' },
  { id: 'senior-tide', title: '港口潮汐与赶海活动' },
  { id: 'senior-growth', title: '校园科普推文阅读量增长预测' },
  { id: 'senior-cooling', title: '教室保温杯水温冷却规律检验' },
]

test('课堂计时器：开始、暂停、下一环节、点击环节跳转、重置与大屏计时条', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/teacher/senior-tide')
  const timer = page.locator('.stg-timer')
  await expect(timer).toBeVisible()
  await expect(timer.locator('.stg-timer-stage')).toHaveCount(5)
  const remaining = page.getByTestId('stg-timer-remaining')
  const initial = await remaining.innerText()
  expect(initial).toMatch(/^\d{2}:00$/)
  await expect(page.getByTestId('stg-timer-status')).toHaveText('未开始')

  await timer.locator('[data-timer-action="start"]').click()
  await expect(timer).toHaveAttribute('data-timer-running', 'true')
  await expect(page.getByTestId('stg-timer-status')).toHaveText('计时中')
  await expect.poll(async () => remaining.innerText()).not.toBe(initial)

  await timer.locator('[data-timer-action="pause"]').click()
  await expect(timer).toHaveAttribute('data-timer-running', 'false')
  await expect(page.getByTestId('stg-timer-status')).toHaveText('已暂停')
  const paused = await remaining.innerText()
  await page.waitForTimeout(700)
  expect(await remaining.innerText()).toBe(paused)

  await timer.locator('[data-timer-action="next"]').click()
  await expect(timer.locator('.stg-timer-stage-label')).toContainText('第 2 / 5 环节')
  const second = await timer.locator('.stg-timer-stage').nth(1).locator('span').innerText()
  const secondMinutes = Number(second.split(' ')[0])
  await expect(remaining).toHaveText(String(secondMinutes).padStart(2, '0') + ':00')

  // 点击第 4 个环节跳转
  await timer.locator('.stg-timer-stage').nth(3).click()
  await expect(timer.locator('.stg-timer-stage-label')).toContainText('第 4 / 5 环节')
  await expect(timer.locator('.stg-timer-stage').nth(3)).toHaveAttribute('aria-current', 'step')

  await timer.locator('[data-timer-action="reset"]').click()
  await expect(timer.locator('.stg-timer-stage-label')).toContainText('第 1 / 5 环节')
  await expect(remaining).toHaveText(initial)
  await expect(page.getByTestId('stg-timer-status')).toHaveText('未开始')

  // 大屏计时条
  await timer.locator('[data-timer-action="strip"]').click()
  await expect(page.locator('.stg-timer-strip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.stg-timer-strip')).toHaveCount(0)

  // 切换案例后计时器载入对应教案并复位
  for (const item of CASES) {
    await page.goto(baseURL + '/#/secondary/teacher/' + item.id)
    await expect(page.locator('.stg-timer .stg-timer-stage')).toHaveCount(5)
    await expect(page.locator('.stg-timer')).toContainText(item.title)
  }
  expect(errors).toEqual([])
})

test('整班矩阵：加载示例整班 5 组、客观列、勾选 2–4 组送入对比台、导出 CSV 与 Markdown', async ({ page, context }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/teacher/senior-cooling')
  const matrix = page.locator('.stg-matrix')
  await expect(matrix).toBeVisible()
  await matrix.locator('[data-matrix-action="sample"]').click()
  const table = page.getByTestId('stg-matrix-table')
  await expect(table).toBeVisible()
  await expect(table.locator('tbody tr')).toHaveCount(5)
  for (const header of ['小组名称', '关键参数', '拟合点平均绝对偏差', '检验点平均绝对偏差', '核心假设', '小组结论']) {
    await expect(table.locator('thead')).toContainText(header)
  }
  await expect(table.locator('tbody tr').first()).toContainText('牛顿')
  const bodyText = await matrix.innerText()
  for (const banned of ['猜一猜', '猜测', '第一名', '获胜', '胜出']) expect(bodyText).not.toContain(banned)

  // 导出按钮
  await expect(matrix.locator('[data-matrix-action="csv"]')).toBeVisible()
  await expect(matrix.locator('[data-matrix-action="md"]')).toBeVisible()
  const csvDownload = page.waitForEvent('download')
  await matrix.locator('[data-matrix-action="csv"]').click()
  const csv = await csvDownload
  expect(csv.suggestedFilename()).toBe('MMG整班汇总-senior-cooling.csv')

  await matrix.locator('[data-matrix-action="md"]').click()
  const md = await page.evaluate(() => navigator.clipboard.readText())
  expect(md).toContain('# 整班建模方案客观汇总：教室保温杯水温冷却规律检验')
  expect(md).toContain('不作评分或排序')

  // 勾选 3 组送入对比台
  const send = matrix.locator('[data-matrix-action="send"]')
  await expect(send).toBeDisabled()
  const boxes = table.locator('tbody input[type="checkbox"]')
  await boxes.nth(0).check()
  await expect(send).toBeDisabled()
  await boxes.nth(1).check()
  await boxes.nth(3).check()
  await expect(send).toBeEnabled()
  const popupPromise = context.waitForEvent('page')
  await send.click()
  const popup = await popupPromise
  await popup.waitForLoadState()
  expect(popup.url()).toContain('#/secondary/compare/senior-cooling')
  await popup.close()
  const handoff = await page.evaluate(() => JSON.parse(localStorage.getItem('mmg_secondary_teacher_compare_handoff_v1') || 'null'))
  expect(handoff.caseId).toBe('senior-cooling')
  expect(handoff.groups).toHaveLength(3)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(JSON.parse(copied).groups).toHaveLength(3)
  await expect(page.getByTestId('stg-matrix-notice')).toContainText('已将所选 3 个小组')

  const bundleDownload = page.waitForEvent('download')
  await matrix.locator('[data-matrix-action="bundle"]').click()
  expect((await bundleDownload).suggestedFilename()).toBe('MMG所选小组对比包-senior-cooling.json')

  // 勾选第 5 组后超过 4 组，按钮禁用
  await boxes.nth(2).check()
  await boxes.nth(4).check()
  await expect(send).toBeDisabled()

  expect(errors).toEqual([])
})

test('整班矩阵：选择本地 JSON 文件，按案例过滤并列出未通过校验的文件；切换案例清空矩阵', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/teacher/junior-commute')
  const matrix = page.locator('.stg-matrix')
  const file = (name, obj) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)) })
  const commute = (name, params, extra = {}) => file(name, {
    schema: 'mmg_secondary_group_v1', groupName: name.replace('.json', ''), caseId: 'junior-commute', params,
    assumptions: '三种方式速度恒定。', conclusion: '按候车时间分段讨论。', ...extra,
  })
  await page.getByTestId('stg-matrix-file').setInputFiles([
    commute('一组.json', { distance: 4.5, busWait: 4, deadline: 25 }),
    commute('二组.json', { distance: 4.5, busWait: 7, deadline: 25 }),
    commute('三组.json', { distance: 3, busWait: 5, deadline: 25 }),
    file('潮汐组.json', { schema: 'mmg_secondary_group_v1', groupName: '潮汐组', caseId: 'senior-tide', params: { mean: 2.2, amplitude: 0.8, period: 12.4, peak: 4, windowStart: 19, windowEnd: 23 } }),
    file('坏文件.json', '{bad json'),
  ])
  const table = page.getByTestId('stg-matrix-table')
  await expect(table.locator('tbody tr')).toHaveCount(3)
  await expect(table.locator('tbody tr').first()).toContainText('一组')
  await expect(matrix).toContainText('属于其他案例的方案')
  await expect(matrix).toContainText('潮汐组')
  await expect(matrix).toContainText('未通过校验的文件')
  await expect(matrix).toContainText('坏文件.json')
  await expect(page.getByTestId('stg-matrix-notice')).toContainText('已载入 3 个')

  // 只选 1 个文件时提示数量范围
  await page.getByTestId('stg-matrix-file').setInputFiles([commute('单个.json', { distance: 4, busWait: 4, deadline: 25 })])
  await expect(page.getByTestId('stg-matrix-notice')).toContainText('2–12 个')

  // 切换案例会清空矩阵
  await page.locator('.stg-case-tab').filter({ hasText: '阶梯水费与家庭节水方案' }).click()
  await expect(page.getByTestId('stg-matrix-table')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('讲台教案卡与匿名问卷打印目标可切换，打印样式只显示所选目标', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/teacher/junior-commute')
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1 } })
  await expect(page.locator('.stg')).toHaveAttribute('data-print-target', 'feedback')
  await page.locator('[data-print-action="podium"]').click()
  await expect(page.locator('.stg')).toHaveAttribute('data-print-target', 'podium')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.stg-print-podium')).toBeVisible()
  await expect(page.locator('.stg-print-podium')).toContainText('45 分钟讲台教案卡')
  await expect(page.locator('.stg-print-podium')).toContainText('上学通勤路线与候车时间权衡')
  await expect(page.locator('.stg-print-podium .stg-podium-table:not(.stg-podium-verify-table) tbody tr')).toHaveCount(5)
  await expect(page.locator('.stg-print-feedback')).toBeHidden()
  const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })
  const pageCount = (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) || []).length
  expect(pageCount).toBe(1)

  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: '打印匿名问卷（A4）' }).first().click()
  await expect(page.locator('.stg')).toHaveAttribute('data-print-target', 'feedback')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.stg-print-feedback')).toBeVisible()
  await expect(page.locator('.stg-print-podium')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  expect(await page.evaluate(() => window.__printed)).toBe(2)
  expect(errors).toEqual([])
})

test('深色主题及 1440px / 1280px 桌面视口下计时器与矩阵无横向溢出与报错', async ({ page }) => {
  const errors = collectErrors(page)
  for (const width of [1440, 1280]) {
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(baseURL + '/#/secondary/teacher/senior-growth')
      await page.evaluate((t) => {
        if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark')
        else document.documentElement.removeAttribute('data-theme')
      }, theme)
      await page.locator('.stg-matrix [data-matrix-action="sample"]').click()
      await expect(page.getByTestId('stg-matrix-table').locator('tbody tr')).toHaveCount(5)
      await page.locator('.stg-timer [data-timer-action="strip"]').click()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(overflow, width + ' ' + theme).toBe(false)
      const matrixOverflow = await page.evaluate(() => {
        const wrap = document.querySelector('.stg-matrix .stg-table-wrap')
        return wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : false
      })
      expect(matrixOverflow, 'matrix ' + width + ' ' + theme).toBe(false)
      await page.keyboard.press('Escape')
    }
  }
  expect(errors).toEqual([])
})
