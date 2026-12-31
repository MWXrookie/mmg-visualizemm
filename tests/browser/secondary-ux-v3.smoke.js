import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-ux-v3-'))
  baseURL = 'http://127.0.0.1:' + port
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_LOCAL_ONLY: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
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
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

async function noOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

const screens = path.resolve('handoff/screens')

test('Ctrl+K 快速打开：从大厅检索中学案例与功能页并跳转', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/home')
  await expect(page.locator('[data-decor="solid"]')).toBeVisible()

  // 选择结果会写入 location.hash，hashchange 是异步派发的；等它派发完再按 Ctrl+K，避免刚打开的面板被上一次跳转的 hashchange 关闭。
  const openQuick = async () => {
    await page.waitForTimeout(250)
    await page.keyboard.press('Control+k')
    await expect(page.locator('dialog.quick-open')).toBeVisible()
  }
  await openQuick()
  const input = page.getByRole('combobox', { name: /查找页面/ })
  await expect(input).toBeFocused()
  await input.fill('牛顿冷却')
  await expect(page.locator('#quick-options [role=option]').first()).toContainText('教室保温杯水温冷却规律检验')
  await mkdir(screens, { recursive: true })
  await page.screenshot({ path: path.join(screens, 'ux-quickopen-secondary-1440.png') })
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/secondary\/cases\/senior-cooling/)
  await expect(page.locator('#scw-title')).toHaveText('教室保温杯水温冷却规律检验')

  await page.goto(baseURL + '/#/home')
  await openQuick()
  await input.fill('冷却')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/secondary\/cases\/senior-cooling/)

  await openQuick()
  await input.fill('图谱')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/secondary\/map/)

  await openQuick()
  await input.fill('变量与单位')
  await input.press('Escape')
  await expect(page.locator('dialog.quick-open')).toHaveCount(0)
  await openQuick()
  await input.fill('变量与单位')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/secondary\/purchase-variables/)

  await openQuick()
  await input.fill('备课')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/secondary\/teacher/)
  expect(errors).toEqual([])
})

test('案例工作台：Alt+方向键切换环节、? 快捷键说明与输入框不拦截', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/secondary/cases/senior-cooling?step=1')
  const steps = page.locator('.scw-steps button')
  await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step')
  await page.locator('#scw-title').click()

  await page.keyboard.press('Alt+ArrowRight')
  await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(page).toHaveURL(/step=2/)
  await page.keyboard.press('Alt+ArrowRight')
  await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step')
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step')

  await page.keyboard.press('?')
  const panel = page.locator('#scw-shortcuts-panel')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('切换到上一个 / 下一个建模环节')
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(screens, 'ux-workbench-shortcuts-1440.png') })
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('button', { name: /快捷键/ })).toBeFocused()

  await page.getByRole('button', { name: /快捷键/ }).click()
  await expect(panel).toBeVisible()
  await page.getByRole('button', { name: '关闭快捷键说明' }).click()
  await expect(panel).toHaveCount(0)

  // 在文本域中输入不应触发快捷键
  await steps.nth(0).click()
  const area = page.locator('.scw-main textarea').first()
  await area.click()
  await area.fill('')
  await page.keyboard.type('为什么?')
  await expect(panel).toHaveCount(0)
  await expect(area).toHaveValue('为什么?')
  await page.keyboard.press('Alt+ArrowRight')
  await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step')
  expect(errors).toEqual([])
})

test('1440/1280 浅色与深色下无横向溢出，装饰可键盘聚焦', async ({ page }) => {
  const errors = collectErrors(page)
  for (const width of [1440, 1280]) {
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(baseURL + '/#/home')
      await page.evaluate((t) => { document.documentElement.setAttribute('data-theme', t) }, theme)
      const solid = page.locator('[data-decor="solid"]')
      await page.keyboard.press('Tab')
      await solid.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(solid).toBeFocused()
      const outline = await solid.evaluate((el) => getComputedStyle(el).outlineStyle + ':' + el.matches(':focus-visible'))
      expect(outline).toBe('solid:true')
      await noOverflow(page)
      await page.keyboard.press('Control+k')
      await page.getByRole('combobox', { name: /查找页面/ }).fill('中学')
      await noOverflow(page)
      await page.keyboard.press('Escape')
      await page.goto(baseURL + '/#/secondary/cases/senior-cooling')
      await page.evaluate((t) => { document.documentElement.setAttribute('data-theme', t) }, theme)
      await page.getByRole('button', { name: /快捷键/ }).click()
      await expect(page.locator('#scw-shortcuts-panel')).toBeVisible()
      await noOverflow(page)
      await page.goto(baseURL + '/#/secondary')
      await page.evaluate((t) => { document.documentElement.setAttribute('data-theme', t) }, theme)
      await expect(page.locator('[data-decor="landscape"]')).toBeVisible()
      await noOverflow(page)
    }
  }
  expect(errors).toEqual([])
})
