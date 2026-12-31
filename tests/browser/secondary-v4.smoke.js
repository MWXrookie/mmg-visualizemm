import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学课堂案例 v4（桌面端 1440px）：新案例、可选 AI 追问、投屏模式、打印任务单与任务链接。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-v4-'))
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

const draftOf = (page, id) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), 'mmg_secondary_case_draft_v1:' + id)
function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('四个课堂案例都能打开，两个新案例展示原始数据、图表、提示、修订记录和双向知识卡链接', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/cases')
  await expect(page.locator('.scw-case-card')).toHaveCount(4)
  for (const title of ['班级秋游水果采购', '阶梯水费与家庭节水方案', '港口潮汐与赶海活动', '校园科普推文阅读量增长预测']) {
    await expect(page.locator('.scw-case-card').filter({ hasText: title })).toHaveCount(1)
  }

  for (const id of ['junior-purchase', 'junior-water', 'senior-tide', 'senior-growth']) {
    await page.goto(baseURL + '/#/secondary/cases/' + id)
    await expect(page.locator('#scw-title')).toBeVisible()
    for (let i = 0; i < 5; i++) {
      await page.locator('.scw-steps button').nth(i).click()
      await expect(page.locator('.scw-main h3')).toContainText('第 ' + (i + 1) + ' 步')
    }
  }

  // 初中水费：第 2 步原始记录，第 4 步分段图与读数
  await page.goto(baseURL + '/#/secondary/cases/junior-water?step=2')
  const waterObs = page.locator('.scw .scw-observations')
  await expect(waterObs).toHaveAttribute('open', '')
  await expect(waterObs).toContainText('家庭月用水量记录')
  await expect(waterObs.locator('.scw-original-data')).toContainText('27')
  await expect(waterObs.locator('.scw-original-data small')).toHaveCount(2)
  await page.locator('.scw-steps button').nth(3).click()
  await expect(page.locator('.scw .scw-chart-water svg')).toBeVisible()
  await expect(page.locator('.scw .scw-chart-water')).toContainText('转折点 18 吨')
  await expect(page.locator('.scw-main')).toContainText('月水费合计 81 元')
  await expect(page.locator('.scw-main')).toContainText('留作对照')
  await expect(page.locator('.scw-revisions')).toHaveCount(1)
  await page.locator('.scw-steps button').nth(2).click()
  await expect(page.locator('.scw-inline-cards summary').filter({ hasText: '分段计费与转折点' })).toHaveCount(1)

  // 高中阅读量：原始记录、两条模型曲线、留作检验的偏差与外推提示
  await page.goto(baseURL + '/#/secondary/cases/senior-growth?step=2')
  await expect(page.locator('.scw .scw-observations')).toContainText('推文累计阅读量记录')
  await expect(page.locator('.scw .scw-observations .scw-original-data small')).toHaveCount(2)
  await page.locator('.scw-steps button').nth(3).click()
  await expect(page.locator('.scw .scw-chart-growth svg')).toBeVisible()
  await expect(page.locator('.scw .scw-chart-growth')).toContainText('观测范围之外（外推）')
  await expect(page.locator('.scw-main table.scw-table tr.is-holdout')).toHaveCount(2)
  await expect(page.locator('.scw-main')).toContainText('线性：预测减观测')
  await expect(page.locator('.scw-extrap-note')).toContainText('属于外推')
  await expect(page.locator('.scw-revisions')).toHaveCount(1)
  await page.locator('.scw-step-hints summary').click()
  await expect(page.locator('.scw-step-hints li')).toHaveCount(2)

  // 双向链接：知识卡上列出使用它的课堂案例
  await page.goto(baseURL + '/#/secondary/tiered-pricing')
  await expect(page.locator('.secondary-case-links a[href="#/secondary/cases/junior-water"]')).toHaveCount(1)
  await page.goto(baseURL + '/#/secondary/growth-compare')
  await expect(page.locator('.secondary-case-links a[href="#/secondary/cases/senior-growth"]')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('AI 追问：默认静态、发送前预览只含最少内容，未配置或回复过于直接时回退且不改动草稿', async ({ page }) => {
  const errors = collectErrors(page)
  const chatCalls = []
  let reply = '所以应该选线性模型，答案是 840 次。'
  await page.route('**/api/chat', async (route) => {
    chatCalls.push(route.request().postDataJSON())
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, content: reply }) })
  })
  await page.goto(baseURL + '/#/secondary/cases/senior-growth?step=3')
  const ai = page.locator('.scw-ai')
  await expect(ai.getByRole('button', { name: '只用静态提示' })).toHaveAttribute('aria-pressed', 'true')
  await expect(ai.getByRole('button', { name: '请求一条 AI 追问' })).toHaveCount(0)
  await page.getByLabel('我的模型').fill('我先考虑线性模型，因为每 2 小时增加的阅读量比较接近。')
  await expect.poll(async () => (await draftOf(page, 'senior-growth'))?.model).toContain('线性模型')
  const before = await draftOf(page, 'senior-growth')
  expect(chatCalls.length).toBe(0)

  await ai.getByRole('button', { name: '可选 AI 追问' }).click()
  expect(await page.evaluate(() => localStorage.getItem('mmg_secondary_ai_scaffold_v1'))).toBe('ai')
  await ai.getByRole('button', { name: '请求一条 AI 追问' }).click()
  const preview = page.locator('.scw-ai-preview')
  await expect(preview).toBeVisible()
  await expect(preview.locator('.scw-ai-payload dt')).toHaveText(['当前环节', '任务摘要', '学生确认发送的摘录'])
  await expect(preview.locator('.scw-ai-payload')).toContainText('第 3 步 · 建立模型')
  await expect(preview.locator('textarea')).toHaveValue('我先考虑线性模型，因为每 2 小时增加的阅读量比较接近。')
  expect(chatCalls.length).toBe(0)
  await preview.getByRole('button', { name: '取消' }).click()
  expect(chatCalls.length).toBe(0)

  // 未配置模型：回退静态提示
  await ai.getByRole('button', { name: '请求一条 AI 追问' }).click()
  await preview.getByRole('button', { name: '确认发送' }).click()
  await expect(page.locator('.scw-ai-result')).toContainText('当前未配置模型，已显示本步静态提示')
  await expect(page.locator('.scw-ai-result li')).toHaveCount(2)
  expect(chatCalls.length).toBe(0)

  // 配置模型（测试用的假设置，接口被拦截，不会访问外部服务）
  // 按应用的存储方式加密测试用的假 Key（接口已被拦截，不会访问外部服务）。
  await page.evaluate(async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
    const exported = await crypto.subtle.exportKey('raw', key)
    localStorage.setItem('mmg_visualizemm_enc_key_v1', btoa(String.fromCharCode(...new Uint8Array(exported))))
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode('test-key-not-real'))
    const merged = new Uint8Array(iv.length + enc.byteLength)
    merged.set(iv, 0)
    merged.set(new Uint8Array(enc), iv.length)
    localStorage.setItem('mmg_visualizemm_settings_v1', JSON.stringify({
      providerId: 'custom', baseUrl: 'https://example.invalid/v1', apiKey: btoa(String.fromCharCode(...merged)), model: 'test-model', proxyUrl: '',
    }))
  })
  await ai.getByRole('button', { name: '再请求一条追问' }).click()
  await preview.locator('textarea').fill('我在比较两种模型')
  await preview.getByRole('button', { name: '确认发送' }).click()
  await expect(page.locator('.scw-ai-result')).toContainText('模型回复过于直接，已回退为静态提示')
  expect(chatCalls.length).toBe(1)
  expect(chatCalls[0].messages).toHaveLength(2)
  const userMessage = chatCalls[0].messages[1].content
  expect(userMessage).toContain('当前环节：第 3 步 · 建立模型')
  expect(userMessage).toContain('学生确认发送的摘录：我在比较两种模型')
  expect(userMessage).not.toContain('640')

  reply = '你确定参数时引用了哪些记录？留作检验的两点是否没有参与？'
  await ai.getByRole('button', { name: '再请求一条追问' }).click()
  await preview.getByRole('button', { name: '确认发送' }).click()
  await expect(page.locator('.scw-ai-text')).toHaveText(reply)
  expect(chatCalls.length).toBe(2)

  // 切回静态提示后不再显示追问入口
  await ai.getByRole('button', { name: '只用静态提示' }).click()
  await expect(ai.getByRole('button', { name: /请求一条 AI 追问|再请求一条追问/ })).toHaveCount(0)
  await expect(page.locator('.scw-ai-result')).toHaveCount(0)
  expect(await draftOf(page, 'senior-growth')).toEqual(before)
  await page.reload()
  await expect(page.locator('.scw-ai').getByRole('button', { name: '只用静态提示' })).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

