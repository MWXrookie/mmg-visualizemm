import React, { useEffect, useState } from 'react'
import SecondaryCards from '../pages/SecondaryCards.jsx'
import { CaseList, CaseWorkbench } from './workbench/CaseWorkbench.jsx'
import TeacherGuide from './teacher/TeacherGuide.jsx'
import DataExplorer from './explorer/DataExplorer.jsx'
import ConceptMap from './map/ConceptMap.jsx'
import GroupCompare from './compare/GroupCompare.jsx'
import LearningPortfolio from './portfolio/LearningPortfolio.jsx'
import MicroLabs from './labs/MicroLabs.jsx'
import { parseSecondaryHash } from './routes.js'
import './hub.css'

// 中学板块入口：按地址在知识卡目录 / 阅读页、课堂案例工作台、教师备课台与小数据探索工坊之间切换。

const HUB_LINKS = [
  { id: 'cards', href: '#/secondary', label: '知识卡目录' },
  { id: 'cases', href: '#/secondary/cases', label: '课堂案例工作台' },
  { id: 'teacher', href: '#/secondary/teacher', label: '教师备课与教案台' },
  { id: 'explorer', href: '#/secondary/explorer', label: '小数据探索工坊' },
  { id: 'labs', href: '#/secondary/labs', label: '原理微实验室' },
  { id: 'map', href: '#/secondary/map', label: '知识图谱与进度' },
  { id: 'compare', href: '#/secondary/compare', label: '课堂多组对比台' },
  { id: 'portfolio', href: '#/secondary/portfolio', label: '学习档案与备份' },
]

function SecondaryHubBar({ current }) {
  return (
    <nav className="secondary-hub-bar" aria-label="中学板块导航">
      {HUB_LINKS.map((link) => (
        <a key={link.id} className={'secondary-hub-link' + (link.id === current ? ' is-active' : '')} href={link.href}
          aria-current={link.id === current ? 'page' : undefined}>{link.label}</a>
      ))}
    </nav>
  )
}

// 知识卡目录顶部的三个板块入口，样式一致、并排排列。
function SecondaryHubEntries() {
  return (
    <div className="secondary-hub-entries" aria-label="中学板块入口">
      <a className="secondary-hub-entry secondary-case-entry" href="#/secondary/cases">
        <small>学生 · 课堂</small>
        <strong>课堂案例工作台</strong>
        <span>初中、高中各 3 个课堂案例，按五个环节完成一次建模并整理课堂小报告。</span>
        <b>进入课堂案例 →</b>
      </a>
      <a className="secondary-hub-entry secondary-teacher-entry" href="#/secondary/teacher">
        <small>教师 · 备课</small>
        <strong>教师备课与教案台</strong>
        <span>6 个案例的 45 分钟课堂节奏、课前检查清单、数值核对算例与匿名课后问卷。</span>
        <b>进入教师备课台 →</b>
      </a>
      <a className="secondary-hub-entry secondary-explorer-entry" href="#/secondary/explorer">
        <small>学生 · 自由探索</small>
        <strong>小数据探索工坊</strong>
        <span>录入或粘贴小数据表，同屏对照线性、分段、二次与指数模型，并导出实验记录。</span>
        <b>进入探索工坊 →</b>
      </a>
      <a className="secondary-hub-entry secondary-compare-entry" href="#/secondary/compare">
        <small>课堂 · 同屏讲评</small>
        <strong>课堂多组对比台</strong>
        <span>离线导入 2–4 个小组 JSON 方案包，同屏叠加曲线、检验点残差与论述并支持投屏。</span>
        <b>进入多组对比 →</b>
      </a>
    </div>
  )
}

export default function SecondarySection() {
  const [route, setRoute] = useState(() => parseSecondaryHash())
  useEffect(() => {
    const sync = () => setRoute(parseSecondaryHash())
    addEventListener('hashchange', sync)
    addEventListener('popstate', sync)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('popstate', sync)
    }
  }, [])
  if (route.kind === 'teacher') {
    return (
      <>
        <SecondaryHubBar current="teacher" />
        <TeacherGuide key={route.caseId || 'default'} caseId={route.caseId} unknown={Boolean(route.unknown)} />
      </>
    )
  }
  if (route.kind === 'labs') {
    return (
      <>
        <SecondaryHubBar current="labs" />
        <MicroLabs key={route.labId || 'default'} labId={route.labId} />
      </>
    )
  }
  if (route.kind === 'explorer') {
    return (
      <>
        <SecondaryHubBar current="explorer" />
        <DataExplorer />
      </>
    )
  }
  if (route.kind === 'map') {
    return (
      <>
        <SecondaryHubBar current="map" />
        <ConceptMap />
      </>
    )
  }
  if (route.kind === 'portfolio') {
    return (
      <>
        <SecondaryHubBar current="portfolio" />
        <LearningPortfolio />
      </>
    )
  }
  if (route.kind === 'compare') {
    return (
      <>
        <SecondaryHubBar current="compare" />
        <GroupCompare key={route.caseId || 'default'} caseId={route.caseId} unknown={Boolean(route.unknown)} />
      </>
    )
  }
  if (route.kind === 'case-list') {
    return (
      <>
        <SecondaryHubBar current="cases" />
        <CaseList />
      </>
    )
  }
  if (route.kind === 'case') return <CaseWorkbench key={route.caseId} caseId={route.caseId} stepFromHash={route.step} versionFromHash={route.version} projectionFromHash={Boolean(route.projection)} />
  return (
    <>
      {route.kind === 'cards' && <SecondaryHubBar current="cards" />}
      {route.kind === 'cards' && <SecondaryHubEntries />}
      <SecondaryCards />
    </>
  )
}
