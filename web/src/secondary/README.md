# 中学知识卡模块说明（给组员）

中学板块目前有 12 张互动知识卡（初中 6 张、高中 6 张）和 4 个课堂案例（初中「班级秋游水果采购」「阶梯水费与家庭节水方案」，高中「港口潮汐与赶海活动」「校园科普推文阅读量增长预测」）。

- 知识卡目录：`#/secondary`；单张卡：`#/secondary/<卡片 id>`
- 课堂案例列表：`#/secondary/cases`；单个案例：`#/secondary/cases/<案例 id>?step=<1–5>`
- 教师备课与教案台：`#/secondary/teacher`；指定案例的教案：`#/secondary/teacher/<案例 id>`
- 小数据探索与模型对照工坊：`#/secondary/explorer`
- 知识卡目录顶部有「课堂案例工作台」「教师备课与教案台」「小数据探索工坊」三个入口卡，以及板块导航条。
- 任务链接：`#/secondary/cases/<案例 id>?v=<版本>&step=<1–5>`，打开后照常恢复学生本机已有的草稿；版本不同时给出提示，不清空草稿。
- 案例右侧「关联知识卡」可直接展开阅读；仍可打开完整知识卡。高中潮汐案例在第 2 步直接展示原始观测，第 3 步可按需展开。

从案例打开的知识卡：`#/secondary/<卡片 id>?from=case:<案例 id>&step=<n>`，阅读页会显示「返回课堂案例」

v2 把原来写在一个页面文件里的数据、互动示例和本机状态拆开；v3 在这个基础上加入课堂案例工作台。

## 目录结构

| 文件 | 作用 | 什么时候改 |
| --- | --- | --- |
| `web/src/secondary/catalog.js` | 卡片数据：id、demo、学段、标题、正文、互动配置；以及引导问题、换情境练习（`lessons`）；学段显示文字 `LEVEL_LABELS` | 新增或修改卡片内容 |
| `web/src/secondary/demos.js` | 互动示例登记表 `DEMO_KEYS`（纯数据，单元测试会读）；周期卡样本数据和不剧透的反馈函数 | 新增一种互动示例时登记键 |
| `web/src/secondary/demos.jsx` | 互动示例组件与组件表 `DEMO_COMPONENTS`；通用外壳 `CardExample`（选项按钮、滑块、恢复初始状态） | 编写或修改互动示例 |
| `web/src/secondary/routes.js` | 解析中学板块地址（目录、卡片、案例列表、案例环节、从案例跳来的卡片） | 新增一种中学地址时 |
| `web/src/secondary/SecondarySection.jsx` | 中学板块入口，按地址在知识卡与课堂案例之间切换 | 一般不用改 |
| `web/src/secondary/workbench/cases.js` | 课堂案例数据 `SECONDARY_CASES` 与五个环节 `CASE_STEPS`：情境、条件、变量、关联知识卡、参数滑块、计算函数、检验情境 | 新增或修改课堂案例 |
| `web/src/secondary/workbench/CaseWorkbench.jsx` | 案例列表与案例页：五个环节、参数滑块、「设当前为对照」、关联知识卡、草稿清空、报告复制与下载 | 改案例页的通用交互 |
| `web/src/secondary/workbench/ModelPreparation.jsx` | 第 3 步查看学生前面填写的分析，并录入与第 4 步共用的初始参数 | 修改建模前的信息展示或参数录入 |
| `web/src/secondary/workbench/CaseObservations.jsx` | 在第 2、3 步展示潮汐案例的原始观测散点图与数据表，不显示模型预测 | 修改建模前展示的潮汐观测数据 |
| `web/src/secondary/workbench/charts.jsx` | 案例的 SVG 图与客观读数表（`purchase`、`tide` 两种图） | 新增一种案例图时 |
| `web/src/secondary/workbench/draft.js` | 案例草稿的 localStorage 读写（键 `mmg_secondary_case_draft_v1:<案例 id>`）与课堂小报告 Markdown 生成 | 改草稿字段或报告格式 |
| `web/src/secondary/workbench/revisions.js`、`RevisionHistory.jsx` | 可选修订记录、与当前内容对照，以及修改前面内容后的复核提示 | 新增草稿字段时检查是否需要纳入修订记录 |
| `web/src/secondary/workbench/stepHints.js` | 各案例五个环节的静态提示，学生可按需展开 | 新增课堂案例或修改分步提示 |
| `web/src/secondary/workbench/workbench.css` | 案例工作台与案例入口的样式 | 改样式 |
| `web/src/secondary/storage.js` | 收藏与「上次看到」的 localStorage 读写，存储不可用时安全退化 | 一般不用改 |
| `web/src/pages/SecondaryCards.jsx` | 目录 + 阅读页外壳：学段切换、地址与后退、上一张 / 下一张、收藏、「上次看到」标示 | 改目录或阅读页的通用交互 |
| `web/src/components/lesson.css` | 中学卡片样式（与大学阅读器共用一部分） | 改样式 |
| `web/src/lib/cardLessons.js` | 兼容旧引用，只从 `catalog.js` 转出 `lessons` | 不要在这里加数据 |
| `web/src/components/Lesson.jsx` | 目录封面示意图 `Sketch` 与「换个情境想一想」`Reflection` | 新卡片可加封面示意图 |

