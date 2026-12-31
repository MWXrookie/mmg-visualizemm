# 中位数与残差迁回各自知识卡（保留原 ID / 旧链接 / 收藏 / 工作台引用）技术方案与回归清单

> **编制日期**：2026-12-31（对应 2026-12-27《MMG 知识卡片板块全局设计总纲》与 2026-12-28 迁移决议）
> **适用基线**：`/workspace/mmg-uni-v3-box`（`39aa774`）
> **状态**：完整技术方案与回归清单（本文档不直接改动基线主代码，供文轩与 Robin 统一集成排期）

---

## 1. 迁回背景与总纲依据

依据《MMG 知识卡片板块全局设计总纲》第 2 节「建模实验室 3 选 2 准入标准」：
1. 存在“过程演化”或“决策连锁反应”；
2. 存在“核心权衡 / 反直觉陷阱 / 策略对照”；
3. 属于一个完整的“建模方法 / 算法家族”。

**判定结论**：
- **中位数（`median`）** 与 **残差基础（`residual-basics`）** 均为单统计量 / 单一偏差概念，不满足「3 选 2」准入标准（无多步过程演化、不属于独立算法家族）。
- 按总纲分流规则：两者**不应再作为独立条目出现在「建模实验室」目录中**，而应**迁回各自知识卡片内**，保留 10 秒看清关系的极简微交互；同时**必须完整保留原 ID、旧链接、用户本地收藏、工作台 `methodCardId` 引用与小墨教学工具链兼容性**，做到用户侧零断链、零数据丢失。

---

## 2. 基线全仓引用点完整盘点（基于 `39aa774` 实查）

### 2.1 `median`（中位数）全部引用点

| 模块 / 文件 | 位置 | 当前角色与行为 | 迁回影响分析 |
|---|---|---|---|
| `web/src/university/catalog.js` | L159–L165 `explorations.median` | 声明为离线手册索引 `1`（`['直观对照', ...]`），并自动进入 `CARD_STARTER_IDS`（L186） | **核心分流点**：进入 `CARD_STARTER_IDS` 导致其出现在「实验」Tab 目录 |
| `web/src/university/catalog.js` | L175 `experimentLearning.median` | 标记 `['brief']`（轻量概念） | 可保留为卡片内嵌微交互级别标记，或改为独立字段 `inlineInteractive: true` |
| `web/src/university/catalog.js` | L189 `additions` / L195 `exercises.median` / L204 `rows.push` | 挂入第 1 章（描述统计）作为知识卡片，含 `id: 'median'`、定义与练习 | **必须原样保留**，保证 `CARD_BY_ID.get('median')` 持续有效 |
| `web/src/pages/Cards.jsx` | L585 `visible` 列表过滤 | `experimentsOnly` 时直接遍历 `CARD_STARTER_IDS` 渲染「实验」目录 | 需改为读取独立的 `LAB_CATALOG_IDS`（不含 `median` 与 `residual-basics`） |
| `web/src/pages/Cards.jsx` | L64–L65 收藏 / L819 工作台引用 / L841 `CARD_BY_ID.get(cardId)` | 收藏与工作台均以 `cardId = 'median'` 持久化 | 只要 `median` 仍在 `cards` 与 `CARD_BY_ID` 中，收藏与工作台引用天然无损 |
| `tests/university-methods.test.js` | L46、L71 | 断言 `findConcepts('中位数')` 返回 `['median']` 且 `median` 在卡片目录中 | 保持通过，并新增断言「`median` 不再出现在实验室目录」 |
| `tests/mo-local-tutor.test.js` | L8 | 遍历包含 `'median'` 的本地教学响应 | 保持通过 |

### 2.2 `residual-basics`（残差基础）与 `residual`（残差诊断与影响点）全部引用点

