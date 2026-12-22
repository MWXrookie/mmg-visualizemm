import { correlation, correlationShapes, formatCoefficient, regression, spread } from './models.js'

export const lessons = {
  'residual-basics': {
    title: '残差的正负是什么意思？',
    question: '两次预测都是 70 分，实际成绩分别为 64 分和 76 分。两次残差的符号和大小有什么关系？',
    predictions: ['都是 6 分', '一个正、一个负', '不确定'],
    principle: '残差 = 实际值 − 拟合值。它带有方向；绝对值表示相差多少。多个残差可能相互抵消。',
    targets: [64, 76],
    task: value => `将下方实际成绩设为 ${value} 分。`,
    headings: ['实际成绩', '残差'],
    row: value => [`${value} 分`, `${value - 70 > 0 ? '+' : ''}${value - 70} 分`],
    interpret: '这两个观测的残差平均为零，你会怎样判断模型？',
    responses: ['模型两次都估得很准', '平均为零仍有单次误差'],
    feedback: [
      '两次都离 70 分相差 6 分，只是方向相反。平均时 −6 和 +6 正好抵消。单看平均残差会遗漏什么？',
      '正负号表示偏差方向。要比较误差大小，可以看残差的绝对值或平方。',
    ],
    boundary: '单个残差为零只代表这一点拟合准确；评价整体拟合需要更多观测。',
  },
  variance: {
    title: '均值相同，等待风险也相同吗？',
    question: '最短和最长等待时间与均值的差距都从 1 分钟增至 5 分钟。其余三人的等待时间不变，标准差会怎样变化？',
    predictions: ['变大', '不变', '变小'],
    principle: '总体方差是各数与均值差的平方的平均值，标准差是方差的平方根，单位与原数据一致。',
    targets: [1, 5],
    task: value => `让下方「两端各偏离均值」为 ${value} 分钟。`,
    headings: ['两端偏差', '均值', '总体方差', '标准差'],
    row: value => {
      const { variance, sd } = spread(value)
      return [`${value} 分钟`, '6 分钟', variance.toFixed(2) + ' 分钟²', sd.toFixed(2) + ' 分钟']
    },
    interpret: '两轮均值相同。如果只告诉乘客平均等待 6 分钟，信息够吗？',
    responses: ['均值一样，两轮一样稳定', '还要看离散程度'],
    feedback: [
      '第二轮有人等 1 分钟，也有人等 11 分钟。两端的变化互相抵消，均值没变，但表中标准差变大了。',
      '均值描述中心，标准差描述离散程度。在比较可能的长等待时，还可查看最大值或分位数。',
    ],
    boundary: '这是五个观测的总体标准差；抽样估计总体时要考虑样本标准差及抽样条件。',
  },
  correlation: {
    title: '相关为零，关系就消失了吗？',
    question: '两组数据中，y 都由 x 完全确定。关系从单调曲线变成对称的 U 形后，Pearson 线性相关系数会接近多少？',
    predictions: ['仍接近 1', '接近 0', '不确定'],
    principle: 'Pearson 看直线趋势，Spearman 看排序。U 形两边的趋势相反，可能相互抵消。如果两个变量独立，知道 x 也不会改变 y 取各个值的概率。',
    targets: [1, 2],
    task: value => `在下方选择「${correlationShapes[value]}」。`,
    headings: ['关系形状', 'Pearson r', 'Spearman ρ'],
    row: value => {
      const { r, rho } = correlation(value)
      return [correlationShapes[value], formatCoefficient(r), formatCoefficient(rho)]
    },
    interpret: '看到 U 形图和两个系数，你会怎样理解零相关？',
    responses: ['变量之间没有关系', '仍可能存在非单调关系'],
    feedback: [
      '看图中 x=−4 和 x=4，二者对应的 y 都是 8；而 x=0 对应 −8。这个确定的 U 形关系恰好左右方向相反。',
      '这个例子中，两个系数都没有反映出 U 形关系。分析新数据时，可以先画散点图，检查曲线趋势或分组结构。',
    ],
    boundary: '零相关一般不能推出独立；相关系数也不能单独证明因果。',
  },
  'linear-regression': {
    title: '一个点能把拟合直线拉动多少？',
    question: '前四个观测不变，第 5 点从 76 分升至 91 分。重新拟合后，直线的斜率会怎样变化？',
    predictions: ['变大', '不变', '变小'],
    principle: '最小二乘寻找残差平方和最小的直线。改变一个观测会改变目标函数，离 x 均值较远的点对斜率可能更敏感。',
    targets: [false, true],
    task: value => value ? '在下方把第 5 点移到 91 分。' : '在下方将第 5 点恢复为 76 分。',
    headings: ['第 5 点', '最优斜率', '最小残差平方和'],
    row: value => {
      const result = regression(4, 50, value)
      return [`${result.y[4]} 分`, result.slope.toFixed(1), result.min.toFixed(2)]
    },
    interpret: '第 5 点改变后，最优斜率变大了。你会怎样判断这个观测？',
    responses: ['它影响很大，应当立即删除', '先核实来源，再比较两种拟合'],
    feedback: [
      '斜率从 5.9 变为 8.9，说明对该点敏感。它也可能是真实观测，单凭影响较大无法认定应删除。',
      '保留来源并比较前后两次拟合是合理的诊断。接着可以看看该点是否有测量错误、不同机制或其他依据。',
    ],
    boundary: '对照表根据当前数据重新计算理论最优直线。手调直线保留原位。拟合对单点敏感时，外推尤其需谨慎。',
  },
}

export function currentTarget(lesson, readings) {
  return lesson.targets[readings.length]
}

export function recordReading(lesson, readings, value) {
  if (readings.length === lesson.targets.length || currentTarget(lesson, readings) !== value) return readings
  return [...readings, lesson.row(value)]
}
