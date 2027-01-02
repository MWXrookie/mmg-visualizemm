import React, { Suspense, useEffect, useState } from 'react'
import SecondaryCards from '../pages/SecondaryCards.jsx'
import OpenWorkbench, { StudentWorkbenchHome } from './open-workbench/OpenWorkbench.jsx'
import { parseSecondaryHash } from './routes.js'
import './hub.css'

// 按路由动态拆分重型子模块：
// 1) 教师外置辅助入口（TeacherGuide / GroupCompare）与学生主包物理分离，默认学生模式绝不加载教师核对算例；
// 2) 各子模块独立分包，避免单 chunk 超出 Windows esbuild 1 MiB 限制。
const CaseWorkbenchLazy = React.lazy(() =>
  import('./workbench/CaseWorkbench.jsx').then((m) => ({ default: m.CaseWorkbench }))
)
const CaseListLazy = React.lazy(() =>
  import('./workbench/CaseWorkbench.jsx').then((m) => ({ default: m.CaseList }))
)
const DataExplorerLazy = React.lazy(() => import('./explorer/DataExplorer.jsx'))
const MicroLabsLazy = React.lazy(() => import('./labs/MicroLabs.jsx'))
const ConceptMapLazy = React.lazy(() => import('./map/ConceptMap.jsx'))
const LearningPortfolioLazy = React.lazy(() => import('./portfolio/LearningPortfolio.jsx'))
const TeacherGuideLazy = React.lazy(() => import('./teacher/TeacherGuide.jsx'))
const GroupCompareLazy = React.lazy(() => import('./compare/GroupCompare.jsx'))

// 严格回归大创申报书定位：中学一级主导航完全面向学生，仅保留 4 个核心学生入口。
const HUB_LINKS = [
  { id: 'workbench', href: '#/secondary', label: '学生建模工作台' },
  { id: 'cards', href: '#/secondary/cards', label: '中学知识卡片' },
  { id: 'explorer', href: '#/secondary/explorer', label: '数据与微实验' },
  { id: 'portfolio', href: '#/secondary/portfolio', label: '我的建模档案' },
]

function SecondaryHubBar({ current }) {
  return (
    <nav className="secondary-hub-bar" aria-label="中学生建模学习导航">
      {HUB_LINKS.map((link) => (
        <a
          key={link.id}
          className={'secondary-hub-link' + (link.id === current ? ' is-active' : '')}
          href={link.href}
          aria-current={link.id === current ? 'page' : undefined}
        >
          {link.label}
        </a>
      ))}
    </nav>
  )
}

function ExploreSubSwitch({ current }) {
  return (
    <nav className="sow-subswitch" aria-label="切换探究工具">
      <a href="#/secondary/explorer" aria-current={current === 'explorer' ? 'page' : undefined}>
        小数据探索工坊
      </a>
      <a href="#/secondary/labs" aria-current={current === 'labs' ? 'page' : undefined}>
        课标原理微实验
      </a>
    </nav>
  )
}

function PortfolioSubSwitch({ current }) {
  return (
    <nav className="sow-subswitch" aria-label="切换档案与知识图谱">
      <a href="#/secondary/portfolio" aria-current={current === 'portfolio' ? 'page' : undefined}>
        学习档案与离线备份
      </a>
      <a href="#/secondary/map" aria-current={current === 'map' ? 'page' : undefined}>
        知识图谱与学习进度
      </a>
    </nav>
  )
}

// 教师外置教案辅助入口隔离守卫：
// 默认面向学生的运行状态下，直接访问 #/secondary/teacher 或 #/secondary/compare 不会加载教师核对算例与参考材料。
const isStudentOnly = typeof __MMG_STUDENT_ONLY__ !== 'undefined' && __MMG_STUDENT_ONLY__

