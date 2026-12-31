import React, { useEffect, useState } from 'react'
import SecondaryCards from '../pages/SecondaryCards.jsx'
import { CaseList, CaseWorkbench } from './workbench/CaseWorkbench.jsx'
import TeacherGuide from './teacher/TeacherGuide.jsx'
import { parseSecondaryHash } from './routes.js'

// 中学板块入口：按地址在知识卡目录 / 阅读页、课堂案例工作台与教师备课台之间切换。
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
  if (route.kind === 'teacher') return <TeacherGuide key={route.caseId || 'default'} caseId={route.caseId} unknown={Boolean(route.unknown)} />
  if (route.kind === 'case-list') return <CaseList />
  if (route.kind === 'case') return <CaseWorkbench key={route.caseId} caseId={route.caseId} stepFromHash={route.step} versionFromHash={route.version} projectionFromHash={Boolean(route.projection)} />
  return <>
    {route.kind === 'cards' && <a className="secondary-teacher-entry" href="#/secondary/teacher">
      <span><strong>教师备课与试课台</strong><span>4 个案例的 45 分钟课堂节奏、课前检查清单、数值核对算例与匿名课后问卷。</span></span>
      <b>进入教师备课台 →</b>
    </a>}
    <SecondaryCards />
  </>
}