| 模块 / 文件 | 位置 | 当前角色与行为 | 迁回影响分析 |
|---|---|---|---|
| `web/src/university/catalog.js` | L11、L46 `related` | `variance`、`linear-regression` 的关联卡片列表引用 `'residual-basics'` | 若保留 `residual-basics` 卡片 ID 则零改动；若合并到 `residual` 则需别名映射 |
| `web/src/university/catalog.js` | L133–L147 `experiments['residual-basics']` | 定义 `kind: '轻量概念'`、`unit: '08'`、公式、滑块实验说明 | 自动进入 `CARD_STARTER_IDS`（L186），需从实验室目录剔除 |
| `web/src/university/catalog.js` | L184 `experimentLearning['residual-basics']` | 标记 `['brief', '直观解释']` | 降格为卡片内嵌微交互，不进入实验室目录 |
| `web/src/university/catalog.js` | L199–L203 `rows.splice` | 在第 5 章 `linear-regression` 之前插入独立卡片 `residual-basics` | **关键决策点**（见第 4 节待确认项） |
| `web/src/university/guide.js` | L315 `["residual", "A", "残差诊断与影响点", ...]` | 既有正式知识卡片 `residual` | 目标承载卡之一（可与 `residual-basics` 互链或内嵌） |
| `web/src/university/Lab.jsx` | L221–L275 `Residual`、L806 `'residual-basics': Residual` | 轻量残差滑块微交互 React 组件（含 `MoLabLesson` 与 `onUseConclusion`） | **核心复用资产**：直接作为知识卡片内嵌微交互组件渲染，不删逻辑 |
| `web/src/pages/Cards.jsx` | L77 缩略图标 SVG / L233–L241 `Experiment` | 渲染卡片顶图及内嵌 `Experiment` 区域 | 当卡片阅读器打开该卡时，直接在「直觉微交互」区渲染 `Residual` |
| `web/src/lib/moExperiment.js` | L27、L38 | 小墨自然语言调参解析（`actual` 实际成绩参数） | **强耦合点**：需保持 `cardId = 'residual-basics'` 或在解析器支持别名映射 |
| `web/src/lib/moLabTools.js` | L5、L76 | 小墨调参工具定义与执行（`'residual-basics'`） | 同上，保证小墨对话“把实际成绩调到 64 分”继续可用 |
| `web/src/university/mo-lab-lesson.js` | L4 | 小墨交互教案 `'residual-basics'` | 同上 |
| `web/src/lib/moLocalTutor.js` | L5、L49 | 小墨本地速查回答（`residual-basics` vs `residual` 区分） | 保持「查残差」与「残差诊断」均能精准命中 |
| `tests/university-methods.test.js` | L57–L60 | 断言 `residual-basics` 与 `residual` 同章且 `related` 包含 `residual` | 需按最终 ID 策略同步更新断言 |
| `tests/mo-conversation.test.js` | L13 | 断言 `localResult('查一下残差', null, true).ids.includes('residual-basics')` | 需保持通过或显式映射 |
| `tests/mo-lab-lesson.test.js` | L24 | 读取 `lessons['residual-basics']` | 保持通过 |
| `tests/mo-lab-tools.test.js` | L9 | 测试 `residual-basics` 调参工具 | 保持通过 |
| `tests/mo-local-tutor.test.js` | L8、L14 | 区分 `residual-basics` 与 `residual` 检索 | 保持通过 |
| `tests/browser/knowledge-cards.smoke.js` | L235 `await snap(page, 'residual')` | 浏览器截图冒烟测试 | 回归时需确认新渲染布局无错位 |
| `docs/01-产品/技术框架与架构.md` | L46 | 记录 `residual-basics` 为轻量残差实验 | 集成后同步更新文档口径 |

### 2.3 收藏、旧链接与工作台引用持久化机制（已核对源码）

1. **收藏（Favorites）**：`web/src/store.js` 提供 `loadFavorites()` / `saveFavorites()`；`web/src/pages/Cards.jsx` L45–L70 读写字符串数组 `string[]`（存储原始 `card.id`，如 `'median'`、`'residual-basics'`）。当某旧 ID 不在 `CARD_BY_ID` 时，`Cards.jsx` L781 会降级进「已归档收藏（`archivedTitles`）」。
2. **工作台引用（Workbench / Modeling）**：
   - `web/src/pages/Workbench.jsx` L656、L703 将 `methodCardId: card.id` 存入拆解节点；
   - `web/src/pages/Modeling.jsx` L131 透传 `methodCardId`；
   - `web/src/pages/Cards.jsx` L819–L854 通过 `CARD_BY_ID.get(cardId)` 打开对应知识卡，`deposited` 使用 `'card:' + cardId` 判定已引用状态。
3. **结论引用（`onUseConclusion`）**：`Cards.jsx` L443 注入 `onUseConclusion`，无论微交互在独立实验室还是在知识卡片内部渲染，调用接口完全一致。

---

## 3. 分层迁回技术方案（零断链、零丢失）

### 3.1 实验室目录与知识卡片内嵌微交互解耦（核心架构改造）

