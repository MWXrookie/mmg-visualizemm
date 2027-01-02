import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

let processHandle, dataDir, baseURL
const screensDir = path.resolve(process.cwd(), 'handoff/screens')

test.beforeAll(async () => {
  await mkdir(screensDir, { recursive: true })
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-presenter-'))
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
        return response.ok
      } catch {
        return false
      }
    })
    .toBe(true)
})

test.afterAll(async () => {
  processHandle?.kill('SIGTERM')
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
})

function collectErrors(page) {
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text())
  })
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message))
  return errors
}

async function seedCoolingDraft(page) {
  await page.evaluate(() => {
    const key = 'mmg_secondary_case_draft_v1:senior-cooling'
    const draft = {
      version: 1,
      step: 4,
      problem: '比较牛顿冷却模型与线性降温模型对教室敞口杯 90 °C 热水散热过程的拟合与外推表现。',
      known: ['initial-temp', 'env-temp', 'holdout'],
      variables: ['time', 'temp', 'rate'],
      variableNotes: '以测温时刻 t（分钟）为自变量，水温 T（°C）为因变量。',
      model: 'T(t) = 24 + (90 - 24)·e^(-k·t)，对照线性模型 T_lin(t) = 90 - m·t',
      modelReason: '热水与室温的温差越大降温越快，指数衰减符合牛顿冷却定律且渐近室温 24 °C。',
      params: { k: 0.025, m: 1.05, checkTime: 45 },
      baseline: null,
      checksSeen: [],
      assumptions: '教室室温恒定在 24 °C，杯口敞开且无强风对流，散热系数 k 近似恒定。',
      validity: '适用于室温稳定的敞口容器；若换成加盖保温杯或开启空调，需要重新测温标定参数。',
      evidence: '留作检验的 35 分钟与 45 分钟观测点上，牛顿冷却模型残差绝对值均不超过 0.3 °C，且 75 分钟外推不会低于室温。',
      conclusion: '选用散热系数 k = 0.025 /min 的牛顿冷却模型能够准确描述教室敞口杯冷却规律，并给出饮用适口时段参考。',
      revisions: [],
    }
    localStorage.setItem(key, JSON.stringify(draft))
  })
}

async function assertOpaqueReport(page, reportDialog, theme = 'light') {
  const state = await reportDialog.evaluate((overlay) => {
    const sheet = overlay.querySelector('.srp-report-sheet')
    const toolbar = overlay.querySelector('.srp-report-toolbar')
    const scroll = overlay.querySelector('.srp-report-scroll')
    const describe = (el) => {
      const s = getComputedStyle(el)
      return { background: s.backgroundColor, opacity: s.opacity }
    }
    const o = getComputedStyle(overlay)
    const rect = overlay.getBoundingClientRect()
    const paper = sheet.getBoundingClientRect()
    const points = [[8, innerHeight / 2], [innerWidth - 8, innerHeight / 2], [innerWidth / 2, innerHeight - 8], [innerWidth / 2, innerHeight / 2]]
    return {
      position: o.position,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      viewport: { width: innerWidth, height: innerHeight },
      backgrounds: [overlay, sheet, toolbar, scroll].map(describe),
      paper: { width: paper.width, left: paper.left, right: paper.right },
      covered: points.every(([x, y]) => overlay.contains(document.elementFromPoint(x, y))),
    }
  })
  expect(state.position).toBe('fixed')
  expect(state.rect).toEqual({ x: 0, y: 0, ...state.viewport })
  for (const item of state.backgrounds) {
    expect(item.background).toMatch(/^rgb\(\d+, \d+, \d+\)$/)
    expect(item.opacity).toBe('1')
  }
  expect(state.backgrounds[0].background).toBe(theme === 'dark' ? 'rgb(16, 27, 30)' : 'rgb(245, 246, 242)')
  expect(state.backgrounds[1].background).toBe(theme === 'dark' ? 'rgb(25, 41, 45)' : 'rgb(255, 255, 255)')
  expect(state.covered).toBe(true)
  expect(state.paper.width).toBeLessThanOrEqual(860)
  expect(state.paper.width).toBeGreaterThan(700)
  expect(Math.abs((state.paper.left + state.paper.right) / 2 - state.viewport.width / 2)).toBeLessThan(12)
}

