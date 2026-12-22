// Reproducible offline checks. No app server, workspace DB or persistent browser profile.
// Run from the project root with node scripts/design/check-anneal-v13.1.mjs.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const url = new URL('../../docs/02-设计/模拟退火/v13.1/MMG-Anneal-v13.1.html', import.meta.url).href
const browser = await chromium.launch({channel:'chrome',headless:true})
try {
 const page=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5000)
 await page.goto(url)
 const run=(f,arg)=>page.evaluate(f,arg)
 const click=async(...ids)=>{for(const id of ids)await page.locator('#'+id).click()}
 const idle=()=>page.waitForFunction(()=>!auto&&!motion,null,{timeout:15000})
 const seed=async(n,start=null)=>{
  await click('setup')
  await page.locator('#seed').fill(String(n))
  if(start!=null)await page.locator('#start').selectOption(String(start))
  await click('restart')
 }
 const text=id=>page.locator('#'+id).innerText()
 const slider=(id,n)=>run(([id,n])=>{
  const el=$(id);el.value=n;el.dispatchEvent(new Event('input'))
 },[id,n])
 const sections=['explore','valley','limit','ticket','cool','check','definition','review','transfer']
 const verifyPage=async width=>{
  await page.setViewportSize({width,height:760})
  const state=await run(()=>JSON.stringify([s,bus]))
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('main>section')).map(e=>e.id)),sections)
  for(const id of [...sections,...sections.toReversed()]){
   await run(id=>$(id).scrollIntoView({block:'start',behavior:'instant'}),id)
   assert(await page.locator('#'+id).isVisible(),id)
  }
  assert.equal(await run(()=>JSON.stringify([s,bus])),state)
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('a')).filter(e=>
   !e.hash||!$(e.hash.slice(1))).map(e=>e.outerHTML)),[])
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth&&!document.querySelector('dialog,iframe')))
  assert.deepEqual(await run(()=>[...document.querySelectorAll('[id]')].filter(e=>document.getElementById(e.id)!==e).map(e=>e.id)),[])
 }
 const trail=()=>run(()=>s.run.map(({a,to,after,u,p,t,ok,best,h})=>[a,to,after,u,p,t,ok,best,h]))
 const valley=async (id,which=1)=>{
  await seed(id)
  await click('down');await idle()
  await click('unsure','allow'+which,'draw');await idle()
 }
 const finish=async()=>{
  await click('rest');await idle()
  assert(await run(()=>s.run.length===32&&!s.full&&$('revealArea').hidden))
  await click('record','reveal')
  await idle()
 }
 await verifyPage(1280)
 await verifyPage(320)
 assert(await run(()=>count(s)===1&&!s.base&&!s.full&&s.run.length===0))
 await page.locator('.jumps a[href="#ticket"]').click()
 await click('draw','high','low')
 assert(await run(()=>s.preview&&count(s)===1&&!s.run.length))
 await page.locator('footer a').click()
 assert.equal(await run(()=>location.hash),'#intro')

 // Different hidden objectives, identical observations and student-facing explanations.
 const independent=[]
 for(const remote of [50,7]){
  await seed(1095,10)
  await run(z=>{
   window.calls=[10];s.h[10]=24
   s.calc=x=>{calls.push(x);return x===9?31:x===11?37:x===4?z:50}
   render()
  },remote)
  await click('left')
  assert(await run(()=>s.at===10&&s.pending.to===9&&count(s)===2))
  await click('stay','right','stay','unsure')
  await verifyPage(390)
  independent.push(await run(()=>[document.querySelector('main').innerText,$('bounds').innerHTML,$('world').toDataURL()]))
  assert.deepEqual(await run(()=>calls),[10,9,11])
  assert(await run(()=>s.base.at===10&&s.preview===false&&!s.full))
 }
 assert.deepEqual(independent[0],independent[1])
 await seed(1095)
 await click('right','stay')
 assert(await run(()=>s.at===7&&s.best===8))
 await click('undo','take')
 assert(await run(()=>s.at===8&&s.rows.length===1))
 await click('down');await idle()
 assert(await run(()=>s.base.at===9&&s.base.h[9]===26&&s.at===9))
 await click('sure','unsure','allow1','draw')
 assert(await run(()=>s.cap===5&&s.run.length===1&&s.run[0].ok===false))
 const first=await run(()=>s.draws[0])
 for(const hot of [true,false,true]){
  await click(hot?'high':'low')
  assert.deepEqual(await run(()=>s.draws[0]),first)
  assert.equal(await run(()=>s.run[0].ok),hot)
  assert.equal(await run(()=>s.run[0].after),hot?8:9)
 }
 await click('restoreT','one')
 assert(await run(()=>s.observation.n===2&&s.observation.a===9&&s.observation.to===10))
 await verifyPage(390)
 await click('yes','eight');await idle()
 assert(await run(()=>s.run.length===8&&s.run[1].ok&&s.run[7].at===13))
 await finish()
 await click('pair2')
 const initial=await trail()
 assert.match(await text('branch'),/第 12 步.*20.6%.*6.7%.*24.2%/)
 assert(await run(()=>endState().h[endState().best]===13&&s.at===9&&s.full.min===13))
 await click('mask','mask','other')
 await verifyPage(320)
 await slider('pairStep',12)
 await page.locator('#mapping [data-trace="2"]').click()
 assert.match(await text('traceLabel'),/第 2 步/)
 assert(await run(()=>s.cursor===2&&s.run[1].h[18]==null&&s.full.h[18]===13))
 await click('back','forward','fast')
 const quick=await trail()
 assert.deepEqual(initial.slice(0,8),quick.slice(0,8))
 assert.equal(quick.findIndex((r,i)=>r[2]!==initial[i][2])+1,12)
 assert(await run(()=>endState().h[endState().best]===19))
 await click('slow')
 assert.deepEqual(await trail(),initial)
 await click('allow0')
 assert.notDeepEqual(await trail(),initial)
 await click('allow1')
 assert.deepEqual(await trail(),initial)
 await click('low')
 assert(await run(()=>s.run.every(r=>r.at===9)&&s.full.min===13))
 await click('restoreT')
 assert.deepEqual(await trail(),initial)
 await click('rewind')
 assert.deepEqual(await trail(),initial.slice(0,8))
 assert(await run(()=>!s.full&&s.cursor===8))
 await finish()
 assert.deepEqual(await trail(),initial)
 await click('left','stay')
 assert.deepEqual(await trail(),initial)
 await verifyPage(1280)
 console.log('One continuous article, manual exploration, unseen points, rewind and edits OK')
 // The scheduling case can be attempted without leaving or overwriting the mountain.
 for(const [id,d] of [[1095,5],[1000,-15]]){
  await page.locator('#busId').fill(String(id))
  await page.locator('#busSettings button').click()
  await click('laterBus',d>0?'longer':'less')
  assert.equal(await run(()=>bus.foil.d),d)
  await click(d>0?'lottery':'acceptBus')
  assert.match(await text('busFeedback'),/判断正确/)
  await click('raise')
  assert.match(await text('hardAnswer'),/不能/)
  await click('exclude','busAccept')
  assert(await run(()=>bus.at===bus.rows[0].after))
  await click('busUndo')
  assert(await run(()=>bus.at===9))
 }
 await page.locator('#moreBus summary').click()
 await click('busRun','busFast','busAll')
 await slider('busCursor',1)
 assert.match(await text('busTrace'),/第 1 步/)
 assert(await run(()=>bus.search.full.min===Math.min(...indices.map(bus.calc))))
 await click('earlier','less')
 assert(await run(()=>!bus.search&&$('busSearch').innerText===''))
 assert.deepEqual(await trail(),initial)
 await verifyPage(390)
 await verifyPage(1280)
 await run(()=>{window.print=()=>{}})
 for(const id of ['teacher','student']){
  await page.locator('#'+id+' summary').click()
  await page.locator(`[data-print="${id}"]`).click()
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true})
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1)
  assert(await run(id=>$('printSheet').innerText.includes(id==='teacher'?'教师试用单':'我的模拟退火实验'),id))
  assert.match(await run(()=>$('printSheet').textContent),/V13\.1/)
 }
 await click('left','take')
 assert(await run(()=>s.at===8&&!s.base&&!s.full&&!s.run.length&&bus.seed===1000))
 await seed(1095)
 await click('one');await idle()
 assert(await run(()=>s.observation.n===1&&s.run.length===0))
 await click('high')
 assert(await run(()=>s.observation.ok))
 await click('low')
 assert(await run(()=>!s.observation.ok))
 await click('restoreT','no','eight');await idle()
 await finish()
 assert.deepEqual((await trail()).map(r=>r.slice(0,8)),initial.map(r=>r.slice(0,8)))
 for(const id of [1017,1012]){
  await valley(id,id===1017?1:0)
  await click('eight');await idle()
  await finish()
  if(id===1017){
   assert(await run(()=>endState().h[endState().best]===37&&s.full.h[s.alternatives[1].at(-1).best]===13))
  }else{
   await click('pair2')
   assert.match(await text('branch'),/相同路径/)
   assert(await run(()=>endState().h[endState().best]===24))
  }
 }
 console.log('Transfer, printed handouts, starting in the middle, three reference cases OK')

 // Run with animation enabled. Pause in the decision phase and resume the same trial.
 await page.emulateMedia({reducedMotion:'no-preference'})
 await seed(1095)
 await click('down')
 await page.waitForFunction(()=>s.pending&&auto==='down')
 await click('pauseDown')
 assert(await run(()=>!motion&&!auto&&s.pending))
 await click('stay','down');await idle()
 await click('allow1','draw');await idle()
 await click('eight')
 await page.waitForFunction(()=>s.observation?.n===2)
 await click('pause')
 const paused=await trail()
 await page.waitForTimeout(450)
 assert.deepEqual(await trail(),paused)
 await click('eight');await idle()
 assert(await run(()=>s.run.length===8&&s.run[7].after===13))
 await verifyPage(390)
 console.log('Animated pause and resume OK')

 // Recompute candidate, acceptance and best-so-far independently for each recorded step.
 const totals=await run(()=>{
  const counts={cases:0,steps:0,identical:0,constantBetter:0}
  for(const school of [false,true])for(let n=0;n<200;n++){
   const seed=1000+n,start=n%7===0?0:n%7===1?20:null
   const m=model(seed,school,start),truth=indices.map(create(seed,school,start).calc)
   const check=(ok,name)=>{if(!ok)throw Error(`${seed} ${school} ${name}`)}
   if(school)check(truth.every((v,i)=>v===m.arrivals.reduce((sum,t)=>sum+(t<=i?i-t:30-t),0)),'waiting')
   if(!school){
    let count=0
    while(true){
     check(++count<=50,'descent')
     const e=edges(m.at)
     const to=e.find(i=>m.h[i]!=null&&m.h[i]<m.h[m.at])??e.find(i=>m.h[i]==null)
     if(to==null)break
     measure(m,m,to)
     if(m.h[to]<m.h[m.at])m.at=to
    }
    const ds=edges(m.at).map(i=>m.h[i]-m.h[m.at])
    check(Math.min(...ds)>0,'valley')
    m.cap=n%3===0?0:n%3===1?Math.min(...ds):Math.max(...ds)
    m.T=(m.cap||Math.min(...ds))/Math.LN2
   }
   const base=snapshot(m),rate=n%2 ? .8 : .94
   const rows=pathFrom(m,base,rate)
   let x=m.at,best=m.best
   const known=m.h.slice()
   for(let i=0;i<32;i++){
    const {q,u}=m.draws[i],r=rows[i]
    const y=x===0?1:x===20?19:q<.5?x-1:x+1
    const delta=truth[y]-truth[x],t=m.T*Math.pow(rate,Math.max(i-7,0))
    const chance=delta<=0?1:Math.exp(-delta/t)
    check(r.a===x&&r.to===y&&r.t===t&&r.p===chance&&r.d===delta&&r.u===u&&r.ok===(u<chance),'rule '+i)
    if(u<chance)x=y
    if(truth[y]<truth[best])best=y
    known[y]=truth[y]
    check(r.after===x&&r.at===x&&r.best===best&&known.every((v,k)=>v===r.h[k]),'state '+i)
    counts.steps++
   }
   const final=allPoints(m)
   check(final.min===Math.min(...truth)&&final.h.every((v,k)=>v===truth[k]),'final')
   const alt=pathFrom(m,base,rate===.94 ? .8 : .94)
   if(alt.every((r,i)=>r.after===rows[i].after))counts.identical++
   if(truth[pathFrom(m,base,1).at(-1).best]<truth[best])counts.constantBetter++
   counts.cases++
  }
  return counts
 })
 assert.deepEqual(errors,[])
 assert.equal(totals.steps,12800)
 console.log(totals)
} finally {
 await browser.close()
}
