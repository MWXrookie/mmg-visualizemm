import { labPlan, labTools } from './moLabTools.js'

const genetic = 'genetic-algorithm'
const regression = 'linear-regression'
const digits = '零一二三四五六七八九'
function integer(text) {
  if (!text) return 0
  if (text === '一百') return 100
  if (text.includes('十')) {
    const [tens,ones] = text.split('十')
    return (tens ? digits.indexOf(tens) : 1) * 10 + (ones ? digits.indexOf(ones) : 0)
  }
  return Number([...text].map(c=>digits.indexOf(c)).join(''))
}

function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
    .replace(/^(?:小墨[,、]?|请你?|可以|可不可以|能不能|能否|麻烦你?|劳驾|帮我|替我|给我|我想要?|能帮我)+/,'')
    .replace(/(?:好吗|可以吗|行吗|好不好|一下|看看|试试|吧|呢|呀|啦|吗|谢谢|[。!?,])+$/,'')
    .replace(/两(?=[十百分代个人克])/g,'二')
    .replace(/(?:调高|调低|增加|提高|升高|降低|减小|降|升|加|减)(?:至|到)/g,'调到')
    .replace(/一百|[一二三四五六七八九]?十[一二三四五六七八九]?|[零一二三四五六七八九]+/g,integer)
    .replace(/(\d+)点(\d+)/g,'$1.$2').replace(/百分之(\d+(?:\.\d+)?)/g,'$1%')
}

const fieldPatterns = {
  'residual-basics': {actual:'(?:实际(?:的)?(?:成绩|分数|值|得分)?|真实值|实测值|考了?)'},
  variance:{d:'(?:两端(?:的点)?(?:拉开到)?(?:各自?|都)?(?:偏离(?:均值|平均值|中心)?)?|偏离(?:程度|均值)?|间距参数|d)'},
  'linear-regression':{point:'(?:第5个?(?:观测)?点|第5个?观测值|最后1?个点|末点|最后1?个成绩)',a:'(?:斜率a?|a)',b:'(?:截距b?|b)'},
  'genetic-algorithm':{seed:'(?:初始|随机)?种子',rate:'(?:逐位)?变异(?:概率|率)',gen:'(?:代数|迭代次数|进化代数)'},
  'linear-programming':{a:'甲的?(?:单位)?收益',z:'目标值z?'},
  significance:{n:'(?:样本(?:数量|量|数|大小)|n)',mean:'(?:样本)?(?:均值|平均值|平均装量)',alpha:'(?:显著性水平|显著水平|α|alpha)'},
  sensitivity:{w:'(?:便利(?:性|程度)?的?权重|便利性?|权重)'},
}
const changes = /^(?:给我|帮我|麻烦|先|请|就|改用|再|然后|接着|并且|并|顺便|还要|最后(?!1?个)|那就|那|把|将|让|用|试试|看下|看看|设置|调整|切换|换|改|调|设|挪|移|拉|变(?!异)|推|到|为|成|在|是|=|:|1下)+/
const numeric = /^(\d+(?:\.\d+)?)(%|分|分钟|代|人|克|个|次)?$/
const words = { actual:'分',point:'分',d:'分钟',mean:'克',gen:'代',advance:'代',rate:'%',w:'%',alpha:'%',n:'个|人' }
const single = {'residual-basics':'actual',variance:'d',sensitivity:'w'}
const shapes = [
  /^(?:正)?线性(?:关系)?$|^直线(?:关系)?$/,
  /^单调(?:上升)?(?:弯曲|曲线)(?:关系)?$/,
  /^u(?:型|形)(?:曲线|关系)?$|^抛物线$/,
  /^水平(?:直)?线$|^y(?:恒为|固定为|=)3$/,
]
const fit = /^(?:重新)?(?:拟合|再拟合|重拟合)(?:1?次|1?下)?(?:最优|最佳)?(?:直线|线|回归线)?$/

