import { compare, correlation, correlationShapes, formatCoefficient, evolve, optimize, regression, spread, ztest } from '../university/models.js'

// Each operation targets a fixed experiment. A change is validated as a whole before it reaches React.
export const labTools = {
  'residual-basics': { title:'残差', topic:/残差(?:符号)?/, teach:true, example:'把实际成绩调到六十四分',
    fields:{ actual:['实际成绩',50,90,1,'分'] } },
  variance: { title:'方差与标准差', topic:/(?:方差(?:和|与|及)标准差|标准差|方差|离散程度)/, teach:true, example:'把两端拉开到各偏离 5 分钟',
    fields:{ d:['两端各偏离',0,6,1,'分钟'] } },
  correlation: { title:'相关性分析', topic:/(?:相关性分析|相关性|相关系数|相关分析)/, teach:true, example:'换成 U 形关系',
    fields:{ shape:['关系形状',correlationShapes] } },
  'linear-regression': { title:'线性回归', topic:/(?:线性回归|回归)/, teach:true, example:'把第 5 点改成 91 分，再重新拟合',
    fields:{ point:['第 5 点',[76,91],'分'], a:['斜率',0,10,0.1,''], b:['截距',25,65,0.1,''], fit:['拟合最优直线',[true]] } },
  'genetic-algorithm': { title:'遗传算法', topic:/(?:遗传算法|遗传|背包进化)/, teach:true, example:'种子用 9，变异率 30%，跑到第 10 代',
    fields:{ seed:['种子',0,4294967295,1,''], rate:['变异率',0,50,1,'%'], gen:['代数',0,100,1,'代'], advance:['再进化',1,100,1,'代'] } },
  significance: { title:'假设检验', topic:/(?:假设检验|显著性检验|双侧z检验|z检验)/i, example:'样本量改成 100，显著性水平设成 1%',
    fields:{ n:['样本量',4,100,1,''], mean:['样本均值',96,104,0.1,'克'], alpha:['显著性水平',[0.01,0.05]] } },
  'linear-programming': { title:'线性规划', topic:/线性规划/, example:'甲的单位收益调成 2，再推到最优位置',
    fields:{ a:['甲的单位收益',1,4,0.5,''], z:['目标值',0,28,0.5,''], optimum:['推到最优位置',[true]] } },
  sensitivity: { title:'灵敏度分析', topic:/(?:敏感性|灵敏度|敏感度)(?:分析)?/, example:'把便利权重设为 60%',
    fields:{ w:['便利权重',0,100,1,'%'] } },
}

export function labPlan(card, patch) {
  const spec = Object.hasOwn(labTools, card) && labTools[card]
  if (!spec || !patch || typeof patch !== 'object' || Array.isArray(patch) || !Object.keys(patch).length) return null
  const steps = []
  for (const [key,value] of Object.entries(patch)) {
    if (!Object.hasOwn(spec.fields,key)) return null
    const [name,min,max,step,unit] = spec.fields[key]
    if (Array.isArray(min)) {
      if (!min.includes(value)) return null
      steps.push(name + (value === true ? '' : ' ' + value + (max || '')))
    } else {
      if (!Number.isFinite(value) || value < min || value > max || Math.abs(value/step - Math.round(value/step)) > 1e-7) return null
      steps.push(name + ' ' + value + unit)
    }
  }
  if ((patch.fit && ('a' in patch || 'b' in patch)) || (patch.optimum && 'z' in patch) ||
      ('advance' in patch && ('gen' in patch || 'seed' in patch))) return null
  if ('seed' in patch && !('gen' in patch)) steps.push('重置到第 0 代')
  return { card, action:patch.point ? 'point' : patch.fit ? 'fit' : 'set', patch,
    ...(patch.point && {out:patch.point===91}), ...(patch.fit && {fit:true}), label:steps.join(' → ') }
}