test('senior-cooling 第 5 步：5 页汇报幻灯片键盘流 + Slide 4 实时 SVG + 学术报告预览与截图', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/cases/senior-cooling?step=5')
  await seedCoolingDraft(page)
  await page.reload()

  const slidesBtn = page.getByRole('button', { name: '课堂 5 页汇报幻灯片' })
  const reportBtn = page.getByRole('button', { name: '学术小报告排版预览 / 打印' })
  await expect(slidesBtn).toBeVisible()
  await expect(reportBtn).toBeVisible()

  // 启动 5 页幻灯片
  await slidesBtn.click()
  const dialog = page.getByRole('dialog', { name: '课堂 5 页汇报幻灯片' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'cover')

  // 填写可选小组名时键盘不误翻页
  const groupInput = dialog.locator('input[placeholder*="第三组"]')
  await groupInput.fill('高一(2)班 · 第三小组')
  await expect(dialog.locator('.srp-cover-author')).toContainText('高一(2)班 · 第三小组')
  await groupInput.blur()
  await dialog.locator('.srp-stage').click()

  // ArrowRight 1 -> 2 -> 3 -> 4 -> 5
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'assumptions')
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'model')
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'chart')

  // 验证 Slide 4 实时 SVG 图表渲染且有尺寸
  const liveSvg = dialog.locator('[data-testid="presenter-live-chart"] svg')
  await expect(liveSvg).toBeVisible()
  const svgBox = await liveSvg.boundingBox()
  expect(svgBox && svgBox.width > 200 && svgBox.height > 120).toBe(true)

  // 拍摄 1440px Slide 4 实测图
  await page.waitForTimeout(250)
  await page.screenshot({ path: path.join(screensDir, 'presenter-slide4-chart-1440.png') })

  // 继续到 Slide 5，并验证数字键直达与深色投屏切换
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'conclusion')
  await page.keyboard.press('2')
  await expect(dialog.locator('.srp-stage')).toHaveAttribute('data-slide-id', 'assumptions')
  await dialog.getByRole('button', { name: /切换深色投屏|切换浅色投屏/ }).click()
  await expect(dialog).toHaveAttribute('data-presenter-theme', 'dark')

  // Esc 退出幻灯片
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  // 打开学术小报告排版预览
  await reportBtn.click()
  const reportDialog = page.getByRole('dialog', { name: '学术小报告排版预览' })
  await expect(reportDialog).toBeVisible()
  await expect(reportDialog.locator('[data-report-section]')).toHaveCount(5)
  const reportSvg = reportDialog.locator('[data-testid="report-embedded-chart"] svg')
  await expect(reportSvg).toBeVisible()
  const reportBox = await reportSvg.boundingBox()
  expect(reportBox && reportBox.width > 300 && reportBox.height > 120).toBe(true)

  // 填入作者并在 1440px 下截图
  const authorInput = reportDialog.locator('input[placeholder*="第二组"]')
  await authorInput.fill('高一(2)班 · 第三小组')
  await authorInput.blur()
  await page.evaluate(() => document.fonts.ready)
  await assertOpaqueReport(page, reportDialog, 'light')
  await page.waitForTimeout(250)
  await page.screenshot({ path: path.join(screensDir, 'presenter-report-preview-1440.png') })

  await page.keyboard.press('Escape')
  await expect(reportDialog).toHaveCount(0)
  expect(errors).toEqual([])
})

test('junior-commute 第 5 步空草稿 + 1440/1280 浅色/深色零横向溢出与零报错', async ({ page }) => {
  const errors = collectErrors(page)
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(vp)
    for (const theme of ['light', 'dark']) {
      await page.goto(baseURL + '/#/secondary/cases/junior-commute?step=5')
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)

      // 幻灯片模式（空草稿中性占位 + Slide 4 实时 SVG）
      await page.getByRole('button', { name: '课堂 5 页汇报幻灯片' }).click()
      const dialog = page.getByRole('dialog', { name: '课堂 5 页汇报幻灯片' })
      await expect(dialog).toContainText('尚未填写')
      await page.keyboard.press('4')
      await expect(dialog.locator('[data-testid="presenter-live-chart"] svg')).toBeVisible()
      const overflowSlides = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflowSlides).toBe(false)
      await page.keyboard.press('Escape')

      // 学术报告预览模式
      await page.getByRole('button', { name: '学术小报告排版预览 / 打印' }).click()
      const reportDialog = page.getByRole('dialog', { name: '学术小报告排版预览' })
      await expect(reportDialog.locator('[data-report-section]')).toHaveCount(5)
      await expect(reportDialog.locator('[data-testid="report-embedded-chart"] svg')).toBeVisible()
      await assertOpaqueReport(page, reportDialog, theme)
      const overflowReport = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflowReport).toBe(false)
      await page.keyboard.press('Escape')
    }
  }
  expect(errors).toEqual([])
})

test('学术小报告 A4 打印时隐藏工具栏并保留报告与图表', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/cases/junior-commute?step=5')
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.getByRole('button', { name: '学术小报告排版预览 / 打印' }).click()
  const reportDialog = page.getByRole('dialog', { name: '学术小报告排版预览' })
  await expect(reportDialog).toBeVisible()
  const reportTitle = await reportDialog.locator('.srp-paper-header h1').textContent()
  await page.emulateMedia({ media: 'print' })
  const printed = page.locator('.srp-report-overlay')
  await expect(printed.locator('.srp-report-toolbar')).toBeHidden()
  await expect(printed.locator('.srp-report-sheet')).toBeVisible()
  await expect(printed.locator('.srp-report-sheet')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(printed.locator('[data-testid="report-embedded-chart"] svg')).toBeVisible()
  await expect(page.locator('.scw').first()).toBeHidden()
  await expect(printed.locator('.srp-paper-header h1')).toBeVisible()
  await expect(printed.locator('.srp-paper-header h1')).toHaveText(reportTitle || '')
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, ...(process.env.MMG_PRINT_DEBUG ? { path: process.env.MMG_PRINT_DEBUG } : {}) })
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  await page.emulateMedia({ media: 'screen' })
})