function parsePart(card,part) {
  const spec = labTools[card]
  const phrase = part.replace(changes,'')
  if (card === 'correlation') {
    const shape = shapes.findIndex(re => re.test(phrase))
    return shape < 0 ? null : { shape:spec.fields.shape[1][shape] }
  }
  if (card === regression && fit.test(phrase)) return {fit:true}
  if (card === 'linear-programming' && /^(?:最优位置|最优点|最优解|求最优解)$/.test(phrase)) return { optimum:true }
  if (card === 'sensitivity' && /^(?:对齐交点|交点|翻转点)$/.test(phrase)) return { w:50 }
  if (card === genetic) {
    const generations = part.match(/^(?:然后|接着|并|先|帮我|再|继续)*(?:运行|跑|进化|迭代)(到第?|至第?)?(\d+)(?:代|轮|次)$/)
    if (generations) return { [!generations[1] && /再|继续/.test(part) ? 'advance':'gen']:Number(generations[2]) }
  }
  let field = single[card] || (card === regression && /^\d+分$/.test(phrase) ? 'point' : null), rest = phrase
  if (phrase===part && numeric.test(phrase)) return null
  for (const [key, pattern] of Object.entries(fieldPatterns[card] || {})) {
    const match = phrase.match(new RegExp('^'+pattern))
    if (!match) continue
    field = key
    rest = phrase.slice(match[0].length).replace(changes,'')
    break
  }
  if (!field) return null
  const match = rest.match(numeric)
  if (!match || (match[2] && !words[field]?.split('|').includes(match[2]))) return null
  const value = Number(match[1])
  return { [field]:field === 'alpha' && match[2] ? value / 100 : value }
}

function splitActions(text) {
  return text.replace(/(?:然后|接着|并且|再帮我|顺便|之后|同时)/g,',')
    .replace(/(?<=分|\d|%|克|代)(?=并|再|拟合|进化|跑|变异率|截距|斜率|样本|显著)/g,',')
    .split(/[,、;。]/).filter(Boolean)
}

