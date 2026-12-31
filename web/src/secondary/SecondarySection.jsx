import React, { useEffect, useState } from 'react'
import SecondaryCards from '../pages/SecondaryCards.jsx'
import { CaseList, CaseWorkbench } from './workbench/CaseWorkbench.jsx'
import { parseSecondaryHash } from './routes.js'

// 中学板块入口：按地址在知识卡目录 / 阅读页与课堂案例工作台之间切换。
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
  if (route.kind === 'case-list') return <CaseList />
  if (route.kind === 'case') return <CaseWorkbench key={route.caseId} caseId={route.caseId} stepFromHash={route.step} versionFromHash={route.version} />
  return <SecondaryCards />
}
