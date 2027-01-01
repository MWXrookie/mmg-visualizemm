import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { SECONDARY_CARDS } from '../web/src/secondary/catalog.js'
import {
  UNIVERSITY_FORBIDDEN_JARGON,
  JUNIOR_FORBIDDEN_JARGON,
  SECONDARY_BANNED_WORDING,
} from '../web/src/secondary/cards-extended/secondaryCardsExtended.js'
import { STUDENT_LAB_IDS } from '../web/src/secondary/routes.js'
import { CARD_LAB_LINKS, buildConceptGraph } from '../web/src/secondary/map/mapData.js'

describe('secondary student delivery boundary & curriculum guardrails', () => {
  it('enforces curriculum guardrails across all 24 secondary cards (12 junior + 12 senior)', () => {
    assert.equal(SECONDARY_CARDS.length, 24)
    const junior = SECONDARY_CARDS.filter((c) => c.level === 'junior')
    const senior = SECONDARY_CARDS.filter((c) => c.level === 'senior')
    assert.equal(junior.length, 12)
    assert.equal(senior.length, 12)

    for (const card of SECONDARY_CARDS) {
      const text = JSON.stringify(card)
      for (const word of SECONDARY_BANNED_WORDING) {
        assert.ok(!text.includes(word), `卡片 ${card.id} 含禁用词：${word}`)
      }
      for (const jargon of UNIVERSITY_FORBIDDEN_JARGON) {
        assert.ok(!text.includes(jargon), `中学卡片 ${card.id} 越级出现大学术语：${jargon}`)
      }
      if (card.level === 'junior') {
        for (const jargon of JUNIOR_FORBIDDEN_JARGON) {
          assert.ok(!text.includes(jargon), `初中卡片 ${card.id} 越级出现高中及以上术语：${jargon}`)
        }
      }
    }
  })

  it('keeps Concept Map free of teacher-guide links and out-of-curriculum micro-lab links', () => {
    const allowedLabs = new Set(STUDENT_LAB_IDS)
    for (const [cardId, link] of Object.entries(CARD_LAB_LINKS)) {
      assert.ok(allowedLabs.has(link.labId), `概念图谱卡片 ${cardId} 仍链接到超纲实验 ${link.labId}`)
      assert.ok(!/pareto|queueing|network-flow/.test(link.href), `概念图谱含超纲链接：${link.href}`)
    }

    const graph = buildConceptGraph()
    for (const node of graph.nodes) {
      assert.ok(!String(node.href || '').includes('/secondary/teacher'), `节点 ${node.id} 泄漏教师主链`)
      assert.ok(!String(node.secondaryHref || '').includes('/secondary/teacher'), `节点 ${node.id} 泄漏教师副链`)
      assert.ok(!String(node.secondaryHref || '').includes('/secondary/compare'), `节点 ${node.id} 泄漏讲评副链`)
    }
  })

  it('ensures student-facing modules never statically import lessonPlans or compareDemoPacks', () => {
    const studentFiles = [
      'web/src/secondary/portfolio/portfolioData.js',
      'web/src/secondary/portfolio/LearningPortfolio.jsx',
      'web/src/secondary/workbench/CaseWorkbench.jsx',
      'web/src/secondary/open-workbench/OpenWorkbench.jsx',
      'web/src/secondary/map/mapData.js',
      'web/src/secondary/map/ConceptMap.jsx',
      'web/src/pages/SecondaryCards.jsx',
    ]
    for (const rel of studentFiles) {
      const src = readFileSync(path.resolve(rel), 'utf8')
      assert.ok(!src.includes('lessonPlans'), `学生模块 ${rel} 不得引入 teacher/lessonPlans.js`)
      assert.ok(!src.includes('compareDemoPacks'), `学生模块 ${rel} 不得引入 compare/compareDemoPacks.js`)
      assert.ok(!src.includes('compare/compareData'), `学生模块 ${rel} 不得引入 compare/compareData.js`)
    }
  })
})