function TeacherExternalGate({ kind }) {
  const title = kind === 'compare' ? '课堂多组讲评辅助入口（仅供教师）' : '教师备课与教案辅助入口（仅供教师）'
  return (
    <section className="sow-teacher-gate" aria-labelledby="sow-teacher-gate-title">
      <p className="sow-eyebrow">教学边界保护 · 外置教案专用</p>
      <h2 id="sow-teacher-gate-title">{title}</h2>
      <p>
        MMG 中学工作台面向学生开展五步数学建模。教师教案、核对算例与课堂讲评材料属于外置教师辅助资源，不在学生日常入口中开放，避免干扰建模过程或提前泄露参考数值。
      </p>
      <p>
        如果你是正在做建模题的学生，请返回「学生建模工作台」继续自己的假设与检验{isStudentOnly ? '。' : <>；如果你是授课教师，请从随项目提供的外置教案文档中的专用教师链接（带 <code>?mode=teacher</code> 参数）打开。</>}
      </p>
      <div className="sow-teacher-gate-actions">
        <a className="btn btn-primary" href="#/secondary">返回学生建模工作台</a>
        <a className="btn btn-ghost" href="#/secondary/cards">浏览中学知识卡片</a>
      </div>
    </section>
  )
}

function LazyFallback() {
  return <div className="sow-lazy-loading" role="status">正在载入模块…</div>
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
    if (!route.teacherMode) {
      return (
        <>
          <SecondaryHubBar current="" />
          <TeacherExternalGate kind="teacher" />
        </>
      )
    }
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="" />
        <TeacherGuideLazy key={route.caseId || 'default'} caseId={route.caseId} unknown={Boolean(route.unknown)} />
      </Suspense>
    )
  }

  if (route.kind === 'compare') {
    if (!route.teacherMode) {
      return (
        <>
          <SecondaryHubBar current="" />
          <TeacherExternalGate kind="compare" />
        </>
      )
    }
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="" />
        <GroupCompareLazy key={route.caseId || 'default'} caseId={route.caseId} unknown={Boolean(route.unknown)} />
      </Suspense>
    )
  }

  if (route.kind === 'open') {
    return (
      <>
        <SecondaryHubBar current="workbench" />
        <OpenWorkbench key={route.problemId} problemId={route.problemId} stepFromHash={route.step} />
      </>
    )
  }

  if (route.kind === 'case-list') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="workbench" />
        <CaseListLazy />
      </Suspense>
    )
  }

  if (route.kind === 'case') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <CaseWorkbenchLazy
          key={route.caseId}
          caseId={route.caseId}
          stepFromHash={route.step}
          versionFromHash={route.version}
          projectionFromHash={Boolean(route.projection)}
        />
      </Suspense>
    )
  }

  if (route.kind === 'explorer') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="explorer" />
        <ExploreSubSwitch current="explorer" />
        <DataExplorerLazy />
      </Suspense>
    )
  }

  if (route.kind === 'labs') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="explorer" />
        <ExploreSubSwitch current="labs" />
        <MicroLabsLazy key={route.labId || 'default'} labId={route.labId} beyondCurriculum={Boolean(route.beyondCurriculum)} />
      </Suspense>
    )
  }

  if (route.kind === 'map') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="portfolio" />
        <PortfolioSubSwitch current="map" />
        <ConceptMapLazy />
      </Suspense>
    )
  }

  if (route.kind === 'portfolio') {
    return (
      <Suspense fallback={<LazyFallback />}>
        <SecondaryHubBar current="portfolio" />
        <PortfolioSubSwitch current="portfolio" />
        <LearningPortfolioLazy />
      </Suspense>
    )
  }

  if (route.kind === 'cards' || route.kind === 'card') {
    return (
      <>
        {route.kind === 'cards' && <SecondaryHubBar current="cards" />}
        <SecondaryCards />
      </>
    )
  }

  // 默认落脚点（#/secondary）：面向学生的建模工作台首页（自由建题五步建模 + 入门示范案例）
  return (
    <>
      <SecondaryHubBar current="workbench" />
      <StudentWorkbenchHome />
    </>
  )
}
