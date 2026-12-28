import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 可交互装饰（桌面端）：大厅「中学生学习」三维立体、「大学生学习」环带、各页曲面装饰。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-interactive-decor-'))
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
  processHandle?.kill()
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
})

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  return errors
}

async function drag(page, locator, dx, dy) {
  const box = await locator.boundingBox()
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx + (dx * i) / 8, cy + (dy * i) / 8)
  await page.mouse.up()
}

const geometry = (locator) => locator.locator('svg').innerHTML()

test('大厅两个分区装饰可拖动、点击，且不会误触卡片跳转', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/home')
  const solid = page.locator('[data-decor="solid"]')
  const ribbon = page.locator('[data-decor="ribbon"]')
  await expect(solid).toBeVisible()
  await expect(ribbon).toBeVisible()
  await expect(solid.locator('svg path').first()).toBeVisible()
  await expect(solid).toHaveAttribute('data-shape', 'tetrahedron')
  await expect(solid).toHaveAttribute('data-mode', 'solid')

  // 装饰不在卡片链接内部
  expect(await solid.evaluate((el) => !!el.closest('a'))).toBe(false)
  expect(await ribbon.evaluate((el) => !!el.closest('a'))).toBe(false)

  const before = await geometry(solid)
  const yawBefore = Number(await solid.getAttribute('data-yaw'))
  await drag(page, solid, 60, 10)
  await expect.poll(() => geometry(solid)).not.toBe(before)
  expect(Number(await solid.getAttribute('data-yaw'))).toBeGreaterThan(yawBefore + 0.3)
  await expect(page).toHaveURL(/#\/home$/)

  await solid.click()
  await expect(solid).toHaveAttribute('data-mode', 'wire')
  await solid.click()
  await expect(solid).toHaveAttribute('data-mode', 'glow')
  await solid.click()
  await expect(solid).toHaveAttribute('data-mode', 'solid')
  await expect(solid).toHaveAttribute('data-shape', 'cube')
  await expect(page).toHaveURL(/#\/home$/)

  const ribbonBefore = await geometry(ribbon)
  await drag(page, ribbon, -50, 12)
  await expect.poll(() => geometry(ribbon)).not.toBe(ribbonBefore)
  await ribbon.click()
  await expect(ribbon).toHaveAttribute('data-spread', '1')
  await expect(page).toHaveURL(/#\/home$/)

  // 键盘操作
  await solid.focus()
  await page.keyboard.press('Enter')
  await expect(solid).toHaveAttribute('data-mode', 'wire')
  await expect(page).toHaveURL(/#\/home$/)

  // 卡片其它区域仍正常跳转
  await page.locator('.learning-section-slot').nth(1).locator('h2').click()
  await expect(page).toHaveURL(/#\/secondary$/)
  await page.goto(baseURL + '/#/home')
  await page.getByRole('link', { name: /大学生学习/ }).click()
  await expect(page).toHaveURL(/#\/university$/)
  expect(errors).toEqual([])
})

test('中学、大学、实验室与读题页的曲面装饰可交互', async ({ page }) => {
  const errors = collectErrors(page)
  for (const [hash, mode] of [['#/secondary', 'secondary'], ['#/university', 'university'], ['#/university/experiments', 'university/experiments'], ['#/workbench', 'workbench']]) {
    await page.goto(baseURL + '/' + hash)
    const land = page.locator('[data-decor="landscape"]')
    await expect(land).toBeVisible()
    await expect(land).toHaveAttribute('data-mode', mode)
    const before = await geometry(land)
    await drag(page, land, 80, -20)
    await expect.poll(() => geometry(land)).not.toBe(before)
    expect(Math.abs(Number(await land.getAttribute('data-yaw')))).toBeGreaterThan(0.1)
    await land.click()
    await expect(land).toHaveAttribute('data-style', '1')
    await land.dblclick()
    await expect(land).toHaveAttribute('data-yaw', '0.000')
    expect(page.url()).toContain(hash)
  }
  expect(errors).toEqual([])
})

test('减少动态效果时停止自动旋转，但仍可手动拖动与点击', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/home')
  const solid = page.locator('[data-decor="solid"]')
  await expect(solid).toBeVisible()
  await page.waitForTimeout(400)
  const yaw = await solid.getAttribute('data-yaw')
  await page.waitForTimeout(700)
  expect(await solid.getAttribute('data-yaw')).toBe(yaw)
  await drag(page, solid, 40, 0)
  await expect.poll(() => solid.getAttribute('data-yaw')).not.toBe(yaw)
  await solid.click()
  await expect(solid).toHaveAttribute('data-mode', 'wire')
  await expect(page).toHaveURL(/#\/home$/)
  expect(errors).toEqual([])
  await context.close()
})

test('深色主题下装饰正常渲染', async ({ page }) => {
  const errors = collectErrors(page)
  await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))
  await page.goto(baseURL + '/#/home')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('[data-decor="solid"]')).toBeVisible()
  await page.locator('[data-decor="solid"]').click()
  await expect(page.locator('[data-decor="solid"]')).toHaveAttribute('data-mode', 'wire')
  expect(errors).toEqual([])
})
