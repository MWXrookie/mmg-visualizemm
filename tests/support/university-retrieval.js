// v1: each question has one required citation, even when other readings are also useful.
export const version = 'university-retrieval-v1'
const method = '方法库-高频方法速查'
const card = '知识卡片库-概念速查'
const cases = [
  ['M1', '多个指标的区分度不一样，想客观定权重，该选什么方法？', method, '熵权法', '区分度'],
  ['M2', '多个方案已经标准化，想按离理想解的距离排序，适合用什么方法？', method, 'TOPSIS 优劣解距离法', '理想解'],
  ['M3', '只有六个历史点，序列近似指数增长，短期预测适合哪种方法？', method, '灰色预测 GM(1,1)', '历史点'],
  ['M4', '库存管理中怎么权衡订货成本和持有成本，决定订多少？', method, '存贮模型 EOQ', '持有成本'],
  ['M5', '没有标签，想按特征给客户分群，怎么选择聚类方法？', method, 'K-means 聚类', '无标签'],
  ['M6', '多阶段生产计划，每一步都依赖上一阶段的状态，应该用什么方法？', method, '动态规划（逐阶段决策）', '阶段'],
  ['M7', '专家对几项准则两两比较，如何给各个层次定权重？', method, '层次分析法 AHP', '一致性'],
  ['M8', '定价和补货决策相互耦合，能不能放在一个模型里优化？', method, '联合优化（多决策变量耦合）', '耦合'],
  ['C1', '残差是负数是什么意思？', card, '残差', '估高'],
  ['C2', '残差诊断为什么还要看高杠杆点？', card, '残差诊断与影响点', '高杠杆点'],
  ['C3', '方差和标准差的单位有什么区别？', card, '方差与标准差', '开平方'],
  ['C4', '相关系数接近零就一定没有关系吗？', card, '相关性分析', '非线性'],
  ['C5', 'p 值是零假设为真的概率吗？', card, '假设检验', '零假设为真'],
  ['C6', '同一批人训练前后测量，为什么用配对 t 检验？', card, '配对 t 检验', '差值'],
  ['C7', '交叉验证时为什么不能用测试集反复调参？', card, '训练、验证、测试与交叉验证', '调参'],
  ['C8', '遗传算法中的变异能保证得到全局最优吗？', card, '遗传算法', '全局最优'],
  // Paper passages checked against the mirrored Markdown. Numbers refer to original file lines.
  ['P1', '2013 B 碎纸片拼接论文用模拟退火求解 TSP 时，温度起什么作用？', '2013-B题-优秀论文-碎纸片拼接复原', '', '模拟退火', '温度'], // 315–335
  ['P2', '2017 C 论文用二氧化硫浓度和颜色读数拟合，怎样比较二次回归与线性回归的残差？', '2017-C题-优秀论文-一等奖1', '', '二次回归', '残差'], // 157–169
  ['P3', '2021 C 的 C066 论文如何把熵权法和 TOPSIS 用在供应商评价里？', '2021-C题-优秀论文-C066', '', '熵权法', 'TOPSIS'], // 368–384
  ['P4', '玻璃文物那篇论文用什么方法分类，亚类划分又怎么聚类？', '2022-C题-优秀论文-C229', '', '决策树', '聚类'], // 108–118
  ['P5', '太阳影子定位论文用遗传算法之前如何先确定经度？', '2015-A题-优秀论文-太阳影子定位', '', '遗传算法', '经度'], // 233–245
  ['P6', '2021 C 题 C283 的论文为什么用层次分析法修正熵权法？', '2021-C题-优秀论文-C283', '', '层次分析法', '熵权法'], // 307–315
]
export const queries = cases.map(([id, query, file, title, ...evidence]) => {
  const type = file === method ? 'method' : file === card ? 'card' : 'paper'
  return { id, query, type, file, section: title && (type === 'card' ? '卡片：' : '方法：') + title, evidence }
})
export const unrelated = ['图书馆借书证丢了到哪里补办？', '宿舍门禁卡如何挂失？', '🙂！！！']
export const normalize = value => value.toLowerCase().replace(/\s+/g, '')
export function matches(hit, item) {
  return hit.type === item.type && hit.file === item.file && (!item.section || hit.section === item.section)
    && item.evidence.every(word => normalize(hit.text).includes(normalize(word)))
}
