# MMG 大学区全量合拢成品验收报告（含迁回 + Batch4）

- **时间**：2026-12-31 (UTC+8)
- **沙盒目录**：`/workspace/mmg-kc-combined-box`
- **分支**：`robin/kc-combined`
- **基线**：`/workspace/mmg-uni-v3-box` @ `39aa774`
- **本轮集成起点**：`5690b99`（符号表 KaTeX / 存量「做实验」锚点 / 实验室回跳已修好）
- **本轮合拢 Commit**：`318240b`（`318240b138799272203bc331a28c0b877aabe20e`）
- **零冲突集成补丁**：`/workspace/mmg-kc-combined-box/handoff/kc-combined.patch`
- **基线冲突检查**：`git -C /workspace/mmg-uni-v3-box apply --check` **0 冲突**

---

## 1. 本轮并入内容

### 1.1 中位数与残差迁回（来自 `mmg-kc-migration-box` @ `11d9ba5`）
- `median` / `residual-basics` 移出实验室目录（`LAB_CATALOG_IDS` 仅 8 项存量实验），改为富知识卡 + 卡内微交互。
- 旧实验室深链 `#/university/experiments?cardId=median|residual-basics` 平滑重定向到知识卡，并保留 `.u-migrated-notice` 与 `#inline-lab` 滚动。
- 旧收藏 / QuickOpen / 工作台 `resolveCardId` 兼容；**不进入「建模实验室 ⇄ 完整知识卡片」双视图**。
- 冲突处理：迁移补丁与合拢版 `Cards.jsx` 无法直接 apply，改为拷贝非冲突文件并手工合并 `Cards.jsx`（保留 75 富卡、双视图、Batch2/3 接线、符号表 KaTeX、做实验锚点）。

### 1.2 第四批 4 个深度实验室（来自 `mmg-kc-labs4-box` @ `36d23da`）
- 干净 apply：`Batch4UniversityLabs.jsx` / `batch4LabsMath.js` / `batch4-labs.css` / `university-batch4-labs.test.js`。
- 已挂到 `Cards.jsx`：`ALL_NEW_UNIVERSITY_LABS` 含 Batch4，实验室目录可打开，知识卡 ⇄ 实验室原位往返并保留进度。
- 默认预设继续与知识卡核心案例同源：整数规划、校园流感 SIR、医院检验科、共享单车。
- **未碰** `simulated-annealing`。

---

## 2. 规模盘点

| 项目 | 数量 |
|---|---|
| 大学现役知识卡（非 Codex） | **75 / 75** 富卡 |
| Codex 专管 | `simulated-annealing`（隔离） |
| 新深度建模实验室 | **13**（Extra 3 + Batch2 3 + Batch3 3 + Batch4 4） |
| 存量双视图实验卡 | **7**（不含 median / residual-basics） |
| 迁回卡内微交互 | **2**（median / residual-basics） |
| 存量实验室目录条目 | **8**（`LAB_CATALOG_IDS`） |

---

## 3. 验算结果

| 检查项 | 结果 |
|---|---|
| `npm run check` | **PASS**（单测 + 语法 + 构建） |
| Playwright `university-extra-labs.smoke.js` | **PASS**（含 Batch4 打开/返回） |
| Playwright `university-combined-e2e.smoke.js` | **PASS**（13 实验室往返 + 富卡 + 7 双视图） |
| Playwright `knowledge-cards.smoke.js` | **PASS**（含迁回深链用例；1 skipped 为既有 Python 复算） |
| 合计浏览器 | **30 passed / 0 failed / 1 skipped**（系统 Chrome `MMG_BROWSER_CHANNEL=chrome`） |
| `git apply --check` 对 `39aa774` | **0 冲突** |

---

## 4. 交给 Robin 的集成要点

1. 应用 `handoff/kc-combined.patch` 到大学区主线基线 `39aa774`（或等价干净树）。
2. 确认 `cards-rich/index.js` 已注册 75 富卡；`Cards.jsx` 已包含 Batch1–4 实验室与迁回逻辑。
3. 勿合并 Codex `simulated-annealing` 路径。
4. 浏览器回归至少跑本报告第 3 节三套 smoke。

---

## 5. 仍未纳入本合拢包的内容

- 中学区 24 卡合拢（独立沙盒 `mmg-kc-secondary-combined-box`）。
- 顶层设计目录 D1–D6 中需产品拍板的歧义项（本包已按低决策默认落地迁回与 Batch4）。
- 质检/建模内容复核后若还有新的 P2 文案打磨，可在合入主线前另开修补。
