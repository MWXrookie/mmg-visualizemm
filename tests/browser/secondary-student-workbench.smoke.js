import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

let serverProc
let dataDir
let baseURL

test.beforeAll(async () => {
  dataDir = mkdtempSync(path.join(tmpdir(), 'mmg-sec-student-'))
  const port = 3400 + Math.floor(Math.random() * 400)
  baseURL = `http://127.0.0.1:${port}`
  serverProc = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      MMG_HOST: '127.0.0.1',
      MMG_DATA_DIR: dataDir,
      MMG_TEST_SERVER: '1',
      MMG_FORCE_LOCAL_EMBEDDING: '1',
    },
    stdio: 'ignore',
  })
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseURL}/api/health`)
      if (res.ok && res.headers.get('x-mmg-test-pid') === String(serverProc.pid)) return
    } catch {}
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('隔离测试服务启动超时')
})

test.afterAll(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill()
    await new Promise((r) => setTimeout(r, 300))
  }
  if (dataDir) {
    try {
      rmSync(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
    } catch {}
  }
})

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

test('学生默认进入面向学生的中学建模工作台，导航仅 4 项且不含教师备课台与多组对比台', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(`${baseURL}/#/secondary`)
  await expect(page.getByRole('heading', { name: '从一个现实问题开始，走完五步数学建模' })).toBeVisible()

  const navLinks = page.locator('.secondary-hub-bar .secondary-hub-link')
  await expect(navLinks).toHaveCount(4)
  await expect(page.locator('.secondary-hub-bar')).not.toContainText('教师备课')
  await expect(page.locator('.secondary-hub-bar')).not.toContainText('多组对比')

  // 演示案例作为下方可选入门练手保留
  await expect(page.locator('.sow-case-card')).toHaveCount(6)
  expect(errors).toEqual([])
})

test('自由实际问题五步建模完整闭环：新建问题、录入数据不泄曲线、多模型对比与就地调参、跳卡片原位返回、检验外推与修订快照', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(`${baseURL}/#/secondary`)
  await page.getByRole('button', { name: '试做初中自由题：手机快充' }).click()

  // 第 1 步：界定问题
  await expect(page.getByRole('heading', { name: '第 1 步 · 界定实际问题' })).toBeVisible()
  await page.getByPlaceholder('例如：我猜前半段增长很快，后面会慢慢趋平……').fill('前 25 分钟几乎匀速，之后变慢')
  await page.getByRole('button', { name: '下一步 →' }).click()

  // 第 2 步：原始数据与散点（此时不应显示拟合模型曲线）
  await expect(page.getByRole('heading', { name: '第 2 步 · 整理数据与假设' })).toBeVisible()
  await expect(page.locator('.sow-data-table tbody tr')).toHaveCount(8)
  await expect(page.locator('svg .sde-curve')).toHaveCount(0)
  await page.getByRole('button', { name: '下一步 →' }).click()

  // 第 3 步：建立模型与就地调参 + 跳中学知识卡原位返回
  await expect(page.getByRole('heading', { name: '第 3 步 · 选择与对比模型' })).toBeVisible()
  await expect(page.locator('.sow-metrics-table tbody tr')).toHaveCount(2)
  // 校验 SVG 曲线与留出检验点在 .sow-shell 下均具备真实可见描边色（防止 --sde-* 变量缺失导致隐形）
  const visibleColors = await page.evaluate(() => {
    const curve = document.querySelector('svg .sde-curve')
    const holdout = document.querySelector('svg .sde-point-holdout')
    return {
      curveStroke: curve ? getComputedStyle(curve).stroke : '',
      holdoutStroke: holdout ? getComputedStyle(holdout).stroke : '',
    }
  })
  expect(visibleColors.curveStroke).not.toBe('none')
  expect(visibleColors.curveStroke).not.toBe('')
  expect(visibleColors.holdoutStroke).not.toBe('none')
  expect(visibleColors.holdoutStroke).not.toBe('')
  // 从右侧随步推荐打开中学知识卡，再原位返回且保留第 3 步与内容
  await page.locator('.sow-aside-link').first().click()
  await expect(page.locator('.secondary-reader')).toBeVisible()
  await page.getByRole('link', { name: '← 返回我的建模问题' }).click()
  await expect(page.getByRole('heading', { name: '第 3 步 · 选择与对比模型' })).toBeVisible()
  await page.getByRole('button', { name: '下一步 →' }).click()

  // 第 4 步：检验点误差与外推警示
  await expect(page.getByRole('heading', { name: '第 4 步 · 检验预测与外推边界' })).toBeVisible()
  await expect(page.getByText('区间外外推 · 须检验现实合理性')).toBeVisible()
  await page.getByRole('button', { name: '下一步 →' }).click()

  // 第 5 步：回到实际与修订快照
  await expect(page.getByRole('heading', { name: '第 5 步 · 回到实际与修订记录' })).toBeVisible()
  await page.getByPlaceholder('带单位给出具体回答，对应回第 1 步提出的问题。').fill('45 分钟预计充至约 95%，分段折线更能反映后期降速。')
  await page.getByPlaceholder(/检验点偏差太大/).fill('检验点误差显示一次线性会超过 100%，改用分段折线')
  await page.getByRole('button', { name: '保存第 1 版快照' }).click()
  await expect(page.locator('.sow-rev-list li')).toHaveCount(1)

  // 刷新后草稿与修订记录依然保留
  await page.reload()
  await expect(page.locator('.sow-rev-list li')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('教师外置教案入口隔离与超课标微实验过滤', async ({ page }) => {
  const errors = collectErrors(page)

  // 直接访问教师备课台应被隔离，不泄露教案核对算例
  await page.goto(`${baseURL}/#/secondary/teacher`)
  await expect(page.getByRole('heading', { name: /教师备课与教案辅助入口（仅供教师）/ })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('45 分钟课堂节奏')

  // 直接访问多组讲评台同样被隔离
  await page.goto(`${baseURL}/#/secondary/compare`)
  await expect(page.getByRole('heading', { name: /课堂多组讲评辅助入口（仅供教师）/ })).toBeVisible()

  // 外置教案专用链接（?mode=teacher）可按需动态加载教师辅助台
  await page.goto(`${baseURL}/#/secondary/teacher?mode=teacher`)
  await expect(page.locator('.stg-page, .teacher-guide, main')).toBeVisible()

  // 课标原理微实验仅呈现 3 个课标内实验，不含排队论/网络流/帕累托
  await page.goto(`${baseURL}/#/secondary/labs`)
  await expect(page.locator('.sml-switch-card')).toHaveCount(3)
  await expect(page.locator('.sml-switcher')).not.toContainText('排队')
  await expect(page.locator('.sml-switcher')).not.toContainText('网络')
  await expect(page.locator('.sml-switcher')).not.toContainText('帕累托')

  // 24 张中学知识卡完整可用（初 12 + 高 12）
  await page.goto(`${baseURL}/#/secondary/cards`)
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)
  await page.getByRole('button', { name: '高中', exact: true }).click()
  await expect(page.locator('.secondary-card-list .kl-entry')).toHaveCount(12)

  // 390px 窄屏无横向溢出
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${baseURL}/#/secondary`)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(2)
  expect(errors).toEqual([])
})