## 新增一张知识卡

1. 在 `catalog.js` 的 `SECONDARY_CARDS` 中加一项，字段：
   - `id`：小写字母、数字和连字符，发布后不要再改（它就是地址 `#/secondary/<id>`）；
   - `demo`：互动示例键，必须在 `demos.js` 的 `DEMO_KEYS` 中；
   - `level`：`junior`（初中）或 `senior`（高中）；
   - `title`、`topic`、`definition`、`applications`、`boundary`、`example`、`activity`、`context`：都要非空；
   - 互动配置：`options` + `results`（切换对照），或 `control: { label, unit, min, max, initial }`（滑块）。
2. 在同一文件的 `lessons` 中按同一个 id 加上 `prompt`（目录引导问题）、`question`（换情境练习）、`answer`（推理过程）。
3. 如需专属封面，在 `Lesson.jsx` 的 `sketches` 中按 id 加示意图；不加时按学段使用默认图。
4. 运行下面的检查。

## 新增并登记一个互动示例

1. 在 `demos.js` 的 `DEMO_KEYS` 中加入新键，例如 `'my-demo'`。
2. 在 `demos.jsx` 写组件，并在 `DEMO_COMPONENTS` 中用同一个键挂上。组件接收 `{ card, option, value, view, setView }`：
   - `option`：当前选中的选项下标；`value`：滑块当前值；
   - `view` / `setView`：示例自己的附加状态；「恢复初始状态」会把 `view` 清回 `{}`，所以初始状态请用 `view.xxx ?? 默认值` 表示。
3. 在 `catalog.js` 中把卡片的 `demo` 设为这个键。
4. 不需要改 `SecondaryCards.jsx`。登记表、组件表和卡片引用不一致时，`tests/secondary-catalog.test.js` 会失败。

## 新增一个课堂案例

1. 在 `workbench/cases.js` 的 `SECONDARY_CASES` 中加一项，字段：
   - `id`：小写字母、数字和连字符，发布后不要再改（它就是地址 `#/secondary/cases/<id>`）；
   - `level`：`junior`（初中）或 `senior`（高中）；
   - `title`、`summary`、`scenario`、`deliverable`、`source`：都要非空，`source` 写明「教学模拟」；
   - `facts`：案例给出的条件，`{ id, label, value }`，学生在第 2 步勾选；
   - `variables`：可能用到的量，`{ id, label, unit, role }`，单位要写清；
   - `relatedCards`：关联知识卡 id，必须存在于 `catalog.js`；这些卡片上会自动出现「在课堂案例里用一用」；
   - `controls`：第 4 步的参数滑块，`{ id, label, unit, min, max, step, initial }`，界面会显示范围；
   - `compute(params)`：只返回客观读数（数值、是否超出限制），不要返回「最佳方案」或评价；
   - `checks`：第 5 步的检验情境，`{ id, title, note }`，用问题引导学生自己检验；
   - `chart`：图的种类，目前有 `purchase` 和 `tide`。
