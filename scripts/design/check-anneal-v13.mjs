// Reproducible offline checks. No app server, workspace DB or persistent browser profile.
// Run from the project root with node scripts/design/check-anneal-v13.mjs.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const url = new URL('../../docs/02-设计/模拟退火/v13.0/MMG-Anneal-v13.0.html', import.meta.url).href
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
 const seed=async n=>{
  await click('menu')
  await page.locator('#seed').fill(String(n))
  await click('restart')
 }
 const text=id=>page.locator('#'+id).innerText()
 const width=async w=>{
  await page.setViewportSize({width:w,height:720})
  await page.waitForFunction(()=>canvas.clientWidth===W)
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth&&
    (!$('modal').open||$('modal').scrollWidth<=$('modal').clientWidth+1)))
 }
 const atEnd=async fast=>{
  await click(fast?'fast':'slow','rest');await idle()
  assert(await run(()=>s.mode==='finish'&&s.run.length===32&&!s.full))
 }
 const heatTo=async high=>run(b=>{
  const e=$('temp');e.value=b?e.max:e.min;e.dispatchEvent(new Event('input'))
 },high)

 // A deliberately identical local landscape with two different unobserved valleys.
 const examples=[]
 for(const remote of [50,7]){
  await run(z=>{
   newRound(1095,false,10)
   window.calls=[10];s.h[10]=24
   s.calc=x=>{calls.push(x);return x===9?31:x===11?37:x===4?z:50}
  },remote)
  await click('left')
  assert(await run(()=>s.at===10&&s.pending.to===9&&observed().length===2))
  await click('stay','right','stay','unsure')
  examples.push([await text('stage'),await page.locator('#content').innerHTML()])
  assert.deepEqual(await run(()=>calls),[10,9,11])
  await click('close','sheet')
  assert.deepEqual(await run(()=>calls),[10,9,11])
  await click('close')
 }
 assert.deepEqual(examples[0],examples[1])

 // UI path, including a rejected uphill move, the same ticket at high heat, and undo.
 await seed(6554)
 await click('down');await idle()
 await click('unsure','out','allow0','soft')
 await heatTo(false);await click('draw')
 const ticket=()=>run(()=>{let r=s.run[0];return [r.a,r.to,r.d,r.u,observed().length]})
 const fixed=await ticket()
 assert(await run(()=>s.at===s.base.at&&!s.run[0].ok))
 for(const high of [true,false,true]){
  await click('retry');await heatTo(high);await click('retest')
  assert.deepEqual(await ticket(),fixed)
  assert.equal(await run(()=>s.run[0].ok),high)
  assert(await run(()=>s.run.length===1&&s.best===s.base.best))
 }
 await click('next')
 const pending=await run(()=>JSON.stringify(s))
 await click('scene','scene','coach','close')
 assert.equal(await run(()=>JSON.stringify(s)),pending)
 await click('yes','go');await idle()
 assert(await run(()=>s.mode==='cool'&&s.run.length===8&&s.run.every(r=>r.t===s.T)))
 await click('slow','ninth','no')
 assert(await run(()=>s.run[8].t===s.T*.94&&s.run[8].guess===false))
 await click('go');await idle()
 assert(await run(()=>s.run.length===32&&s.full===null))

 await width(320)
 await seed(1095)
 assert(await run(()=>s.at===7&&observed().length===1))
 await click('down');await idle()
 await click('unsure','out','allow1','soft','draw','go');await idle()
 const prefix=await run(()=>JSON.stringify([s.run,s.at,s.h,s.best]))
 assert(await run(()=>s.cap===5&&s.base.at===9))
 await atEnd(true)
 const quick=await run(()=>s.run)
 await click('toEight')
 assert.equal(await run(()=>JSON.stringify([s.run,s.at,s.h,s.best])),prefix)
 await atEnd(false)
 assert.equal(await run(q=>s.run.findIndex((r,i)=>r.after!==q[i].after)+1,quick),12)
 assert(await run(q=>s.run.every((r,i)=>q[i].u===r.u&&q[i].n===r.n),quick))
 await click('a2','reveal','compare','pair2')
 assert.match(await text('whyPair'),/第 12 步/)
 assert(await run(()=>s.full.min===13&&val(s.best)===13&&replay(.8).at(-1).best!==s.best))
 await width(390)
 await click('close','mask','mask','allSteps')
 assert.equal(await page.locator('#scrub').inputValue(),'1')
 await click('nextRow','close','apply')
 // Same schedule change, opposite changes in cost. A hard constraint is never a lottery.
 for(const [n,d] of [[1095,5],[1000,-15]]){
  await seed(n);await click('right')
  assert(await run(()=>s.at===9&&!s.pending&&observed().length===1))
  await click('cancel','right','moreTime')
  assert.equal(await run(()=>s.pending.d),d)
  await click('tryRule',d>0?'lot':'sureTake','permit')
  assert.match(await text('hard'),/不能/)
  await click('ban','adopt')
  assert(await run(()=>s.at===s.rows[0].after&&s.rows[0].kind==='transfer'))
 }
 await width(1280)
 await click('coach')
 for(const teacher of [true,false]){
  assert(await run(t=>printKind===t,teacher))
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true})
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1)
  assert(await run(t=>$('printSheet').textContent.includes(t?'教师试用':'个人讲义'),teacher))
  await click('swapSheet')
 }
 await click('close')
 console.log('Offline interface, two hidden objectives, cold/hot retry, replay, transfer and print OK')

 // Exercise the production state transitions without animation or DOM rendering.
 // Cross-check each decision against a separate calculation from the full test fixture.
 const totals=await run(()=>{
  const oldRender=render,oldPaint=paint,saved=s
  const counts={cases:0,steps:0,different:0,tie:0,constantBetter:0}
  try{
   render=()=>{};paint=()=>{}
   for(const bus of [false,true])for(let n=0;n<200;n++){
    const seed=n+1000
    s=create(seed,bus,n%7===0?0:n%7===1?20:null)
    const verify=(ok,what)=>{if(!ok)throw Error(`${seed} ${bus} ${what}`)}
    const objective=s.calc,truth=Array.from({length:21},(_,i)=>objective(i))
    if(bus)verify(truth.every((z,i)=>z===s.arrivals.reduce((a,t)=>a+(t<=i?i-t:30-t),0)),'bus sum')
    const seen=new Set([s.at])
    s.calc=i=>{
     verify(!seen.has(i),'repeated evaluation')
     verify(s.mode==='finish'&&s.judgment||Math.abs(i-s.at)===1,'nonlocal query')
     seen.add(i);return truth[i]
    }
    let steps=0
    while(!local(s.at)){
     verify(++steps<50,'descent')
     const e=edges(s.at)
     sample(e.find(i=>isKnown(i)&&val(i)<val(s.at))??e.find(i=>!isKnown(i)),'down')
     decide(null)
    }
    gate();s.cap=n%3===0?0:n%3===1?Math.min(...rises()):Math.max(...rises())
    startHeat()
    const rate=n%2?.8:.94
    let x=s.at,best=s.best
    for(let i=0;i<32;i++){
     if(i===8){setRate(rate);s.mode='run'}
     if(i)next()
     const {q,u}=s.draws[i]
     const y=x===0?1:x===20?19:q<.5?x-1:x+1
     const d=truth[y]-truth[x],t=s.T*Math.pow(rate,Math.max(i-7,0))
     const ok=d<=0||u<Math.exp(-d/t)
     decide(!ok)
     const r=s.run[i]
     verify(r.to===y&&r.d===d&&r.a===x&&r.t===t&&r.ok===ok&&r.u===u,'decision '+i)
     if(ok)x=y
     if(truth[y]<truth[best])best=y
     verify(x===s.at&&best===s.best&&seen.size===observed().length&&!s.full,'state '+i)
     counts.steps++
    }
    const retained=JSON.stringify(s.h)
    s.judgment={right:true};reveal()
    verify(s.full.min===Math.min(...truth)&&seen.size===21&&JSON.stringify(s.h)===retained,'full check')
    verify(replay(rate).every((r,i)=>r.after===s.run[i].after),'matched replay')
    if(replay(.8).every((r,i)=>r.after===replay(.94)[i].after))counts.tie++
    else counts.different++
    if(truth[replay(1).at(-1).best]<truth[best])counts.constantBetter++
    counts.cases++
   }
  }finally{s=saved;render=oldRender;paint=oldPaint;render()}
  return counts
 })
 assert.deepEqual(errors,[])
 console.log(totals)
} finally {
 await browser.close()
}
