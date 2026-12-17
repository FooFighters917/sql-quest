# SQL Quest · 智数闯关

数据库交互式学习助手。
纯前端离线单页应用，构建产物是一个 `index.html`，断网双击即可使用，无需服务器、无需联网、无需注册。

## 功能

- **SQL 实训闯关**：24 道关卡（基础 8 / 进阶 10 / 综合 6），覆盖 7 个知识点；在浏览器内真实运行 SQLite 并基于结果集判分，支持多参考答案、错误分类、提示、重置与查看答案。闯关页采用「左侧题目、右侧 SQL 工作台」双栏布局：左上角是可展开 / 收起的题目列表，默认收起为一条概览栏；点击后从左上向下展开为覆盖题面的全高抽屉，并用半透明遮罩压暗右侧工作台。抽屉内按 7 个知识点连续分段列出 24 道题，显示分组序号、各组通过进度、每题难度与通过状态；展开时自动滚动到当前题并高亮。点选另一道题会加载新关卡并自动收回，点击当前题只收起并保留编辑器草稿；点击遮罩、概览栏或按 Esc 也可收起。展开、收起、中途重开均有抽屉展开 / 折回、内容上滑进入与遮罩淡入淡出动画，并遵循系统的减少动态效果偏好。左下题面独立滚动，集中展示任务、解题辅助、参考答案与表结构。右侧依次为自适应高度的 CodeMirror 6 编辑器、执行操作栏，以及内嵌滚动的运行结果与判定区；结果区同样可折叠，执行、提交、重试或重置后自动展开。全部沿用项目现有的墨黑与粉彩视觉体系。
- **写操作真实校验**：UPDATE / DELETE / CREATE TABLE / 事务 / CREATE VIEW 关卡在重置后的环境中重新执行并校验修改后的数据状态，只查询不修改会被判错。
- **SQL 知识手册**：以[菜鸟教程 SQL 教程](https://www.runoob.com/sql/sql-tutorial.html)为学习线索，整合为 7 个知识点、52 个教材分点、37 个可执行示例。知识点与关卡、错题本的标签一致；每个知识点按《数据库系统概论》相关章节标注教材定位，用分点精讲、SQL 语法片段、合成数据示例和易错点组织内容，并注明 MySQL / SQL Server 方言与 SQLite 的差异。支持多关键词全字段检索、搜索结果卡片、上下知识点切换与直达实训关卡。
- **错题复练**：答错自动收录，按知识点与掌握状态筛选，复练通过后更新掌握状态。
- **学习分析**：完成率、正确率、知识点掌握度、难度完成率、薄弱知识点与推荐练习，全部由真实提交记录派生；没有提交记录时显示“数据不足”空状态。
- **Chart.js 柱状图**：按需动态引入，只注册柱状图所需组件；无数据时不渲染图表。
- **JSON 备份**：导出/导入学习记录（关卡进度、提交流水、错题本），导入前确认并校验，全程在本机处理。
- **合成数据**：5 张表共 63 条基础教学数据，均为合成教学样例，不含真实个人信息。

## 快速开始

```bash
npm install      # 安装依赖（仅使用 npm）
npm run dev      # 开发服务器 http://localhost:5173
npm run build    # 构建离线单文件到 dist/
```

构建后直接双击 `dist/index.html` 即可离线使用。Node.js 要求 ≥ 20.19（推荐 22.18 或 24.12 以上）。

## 关卡与数据

| 难度 | 数量 | 覆盖知识点 |
| --- | --- | --- |
| 基础 | 8 | 基础查询 3、条件筛选 3、排序与分页 2 |
| 进阶 | 10 | 聚合与分组 3、多表连接 3、子查询 2、数据定义与修改 2 |
| 综合 | 6 | 多表连接 2、子查询 1、数据定义与修改 3 |

内置数据共 63 条基础记录：students 10、enrollments 10、courses 5、scores 30、employees 8；条件删除关卡另带 1 条其他学期的低分记录用于检验删除范围。所有关卡、数据文件与首页均标注“合成教学样例”。

## 验证

```bash
npm run test                # 关卡判分 + 统计派生 + 备份 + 知识手册回归
npm run test:levels         # 24 关判分回归（生成 docs/level-regression.md 与 docs/level-review.md）
npm run test:stats          # 统计派生空态与一致性回归
npm run test:backup         # JSON 备份导出/导入回归
npm run test:handbook       # 知识手册标签/结构/检索回归 + 37 条示例逐条 SQLite 执行
npm run acceptance:offline  # 无头浏览器 file:// 离线验收（需本机 Chromium 内核浏览器）
npm run capture:demo        # 重新抓取 docs/demo-assets 下的演示截图
```

当前结果：关卡判分 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304，37/37 示例全部在独立 SQLite 内存库执行；离线浏览器验收在 Edge 159 上 36/36 通过，全程无网络请求、无 console 错误。`acceptance:offline` 会直接打开已构建的 `dist/index.html`，在断网模拟下验证 SQL 执行、判分、错题本、图表、备份导入导出与刷新持久化；请先执行 `npm run build`，可用 `BROWSER_PATH` 指定浏览器。

> 说明：项目规划中的 Vitest 覆盖率与 ESLint 脚本尚未接入；当前回归由 Node 原生脚本实现，详见根目录 `AGENT.md` 中的说明。

## 项目结构

```text
src/
  components/   AppNav, AppTopBar, AppToast, EmptyState, ResultTable, SqlEditor, BarChart, DataBackupPanel, ProgressRing
  composables/  useToast, useUiState, useEscapeKey
  data/         levels.js, levelConfigs.js, datasets.js, handbook/（index.js + 按知识点拆分的 7 个内容模块）
  engine/       sqlEngine.js, sqlWorker.js, sqliteRunner.js, judge/*, workerProtocol.js
  storage/      db.js, index.js, piniaPersistence.js, backup.js
  stores/       levels.js, progress.js, mistakes.js, stats.js, backup.js
  utils/        format.js
  views/        HomeView, ManualView, QuestView, WrongBookView, AnalysisView
scripts/        build-wasm-base64, level-regression, stats-regression, backup-regression, handbook-regression,
                offline-acceptance, capture-demo
docs/           TeleAgent 使用记录、逐题核验记录、判分回归记录
```

## 文档

- [24 关逐题核验记录](docs/level-review.md) 与 [判分回归记录](docs/level-regression.md)
- [TeleAgent 使用记录](docs/teleagent-log.md)
- [项目约束与协作说明](AGENT.md)

## 技术栈

Vue 3（Composition API）· Vite · Vue Router（Hash 模式）· Pinia · sql.js（WebAssembly，运行于 Web Worker）·
IndexedDB · Chart.js（按需引入）· CodeMirror 6 · Lucide（lucide-vue-next）· vite-plugin-singlefile。

## 设计与约束

- 路由使用 `createWebHashHistory`，保证 `file://` 下可用；所有资源本地打包或内联。
- SQL 只在 Web Worker 中通过 sql.js 执行；主线程只发送 `INIT` / `EXECUTE` / `RESET` 消息。
- 判分基于结果集与关卡 `resultRules`，不做 SQL 文本相等比较；数据修改类关卡额外校验修改后的数据状态。
- 学习分析不包含任何硬编码的演示数字；统计、错题与进度共用同一份 Pinia/IndexedDB 数据源。
- 学习记录仅保存在本机；导出文件只包含学习记录。