2. 如果需要新的图：在 `workbench/charts.jsx` 写图组件和读数表组件，在 `CaseWorkbench.jsx` 按 `chart` 选用，并在 `draft.js` 的 `readingLines` 中补上这种图的报告读数。沿用已有图时不用改。
3. 草稿字段在 `draft.js` 的 `emptyDraft` 中定义；新增字段时同时在 `normalizeDraft` 里做校验。
   - 第 3–5 步可保存修订记录，每个案例最多 10 条。记录只存在本机，包含在导出的课堂小报告中；达到上限时不会自动删除旧记录。学生写出检验依据或结论后再修改前面的内容，页面会提示复核，但不阻止继续操作。
   - 新案例还需在 `workbench/stepHints.js` 的 `CASE_STEP_HINTS` 中按案例 id 和五个环节 id 添加静态提示。提示只引导学生检查条件、单位、数据和依据，不替学生下结论。
   - 第 4 步可记录手算与读图说明，第 5 步可展开当前结果；案例列表显示本机草稿上次所在的环节。
   - 多个标签页打开同一案例时，没有未保存内容的页面会同步其他页面的修改。两个页面同时修改产生冲突时，本页暂停保存，学生可下载当前报告并选择保留哪一份。
   - 第 2 步和第 5 步共用「我的模型假设」，学生可在建模前记录简化假设，第 3 步会显示前面填写的分析。
4. 不需要改 `SecondarySection.jsx` 或 `routes.js`。
5. 运行 `node --test tests/secondary-workbench.test.js`，它会检查案例 id、学段、关联知识卡、措辞、草稿存储和报告生成。

案例环节沿用《中学建模工作台首版设计》的五个环节：实际问题、抽象成数学问题、建立模型、模型求解、回到实际。

## 设计底线（摘自《MMG 知识卡片板块全局设计总纲》）

- 总纲是最高设计权威，同时管辖大学与中学；与下位文档冲突时以总纲为准。
- 遇到总纲未覆盖、表述模糊或有多种理解的地方，不要自行拍板，把问题、备选方案和利弊交给当前的人类协作者确认。
- 不套固定字数、固定段落或统一故事模板；内容按卡片自身的教学需要组织。
- 语调专业克制，不用「猜一猜」「猜测」「你真聪明」这类幼稚化或空洞夸奖的说法。
- 不替学生做建模判断：反馈描述图上看到的事实，结论留给学生。
- 参数要写清单位和范围；图中的线型、虚线等标记要有图例说明。
- 卡片正文不写死某一道具体竞赛题。
- 课堂案例工作台按《中学建模工作台首版设计》实现；教案专用卡等尚未定稿的范围，改动前先确认。
- 案例草稿只存在学生本机浏览器，不上传服务器。

## 运行检查

```bash
# 单元契约测试 + 语法检查 + 构建（包含 tests/secondary-catalog.test.js 与 tests/secondary-workbench.test.js）
npm run check

# 只跑中学契约测试
node --test tests/secondary-catalog.test.js tests/secondary-workbench.test.js

# 中学浏览器测试（桌面端）
npm run build
MMG_BROWSER_CHANNEL=chrome npx playwright test --config playwright.config.js \
  tests/browser/secondary-v1.smoke.js tests/browser/secondary-v2.smoke.js \
  tests/browser/secondary-v3.smoke.js tests/browser/secondary-revisions.smoke.js tests/browser/secondary-case-data.smoke.js tests/browser/secondary-hints.smoke.js tests/browser/secondary-tabs.smoke.js tests/browser/secondary-preparation.smoke.js tests/browser/knowledge-cards.smoke.js
```

`tests/secondary-catalog.test.js` 检查：id 唯一且格式合法、学段只能是 junior / senior、必填字段非空、互动配置完整、每张卡的 demo 已登记且没有无人使用的示例、组件表与登记表一致、不含「猜一猜」「猜测」、周期卡不等间隔反馈不替学生下结论、收藏与「上次看到」在存储抛错或不可用时安全退化。

## v4：可选 AI 追问、课堂工具与两个新案例

