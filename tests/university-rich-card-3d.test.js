import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { getRichCard } from '../web/src/university/cards-rich/index.js'

const FORBIDDEN = ['猜一猜', '你真聪明', '是不是很神奇', '太棒了', '好厉害']

function loadModule(entryPath) {
  const nodeRequire = createRequire(resolve('package.json'))
  const esbuild = nodeRequire('esbuild')
  const bundled = esbuild.buildSync({
    entryPoints: [resolve(entryPath)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    external: ['react', 'react/*', 'react-dom', 'react-dom/*', 'katex'],
    write: false,
  })
  const mod = { exports: {} }
  const safeRequire = (id) => (id.endsWith('.css') ? {} : nodeRequire(id))
  new Function('require', 'module', 'exports', bundled.outputFiles[0].text)(safeRequire, mod, mod.exports)
  return { exports: mod.exports, nodeRequire }
}

test('三维自由度：entryAngle 真正决定卡片阅读顺序，light 卡将史源与核查清单折叠瘦身', () => {
  const { exports: rcbMod, nodeRequire } = loadModule('web/src/university/RichCardBody.jsx')
  const { getSectionOrder, RichCardBody } = rcbMod
  const React = nodeRequire('react')
  const { renderToStaticMarkup } = nodeRequire('react-dom/server')

  assert.equal(getSectionOrder('counterexample')[0], 'case')
  assert.equal(getSectionOrder('problem')[0], 'judgment')
  assert.equal(getSectionOrder('definition')[0], 'formula')
  assert.equal(getSectionOrder('history')[0], 'origin')

  // 轻量卡 dictionary：史源与误区应折叠在 <details class="u-rich-fold"> 中，案例与边界直出
  const dictHtml = renderToStaticMarkup(
    React.createElement(RichCardBody, {
      card: CARD_BY_ID.get('dictionary'),
      rich: getRichCard('dictionary'),
      visit: () => {},
    }),
  )
  assert.ok(dictHtml.includes('data-card-depth="light"'))
  assert.ok(dictHtml.includes('u-rich-origin-fold'))
  assert.ok(dictHtml.includes('u-rich-pitfalls-fold'))
  assert.ok(dictHtml.indexOf('id="rich-case"') < dictHtml.indexOf('id="rich-origin"'))

  // 反例切入卡 population：案例切片应排在史源前
  const popHtml = renderToStaticMarkup(
    React.createElement(RichCardBody, {
      card: CARD_BY_ID.get('population'),
      rich: getRichCard('population'),
      visit: () => {},
    }),
  )
  assert.ok(popHtml.includes('data-entry-angle="counterexample"'))
  assert.ok(popHtml.indexOf('id="rich-case"') < popHtml.indexOf('id="rich-origin"'))

  // 旗舰深度卡 bayesian / ridge / dynamic-programming：包含可跳过的先遇局限因果引入且零禁用词
  for (const id of ['bayesian', 'ridge', 'dynamic-programming']) {
    const html = renderToStaticMarkup(
      React.createElement(RichCardBody, {
        card: CARD_BY_ID.get(id),
        rich: getRichCard(id),
        hasLab: true,
        onEnterLab: () => {},
        visit: () => {},
      }),
    )
    assert.ok(html.includes(`data-causal-prologue="${id}"`), `缺少因果引入: ${id}`)
    assert.ok(html.includes('跳过，直接看正文'), `缺少可跳过入口: ${id}`)
    for (const word of FORBIDDEN) {
      assert.ok(!html.includes(word), `因果引入含禁用词 ${word}: ${id}`)
    }
  }
})

test('公式 ↔ 符号表双向交互高亮：全部 75 张大学卡零 KaTeX 报错且覆盖率高，安全白名单仅放行 \\htmlClass', async () => {
  const { RICH_CARD_BY_ID } = await import('../web/src/university/cards-rich/index.js')
  const { renderInteractiveLatex } = await import('../web/src/university/formulaLink.js')
  const { exports: rcbMod } = loadModule('web/src/university/RichCardBody.jsx')
  const { normalizeRichCard } = rcbMod

  const ids = Object.keys(RICH_CARD_BY_ID)
  assert.equal(ids.length, 75)

  let linkedCards = 0
  let totalLinkedSymbols = 0
  for (const id of ids) {
    const rich = normalizeRichCard(RICH_CARD_BY_ID[id])
    if (!rich.formula) continue
    const res = renderInteractiveLatex(rich.formula, rich.symbols)
    assert.ok(res.html.length > 0, `${id} 公式渲染结果为空`)
    assert.ok(!res.html.includes('katex-error'), `${id} 公式出现 KaTeX 解析错误`)
    if (res.interactive && res.linkedIndices.size > 0) {
      linkedCards++
      totalLinkedSymbols += res.linkedIndices.size
      assert.ok(res.html.includes('u-f-sym'), `${id} 缺少 u-f-sym 高亮类`)
    }
  }
  assert.ok(linkedCards >= 70, `联动覆盖卡数过低：${linkedCards}/75（要求 >= 70）`)
  assert.ok(totalLinkedSymbols >= 140, `联动符号总数过低：${totalLinkedSymbols}`)

  // 安全护栏：仅信任 \htmlClass，拒绝 \href 等不安全命令生成真实链接属性
  const xssCheck = renderInteractiveLatex('\\href{javascript:alert(1)}{x} + \\lambda', [{ sym: '\\lambda', meaning: '惩罚' }])
  assert.ok(!xssCheck.html.includes('<a '), '不得执行未信任的 KaTeX \\href 生成锚点标签')
  assert.ok(!xssCheck.html.includes('href='), '不得输出 href 属性')
})
