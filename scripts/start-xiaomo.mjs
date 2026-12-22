import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, realpathSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
process.chdir(root)
const demo = process.argv.includes('--demo')
const port = demo ? 3097 : 3088
const base = 'http://127.0.0.1:' + port

async function probe() {
  const res = await fetch(base + '/api/health', {signal:AbortSignal.timeout(1500), redirect:'error'}).catch(() => null)
  if (!res) return null
  const info = await res.json().catch(() => null)
  if (!info?.dbOk || info.name !== 'mmg-visualizemm' || !!res.headers.get('x-mmg-test-pid') !== demo) {
    throw Error('端口 ' + port + ' 已由其他服务占用，请检查正在运行的工作台。')
  }
  return res.headers.get('x-mmg-test-pid') || 'daily'
}
function open() {
  const url = base + '/#/university'
  console.log((demo ? '小墨体验库（临时目录，勿保存正式作业）' : 'MMG 日常工作台') + '  ' + url)
  if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide:true, stdio:'ignore' }).unref()
  }
}
if (await probe()) {
  open()
} else {
  if (!existsSync('web/dist/index.html') || process.argv.includes('--build')) {
    const build = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run','build'],
      { stdio:'inherit', shell: process.platform === 'win32' })
    if (build.status !== 0) throw Error('前端构建失败，请先检查 Node 与项目依赖。')
  }
  const env = { ...process.env, MMG_LOCAL_ONLY:'1', PORT:String(port) }
  if (demo) {
    const dir = path.join(realpathSync(tmpdir()), 'mmg-xiaomo-experience-v1')
    mkdirSync(dir, { recursive:true })
    if (realpathSync(dir) !== dir) throw Error('体验目录必须位于本机临时文件夹。')
    Object.assign(env, { MMG_TEST_SERVER:'1', MMG_DATA_DIR:dir, MMG_FORCE_LOCAL_EMBEDDING:'1' })
  }
  const child = spawn(process.execPath, ['--use-system-ca','server/index.js'], {env, stdio:'inherit'})
  child.on('exit', code => { process.exitCode = code || 0 })
  process.once('SIGINT', () => child.kill())
  process.once('SIGTERM', () => child.kill())
  try {
    let identity
    for (let count = 0; count < 80 && child.exitCode == null; count++) {
      await new Promise(resolve => setTimeout(resolve, 250))
      identity = await probe()
      if (identity) break
    }
    if (!identity || (demo && identity !== String(child.pid))) throw Error('无法确认当前服务，未写入任何示例。')
    if (demo) {
      const existing = await fetch(base + '/api/workspaces', { redirect:'error' })
      if (!existing.ok) throw Error('无法读取体验库。')
      if (!(await existing.json()).workspaces.length) {
        const result = await fetch(base + '/api/workspaces', {
          method:'POST', redirect:'error', headers:{ 'Content-Type':'application/json' },
          body:JSON.stringify({
            id:'ws-xiaomo-example-v1', expectedUpdatedAt:null, title:'小墨体验 · 哪队更稳定',
            problemText:'# 两队的等待时间\n\n甲乙两队各记录了三次等待时间，单位为分钟。\n\n问题1：比较两队的平均等待时间。\n\n问题2：哪一队更稳定？依据是什么？\n\n试一试：打开小墨，输入“按队画出等待时间，再给我几个判断稳定性的方向，把图放到第二问”。',
            problemSourceKind:'markdown', breakdown:[],
            attachments:[{id:'waiting', type:'table', status:'done', name:'两队等待时间.csv',
              headers:['队伍','等待时间（分钟）'], totalRows:6, rows:[['甲',4],['甲',5],['甲',6],['乙',2],['乙',5],['乙',8]]}],
          }),
        })
        if (!result.ok) throw Error('创建体验题失败。')
      }
    }
    open()
    console.log('请保留本窗口。按 Ctrl+C 停止本次启动的服务。')
  } catch (error) {
    child.kill()
    throw error
  }
}
