# 中学板块 SVG 图表组件（给组员）

给中学知识卡和课堂案例用的轻量 SVG 图表。零第三方依赖，颜色全部取自主题变量（`--fg`、`--muted`、`--border`、`--accent`、`--surface`），深浅色主题自动跟随。按桌面端设计。

| 文件 | 作用 |
| --- | --- |
| `scale.js` | 纯数学工具：线性比例尺、好看的刻度、范围处理、折线 points / path、线段与直线交点、安全数字格式。不依赖 React，可在 Node 里直接测试 |
| `SecondaryCharts.jsx` | React 组件：`ChartFrame`、`ThresholdMarker`、`LineSeriesChart`、`CompareBarChart`、`ChartLegend` |

这些组件目前**没有接入任何页面**，不会改变现有卡片或工作台的外观；需要时由组员在互动示例或案例图表里引入。

## 组件一览

| 组件 | 用途 | 主要属性 |
| --- | --- | --- |
| `ChartFrame` | 外框：viewBox、坐标轴、带单位的轴标题、好看的刻度、淡网格 | `width` `height` `xDomain` `yDomain` `xLabel` `xUnit` `yLabel` `yUnit` `tickCount` `grid` `ariaLabel` `title` |
| `ThresholdMarker` | 水平或竖直虚线参考线，带明确文字标签（放在 `ChartFrame` 内） | `axis`（`'y'` 水平 / `'x'` 竖直）`value` `label` `color` |
| `LineSeriesChart` | 1–3 条折线，自带外框和图例，可标出前两条线的交点 | `series` `xLabel` `xUnit` `yLabel` `yUnit` `xDomain` `yDomain` `highlightIntersection` `intersectionLabel` `thresholds` `legend` `showPoints` `ariaLabel` |
| `CompareBarChart` | 分类柱状图，柱顶标数值，可加水平阈值线和图例；支持分组 | `data` `seriesLabels` `xLabel` `yLabel` `yUnit` `threshold` `legend` `ariaLabel` |
| `ChartLegend` | 统一图例条 | `items`：`{ label, stroke, marker, color, kind }`，`kind` 可为 `'bar'` 或 `'threshold'` |

系列默认样式：第 1 条实线 + 圆点，第 2 条虚线 + 方块，第 3 条点线 + 三角。可以用 `stroke: 'solid' | 'dashed' | 'dotted'` 和 `marker: 'circle' | 'square' | 'triangle' | 'none'` 覆盖。不同系列同时靠线型和形状区分，不只靠颜色。

## 示例

### 两条报价线与交点

```jsx
import { LineSeriesChart } from '../../secondary/charts/SecondaryCharts.jsx'

<LineSeriesChart
  title="同一个采购量下的总价"
  xLabel="采购量" xUnit="斤" yLabel="总价" yUnit="元"
  series={[
    { id: 'a', label: '甲的总价', points: [{ x: 10, y: 40 }, { x: 30, y: 120 }, { x: 50, y: 200 }] },
    { id: 'b', label: '乙的总价', points: [{ x: 10, y: 60 }, { x: 30, y: 120 }, { x: 50, y: 180 }] },
  ]}
  highlightIntersection
/>
```

自动生成的图例为「实线：甲的总价（圆点标记）」「虚线：乙的总价（方块标记）」，交点标注为「交点（30，120）」。

### 阈值线

```jsx
<LineSeriesChart
  xLabel="时刻" xUnit="时" yLabel="潮高" yUnit="米"
  series={[{ id: 'obs', label: '观测潮高', points: tidePoints }]}
  thresholds={[{ axis: 'y', value: 2, label: '题设界线 2 米' }]}
/>
```

### 柱状对照

```jsx
import { CompareBarChart } from '../../secondary/charts/SecondaryCharts.jsx'

// 单组
<CompareBarChart data={[{ label: '甲', value: 80 }, { label: '乙', value: 90 }]} yLabel="总价" yUnit="元" />

// 分组 + 阈值线
<CompareBarChart
  data={[{ label: '时刻一', values: [2.4, 2.2] }, { label: '时刻二', values: [2.1, 1.9] }]}
  seriesLabels={['预测', '观测']}
  yLabel="水位" yUnit="米"
  threshold={{ value: 2, label: '题设界线 2 米' }}
/>
```

### 自定义图形：外框 + 参考线

```jsx
import { ChartFrame, ThresholdMarker, useChart } from '../../secondary/charts/SecondaryCharts.jsx'

function CurrentPoint({ x: value, y: height }) {
  const chart = useChart() // 在 ChartFrame 内部取得 x(value)、y(value) 两个比例尺
  return <circle cx={chart.x(value)} cy={chart.y(height)} r="5" fill="var(--accent)" />
}

<ChartFrame xDomain={[0, 24]} yDomain={[1, 3.5]} xLabel="时刻" xUnit="时" yLabel="潮高" yUnit="米" ariaLabel="一天的潮高">
  <ThresholdMarker axis="x" value={19} label="活动开始 19 时" />
  <CurrentPoint x={4} y={3} />
</ChartFrame>
```

### 只用数学工具

```js
import { lineIntersection, niceTicks, formatNumber } from './scale.js'

lineIntersection({ slope: 4, intercept: 0 }, { slope: 3, intercept: 30 })
// { kind: 'point', x: 30, y: 120, withinSegments: true }
niceTicks(0.3, 9.2, 5) // { ticks: [...], domain: [...], step }
formatNumber(NaN)     // '—'
```

## 约定

- 每个图表都有 `role="img"` 和 `<title>`；请通过 `ariaLabel` 或 `title` 写清图在表达什么。
- 图中出现虚线、不同线型或标记时要有图例；`LineSeriesChart` 和 `CompareBarChart` 默认自动生成，自定义图形请配 `ChartLegend`。
- 反馈文字只描述图上看到的事实，不替学生下结论（见《MMG 知识卡片板块全局设计总纲》）。
- 数据使用合成或已核验的教学数据，并写明口径。
- 遇到总纲未覆盖或有歧义的设计问题，不要自行拍板，交给当前的人类协作者确认。

## 检查

```bash
node --test tests/secondary-charts.test.js
npm run check
```