test('投屏模式可开启并用 Esc 退出，任务链接可复制并按版本打开且恢复草稿', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/cases/junior-water?step=4')
  await page.locator('.scw-controls input[type=range]').first().fill('27')
  await expect.poll(async () => (await draftOf(page, 'junior-water'))?.params?.usage).toBe(27)

  await page.getByRole('button', { name: '投屏模式' }).click()
  await expect(page.locator('.scw.is-projection')).toHaveCount(1)
  await expect(page.locator('.sidebar')).toBeHidden()
  await expect(page.locator('.scw-side')).toBeHidden()
  await expect(page.locator('.scw-steps')).toBeVisible()
  await expect(page.locator('.scw .scw-chart-water svg')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.scw.is-projection')).toHaveCount(0)
  await expect(page.locator('.sidebar')).toBeVisible()
  await page.getByRole('button', { name: '投屏模式' }).click()
  await page.getByRole('button', { name: '退出投屏（Esc）' }).click()
  await expect(page.locator('.scw.is-projection')).toHaveCount(0)

  await page.getByRole('button', { name: '复制任务链接' }).click()
  await expect(page.locator('.scw-link-notice')).toContainText('任务链接已复制')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toBe(baseURL + '/#/secondary/cases/junior-water?v=1&step=4')

  await page.goto(baseURL + '/#/secondary/cases')
  await page.goto(copied)
  await expect(page.locator('#scw-title')).toHaveText('阶梯水费与家庭节水方案')
  await expect(page.locator('.scw-main h3')).toContainText('第 4 步')
  await expect(page.locator('.scw-controls input[type=range]').first()).toHaveValue('27')

  await page.goto(baseURL + '/#/secondary/cases/junior-water?v=9&step=2')
  await expect(page.locator('.scw')).toContainText('任务链接中的案例版本（9）与当前版本（1）不同')
  await expect(page.locator('.scw-main h3')).toContainText('第 2 步')
  expect((await draftOf(page, 'junior-water')).params.usage).toBe(27)

  // 打印任务单：屏幕上隐藏，打印媒介下显示情境、数据、图和五个环节的书写框
  await expect(page.locator('.scw-worksheet')).toBeHidden()
  await page.evaluate(() => { window.print = () => { window.__printed = true } })
  await page.getByRole('button', { name: '打印任务单' }).click()
  expect(await page.evaluate(() => window.__printed)).toBe(true)
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  const sheet = page.locator('.scw-worksheet')
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('课堂任务单')
  await expect(sheet).toContainText('情境')
  await expect(sheet.locator('.scw-ws-step')).toHaveCount(5)
  await expect(sheet.locator('.scw-ws-box')).toHaveCount(12)
  await expect(sheet.locator('.scw-ws-chart .scw-chart svg')).toBeVisible()
  await expect(page.locator('.scw')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  await expect(sheet).toBeHidden()
  expect(errors).toEqual([])
})
