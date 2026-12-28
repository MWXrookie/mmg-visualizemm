# 中学知识卡模块说明（给组员）

中学板块目前是 6 张互动知识卡（初中 3 张、高中 3 张），入口为 `#/secondary`，单张卡地址为 `#/secondary/<卡片 id>`。
v2 把原来写在一个页面文件里的数据、互动示例和本机状态拆开，方便多人分别维护。

## 目录结构

| 文件 | 作用 | 什么时候改 |
| --- | --- | --- |
| `web/src/secondary/catalog.js` | 卡片数据：id、demo、学段、标题、正文、互动配置；以及引导问题、换情境练习（`lessons`）；学段显示文字 `LEVEL_LABELS` | 新增或修改卡片内容 |
| `web/src/secondary/demos.js` | 互动示例登记表 `DEMO_KEYS`（纯数据，单元测试会读）；周期卡样本数据和不剧透的反馈函数 | 新增一种互动示例时登记键 |
| `web/src/secondary/demos.jsx` | 互动示例组件与组件表 `DEMO_COMPONENTS`；通用外壳 `CardExample`（选项按钮、滑块、恢复初始状态） | 编写或修改互动示例 |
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

## 设计底线（摘自《MMG 知识卡片板块全局设计总纲》）

- 总纲是最高设计权威，同时管辖大学与中学；与下位文档冲突时以总纲为准。
- 遇到总纲未覆盖、表述模糊或有多种理解的地方，不要自行拍板，把问题、备选方案和利弊交给当前的人类协作者确认。
- 不套固定字数、固定段落或统一故事模板；内容按卡片自身的教学需要组织。
- 语调专业克制，不用「猜一猜」「猜测」「你真聪明」这类幼稚化或空洞夸奖的说法。
- 不替学生做建模判断：反馈描述图上看到的事实，结论留给学生。
- 参数要写清单位和范围；图中的线型、虚线等标记要有图例说明。
- 卡片正文不写死某一道具体竞赛题。
- 中学课堂案例工作台、教案专用卡等尚未定稿的范围，改动前先确认。

## 运行检查

```bash
# 单元契约测试 + 语法检查 + 构建（包含 tests/secondary-catalog.test.js）
npm run check

# 只跑中学契约测试
node --test tests/secondary-catalog.test.js

# 中学浏览器测试（桌面端）
npm run build
MMG_BROWSER_CHANNEL=chrome npx playwright test --config playwright.config.js \
  tests/browser/secondary-v1.smoke.js tests/browser/secondary-v2.smoke.js tests/browser/knowledge-cards.smoke.js
```

`tests/secondary-catalog.test.js` 检查：id 唯一且格式合法、学段只能是 junior / senior、必填字段非空、互动配置完整、每张卡的 demo 已登记且没有无人使用的示例、组件表与登记表一致、不含「猜一猜」「猜测」、周期卡不等间隔反馈不替学生下结论、收藏与「上次看到」在存储抛错或不可用时安全退化。