export function applyLabPlan(card, old, patch) {
  if (!labPlan(card,patch)) return null
  const { fit, optimum, advance, ...params } = patch
  const next = { ...old, ...params }
  // The manual seed buttons start a new run. A requested target generation wins.
  if ('seed' in params && !('gen' in params)) next.gen = 0
  if (advance) {
    next.gen += advance
    if (next.gen > 100) return null
  }
  if (fit) {
    const { slope, intercept } = regression(next.a,next.b,next.point === 91)
    next.a = +slope.toFixed(1)
    next.b = +intercept.toFixed(1)
  }
  if (card === 'linear-regression' && (next.a !== old.a || next.b !== old.b)) {
    next.lineSource = fit ? 'fit' : 'adjust'
  }
  if (optimum) next.z = optimize(next.a).z
  return next
}

export function relativePatch(card,state,key,delta) {
  if (!Object.hasOwn(labTools,card) || !Object.hasOwn(labTools[card].fields,key) ||
      !Number.isFinite(delta) || !Number.isFinite(state[key])) return null
  const value = Number((state[key]+delta).toFixed(8))
  return labPlan(card,{[key]:value})?.patch || null
}

export function labReading(card,p) {
  switch (card) {
    case 'residual-basics': {
      const gap = p.actual - 70
      return '实际 ' + p.actual + ' − 预测 70 = ' + gap + ' 分。' + (gap ? '预测' + (gap<0?'偏高':'偏低') + Math.abs(gap) + ' 分。' : '预测与实际一致。')
    }
    case 'variance': {
      const { variance, sd } = spread(p.d)
      return '两端各偏离 ' + p.d + ' 分钟，均值 6 分钟，总体方差 ' + variance.toFixed(2) + ' 分钟²，标准差 ' + sd.toFixed(2) + ' 分钟。'
    }
    case 'correlation': {
      const shape = correlationShapes.indexOf(p.shape)
      if (shape < 0) return '未知的关系形状，无法计算。'
      const {r,rho} = correlation(shape)
      if (r === null || rho === null) return p.shape + '，y 恒为 3，Pearson r 和 Spearman ρ 均未定义。'
      return p.shape + '，Pearson r = ' + formatCoefficient(r) + '，Spearman ρ = ' + formatCoefficient(rho) + '。'
    }
    case 'linear-regression': {
      const {sse,slope,intercept,residuals,prediction6,isOptimal} = regression(p.a,p.b,p.point === 91)
      const status = isOptimal ? '已达到本组最小值。' : `本组最优斜率 ${slope.toFixed(1)}，截距 ${intercept.toFixed(1)}。`
      return `第 5 点 ${p.point} 分，当前斜率 ${p.a}，截距 ${p.b}，6 小时预测 ${prediction6.toFixed(1)} 分，第 5 点残差 ${residuals[4].toFixed(1)} 分，残差平方和 ${sse.toFixed(2)}。${status}`
    }
    case 'genetic-algorithm':
      return '种子 ' + p.seed + '，变异率 ' + p.rate + '%，第 ' + p.gen + ' 代最佳价值 ' + evolve(p.gen,p.rate,p.seed).history.at(-1) + '。'
    case 'significance': {
      const {z,p:probability} = ztest(p.n,p.mean)
      return '样本量 ' + p.n + '，样本均值 ' + p.mean + ' 克，z = ' + z.toFixed(2) + '，双侧 p = ' + probability.toFixed(4) + '，α = ' + p.alpha + '。'
    }
    case 'linear-programming':
      return '甲的单位收益 ' + p.a + '，目标线 ' + p.z + '，最大收益 ' + optimize(p.a).z + '。'
    case 'sensitivity': {
      const [a,b] = compare(p.w)
      return '便利权重 ' + p.w + '%，甲 ' + a.toFixed(1) + ' 分，乙 ' + b.toFixed(1) + ' 分。'
    }
  }
}
