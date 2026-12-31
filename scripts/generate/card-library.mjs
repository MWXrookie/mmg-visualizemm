// 大学知识库与界面共用目录。历史快照不进入检索。
import { writeFileSync } from 'node:fs'
import { cards, CARD_BY_ID } from '../../web/src/university/catalog.js'
if (cards.length !== CARD_BY_ID.size) throw Error('重复知识条目')
const lines = ['# 大学建模方法 · 互动实验与速查', '']
for (const c of cards) {
  if (!c.title || !c.when || !c.cautions || !c.question || c.exp?.related.some((id) => !CARD_BY_ID.has(id)))
    throw Error(c.id)
  lines.push('### 卡片：' + c.title, '- 章节：' + c.tag, '- 问题：' + c.question)
  if (c.lesson) lines.push("- 探索原理：" + c.definition, "- 探索实验：" + c.demoGuide)
  if (!c.learning) {
    if (!c.definition || !c.example) throw Error('速查缺少概念或例子 ' + c.id)
    lines.push('- 概念：' + c.definition, '- 示例：' + c.example)
  }
  if (c.exp) lines.push('- 原理：' + c.definition, '- 教学实验：' + c.exp.lab, '- 应用：' + c.exp.apply)
  const qa = c.practice || (c.exp?.transfer && c.exp?.answer ? [c.exp.transfer, c.exp.answer] : null)
  if (qa) lines.push('- 推演：' + qa[0], '- 解读：' + qa[1])
  lines.push('- 适用：' + c.when, '- 边界：' + c.cautions, '- 参考：' + c.src, '', '---', '')
}
writeFileSync('docs/07-论文库/知识卡片库-概念速查.md', lines.join('\n'))
console.log('已同步大学条目', cards.length)
