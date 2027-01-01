import React, { useState } from 'react'

/**
 * 旗舰深度卡「先遇局限、再引概念」因果引入微交互（继承 12-13《遗传算法》原稿教学因果逻辑）：
 * - 与配套建模实验室 100% 共享同一核心案例与确定性数值；
 * - 完全可选、可随时跳过、不打分、不使用任何幼稚化或说教措辞；
 * - 让学生先作出真实判断或手动组合，亲眼看到直觉/旧做法撞墙，再自然过渡到正式公式与深度实验室。
 */

function BayesianPrologue({ onEnterLab }) {
  const [picked, setPicked] = useState(null)
  const [secondTest, setSecondTest] = useState(false)

  const options = [
    { id: 'high', label: '接近 95%（和检测灵敏度差不多）' },
    { id: 'mid', label: '大约 50%（真病与误报各占一半）' },
    { id: 'low', label: '不到 20%（多数阳性其实来自健康人群误报）' },
  ]

  return (
    <div className="u-prologue-body">
      <p className="u-prologue-setup">
        <strong>先别看公式，做一个判断：</strong>某种罕见病在人群中的患病率仅 <code>1%</code>（每 1000 人约 10 人患病）。一项初筛检测的灵敏度为 <code>95%</code>、健康人误报率（假阳性率）为 <code>5%</code>。如果某人初筛呈<strong>阳性</strong>，你觉得他真正患病的概率更接近哪一档？
      </p>
      <div className="u-prologue-options" role="group" aria-label="贝叶斯初筛直觉判断">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={'u-prologue-opt' + (picked === opt.id ? ' is-picked' : '')}
            aria-pressed={picked === opt.id}
            onClick={() => setPicked(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {picked && (
        <div className="u-prologue-reveal" role="status" aria-live="polite">
          <div className="u-prologue-metrics">
            <span>真患病且阳性：<strong>9.5 人</strong>（10 × 95%）</span>
            <span>健康却误报阳性：<strong>49.5 人</strong>（990 × 5%）</span>
            <span>首检阳性后验：<strong>16.1%</strong>（9.5 / 59.0）</span>
          </div>
          <p>
            {picked === 'low'
              ? '你的判断与自然频数分解一致：基数悬殊（990 名健康人 vs 10 名患者）让 5% 的误报人数远超真阳性人数，单次阳性后验只有 16.1%。'
              : '直觉容易只盯住 95% 的检测灵敏度，而忽略了健康人基数高达 990 人：5% 的误报就会产生 49.5 例假阳性，把单次阳性后验拉低到 9.5 / 59.0 ≈ 16.1%。'}
          </p>
          <div className="u-prologue-follow">
            <button
              type="button"
              className="u-prologue-toggle"
              aria-pressed={secondTest}
              onClick={() => setSecondTest((v) => !v)}
            >
              {secondTest ? '回到单次阳性（16.1%）' : '若独立复检再呈阳性会怎样？'}
            </button>
            {onEnterLab && (
              <button type="button" className="u-prologue-lab-link" onClick={onEnterLab}>
                带这组 1000 人数据进实验室调参 →
              </button>
            )}
          </div>
          {secondTest && (
            <p className="u-prologue-step2">
              以 16.1% 作为新一轮先验、在条件独立前提下再检一次阳性，真患病概率会从 <strong>16.1% 跃升至 78.5%</strong>——这就是下方贝叶斯序贯更新的核心机制。
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function RidgePrologue({ onEnterLab }) {
  const [picked, setPicked] = useState(null)
  const [applyPenalty, setApplyPenalty] = useState(false)

  const options = [
    { id: 'close', label: '贴近真值 (2.2, 0.8)，只是略有小误差' },
    { id: 'shrink', label: '两个系数同时按比例偏小' },
    { id: 'explode', label: '一个系数暴涨，另一个甚至翻转成负号' },
  ]

  return (
    <div className="u-prologue-body">
      <p className="u-prologue-setup">
        <strong>先看普通回归在哪里撞墙：</strong>已知两个强共线特征（相关系数 <code>ρ = 0.95</code>，条件数 <code>κ = 39.0</code>），真实系数为 <code>β* = (2.2, 0.8)</code>，叠加观测噪声 <code>σ = 2.0×</code>。如果直接用无惩罚最小二乘（OLS，<code>λ = 0</code>）追求训练误差最小，估计出的系数 <code>(β̂₁, β̂₂)</code> 会怎样？
      </p>
      <div className="u-prologue-options" role="group" aria-label="共线性回归直觉判断">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={'u-prologue-opt' + (picked === opt.id ? ' is-picked' : '')}
            aria-pressed={picked === opt.id}
            onClick={() => setPicked(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {picked && (
        <div className="u-prologue-reveal" role="status" aria-live="polite">
          <div className="u-prologue-metrics">
            <span>真实系数 β*：<strong>(2.20, 0.80)</strong></span>
            <span>无惩罚 OLS（模拟设定）：<strong>(11.00, −8.00)</strong>（β₂ 异号翻转）</span>
            {applyPenalty && <span>加 L2 惩罚（λ=1.5）：<strong>(2.38, 0.14)</strong>（模拟验证 MSE 57.17 → 0.50）</span>}
          </div>
          <p>
            {picked === 'explode'
              ? '判断准确：因为两特征几乎同步变化，OLS 用“一个大幅正拉 + 一个大幅负抵”去迎合随机噪声，训练误差看起来很小，系数却彻底失真（数值对应本模拟设定）。'
              : '在本模拟设定下，实算结果为 (11.00, −8.00)——β₂ 不仅偏离真值 0.80，还翻转成了负号。原因在于强共线性使 Gram 矩阵条件数 κ = 39.0、接近奇异，微小扰动被剧烈放大。'}
          </p>
          <div className="u-prologue-follow">
            <button
              type="button"
              className="u-prologue-toggle"
              aria-pressed={applyPenalty}
              onClick={() => setApplyPenalty((v) => !v)}
            >
              {applyPenalty ? '对比回 λ = 0（无惩罚 OLS）' : '给系数大小加上 L2 惩罚试试'}
            </button>
            {onEnterLab && (
              <button type="button" className="u-prologue-lab-link" onClick={onEnterLab}>
                进入正则化路径实验室看 2D 约束域 →
              </button>
            )}
          </div>
          {onEnterLab && (
            <p className="u-prologue-lab-hint">
              <strong>口径提示：</strong>实验室默认打开与卡片正文一致的常规对照（<code>ρ = 0.85, λ = 1.5</code>）；进入后点「病态共线性爆炸反例」即可直接复现本组 <code>ρ = 0.95</code> 极端数据。
            </p>
          )}
          {applyPenalty && (
            <p className="u-prologue-step2">
              在目标函数里加上惩罚项 <code>λ‖β‖²</code> 后，极端一正一负抵消被立刻抑制：宁可接受极小偏差，换来方差大幅下降与系数稳定，这就是岭回归与 Lasso 存在的直接原因。
            </p>
          )}
        </div>
      )}
    </div>
  )
}

const DP_ITEMS = [
  { id: 'A', name: '项目 A', cost: 4, value: 7, ratio: '1.75' },
  { id: 'B', name: '项目 B', cost: 3, value: 5, ratio: '1.67' },
  { id: 'C', name: '项目 C', cost: 3, value: 5, ratio: '1.67' },
]

function DynamicProgrammingPrologue({ onEnterLab }) {
  const [selected, setSelected] = useState(['A'])

  const toggle = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const chosen = DP_ITEMS.filter((it) => selected.includes(it.id))
  const totalCost = chosen.reduce((s, it) => s + it.cost, 0)
  const totalValue = chosen.reduce((s, it) => s + it.value, 0)
  const overBudget = totalCost > 6
  const isGreedyTrap = selected.length === 1 && selected[0] === 'A'
  const isOptimal = !overBudget && totalValue === 10

  return (
    <div className="u-prologue-body">
      <p className="u-prologue-setup">
        <strong>亲手装一次再看公式：</strong>总预算上限 <code>W = 6</code>，每个项目只能选或不选。项目 A 性价比最高（<code>7/4 = 1.75</code>），默认已按“贪心法则”选中 A。试着切换勾选项目，看看最高合法收益是多少：
      </p>
      <div className="u-prologue-dp-grid" role="group" aria-label="预算 W=6 项目手动勾选">
        {DP_ITEMS.map((item) => {
          const on = selected.includes(item.id)
          return (
            <button
              key={item.id}
              type="button"
              className={'u-prologue-dp-item' + (on ? ' is-picked' : '')}
              aria-pressed={on}
              onClick={() => toggle(item.id)}
            >
              <strong>{item.name}</strong>
              <span>成本 {item.cost} · 收益 {item.value}</span>
              <small>性价比 {item.ratio} · {on ? '已选' : '未选'}</small>
            </button>
          )
        })}
      </div>
      <div
        className={'u-prologue-reveal' + (overBudget ? ' is-warn' : isOptimal ? ' is-ok' : '')}
        role="status"
        aria-live="polite"
      >
        <div className="u-prologue-metrics">
          <span>当前方案：<strong>{chosen.length ? chosen.map((x) => x.id).join(' + ') : '未选项目'}</strong></span>
          <span>已用预算：<strong>{totalCost} / 6</strong>{overBudget ? '（超预算不可行）' : ''}</span>
          <span>合法总收益：<strong>{overBudget ? '不可行' : totalValue}</strong></span>
        </div>
        <p>
          {overBudget
            ? `成本 ${totalCost} 超出上限 6，方案不可行——必须取出一项才能满足离散约束。`
            : isGreedyTrap
              ? '按性价比最高先选 A 后，剩余预算只剩 2，B 和 C 都装不下，收益被锁死在 7。试着取消 A、改选 B + C 看看。'
              : isOptimal
                ? '放弃性价比最高的 A，改选 B + C 刚好用满预算 6/6，总收益达到 10（比贪心多出 +3）。这说明局部最省/最划算会锁死后续空间——正是下面动态规划按“剩余容量”记录子问题最优解的原因。'
                : '可以继续调整组合，对照“贪心选 A（收益 7）”与“装满预算 B + C（收益 10）”的差距。'}
        </p>
        {onEnterLab && (
          <div className="u-prologue-follow">
            <button type="button" className="u-prologue-lab-link" onClick={onEnterLab}>
              进入动态规划状态转移表实验室 →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const PROLOGUE_BY_ID = {
  bayesian: {
    badge: '先遇局限 · 30 秒直觉切入',
    title: '不看公式，先检验你的直觉会不会落入基准率陷阱',
    Component: BayesianPrologue,
  },
  ridge: {
    badge: '先遇局限 · 30 秒直觉切入',
    title: '先看普通回归在强共线性下如何“爆炸”',
    Component: RidgePrologue,
  },
  'dynamic-programming': {
    badge: '先遇局限 · 亲手试错切入',
    title: '为什么选“性价比最高”的项目反而拿不到最高收益？',
    Component: DynamicProgrammingPrologue,
  },
}

export function hasCausalPrologue(cardId) {
  return Boolean(cardId && Object.prototype.hasOwnProperty.call(PROLOGUE_BY_ID, cardId))
}

export function CausalPrologue({ cardId, onEnterLab }) {
  const [skipped, setSkipped] = useState(false)
  const spec = PROLOGUE_BY_ID[cardId]
  if (!spec) return null
  const Body = spec.Component

  return (
    <section
      className={'u-rich-section u-prologue' + (skipped ? ' is-skipped' : '')}
      data-causal-prologue={cardId}
      aria-label="先遇局限直觉切入（可跳过）"
    >
      <div className="u-rich-section-head">
        <div className="u-rich-practice-meta">
          <span className="u-rich-pill">{spec.badge}</span>
          <h3>{spec.title}</h3>
        </div>
        <button
          type="button"
          className="u-rich-skip-btn"
          aria-expanded={!skipped}
          onClick={() => setSkipped((v) => !v)}
        >
          {skipped ? '展开直觉引入' : '跳过，直接看正文'}
        </button>
      </div>
      {skipped ? (
        <p className="u-rich-skip-note">已跳过本节交互引入，随时可展开或直接查阅下方公式与选型边界。</p>
      ) : (
        <Body onEnterLab={onEnterLab} />
      )}
    </section>
  )
}