当前 `catalog.js` 将「拥有任何微交互的卡片」全部塞进 `CARD_STARTER_IDS`，导致 `Cards.jsx` 的「实验」Tab 把轻量概念（`depth === 'brief'`）与深度建模实验室混在一起。

**推荐改造**：
1. 在 `web/src/university/catalog.js` 中新增显式分类常量：
   - `INLINE_INTERACTIVE_IDS = new Set(['median', 'residual-basics'])`（卡片内嵌极简微交互，不进实验室目录）；
   - `LAB_CATALOG_IDS`：从 `CARD_STARTER_IDS` 中排除 `INLINE_INTERACTIVE_IDS`（仅保留满足总纲「3 选 2」准入标准的深度建模实验室，并可按批次并入 `EXTRA_UNIVERSITY_LABS` 与 `BATCH2_UNIVERSITY_LABS`）；
   - 为向后兼容，保留 `CARD_STARTER_IDS` 导出（明确语义：`LAB_CATALOG_IDS` 管实验室目录，`INLINE_INTERACTIVE_IDS` 管卡片内嵌微交互）。
2. 在 `web/src/pages/Cards.jsx` 的 `KnowledgeLibrary`（L585）：
   - `experimentsOnly` 时改用 `LAB_CATALOG_IDS` 过滤列表；
   - 深度筛选下拉框 `EXPERIMENT_DEPTHS` 在实验室视图下不再列出仅有轻量概念的 `brief` 项（或自动隐藏空分类）。
3. 在 `ReaderArticle`（卡片阅读器正文）中：
   - 当 `INLINE_INTERACTIVE_IDS.has(card.id)` 时，直接在卡片正文「直觉微交互（10 秒看懂）」槽位内嵌渲染对应轻量组件（`residual-basics` 复用 `Lab.jsx` 的 `Residual` 组件；`median` 复用或轻量化改写原离线手册索引 1 的滑块控件），**不显示「进入独立建模实验室」按钮**；
   - 完整保留 `onUseConclusion` 回调，确保在卡片内玩完微交互后仍可一键把结论引用回工作台。

### 3.2 原 ID、旧链接、收藏与工作台引用的 100% 兼容策略

1. **ID 解析层（统一封装 `resolveCardId(rawId)`）**：
   - 在 `web/src/university/catalog.js` 导出 `CARD_ID_ALIASES = Object.freeze({})` 与 `resolveCardId(id)`；
   - 若采用**选项 A（保留双 ID、仅移出实验室目录）**：`'median'` 与 `'residual-basics'` 均继续留在 `CARD_BY_ID` 中，收藏列表、`methodCardId`、`moLabTools`、`moExperiment`、`moLocalTutor` **零迁移成本、100% 原地生效**；
   - 若采用**选项 B（将 `residual-basics` 合并入 `residual` 卡片内作为子节/内嵌微交互）**：
     - 在 `CARD_ID_ALIASES` 中注册 `'residual-basics': 'residual'`（并带可选锚点 `#inline-residual-basics`）；
     - `Cards.jsx` 的 `Reader`、`KnowledgeCard`、收藏星标判定（`starSet`）、工作台 `deposited` 判定均通过 `resolveCardId` 归一化；
     - `loadFavorites()` 读取时只读兼容去重映射，避免旧收藏掉进「已归档收藏」；
     - `moLabTools.js` / `moExperiment.js` / `mo-lab-lesson.js` 通过别名表继续响应 `'residual-basics'` 与 `'residual'`。

### 3.3 URL / 旧链接跳转兼容

- 若前端入口存在带 `cardId=median` / `cardId=residual-basics` 或 `scope=experiment&cardId=...` 的旧深链：
  - 当检测到目标 ID 属于 `INLINE_INTERACTIVE_IDS` 且来源为实验室入口时，自动平滑重定向到「知识卡片阅读器」视图并滚动定位到卡片内嵌微交互区（`#inline-lab`），顶部给出一行克制提示（「该概念已迁回知识卡片，下方微交互可直接使用」），绝不返回 404 或「卡片未找到」。

---

## 4. 遇模糊必上报：需文轩 / Robin 拍板的 2 个设计决策点

严守总纲第 0 条，以下 2 点存在多种合理解读，本文档不擅自拍板，列出选项与权衡供确认：

