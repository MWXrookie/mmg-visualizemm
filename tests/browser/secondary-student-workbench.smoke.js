import { test, expect } from '@playwright/test'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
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
  await expect(page.locator('.sow-chart-panel')).toContainText('空心琥珀色方框为勾选的「检验点」')
  await expect(page.locator('svg .sde-curve')).toHaveCount(0)
  await page.getByRole('button', { name: '下一步 →' }).click()

  // 第 3 步：建立模型与就地调参 + 跳中学知识卡原位返回
  await expect(page.getByRole('heading', { name: '第 3 步 · 选择与对比模型' })).toBeVisible()
  await expect(page.locator('.sow-metrics-table tbody tr')).toHaveCount(2)
  await expect(page.locator('.sow-metrics-table thead')).toContainText('拟合平均偏差 (MAE)')
  await expect(page.locator('.sow-metrics-table thead')).toContainText('拟合均方根偏差 (RMSE)')
  await expect(page.locator('.sow-metrics-table thead')).toContainText('拟合度 R²')
  await expect(page.locator('.sow-metrics-table thead')).toContainText('检验平均偏差 (MAE)')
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

  // 第 4 步：检验点误差与外推警示（含嵌入式外推曲线图）
  await expect(page.getByRole('heading', { name: '第 4 步 · 检验预测与外推边界' })).toBeVisible()
  await expect(page.getByText('区间外外推 · 须检验现实合理性')).toBeVisible()
  await expect(page.locator('.sow-verify-chart svg .sde-curve').first()).toBeVisible()
  await expect(page.locator('.sow-verify-chart svg .sde-extrap-zone').first()).toBeVisible()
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

  // 课标原理微实验仅呈现 3 个课标内实验，不含排队论/网络流/帕累托，且已清理大学化/英文缩写术语
  await page.goto(`${baseURL}/#/secondary/labs`)
  await expect(page.locator('.sml-switch-card')).toHaveCount(3)
  await expect(page.locator('.sml-switcher')).not.toContainText('排队')
  await expect(page.locator('.sml-switcher')).not.toContainText('网络')
  await expect(page.locator('.sml-switcher')).not.toContainText('帕累托')
  await expect(page.locator('[data-lab="simpson"]')).toContainText('个百分点')
  await expect(page.locator('[data-lab="simpson"]')).not.toContainText(' pp')

  await page.locator('[data-lab-tab="wave-growth"]').click()
  await expect(page.locator('[data-lab="wave-growth"]')).toContainText('两波振幅之和（最高可达）')
  await expect(page.locator('[data-lab="wave-growth"]')).toContainText('周期相近时的合成起伏波')
  await page.getByRole('tab', { name: '有上限的增长（S 型与波动）' }).click()
  await expect(page.locator('[data-lab="wave-growth"]')).toContainText('每步增长系数 r')

  await page.locator('[data-lab-tab="monte-carlo"]').click()
  await expect(page.locator('[data-lab="monte-carlo"]')).toContainText('指定模型下的近似波动范围（非每次必然落入）')
  await expect(page.locator('[data-lab="monte-carlo"]')).toContainText('第 1~5 组模拟试验')
  const mcDetails = page.locator('[data-lab="monte-carlo"] details').first()
  await expect(mcDetails).not.toHaveAttribute('open', '')
  await mcDetails.locator('summary').click()
  await expect(mcDetails).toContainText('±1.96σ / √N')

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

test('学生专用发布包（web/dist-student）交付门禁：静态资产与浏览器直访教师路由/历史深链均零泄漏', async ({ page }) => {
  const distStudentDir = path.resolve('web/dist-student')
  test.skip(!existsSync(path.join(distStudentDir, 'index.html')), '尚未运行 npm run build:student')

  const assetsDir = path.join(distStudentDir, 'assets')
  const assetFiles = readdirSync(assetsDir)
  const stubChunks = assetFiles.filter((f) => /^_mmg-student-only-teacher-stub/i.test(f))
  for (const stub of stubChunks) {
    const size = statSync(path.join(assetsDir, stub)).size
    expect(size, `空桩 ${stub} 体积应小于 160 字节`).toBeLessThan(160)
  }
  const forbiddenChunks = assetFiles
    .filter((f) => !/^_mmg-student-only-teacher-stub/i.test(f))
    .filter((f) => /teacher|groupcompare|classroom|lessonplans|comparedemopacks/i.test(f))
  expect(forbiddenChunks, '学生专用发布包不得包含教师或讲评 chunk').toEqual([])

  const allJs = assetFiles
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n')
  for (const leak of ['45 分钟课堂节奏', '教师备课台', '多组对比台', '参考答案包', 'compareDemoPacks']) {
    expect(allJs.includes(leak), `学生专用发布包 JS 不得包含敏感串：${leak}`).toBe(false)
  }

  const mimeMap = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.png': 'image/png',
  }

  const staticServer = createHttpServer((req, res) => {
    const cleanPath = (req.url || '/').split('?')[0]
    if (cleanPath === '/favicon.ico') {
      res.writeHead(204)
      res.end()
      return
    }
    if (cleanPath.startsWith('/api/')) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ ok: true, workspaces: [] }))
      return
    }
    const target = path.join(distStudentDir, cleanPath === '/' ? 'index.html' : cleanPath)
    if (target.startsWith(distStudentDir) && existsSync(target) && statSync(target).isFile()) {
      const ext = path.extname(target).toLowerCase()
      res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' })
      res.end(readFileSync(target))
      return
    }
    res.writeHead(404)
    res.end('Not found')
  })

  await new Promise((resolve) => staticServer.listen(0, '127.0.0.1', resolve))
  const staticPort = staticServer.address().port
  const staticURL = `http://127.0.0.1:${staticPort}`

  try {
    const errors = collectErrors(page)

    // 1. 学生默认工作台正常可用
    await page.goto(`${staticURL}/#/secondary`)
    await expect(page.getByRole('button', { name: '+ 新建我的建模问题' })).toBeVisible()

    // 2. 直访教师路由及 ?mode=teacher 深链均不能加载教案或参考答案
    for (const hash of ['#/secondary/teacher', '#/secondary/teacher?mode=teacher', '#/secondary/compare', '#/secondary/compare?mode=teacher']) {
      await page.goto(`${staticURL}/${hash}`)
      await expect(page.locator('body')).not.toContainText('45 分钟课堂节奏')
      await expect(page.locator('body')).not.toContainText('参考答案包')
    }

    // 3. 超课标历史微实验深链不显示帕累托/排队/网络流，仅留 3 个课标内实验
    await page.goto(`${staticURL}/#/secondary/labs/pareto`)
    await expect(page.locator('.sml-switch-card')).toHaveCount(3)
    await expect(page.locator('.sml-switcher')).not.toContainText('帕累托')

    // 4. 初中改名后的知识卡直达正常
    await page.goto(`${staticURL}/#/secondary/unit-dimensional-check`)
    await expect(page.getByRole('heading', { name: '比例、换算率与单位一致性检查' })).toBeVisible()
    await page.goto(`${staticURL}/#/secondary/quadratic-domain-extremum`)
    await expect(page.getByRole('heading', { name: '二次函数最值与现实取值范围约束' })).toBeVisible()

    expect(errors).toEqual([])
  } finally {
    await new Promise((resolve) => staticServer.close(resolve))
  }
})
