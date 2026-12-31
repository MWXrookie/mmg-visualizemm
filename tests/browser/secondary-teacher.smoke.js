import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 教师备课与试课台（#/secondary/teacher）浏览器验收测试。
const port = 3426
const baseURL = 'http://127.0.0.1:' + port
let processHandle
let dataDir

test.beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'mmg-secondary-teacher-'))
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

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('从 #/secondary 进入教师备课台，切换全部 4 个案例教案，检查清单刷新持久化，复制链接与问卷', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')

  // 从 #/secondary 点击进入教师备课台
  const teacherEntry = page.locator('.secondary-teacher-entry')
  await expect(teacherEntry).toBeVisible()
  await teacherEntry.click()
  await expect(page).toHaveURL(/#\/secondary\/teacher/)
  await expect(page.locator('#stg-title')).toHaveText('教师备课与课堂教案台')

  // 切换 4 个案例教案，确认 45 分钟节奏表与数值核对表完整
  const cases = [
    { id: 'junior-purchase', title: '班级秋游水果采购' },
    { id: 'junior-water', title: '阶梯水费与家庭节水方案' },
    { id: 'senior-tide', title: '港口潮汐与赶海活动' },
    { id: 'senior-growth', title: '校园科普推文阅读量增长预测' },
  ]
  for (const item of cases) {
    await page.locator('.stg-case-tab').filter({ hasText: item.title }).click()
    await expect(page).toHaveURL(new RegExp('#/secondary/teacher/' + item.id + '$'))
    await expect(page.locator('#stg-pacing-title')).toBeVisible()
    await expect(page.locator('.stg-timeline-seg')).toHaveCount(5)
    await expect(page.locator('#stg-verify-title')).toBeVisible()
  }

  // 切回高中潮汐案例，勾选两项课前准备并验证刷新持久化
  await page.locator('.stg-case-tab').filter({ hasText: '港口潮汐与赶海活动' }).click()
  const checkboxes = page.locator('.stg-checklist input[type="checkbox"]')
  await expect(checkboxes).toHaveCount(5)
  await checkboxes.nth(0).check()
  await checkboxes.nth(1).check()
  await expect(page.locator('.stg-check-progress')).toContainText('已完成 2 / 5')

  await page.reload()
  await expect(page.locator('#stg-title')).toBeVisible()
  await expect(page.locator('.stg-check-progress')).toContainText('已完成 2 / 5')
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mmg_secondary_teacher_checks_v1') || 'null'))
  expect(stored['senior-tide']['offline-ready']).toBe(true)
  expect(stored['senior-tide']['projection-tested']).toBe(true)

  // 复制学生任务直达链接
  await page.getByRole('button', { name: '复制学生任务链接' }).click()
  const copiedLink = await page.evaluate(() => navigator.clipboard.readText())
  expect(copiedLink).toContain('#/secondary/cases/senior-tide?v=1&step=1')

  // 填写并复制匿名课后问卷 Markdown
  await page.locator('.stg-step-chip').filter({ hasText: '建立模型' }).click()
  await page.locator('#stg-feedback-title').scrollIntoViewIfNeeded()
  await page.locator('.stg-field textarea').fill('学生在第 3 步容易混淆振幅与极差。')
  await page.getByRole('button', { name: '复制问卷 Markdown' }).click()
  const copiedMd = await page.evaluate(() => navigator.clipboard.readText())
  expect(copiedMd).toContain('匿名课后反馈问卷')
  expect(copiedMd).toContain('港口潮汐与赶海活动')
  expect(copiedMd).toContain('学生在第 3 步容易混淆振幅与极差。')

  // 一键投屏模式打开学生案例
  await page.getByRole('link', { name: '投屏模式打开案例' }).click()
  await expect(page).toHaveURL(/#\/secondary\/cases\/senior-tide\?projection=1/)
  await expect(page.locator('.scw-projection-bar')).toBeVisible()
  const attr = await page.evaluate(() => document.documentElement.getAttribute('data-scw-projection'))
  expect(attr).toBe('on')

  expect(errors).toEqual([])
})

test('深色主题及 1440px / 1280px 桌面视口均无横向溢出与报错', async ({ page }) => {
  const errors = collectErrors(page)
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(baseURL + '/#/secondary/teacher/senior-tide')
    await expect(page.locator('#stg-title')).toBeVisible()
    const lightOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(lightOverflow).toBe(false)

    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    const darkOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(darkOverflow).toBe(false)
    await page.evaluate(() => document.documentElement.removeAttribute('data-theme'))
  }
  expect(errors).toEqual([])
})