- `web/src/secondary/workbench/aiScaffold.js`：可选 AI 追问的纯函数部分。模式开关存在 `mmg_secondary_ai_scaffold_v1`，默认「只用静态提示」，不会自动调用模型。`buildFollowUpPayload` 只组织当前环节、已审核的任务摘要和学生确认发送的摘录（最多 200 字）；`validateAiFollowUp` 在展示前检查回复，只接受 1–2 条简短的引导问题或核验建议，直接代答、给出计算结果或结论的回复会被拦下；`resolveFollowUpResult` 在未配置模型、超时、请求失败或回复被拦下时回退到本步静态提示并说明原因。
- `web/src/secondary/workbench/AiFollowUp.jsx`：每个环节下方的提示方式切换、发送前确认和只读结果。请求走现有 `/api/chat` 与「模型设置」中的 BYOK 配置。AI 输出不写入学生草稿，不改变参数和计算，也不影响完成状态。
- `web/src/secondary/workbench/taskLink.js`：任务链接的生成、完整地址和版本比较。
- `web/src/secondary/workbench/PrintWorksheet.jsx`：可打印的 A4 课堂任务单，包含情境、案例条件、原始数据、按初始参数绘制的图和五个环节的书写框。只在打印时挂载（点击「打印任务单」或浏览器触发打印），打印样式在 `workbench.css` 的 `@media print` 中。
- 投屏模式：案例页顶部「投屏模式」，放大字号、图表和数据表，隐藏侧栏和右侧案例条件；按 Esc 或点击「退出投屏」恢复。
- 新案例 `junior-water`（初中·阶梯水费与家庭节水方案）：三档阶梯水价，6 个月家庭用水量，5 月、6 月留作对照；分段水费图标出 18 吨、30 吨转折点、当前用水量和节水后用水量；读数给出各阶梯用量、月水费、平均每吨水费和所在阶梯单价。关联「分段计费与转折点」「一次函数与图像交点」「变量与单位」。
- 新案例 `senior-growth`（高中·校园科普推文阅读量增长预测）：0–10 小时共 6 个累计阅读量记录，第 8、10 小时留作检验；同时绘制线性模型与指数模型，列出两个模型的「预测减观测」，查看时刻超出 10 小时时标为外推。关联「线性增长与指数增长」「估计值、实测值与误差」「误差与阈值判断」。
- 两个新案例都带原始数据展示、五个环节静态提示、修订记录和课堂小报告读数。案例数据里的 `version` 用于任务链接。
- 检查：`node --test tests/secondary-v4.test.js`；浏览器测试 `tests/browser/secondary-v4.smoke.js`。`tests/secondary-workbench.test.js` 与 `tests/browser/secondary-v3.smoke.js` 中案例数量的断言分别由初高中各 1 个改为各 2 个、由 2 个改为 4 个，原因是 v4 新增了两个案例。

## v5 新增 4 张互动知识卡（初中、高中各 6 张，共 12 张）

- `ratio-scale`（初中·比例缩放与地图尺）：缩放倍数 k 取 0.5–3，步长 0.5。教室平面图（8 米 × 6 米）按 k 缩放，同时读出边长倍数 k 与面积倍数 k²，并用表格列出长、宽、面积的原值、缩放后数值和倍数。
- `sample-bias`（初中·抽样方式与样本偏差）：教学模拟的 60 名学生座位图（6 排 × 10 列，24 人步行上学）。抽取方式为「只问前排」「按时段抽样」「分散抽样」，样本量 4–24 人。表格对照样本与全班的步行上学比例，只给出客观读数，不评价哪种方式更好。
- `optimization-tradeoff`（高中·双目标权衡与可行域）：海报与手册数量受时间 2x + y ≤ 12、材料 x + 2y ≤ 12 限制。手册权重 w 取 0.25–4，目标值为 x + w·y；目标线画在它最后接触可行域的位置，并标出内部可行点 (2, 2) 与不可行点 (5, 5)。两个顶点目标值相同时，如实说明边界上的点也达到同一目标值。
- `periodic-phase`（高中·相位平移与叠加波动）：参照波 A = 1 米、T = 12 小时、φ = 0。相位平移 φ 取 −6–6 小时，振幅 A 取 0.5–2 米，周期 T 取 6–24 小时；可显示两波叠加曲线。读出不早于 0 时的第一个波峰时刻及其与参照波的差，周期不同时说明后续波峰的时间差会改变。
- 新卡的数据与计算在 `demos-v5.js`，组件在 `demos-v5.jsx`，由 `demos.js` 与 `demos.jsx` 登记。`demos.jsx` 的滑块支持可选的 `control.step`，并只为这 4 张卡注入使用主题变量的局部样式。目录封面示意图在 `web/src/components/Lesson.jsx` 按 id 登记；缺少时 `Sketch` 没有可用的默认图，目录会报错。
- 检查：`node --test tests/secondary-cards-v5.test.js`；浏览器测试 `tests/browser/secondary-cards-v5.smoke.js`。卡片数量断言由初高中各 4 张改为各 6 张。