export function understandExperiment(text, currentCard) {
  if (!/[“”「」"'‘’]|(?:别|勿|不要|不必|不用|先不)/.test(text) && /(?:改成|换成|调到|设为|切到|换到|改到|拟合|跑到).+?[，,。；;](?:再|并|然后)?(?:解释|讲解|说说)/.test(text))
    return {clarify:'还没有改实验。请先单独发送操作，再根据结果追问原因。'}
  if (text.length > 160 || /[“”「」"'‘’\x60]|解释|讲解|什么意思|为什么|如何|怎么|如果|假如|会怎样|会怎么样|会发生|会不会|能否说明|不用操作|不要执行|只问/.test(text)) return {}
  const q = normalize(text)
  const current = Object.hasOwn(labTools,currentCard) ? currentCard : null
  const byName = Object.keys(labTools).filter(id=>labTools[id].topic.test(q))
  if (current && !byName.length) {
    const relative = q.match(/^(?:那就|再|继续)*(调高|调低|增加|提高|升高|降低|减小|降|升|加|减)(\d+(?:\.\d+)?)(分钟|分|个百分点|个|人|克)$/)
    if (relative) {
      const [,verb,num,unit] = relative
      const key = {分:'actual',分钟:'d',个百分点:current === genetic ? 'rate' : 'w',个:'n',人:'n',克:'mean'}[unit]
      const field = labTools[current].fields[key]
      if (!field || !Number(num)) return {clarify:'请指定要改的参数和目标值。'}
      const delta = Number(num) * (/低|减|降/.test(verb) ? -1 : 1)
      return {command:{card:current,action:'adjust',key,delta,label:field[0]+verb+num+unit,
        range:field[0]+'范围为 '+field[1]+' 至 '+field[2]+field[4]+'，步长 '+field[3]+'。'}}
    }
  }
  if (/^(?:撤销|撤回|取消|恢复|还原|退回)(?:刚才的?|上1步|上次|本次|这次|到刚才|到上1步|刚刚的?|原来的?|刚才那步|刚才那1步|刚才那次)?(?:操作|改动|修改|实验操作|参数)?$/.test(q)) {
    return current ? {command:{card:current,action:'undo',label:'恢复上次操作前的参数'}} : {clarify:'请在原实验中撤销参数操作。图表写入请在原消息中撤销。'}
  }
  if (current && /^(?:现在|当前|刚才|这次|上次|看看|读|报|告诉我|对比|比较|看下|查看|给我看|有什么|前后|哪里|哪里有|有什么)?(?:的|1下|前后|当前|两次|刚才的|这两次的|现在的|参数|实验)*(?:变化|区别|结果|读数|数值|参数|改了什么|变了什么|有什么变化|差多少|怎么样|是多少)(?:是多少|是啥|有什么变化)?$/.test(q)) {
    return {command:{card:current,action:'read',label:'读取实验结果'}}
  }
  if (current && /^(?:(?:跑|运行|对比)(?:1?下)?这两组|做这1步|操作|代跑|完成这1步)$/.test(q)) {
    return {command:{ card:current, action:'compare', label:current===genetic?'对照两种变异率':'完成当前实验步骤' }}
  }
  const teach = /^(?:带我学(?:习)?|教我|陪我学(?:习)?|学(?:习)?|开始(?:学(?:习)?)?|开启|带我做|跟我做)(?:1?下)?/
  const teaching = teach.test(q) || /(?:带我学习|开始教学|带着我做)$/.test(q)
  if (byName.length>1) return teaching ? {clarify:'一次带你学一个实验，想先看哪一个？'} : {}
  const card = byName[0] || (teaching && /变异率/.test(q) ? genetic : current)
  if (!card) return {}
  const spec = labTools[card]
  if (teaching) {
    const subject = q.replace(teach,'').replace(spec.topic,'').replace(/(?:的|实验|教学|引导|课程|变异率|带我学习|开始教学|带着我做|,|这节课|这个|这1课|知识卡)/g,'')
    if (subject) return {}
    return spec.teach ? {command:{card,action:'offer',label:spec.title+' · 带我学习'}} : {clarify:'这节实验可以调参数，暂时还没有分步教学。'}
  }
  if (/^(?:别|先别|不|先不|暂不|请勿)|(?:不要|别|不必|不用|无需|暂不|先不)(?!.*拟合)/.test(q)) return {}
  let body = q.replace(/^(?:先)?(?:打开|进入|去|调出|切换到|找到|在|到|来个|来做|做个|试试|做一下)/,'')
  if (byName.length) body = body.replace(/^(?:把|将)/,'').replace(spec.topic,'').replace(/^(?:的|进阶|实验|里|中|页面|卡片|,|:)+/,'')
  if (!body) return {}
  body = body.replace(/[,、]?(?:再|接着|然后|并)?(?:看看|看下|查看|读出|看1下|告诉我)(?:当前|实验)?(?:的)?(?:读数|结果|变化)$/,'')
  if (card===regression) body = body.replace(/[,、]?(?:先|暂时)?(?:别|不用|不要|不)拟合(?:直线)?$/,'')
  if (!body || /别|不要|不用|无需|不动|不改|先不|暂不|还是|或者|不确定/.test(body)) return {}
  const parts = splitActions(body)
  const patch = {}
  for (const part of parts) {
    const field = parsePart(card,part)
    if (!field) return {}
    if (Object.keys(field).some(k=>k in patch)) return {clarify:'同一个参数出现了两个值，请确认这次使用哪一个。'}
    Object.assign(patch,field)
  }
  if (!Object.keys(patch).length) return {}
  const command = labPlan(card,patch)
  if (command) return {command}
  for (const [key,v] of Object.entries(patch)) {
    if (labPlan(card,{[key]:v})) continue
    const [name,min,max,step,unit] = spec.fields[key]
    const range = Array.isArray(min) ? min.join(' 或 ') + (max || '') : min + ' 至 ' + max + (unit || '') + '，步长 ' + step
    return { clarify:spec.title+'实验中，'+name+'可选 '+range+'。请调整后再试。' }
  }
  return {clarify:'这几步的参数互相冲突，请分别执行。'}
}

export function experimentCommand(text,currentCard) {
  return understandExperiment(text,currentCard).command || null
}

export function dispatchExperiment(reader,command) {
  const article = reader?.querySelector('article[data-mo-card]:not([hidden])')
  if (article?.dataset.moCard !== command.card) return false
  const teaching = ['offer','compare'].includes(command.action)
  const target = article.querySelector(teaching ? '[data-mo-lesson]' : '[data-mo-experiment]')
  if (!target) return false
  const event = new CustomEvent('mmg:experiment', {detail:command,bubbles:command.action !== 'read',cancelable:true})
  target.dispatchEvent(event)
  if (!event.defaultPrevented) return false
  if (command.action !== 'read') requestAnimationFrame(() => target.isConnected && target.scrollIntoView({block:'center'}))
  return true
}
