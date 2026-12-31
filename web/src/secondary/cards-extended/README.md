# 中学区核心建模知识卡扩展模块（cards-extended）

本目录为基于中学区 Wave 5 基线（`6567bf6`）的零冲突独立扩展模块，新增 **12 张**初高中核心建模知识卡（初中 6 张、高中 6 张），与 `../catalog.js` 现有 12 张卡零重复且完全兼容。

## 新增卡片清单

### 初中（6 张）
1. `central-tendency-outliers` — 平均数、中位数与众数的选型（统计描述 · 对照反例）
2. `range-and-spread` — 极差与数据波动（衡量离散 · 轻概念）
3. `unit-dimensional-check` — 比例、换算率与量纲一致性校验（建模检验 · 建模工具）
4. `ordered-enumeration` — 有序分类与不重不漏枚举（方案计数 · 建模工具）
5. `frequency-probability-estimate` — 频率稳定性与概率估计（随机现象 · 对照反例）
6. `quadratic-domain-extremum` — 二次函数最值与现实定义域约束（函数建模 · 建模工具）

### 高中（6 张）
7. `linear-trend-and-residual` — 散点趋势、经验直线与残差检查（数据拟合 · 建模工具）
8. `extrapolation-boundary` — 内插与外推的适用边界（预测判断 · 对照反例）
9. `conditional-probability-base-rate` — 条件概率与基率效应（随机决策 · 对照反例）
10. `expected-value-vs-risk` — 数学期望与单次风险权衡（决策建模 · 建模工具）
11. `correlation-not-causation` — 相关性与因果关系的区分（归因判断 · 对照反例）
12. `discrete-vs-continuous-rounding` — 连续近似与离散取整检验（模型落地 · 建模工具）

## 集成方式（供 Robin 统一集成）

- 所有卡片的 `demo` 均使用已登记的 `'comparison'`，`options` / `results` 与 `SecondaryCards.jsx` 的 `CardExample` 兼容。
- 集成时可调用 `mergeExtendedSecondaryCatalog(SECONDARY_CARDS, lessons)`，并同步更新 `mapData.js`、`Lesson.jsx` 简笔画及 `tests/secondary-catalog.test.js` / `tests/secondary-quickopen.test.js` 中的卡片总数断言。