### 决策点 1：`residual-basics` 与 `residual` 的卡片形态关系
- **选项 A（低风险推荐）：保留 `residual-basics` 独立知识卡 ID，仅从「实验室目录」迁出，在卡片内嵌 `Residual` 微交互，并与 `residual`（残差诊断与影响点）保持双向互链。**
  - 优点：`CARD_BY_ID`、收藏、工作台 `methodCardId`、小墨 4 个工具/教案文件与 5 个既有单测几乎零破坏；语义清晰（初学者先看「残差」，进阶看「残差诊断与影响点」）。
  - 缺点：方法库中仍存在两张名称相近的残差卡片。
- **选项 B（彻底合并）：将 `residual-basics` 的微交互迁入 `residual` 卡片顶部作为「概念速览微交互」，通过 `CARD_ID_ALIASES['residual-basics'] = 'residual'` 兼容全部旧 ID/收藏/工作台/小墨引用。**
  - 优点：方法库去重彻底，符合「一知识点一卡」的精简理想。
  - 缺点：需同步改造 `moLocalTutor`、`moLabTools`、`Cards.jsx` 收藏去重及 5 个既有单元测试。

### 决策点 2：`median` 内嵌微交互的实现载体
- **选项 A（推荐）：将离线手册索引 1 的中位数滑块改写为原生 React 轻量组件（约 120 行，复用 `u-lab` 样式与 `onUseConclusion`），直接内嵌在 `median` 知识卡片中。**
  - 优点：彻底摆脱 iframe 高度/主题割裂问题，深浅双主题与工作台引用原生一致。
  - 缺点：需补写对应单测与快照验证。
- **选项 B：短期内继续在 `median` 卡片内复用现有 `ExplorationFrame` 嵌入，仅从实验室目录隐藏。**
  - 优点：改动极小（< 20 行）。
  - 缺点：保留 iframe 视觉与主题割裂。

---

## 5. 风险矩阵与完整回归验收清单

### 5.1 核心风险与缓解

| 风险项 | 触发路径 | 缓解措施 |
|---|---|---|
| 旧收藏掉入「已归档收藏」 | 若删除 `residual-basics` 而未做 `resolveCardId` 映射 | 强制先上 `resolveCardId`，并写单测覆盖 `loadFavorites()` 含旧 ID |
| 工作台已有拆解节点点击报「卡片未找到」 | 旧工作台 JSON 存有 `methodCardId: 'median' / 'residual-basics'` | 单元测试构造含旧 `methodCardId` 的工作台数据，验证 `Reader` 正常打开 |
| 小墨语音/文字调参失效 | `moExperiment` / `moLabTools` 硬编码 `'residual-basics'` | 保持工具注册 key 兼容，回归全量 `tests/mo-*.test.js` |
| 实验室 Tab 仍泄漏轻量概念 | `Cards.jsx` 误用 `CARD_STARTER_IDS` | 在 `tests/university-methods.test.js` 新增显式黑名单断言 |

### 5.2 回归验收清单（集成时逐项打勾）

- [ ] **目录分流验收**：打开「实验」Tab，确认不再出现 `中位数 (median)` 与 `残差 (residual-basics)`；深度实验室总数准确。
- [ ] **知识卡内嵌验收**：在「全部方法」中打开 `median` 与 `residual-basics`（或合并后的 `residual`），确认 10 秒微交互可直接在卡片内操作、支持深浅双主题、点击「引用结论」可写入工作台。
- [ ] **旧收藏兼容验收**：在 `localStorage` 预置 `['median', 'residual-basics', 'linear-regression']`，打开「我的收藏」确认三者均正常显示且无条目误入「已归档收藏」。
- [ ] **工作台旧引用验收**：加载含 `methodCardId: 'median'` 与 `methodCardId: 'residual-basics'` 的工作台记录，点击引用标签确认直达知识卡片且无报错。
- [ ] **旧深链跳转验收**：以实验室入口参数访问 `median` / `residual-basics`，确认平滑跳转至知识卡片对应微交互区。
- [ ] **自动化测试全绿**：
  - `npm run test`（重点核对 `tests/university-methods.test.js`、`tests/mo-conversation.test.js`、`tests/mo-lab-lesson.test.js`、`tests/mo-lab-tools.test.js`、`tests/mo-local-tutor.test.js`）
  - `npm run check:syntax` 与 `npm run build`
  - Playwright 冒烟回归：`tests/browser/knowledge-cards.smoke.js`（含 L235 `residual` 快照）
