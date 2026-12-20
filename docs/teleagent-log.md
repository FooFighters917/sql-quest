<!-- 记录每次核心环节的提示词原文、AI 输出、人工修改内容 -->

## 环节 A：修正路由、状态与构建配置

- **时间**：2026-12-14
- **提示词原文**（要点摘录）：「在本地项目 sql-quest 下执行改造……只使用 npm；路由必须位于 src/router/index.js，必须 import { createRouter, createWebHashHistory }，禁止 createWebHistory；main.js 中必须先 app.use(pinia)，再 app.use(router)，最后 app.mount('#app')；vite.config.* 中确认引入并使用 viteSingleFile()，不得新增 CDN、远程字体、远程 API、外部图标；输出修改文件清单与 npm run build 结果；不要生成日志类注释。」
- **AI 输出摘要**：
  - 核对 `package.json`：`vue-router`、`pinia`、`vite-plugin-singlefile` 均已存在于 dependencies/devDependencies，无需重新安装（全程未执行 yarn/pnpm）。
  - `src/router/index.js`：`createWebHistory` 改为 `createWebHashHistory()`，移除 `import.meta.env.BASE_URL` 传参。
  - `src/main.js`：将 `createPinia()` 提取为 `pinia` 常量，注册顺序固定为 Pinia → Router → `mount('#app')`。
  - `vite.config.js`：新增 `import { viteSingleFile } from 'vite-plugin-singlefile'` 并在 plugins 中注册 `viteSingleFile()`。
- **人工修改内容**：无代码改写；仅确认依赖版本（vite 8.4.2 / vue-router 5.6.1 / pinia 4.1.0 / vite-plugin-singlefile 2.3.4）与插件导出名 `viteSingleFile` 一致。
- **修改比例**：本环节改动约 3 个文件中 8 行。
- **修改原因**：离线 `file://` 双击运行要求 hash 路由与单文件构建；Pinia 必须先于 Router 注册，路由守卫中才能使用 store。

## 环节 B：清理示例并建立五个占位页面

- **提示词原文**（要点摘录）：「只允许删除脚手架示例视图，禁止删除/重命名 main.js、App.vue、src/router、src/stores、vite.config.*、package.json、index.html；在 src/views 创建五个页面，内容仅为最小占位标题，不写死任何统计；用 createWebHashHistory 注册五个路由，建议懒加载，path 为 /、/manual、/quest、/wrong-book、/analysis，name 对应 Home/Manual/Quest/WrongBook/Analysis；App.vue 仅临时提供 router-link 跳转入口，禁止 <a href>。」
- **AI 输出摘要**：
  - 新增 `ManualView.vue`、`QuestView.vue`、`WrongBookView.vue`、`AnalysisView.vue`，重写 `HomeView.vue`，每个文件仅含一个 `<h1>` 占位标题，无任何统计数字。
  - `src/router/index.js` 注册五条路由，全部使用 `() => import(...)` 懒加载，并移除原 `/about` 示例路由。
  - `App.vue` 重写为 `AppNav` + `<main><RouterView /></main>`，不含任何 `<a href>` 与示例图片。
  - 尝试删除脚手架示例文件（HelloWorld.vue、TheWelcome.vue、WelcomeItem.vue、icons/*、AboutView.vue、logo.svg）时被拒绝，按用户要求**全部保留**。
- **人工修改内容**：用户驳回删除操作，脚手架示例文件保留在磁盘上；这些文件已无任何 import 引用，不会进入构建产物。
- **修改比例**：新增 4 个视图文件、重写 2 个文件、删除 0 个文件。
- **修改原因**：先把五大模块的路由骨架立起来，后续各模块再填充真实逻辑；示例文件不参与构建，暂留不影响产物。

## 环节 C：实现导航栏

- **提示词原文**（要点摘录）：「在 App.vue 实现顶部导航，若结构复杂可封装为 src/components/AppNav.vue 再引入；导航项对应五个 router-link：首页 /、知识手册 /manual、闯关 /quest、错题 /wrong-book、分析 /analysis，使用 router-link-active/exact-active 做当前高亮；禁止外部图标/字体/图片，图标仅内联 SVG 或文本；样式 scoped；不引入 UI 组件库；不删除 <router-view/>。」
- **AI 输出摘要**：
  - 新增 `src/components/AppNav.vue`：用 `navItems` 数组声明 name/path/label/icon（icon 为 24×24 内联 SVG 的 path d 字符串），`v-for` 渲染五个 `<RouterLink>`，无外部图标库。
  - 高亮使用 `.app-nav-link.router-link-exact-active`（scoped 样式内），品牌文字为纯文本 `SQL Quest`。
  - `App.vue` 以 `<div class="app-shell"><AppNav /><main class="app-main"><RouterView /></main></div>` 承载导航与出口，`<style scoped>` 控制布局。
  - `src/assets/main.css` 移除脚手架的双列网格布局（原 `#app { display:grid; grid-template-columns:1fr 1fr }`），否则顶部导航与页面内容会被挤成两列。
- **人工修改内容**：无。
- **修改比例**：新增 1 个组件、重写 1 个页面、调整 1 个全局样式文件。
- **修改原因**：顶部导航是五个模块的统一入口，封装为组件避免后续各页面重复实现；移除网格布局是为导航栏让出整行宽度。

## 环节 D：Pinia 状态管理与全局空态/提示组件

- **提示词原文**（要点摘录）：「完善 Pinia 状态管理……先查看现有 src/stores、路由、关卡数据来源与组件写法，沿用现有命名与目录约定，不要重复造 store 或改动无关文件」；逐项给出 progress / mistakes / stats / levels 的 state、getters、actions 字段与语义；并要求「设计全局空状态组件……全局提示组件，初始先支持题目答对与答错两种提示……完成后运行 npm run build 确认构建通过」。
- **AI 输出摘要**：
  - 新增 `src/data/levels.js`：`DIFFICULTY` 冻结常量 + 24 条 `LEVEL_META`（id 采用 `难度_知识点_序号`），覆盖 7 个知识点，作为关卡元数据的唯一来源。
  - 新增 `src/stores/levels.js`（只读、不持久化）：`list`、`totalCount`、`byId(id)`、`byKnowledgePoint(kp)`。
  - 新增 `src/stores/progress.js`：`records` / `submissions` / `lastActivityAt` / `lastLevelId`；`passedCount`、`completionRate`、`isPassed(id)`；`recordSubmission`、`markPassed`、`$reset`。`submissionCount` 仅提交累加；`firstPassedAt` 仅首次通过写入；`bestSql` 取首次通过快照；`durationMs` 口径为同一关卡相邻两次提交间隔之和（不含进入关卡到首次提交的思考时间）。
  - 新增 `src/stores/mistakes.js`：`items` 及 `unmastered`、`masteryRate`、`byKnowledgePoint`；`addOrMergeMistake`（按 `levelId__knowledgePoint` 合并并累加 `wrongCount`，再次答错会撤销已掌握状态）、`recordRetry`、`markMastered`。
  - 新增 `src/stores/stats.js`：`completionRate`、`accuracyRate`（0 提交返回 `null`）、`totalSubmissions`、`knowledgeMastery`、`weakKnowledgePoints(limit=3)`（掌握度升序 + 错题数降序，附 total/passed/rate/mistakeCount 依据；无提交时返回空数组）、`recommendedLevels`、`isEmpty`。
  - 新增 `src/composables/useToast.js`（`TOAST_TYPES` 冻结常量 + 模块级队列）与 `src/components/AppToast.vue`；新增 `src/components/EmptyState.vue`。
  - 接入位置：`App.vue` 挂载 `<AppToast />`；`WrongBookView.vue` 与 `AnalysisView.vue` 在无错题 / `stats.isEmpty` 时渲染 `<EmptyState />`。
- **人工修改内容**：无代码改写；仅按要求确认依赖方向 `stats → progress / mistakes / levels`、`progress → levels`，并保留未使用的脚手架 `counter.js` 未做删除。
- **修改比例**：新增 7 个文件，修改 3 个文件（`App.vue`、两个视图），未改动路由与构建配置。
- **修改原因**：为闯关、错题、分析三个模块提供统一的数据源与派生指标，避免各页面自行计算；空态与答题提示抽成全局组件，保证后续页面接入时 UI 一致。

## 整体验证记录

- `npm run build`：通过，`✓ 36 modules transformed`，`[plugin vite:singlefile] Inlining: index-*.js / style-*.css`，产物 `dist/index.html 101.04 kB（gzip 39.35 kB）`，`dist/` 下仅 `index.html` 与 `favicon.ico`。
- 静态检查：`src/` 内无 `createWebHistory` 字符串；`src/router/index.js` 含 `createWebHashHistory`；构建产物无 `src="http`/`href="http`/`@import` 外链（仅 Vue 运行时内置的错误文档提示字符串 `https://vuejs.org/error-reference/...`，不发起请求）。
- 浏览器验证（`vite preview` + 实际渲染）：`#/quest` 显示"闯关"且该 nav 项高亮；点击"错题"后 hash 变为 `#/wrong-book`、标题变为"错题本"、高亮切换正确。
- 环节 D 补充验证：`npm run build` 通过（`✓ 46 modules transformed`，`dist/index.html 124.91 kB（gzip 48.14 kB）`）；用临时 Node 脚本（已删除）验证 24 条关卡元数据、`stats` 空态（`completionRate 0` / `accuracyRate null` / `weakKnowledgePoints []`）、`recordSubmission` 三次提交后 `submissionCount 3`、`bestSql` 保持首次通过快照、`$reset` 后回到空态；`vite preview` 下 `#/wrong-book` 与 `#/analysis` 均正确渲染空态卡片且控制台无报错。

## 环节 E：SQL 引擎核心、判分引擎与首批 8 关

- **时间**：2026-12-14
- **提示词原文**（要点摘录）：「在本地项目 SQL_Quest 中创建 src 引擎层及其核心逻辑……主线程只发消息、渲染结果，Worker 负责一切 SQLite 操作；消息加入请求序号；WASM Base64 内联；EXECUTE 5 秒超时后 terminate 并重建 Worker；结果表格只渲染不判分；判分引擎分四层（执行、结构比对、内容规范化比对、多参考答案）；错误分类与固定反馈模板；首批 8 道基础关卡与回归测试；判分输出需含 passed/errorCategory/feedback，直接对接 progress 与 mistakes；完成后运行 npm run build 并汇报 8 关回归结果。」
- **AI 输出摘要**：
  - 新增 `scripts/build-wasm-base64.mjs`，从 `node_modules/sql.js/dist/sql-wasm.wasm` 生成 `src/engine/sql-wasm-base64.js`，并接入 `predev` / `prebuild`，随 Vite 单文件构建内联。
  - 新增 `src/engine/workerProtocol.js`（消息类型、`ERROR_CATEGORY`、`RESULT_STATUS`、5 秒超时常量）与 `src/engine/sqlWorker.js`：Base64 解码为 ArrayBuffer，`initSqlJs` 同时传 `locateFile`（返回缓冲区）与 `instantiateWasm`，绕开 fetch；INIT 保存 schema/seed 并在 RESET 时重建；EXECUTE 用 `db.exec` 取最后一个结果集，零行 SELECT 用 prepared statement 补列名。
  - 新增 `src/engine/sqlEngine.js`：`?worker&inline` 创建内联 Worker（Blob URL），请求序号过滤过期响应，EXECUTE 超时终止 Worker 并以主线程持有的 schema/seed 重新 INIT，成功后广播 `RECOVERED`；`reset()` 与超时共用同一 `start()` 重建路径；执行请求串行排队，避免连续快速提交产生假超时。
  - 新增判分模块 `src/engine/judge/`：`resultRules.js` 归一化默认规则、`normalize.js` 单元格/行序列化与列对齐、`compare.js` 结构层 + 内容层比对、`feedback.js` 固定模板、`index.js` 执行层与多参考答案择优（参考答案失败返回 `CONFIG_ERROR`，不计入学生判分）。
  - 新增 `src/data/levelConfigs.js`：8 道基础关卡内容（title/difficulty/knowledgePoint 继承 `LEVEL_META`），共用 students / enrollments 合成数据；`DIFFICULTY.ADVANCED` 统一改为 `INTERMEDIATE`（`intermediate`）。
  - 新增 `src/components/ResultTable.vue`（只渲染 status/columns/rows/rowCount/durationMs/errorCategory）与重写 `QuestView.vue`：关卡切换、执行、提交判分、重置、超时提示与持久化恢复提示；判分结果直接调用 `recordSubmission` / `addOrMergeMistake`。
  - 新增 `scripts/level-regression.mjs`（`npm run test:levels`）：在 Node 中直接驱动 sql.js + 判分引擎，覆盖 8 关标准答案、等价写法、列顺序、别名、行序、缺行、多行、列数、语法错误与空结果边界，并生成 `docs/level-regression.md`。
- **人工修改内容**：修正 `tupleOrderSensitive` 下差异示例越界访问（学生行数少于参考行数时）；发现 sql.js 对零行 SELECT 返回空数组会丢失列名，改为 `readStatementResult` 用 prepared statement 补齐列名，使空结果能正确判为 `ROW_COUNT_MISMATCH`；超时提示除 Toast 外增加页面内常驻提示，保证 READY 后的恢复提示可被观察。
- **修改比例**：新增 12 个文件（含生成文件），修改 `levels.js`、`QuestView.vue`、`package.json`、`docs/AGENT.md` 4 个文件。
- **修改原因**：把 SQL 执行与主线程彻底隔离，保证 `file://` 离线可用；判分完全基于结果集，复合「等价写法均判对」的要求；关卡内容与元数据分离，后续新增关卡无需改引擎。

## 环节 E 验证记录

- `npm run build`：通过，`✓ 58 modules transformed`，`dist/index.html 1,135.23 kB（gzip 509.53 kB）`，产物仅 `index.html` 与 `favicon.ico`；构建产物内无 `<script src>` / 外链 CSS，唯一 `href` 为本地 `./favicon.ico`，WASM 以 Base64 内联。
- `npm run test:levels`：72/72 断言通过（8 关 × 8~9 条变体 + 空结果与关卡配置异常边界），明细见 `docs/level-regression.md`。
- `file://` 离线验证（Edge headless + CDP 直接打开 `dist/index.html#/quest`）：
  - `SELECT * FROM students` 显示 6 列（id/name/gender/age/city/score）、10 行与耗时；
  - `SELEC * FROM nonexist` 显示 `SYNTAX_ERROR` 与可读消息，页面未崩溃；
  - 递归 CTE 超时后显示 `TIMEOUT`，页面出现常驻提示「查询已超时，练习环境已恢复」；
  - 超时后立即执行 `SELECT * FROM students` 仍返回 10 行；
  - `DELETE FROM students` 后查询计数为 0，重置环境后计数恢复为 10；
  - 连续三次快速点击执行，结果正常且无假超时。
- HTTP preview 补充验证：browser_use 实际点击执行、错误分类与超时恢复均通过。

## 环节 F：实训闯关页面（阶段 4）

- **时间**：2026-12-14
- **提示词原文**（要点摘录）：「继续推进三个阶段，按 阶段4 → 阶段6 → 阶段5 顺序实现；只用 npm，禁止 CDN、远程字体、远程 API；CodeMirror 必须 npm 安装并离线打包；三栏布局（任务描述 / SQL 编辑器 / 结果与反馈）；执行、提交、重试、重置、提示、查看答案六个操作齐全，重置走引擎 RESET，提示按 hints 分级，查看答案需二次确认；新建 src/storage 持久化层，Pinia 插件或订阅方式恢复，错题与进度同库存储；验收：完整走通一关，刷新后进度保留。」
- **AI 输出摘要**：
  - `npm install codemirror @codemirror/lang-sql @codemirror/state @codemirror/view`，全部从 npm 本地打包，未引入任何 CDN 或远程资源。
  - 新增 `src/components/SqlEditor.vue`：CodeMirror 6 `basicSetup` + `sql({ dialect: SQLite, upperCaseKeywords: true })`，关键字自动补全由 lang-sql 自带；`Mod-Enter` 触发执行；只读态用 `Compartment` 动态重配；主题用 CSS 变量适配明暗模式。
  - 重写 `QuestView.vue` 为三栏网格（任务 / 编辑器 / 结果反馈，1180px 与 760px 两级响应式）；六个操作：执行查询、提交答案、重试（清空判定并聚焦编辑器）、重置环境（调用引擎 `reset()` 重建数据库）、提示（按 hints 逐条展开并显示 n/total）、查看答案（先弹出二次确认，确认后展示参考答案与解析，支持填入编辑器）。
  - 新增 `src/storage/db.js`（`sql-quest` 数据库，version 1，四个 objectStore）、`src/storage/index.js`（快照读写）、`src/storage/piniaPersistence.js`（`$subscribe` 订阅 + 启动前恢复）；`main.js` 改为在持久化快照恢复完成后挂载应用，保持 Pinia → Router → mount 顺序。
  - 关卡切换支持路由查询参数 `?level=`，为错题本与知识手册跳转提供入口。
- **人工修改内容**：浏览器验收发现 `?level=advanced_join_01`（尚未配置内容的关卡）会被回退到默认关卡，改为接受 `LEVEL_META` 全部关卡 id，未配置关卡在闯关页显示“尚未配置”提示但仍保持下拉框选中，保证跳转“直达对应关卡”。
- **修改比例**：新增 4 个文件（编辑器 1、存储层 3），重写 1 个视图，修改 `main.js` 与 `package.json`。
- **修改原因**：三栏布局让任务、编辑、结果同屏可读；六项操作覆盖自主探索与求助场景；持久化放在 storage 层并由 Pinia 订阅驱动，视图不直接访问 IndexedDB。

## 环节 G：错题本（阶段 6）

- **提示词原文**（要点摘录）：「错误提交自动入库（原题、错误 SQL、知识点、时间），复用 addOrMergeMistake；按知识点 / 掌握状态筛选，复练入口直达对应关卡；复练通过更新掌握状态（recordRetry / markMastered）；验收：错题产生→复练→状态更新的完整闭环（刷新后状态仍在）。」
- **AI 输出摘要**：
  - 重写 `WrongBookView.vue`：汇总条（总数 / 未掌握 / 掌握率）、知识点下拉筛选、掌握状态分段筛选、无错题与筛选无结果两种空态。
  - 错题卡片展示原题、最近错误 SQL、错误反馈、答错次数、首次收录 / 最近答错 / 复练次数 / 复练通过时间。
  - 「复练本题」跳转 `#/quest?level=<levelId>&retry=<mistakeId>`；闯关页识别 retry 参数显示复练横幅，提交通过调用 `recordRetry(id, true)`，失败调用 `recordRetry(id, false)`；非复练场景直接通过则对该关未掌握错题调用 `markMastered`。
  - 错题与进度共用 `sql-quest` 数据库（`mistakeEntries` / `learningRecords` / `submissions` / `progressMeta`）。
- **人工修改内容**：无代码改写；确认 `addOrMergeMistake` 再次答错会撤销掌握状态，与复练失败路径一致。
- **修改比例**：重写 1 个视图，新增 0 个新文件（复用既有 store 与 storage 层）。
- **修改原因**：错题本只做展示与筛选，掌握状态由原有关卡判分结果驱动，避免两套判定口径。

## 环节 H：知识手册（阶段 5）

- **提示词原文**（要点摘录）：「7 个知识点分类内容，每类含示例、常见错误、出处（source）；搜索、分类浏览、跳转对应关卡；验收：搜索可命中，跳转后直达对应关卡。」
- **AI 输出摘要**：
  - 新增 `src/data/handbook.js`：7 个知识点（与 `LEVEL_META` 标签完全一致），每类含讲解、3 条示例、3 条常见错误与正确做法、检索关键词与出处（教材章节 + SQLite 官方文档）。
  - 重写 `ManualView.vue`：左侧分类导航（含每类已通过 / 总关卡数）、关键词搜索（覆盖标题、讲解、示例 SQL、常见错误、出处）、搜索结果命中数与空态、每类“对应关卡”按钮直达 `#/quest?level=`。
  - 页头搜索框与分类导航在小屏下改为单列 / 横向排布。
- **人工修改内容**：无。
- **修改比例**：新增 1 个数据文件，重写 1 个视图。
- **修改原因**：知识点标签直接取关卡元数据同一套取值，保证手册、关卡、错题本的分类口径一致。

## 三阶段验证记录（阶段 4 / 6 / 5）

- `npm run build`：通过（`✓ 83 modules transformed`），产物 `dist/index.html 1,610.60 kB（gzip 665.18 kB）`；阶段 4 前为 `1,135.23 kB（gzip 509.53 kB）`，CodeMirror 6 离线打包增加约 475 kB（gzip 约 156 kB），全程无外链请求。
- `npm run test:levels`：72/72 断言通过，判分引擎与首批 8 关无回归。
- 阶段 4（HTTP preview + browser_use）：三栏面板与六个按钮可见；`SELECT * FROM students;` 执行返回 10 行 6 列；提交后“判定通过”“已通过”出现，刷新后“已通过 / 累计提交 1 次 / 首次通过时间”保留。
- 阶段 4（`file://` 离线 + CDP 驱动 dist/index.html）：提示两次展开 2/2；查看答案先出现二次确认、确认后展示 2 条参考答案与解析；填入编辑器后执行 10 行 6 列；重试清空结果与判定；提交判定通过；重置环境提示恢复；刷新后进度与提交次数保留（IndexedDB 在 `file://` 下可读写）。CodeMirror 关键字着色实际生效（SELECT / FROM 命中关键字 token）。
- 阶段 6（HTTP preview + browser_use）：提交 `SELECT id FROM students` 后错题本出现 1 条未掌握错题；未掌握筛选命中；复练横幅出现，提交正确 SQL 后判定通过；错题转为已掌握并记录“复练 1 次 / 复练通过时间”；刷新后状态保持。
- 阶段 5（HTTP preview + CDP）：7 个分类与 `LEVEL_META` 的 7 个知识点完全对应且均含示例、常见错误、出处；搜索 `JOIN` 命中“多表连接”，无意义关键词显示空态；点击“两表内连接”后闯关页下拉框选中 `advanced_join_01`（内容未配置），点击“分组计数”直达对应关卡。


## 环节 I：学习分析 + Chart.js 可视化（阶段 7）

- **时间**：2026-12-15
- **提示词原文**（本轮用户任务，原文摘录）：「阶段 7：学习分析 + 可视化（第 5 周）- [ ] 完成率、正确率、知识点掌握度（全部由真实记录派生）- [ ] 记录不足时显示明确空状态提示 - [ ] Chart.js 柱状图（按需引入）- 验收：指标与实际操作一致，无虚构数据」
- **AI 输出摘要**：
  - 复查 `src/stores/stats.js`，补充 `passedSubmissions` 与 `difficultyMastery`；完成率 = 已通过关卡 / 24，正确率 = 通过提交 / 总提交（无提交返回 `null`），知识点掌握度 = 某知识点已通过关卡 / 该知识点关卡总数，薄弱点取前 3 个。
  - 新增 `src/components/BarChart.vue`：组件内动态 `import('chart.js')`，只注册 BarController、BarElement、CategoryScale、LinearScale、Tooltip；主题切换时重新绘制。
  - 重写 `AnalysisView.vue`：空态只显示 EmptyState；有记录时展示四张指标卡、知识点掌握度与难度完成率两张柱状图、薄弱知识点、建议练习、知识点明细、最近提交和来源脚注。
  - 新增 `scripts/stats-regression.mjs`：覆盖空态、一次失败/通过提交、重复提交、未知关卡记录、错题合并/撤销掌握、24 关全部通过和 `$reset`；59/59 通过。
- **人工修改内容**：本环节未发生用户人工代码改写；AI 在实现后自查并在浏览器中核对统计口径（1 次提交 → 完成率 4.2%、正确率 100%；4 次提交 → 完成率 8.3%、正确率 50%、错题掌握率 50%），结果与操作一致。
- **修改比例**：新增 BarChart.vue 与统计回归脚本；重写 AnalysisView.vue；扩展 stats store。
- **修改原因**：阶段 7 的验收点是“指标与实际操作一致、无虚构数据、记录不足有明确空态”，因此把口径集中到 stats store，并用回归和浏览器双重验证。

## 环节 J：24 关补齐与写操作判分（阶段 8）

- **时间**：2026-12-15
- **提示词原文**（本轮用户任务，原文摘录）：「阶段 8：内容补齐与交付（第 5–6 周）- [ ] 关卡补至 24 道（基础 8 / 进阶 10 / 综合 6），逐题人工核验 - [ ] 内置数据 ≥ 20 条，脱敏/合成标注」
- **AI 输出摘要**：
  - 调整 `LEVEL_META` 为 8 / 10 / 6：保留原有 8 道基础关内容，移除无内容的 `basic_group_01`、`basic_dml_01`，新增 `advanced_group_03`、`advanced_dml_02` 等 16 关内容，24 关全部配置。
  - 抽取 `src/data/datasets.js`：students 10、enrollments 10、courses 5、scores 30、employees 8，共 63 条基础合成记录；每关 `source` 与首页均标注合成教学样例；`advanced_dml_02` 另带 1 条 2024-1 学期低分记录，用于检验删除范围。
  - 扩展 `judgeSubmission`：新增 `reset` 回调与关卡可选 `verifyQuery`；每条参考/学生 SQL 前重置，学生 SQL 执行后运行校验查询，结果集与修改后状态都一致才通过。覆盖 5 道写操作关卡（UPDATE / DELETE / CREATE TABLE / 事务 / 视图）。
  - 修正 `sqliteRunner.readStatementResult`：改用 `db.iterateStatements` 逐条执行，保留零行 SELECT 列名，并避免 DDL/DML 被二次 prepare；回归中发现 `CREATE TABLE AS` 会被重复执行报“table already exists”，修改后通过。
  - 扩展 `scripts/level-regression.mjs`：为 24 关生成参考用例、48 条错误写法用例与项目检查，输出 `docs/level-regression.md` 和 `docs/level-review.md`；总断言 175/175，项目检查 130/130。
  - 在 `QuestView` 判分时传入 `reset: () => engine.reset()`。
- **人工修改内容**：本环节未发生用户代码改写；用户在任务中明确“不要违反相关规范随意更改”，AI 据此保留原有 8 关的数据与判分，不改动 AGENTS 硬约束。上述 sqliteRunner 问题属于 AI 自查修复，非人工纠正。
- **修改比例**：修改 `levelConfigs.js`、`levels.js`、`judge/index.js`、`judge/feedback.js`、`sqliteRunner.js`、`QuestView.vue`、`level-regression.mjs`，新增 `datasets.js`；16 关内容与 48 条错误用例；未改动原基础 8 关的判分规则。
- **修改原因**：关卡数量和难度分布是内容验收项；写操作关卡若只比较 SELECT 结果，可被“只计算不修改”骗过，因此增加修改后状态校验。

> 逐题核验：`docs/level-review.md` 为 24 关逐题列出任务、参考答案与真实结果快照；AI 编程助手已逐题核对参考输出与题目描述，项目负责人可在提交前按该清单做最后人工抽查。

## 环节 K：JSON 备份、首页与离线验收（阶段 8）

- **时间**：2026-12-15
- **提示词原文**（本轮用户任务，原文摘录）：「- [ ] JSON 备份导出/导入功能 - [ ] 离线单文件最终验收（多浏览器、断网、双击）」
- **AI 输出摘要**：
  - 新增 `src/storage/backup.js`、`src/stores/backup.js`、`src/components/DataBackupPanel.vue`，重写 `HomeView.vue`：首页展示真实进度、模块入口、备份面板与数据说明。
  - 导出只包含 records / submissions / mistakes / meta；导入校验 app、format、schemaVersion，过滤不属于当前 24 关的条目，确认面板展示数量后才用函数式 `$patch` 覆盖（避免对象深度合并导致旧记录残留）。
  - 新增 `scripts/backup-regression.mjs`：覆盖导出、解析、非法文件、未知关卡过滤、空备份覆盖、刷新后持久化等；52/52 通过。
  - 新增 `scripts/offline-acceptance.mjs`：以 CDP 控制无头浏览器，断网下用 `file://` 打开 `dist/index.html`，自动走通空态、SQL 执行、提交、分析、错题本、DML 校验、备份导出/导入、刷新持久化；Edge 159 与 Chromium 151 各 36/36 项通过，全程无非本地网络请求、无 console 错误。
  - 新增 `scripts/capture-demo.mjs`，抓取 19 张演示截图到 `docs/demo-assets/`。
- **人工修改内容**：无用户代码改写；AI 在回归中发现并自行修复了备份导入 `$patch` 深度合并导致空备份无法清空旧记录的问题（非人工纠正）。
- **修改比例**：新增 3 个业务文件、重写首页；新增 3 个脚本与 19 张演示截图；修改 package.json 的脚本入口。
- **修改原因**：备份是学习记录迁移/恢复的唯一通道，必须“校验—确认—覆盖”且出错不破坏原数据；离线验收是单文件交付的核心风险点。

## 环节 L：交付文档与演示材料（阶段 8）

- **时间**：2026-12-15
- **提示词原文**（本轮用户任务，原文摘录）：「- [ ] 痛点与设计文档（≤5 页）、操作说明（≤3 页）、演示视频（3–5 分钟）- [ ] TeleAgent 使用记录整理（≥3 个核心环节、3–5 条提示词、1 个人工纠正案例）」
- **AI 输出摘要**：
  - 编写 `docs/痛点与设计文档.md`（生成 DOCX/PDF，经渲染核对为 4 页）与 `docs/操作说明.md`（生成 DOCX/PDF，经渲染核对为 2 页）。
  - 编写 `docs/演示视频脚本.md` 与 `scripts/build-demo-video.py`，用演示截图与 Python/Pillow + ffmpeg 生成 `docs/demo/sql-quest-demo.webm`（4 分 35 秒、1280×816、2 fps、VP8、无音轨字幕版）。
  - 编写 `docs/acceptance.md`，汇总回归、浏览器验收、数据与限制；更新 `README.md` 与 `docs/AGENT.md`（补充 verifyQuery、datasets.js 与实际测试入口说明）。
- **人工修改内容**：无用户代码改写；文档与视频由 AI 生成后进行了渲染/播放检查。
- **修改比例**：新增设计文档、操作说明、演示视频脚本与验收记录（Markdown + DOCX/PDF），新增 `build-docs.py`、`build-demo-video.py` 与 1 个 WebM 视频；README 与 AGENTS 文档更新。
- **修改原因**：阶段 8 要求文档、视频与使用记录完整交付，且页面数、视频时长需满足上限。

## 环节 M：界面视觉重构与措辞调整

- **时间**：2026-12-17
- **提示词原文**（本轮用户任务，原文摘录）：「查看根目录下的ui_design.md 完全重构项目的uidesign」「继续更改 现在安装lucide的包」「项目内的措辞也改善一下 完全脱离demo场景 措辞面向用户」「给我把ui设计对齐这样 目前的配色ai味道还是太重了」（附参考图）「先别验证了，继续改，首页可以用点不规则图形，来体现设计感」「然后加上不规则形状的动画先，然后就收尾」「问题是没有动画」（附首页主卡片红框截图）「绿色模块下的动画太他妈丑了 换一个」「现在是越界了，继续修，绿色卡片那边可以换一种动画和形状」「你紫色卡片动画的超界和绿色卡片换个形状都没做啊」「别用那逼椭圆了，换一类型的在绿色卡片上」
- **AI 输出摘要**：
  - 按 `ui_design.md` 的 Bento Grid、墨黑主色与粉彩卡片方向重做视觉：`src/assets/base.css` 增加浅色/深色两套设计令牌（墨黑主色，薄荷/粉/奶油/淡紫/天蓝粉彩底色及深一档装饰色），`index.html` 增加首屏主题防闪烁脚本；按用户后续提供的参考图把配色改为墨黑 + 粉彩纯色卡片。
  - 布局与组件：新增 `AppTopBar`、`ProgressRing`、`useUiState`（侧栏折叠等界面状态，localStorage 记忆）、`useEscapeKey`、`utils/format.js`；重写 `AppNav`（可折叠侧栏、主题切换）、`AppToast`、`EmptyState`、`ResultTable`、`SqlEditor`、`BarChart`、`DataBackupPanel` 及五个视图页的结构与样式；按用户要求安装 `lucide-vue-next@1.0.0`，替换原有图标。
  - 措辞：视图与提示文案去除演示/竞赛场景表述，面向学习者（如备份按钮改为“导出备份 / 导入备份”，错题提示改为“还差一点，对照反馈再试一次”等）。
  - 首页不规则图形：进度环色块、四张快捷入口卡角部色块与图标底块、卡片标题图标底块用 CSS `border-radius` 绘制，并以 `home-blob-morph`（轮廓形变 + 倾斜 + 缩放）动画。主卡片标题装饰经用户多轮反馈最终换掉椭圆类色块，改为标题下方一条手绘波浪线 `home-hero-title-wave`（横向重复的 SVG 波形遮罩，靠遮罩位移让波纹持续向右流动，2s 线性循环）。进度环色块收窄为贴着环的一圈（`inset: -6px -7px -7px -9px`，倾斜 3.5°、缩放 1.05），形变最远点仍留在卡片内边距以内，不越过卡片边缘、说明文字与分隔线。
  - 未按 `ui_design.md` 第 8 节的 React + TS + Tailwind + shadcn/ui 方案更换框架，保留 Vue 3 + Pinia + vue-router，只做界面重构。
  - 更新 `scripts/offline-acceptance.mjs` 与 `scripts/capture-demo.mjs` 中依赖旧界面结构的等待条件与按钮文案；离线验收新增柱状图柱形像素检查（按 `--chart-bar` 令牌取值）。
- **人工修改内容**：本环节没有用户直接改写代码。用户通过多轮提示词与截图调整方向：指定安装 Lucide、要求措辞脱离演示场景、要求按参考图对齐配色、要求首页加入不规则图形及动画，并在查看动画效果后否定原动画（“太丑了”）、指出色块被卡片边缘裁切（“越界了”），随后又指出进度环色块动画越界与主卡片形状未真正更换（“你紫色卡片动画的超界和绿色卡片换个形状都没做啊”），并对圆角长条造型明确否定（“别用那逼椭圆了，换一类型的在绿色卡片上”），促成最终改为波浪线造型。AI 自查修复：离线验收柱状图像素检查十六进制切片下标错误（`[1,3,5]` 取 R/G/B 错位，改为 `[0,2,4]`）；动画关键帧编辑时一度误留悬空选择器；整页截图工具 `captureBeyondViewport` 导致侧栏宽度过渡的截图假象（改为撑高视口截图后消失，非产品问题）。
- **修改比例**：修改 22 个已跟踪文件（+4243 / −2056 行），新增 5 个文件（`AppTopBar.vue`、`ProgressRing.vue`、`useUiState.js`、`useEscapeKey.js`、`utils/format.js`）；`engine` 仅 `judge/feedback.js` 2 处措辞调整，`storage`、`data` 与判分规则未改动。
- **修改原因**：用户要求按 `ui_design.md` 重构界面并改用参考图风格，同时改善面向用户的措辞；首页需保留不规则图形与动画的视觉特色，且不得遮挡或越出卡片内容。

## 阶段 7–8 整体验证记录

- `npm run test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；退出码 0。
- `npm run build`：`dist/index.html 1,890.63 kB（gzip 757.94 kB）`；`dist/` 仅 `index.html` 与 `favicon.ico`。
- `npm run acceptance:offline`：Edge 159 与 Chromium 151 各 36/36 通过；无网络请求、无 console 错误。
- `npm run capture:demo`：19 张演示截图；`scripts/build-demo-video.py` 生成 4 分 35 秒 WebM 视频。
- 限制：本机仅有 Edge 与 Chromium，Firefox/Safari 未做自动化验收；演示视频无音轨，使用字幕讲解。

## TeleAgent 使用记录整理（交付汇总）

### 核心环节（3 个主环节）

| 环节 | 内容 | 关键产出 |
| --- | --- | --- |
| 环节 I | 阶段 7 学习分析 + Chart.js 可视化 | stats store、BarChart、AnalysisView、59/59 统计回归 |
| 环节 J | 阶段 8 24 关补齐 + 写操作判分 | 24 关（8/10/6）、datasets.js、verifyQuery、175/175 关卡回归、level-review.md |
| 环节 K | 阶段 8 JSON 备份 + 离线验收 | 备份模块、首页、52/52 备份回归、Edge/Chromium 各 36/36 离线验收 |

### 提示词（3–5 条）

1. 「扫描项目，完成以下任务并给项目，并修改或添加前端页面，完善整体功能，我给你完全权限，不要违反相关规范随意更改。」（本次任务总提示）
2. 「阶段 7：学习分析 + 可视化……完成率、正确率、知识点掌握度（全部由真实记录派生）……记录不足时显示明确空状态提示……Chart.js 柱状图（按需引入）……验收：指标与实际操作一致，无虚构数据。」（本轮任务原文摘录）
3. 「阶段 8：内容补齐与交付……关卡补至 24 道（基础 8 / 进阶 10 / 综合 6），逐题人工核验；内置数据 ≥ 20 条，脱敏/合成标注；JSON 备份导出/导入功能；离线单文件最终验收（多浏览器、断网、双击）。」（本轮任务原文摘录）
4. 「主线程只发消息、渲染结果，Worker 负责一切 SQLite 操作……判分引擎分四层（执行、结构比对、内容规范化比对、多参考答案）……首批 8 道基础关卡与回归测试。」（历史环节 E 的提示词摘录）
5. 「按项目规范只使用 npm……禁止 CDN、远程字体、远程 API……三栏布局……执行、提交、重试、重置、提示、查看答案六个操作齐全。」（历史环节 F 的提示词摘录）

### 人工纠正案例（1 个）

- 环节 B：AI 初次按“清理脚手架”的要求准备删除脚手架示例文件（HelloWorld.vue、TheWelcome.vue、WelcomeItem.vue、icons/*、AboutView.vue、logo.svg），被用户明确驳回；用户限定只允许删除示例视图，禁止删除/重命名 main.js、App.vue、src/router、src/stores、vite.config.*、package.json、index.html。AI 按用户意见全部保留这些文件（它们已无 import 引用，不进入构建产物）。详见上文环节 B。
- 补充约束（本轮）：用户在给出完全权限的同时要求“不要违反相关规范随意更改”。AI 将其作为实施约束：没有改写 AGENTS 的硬约束，没有删除既有基础 8 关数据，也没有通过跳过或修改测试来让流水线变绿。

### AI 自查（非人工纠正，供区分）

- `readStatementResult` 对 DDL/DML 二次 prepare 导致 CREATE TABLE 报“table already exists”，由关卡回归脚本发现并修复。
- 备份导入用对象式 `$patch` 合并导致空备份无法清空旧记录，由备份回归发现并改为函数式 `$patch`。

## 环节 L：知识手册重构（菜鸟教程 + 教材分点）

- **时间**：2026-12-17
- **提示词原文**：
  1. 「重构项目的手册部分，查看https://www.runoob.com/sql/sql-tutorial.html中的内容，根据其内容来修改手册内容」
  2. 「整合成几个知识点，然后对齐数据库设计的教材要求来分点」
- **AI 输出摘要**：
  - 查阅菜鸟教程 SQL 教程目录、64 个章节页面，以及项目原有 24 关配置、5 张合成表和手册消费方；未引入任何新的运行时依赖或联网资源。
  - 将入门、高级、函数等章节整合为 7 个知识点，与 `LEVEL_META` 的 `knowledgePoint` 标签及顺序逐一对应：基础查询、条件筛选、排序与分页、聚合与分组、多表连接、子查询、数据定义与修改。共拆为 52 个教材分点（前 6 个知识点各 6 点，数据定义与修改 16 点），配 37 个可执行示例、36 组易错点。
  - 每个知识点补充 `textbook` 教材定位，参照《数据库系统概论（第 5 版）》的 SQL 概述、数据查询、连接查询、嵌套查询、数据定义、完整性约束、数据更新、事务、视图与安全性章节组织分点；每点含讲解与可选 SQLite 语法片段。
  - 将菜鸟教程的 MySQL / SQL Server / Access 示例改写为项目可执行的 SQLite 写法，并注明方言差异：UCASE / LCASE / MID / LEN / NOW / FORMAT、TOP / ROWNUM / FETCH、RIGHT / FULL JOIN、AUTO_INCREMENT / IDENTITY、CREATE OR REPLACE VIEW、SELECT INTO、TRUNCATE、ALTER COLUMN、DROP INDEX ... ON、GRANT / REVOKE 等。
  - 原单文件 `src/data/handbook.js` 拆为 `src/data/handbook/`：`index.js` 负责类型声明、聚合与检索；`basics.js`、`filters.js`、`sorting.js`、`aggregation.js`、`joins.js`、`subqueries.js`、`definition.js` 各承载一个知识点。新增 `matchesHandbookEntry`、`searchHandbookEntries`、`HANDBOOK_STATS`，检索覆盖教材定位、分点标题与讲解、语法片段、示例 SQL 与说明、易错点、关键词、出处，多词按 AND 匹配。
  - 重构 `ManualView.vue`：新增教材分点总览条、带编号的知识点侧栏、搜索命中卡片与空态、教材定位提示、编号分点精讲、可执行示例与纠错双栏、对应实训关卡、上一个 / 下一个知识点切换与出处；适配桌面、平板与 390px 移动端，沿用现有明暗主题变量。
  - `AppTopBar.vue` 的全局检索复用统一匹配函数，并显示知识点与分点数；`HomeView.vue` 改为读取派生统计，避免维护写死的数量。
  - 新增 `scripts/handbook-regression.mjs` 与 `npm run test:handbook`，并接入 `npm test`：校验标签与关卡一致、字段完整、分点/示例/易错点去重与数量、检索与空态；每条示例在全新 SQLite 内存库中依次加载 5 张合成表的建表与种子 SQL 后真实执行，并检查最终查询返回非空结果集。
  - 自查修正：删除“数据定义与修改”中重复的一组 UPDATE 易错点；修正基础筛选用例中关于 NULLIF 的说明与实际结果对应关系；将讲解中的绝对化措辞改为准确、可验证的表述。
- **人工修改内容**：用户未直接改写代码。首轮提示词后，AI 曾按菜鸟教程章节逐篇扩展；用户第二轮明确要求“整合成几个知识点，然后对齐数据库设计的教材要求来分点”，随后按 7 个知识点 + 教材分点重构，保留与现有 24 关、错题本、学习分析一致的标签口径。
- **修改比例**：修改 5 个已有文件（知识手册视图、全局检索、首页、包脚本、README），删除 1 个 323 行的汇总数据文件，新增 9 个文件（7 个知识分册 + `index.js` 索引、1 个回归脚本）；新增及重写约 2,360 行，其中手册数据模块 1,062 行、手册视图 1,150 行、回归脚本 154 行。
- **修改原因**：原手册为 7 类简要讲解，主要引用教材与 SQLite 文档，内容深度和菜鸟教程覆盖不足；本次以菜鸟教程为内容线索，用教材章节重组为少量知识点下的结构化分点，并用示例执行回归保证讲解、语法和结果相符。

### 环节 L 验证记录

- `npm run test:handbook`：手册回归 304/304 通过，37/37 示例在独立 SQLite 3.54.1 内存库执行成功。
- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；手册 304/304；退出码 0。
- `npm run build`：通过，离线单文件 `dist/index.html` 约 2,019.38 kB（gzip 799.29 kB）。
- `npm run acceptance:offline`：Edge 159 无头离线验收 36/36 通过，原有关卡、分析、错题、备份功能无回归，全程无非本地网络请求、无 console 错误。
- 手册界面专项检查（Edge CDP，离线打开构建产物）：1440×1100 桌面端、390×844 移动端与移动端暗色主题；首屏、分点、示例/易错点双栏、页尾出处、多关键词命中卡片与空态均可见；390px 视口无横向溢出，无未捕获异常、无外部请求。

## 环节 M：闯关页双栏工作台重构

- **时间**：2026-12-17
- **提示词原文**：「把闯关题目做成类似牛客网这种左边题目，右边编译器的模式 ，根据项目实际来，不要为了对齐而对齐」
- **AI 输出摘要**：
  - 核对现版闯关页、SQL 编辑器、结果表格、Worker SQLite 引擎与离线验收脚本。项目实际执行的是 SQL 查询而非 C++ 编译，因此右栏定位为「SQL 工作台」：保留 CodeMirror 6 语法高亮、真实 SQLite 执行与结果集判分，不添加无实际作用的语言下拉框、编译按钮或牛客品牌元素。
  - 重写 `QuestView.vue`：桌面端由原来的「任务卡 / 编辑器卡 / 通栏结果卡」改为左右双栏。左栏为独立滚动的题目描述面板，集中放知识点标签、已通过状态、提交记录、题面、分级提示、参考答案确认与解析、本关表结构；提示与答案仍在左栏按需展开，长内容只滚动左栏。
  - 右栏集成关卡切换、SQLite · Web Worker 状态说明、自适应填满剩余高度的 SQL 编辑器、执行 / 提交 / 重试 / 重置四项操作与状态提示；运行结果与判定反馈内嵌在右栏底部，拥有独立滚动区，长表格与反馈不拖动整个页面。保留原有按钮文案、快捷键、判分、错题收录、重试清空、答案填入与复练提示逻辑。
  - 为 `SqlEditor.vue` 增加可选的 `fill` 属性：工作台内编辑器随右栏高度伸展，原有默认最小 / 最大高度模式继续保留。编辑器获得焦点时的主题焦点环与原有语法高亮沿用。
  - 增加结果区折叠按钮与自动展开行为：手动收起后输出区只保留一条 46px 标题栏，编辑器与操作区占用释放出的高度；执行查询、提交答案、重试、重置环境或切换关卡后自动展开输出。输出标题同步显示「查询完成 / 执行出错 / 判定通过 / 判定未通过」状态标签。将失败提示中的指引从旧「结果与反馈」改为「运行结果」。
  - 沿用项目墨黑主色、粉彩标签与明暗主题变量，没有照搬截图里的深色编辑器、绿色按钮或独立顶部导航。桌面 1100px 以上左右分栏，窄屏改为纵向堆叠：先完整题面，再展示工作台；移动端关卡选择器与操作按钮改为两列排布。
  - `AppTopBar.vue` 与 `HomeView.vue` 同步闯关入口说明为「左侧读题，右侧编写并运行 SQL」，`README.md` 更新工作台布局与交互说明。
- **人工修改内容**：用户未直接改写代码。提示词特别要求按项目实际适配，因此采用 SQL 工作台而非虚构编译器，并保留项目现有设计语言与全部学习闭环。
- **修改比例**：本轮修改 5 个已有文件（`QuestView.vue`、`SqlEditor.vue`、`AppTopBar.vue`、`HomeView.vue`、`README.md`）并追加本记录；`QuestView.vue` 由 899 行重写为 1,365 行，`SqlEditor.vue` 增加 1 个可选属性和 fill 样式，无新增运行时依赖、无新增联网资源。
- **修改原因**：原三栏在同一纵向流里同时堆叠题面、编辑器与结果，大结果表会把操作区推离视野；双栏工作台固定读题、编码、看反馈三个上下文，结果区折叠让编写复杂 SQL 时有更大空间，更贴近本地 SQLite 学习工具的实际使用方式。

### 环节 M 验证记录

- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304；退出码 0。
- `npm run acceptance:offline`：Edge 159 无头离线验收 36/36 通过，覆盖真实查询执行、提交判分、DML 状态校验、重试、错题、统计、备份与刷新持久化；全程无非本地网络请求、无 console 错误。
- `npm run build`：通过，离线单文件 `dist/index.html` 约 2,028.68 kB（gzip 801.25 kB）。
- 工作台专项检查（Edge CDP，离线打开构建产物）：
  - 1440×900：左栏 450px、右栏 822px，工作台高 762px；输入 `SELECT * FROM students;` 执行后结果区显示 10 行 6 列，提交显示判定通过与已通过标签。折叠输出后编辑区高度由 378px 增至 648px，CodeMirror 高度由 274px 增至 544px，输出标题栏保留 47px；再次点击可恢复。展开提示与参考答案后左栏内容独立滚动（内容 754px / 可视 697px），右栏结果不动；暗色主题与参考答案状态截图核对通过。
  - 1280×720：左栏约 393px、右栏约 719px，工作台完整显示在视口内，编辑器、四个操作按钮、输出空态均可见，长 SQL 自动折行。
  - 390×844：改为纵向堆叠，无横向溢出（文档宽 390px）；先见完整题面与折叠的表结构入口，下接工作台标题、关卡选择、编辑器、两行操作按钮和结果区。全程无未捕获异常、无外部请求。

## 环节 N：左上题目列表的按需展开与知识点分组

- **时间**：2026-12-17
- **提示词原文**：
  1. 「题目列表移到左上角，然后按知识点来分题」
  2. 「题目列表做成展开查看的 想想看人类的操作逻辑」
- **AI 输出摘要**：
  - 移除 SQL 工作台标题栏里的「选择关卡」下拉框，把选关入口统一到左栏顶部。在 `QuestView.vue` 中新增 `levelGroups` 派生分组：沿用 `LEVEL_META` 的 7 个知识点与关卡顺序，实时汇总每组已通过数与总题数，不在数据层重复维护题单。
  - 左上角新增题目列表面板 `quest-bank-pane`。默认收起为一条 58px 高的概览栏，只显示题目列表标题、展开提示、已通过进度与下拉箭头，让题面保留主要空间；点击概览栏（带 `aria-expanded` / `aria-controls`）展开题单，箭头切换为向上，二次点击收起。
  - 展开后左侧为知识点分组导航，右侧为当前所选知识点的题目列表：分组行显示知识点名称与通过进度；题目行显示全局序号、关卡标题与已通过勾选；当前题以浅薄荷底色高亮，未浏览到当前题所在分组时，其所属分组保留细竖线与浅底标记，用户仍能定位当前进度。
  - 按人的操作路径区分「浏览」与「选择」：点击其他知识点只切换右侧题目列表，不切换当前关卡、不重置编辑器中已写 SQL；点击另一道题才加载该关、更新 `level` 查询参数并自动收起列表；再次点击当前题只收起列表，保留草稿与已有运行结果。重新展开时自动定位到当前关卡所在知识点，而非停留在上次闲逛的分组。
  - 增加点击外部收起与 Escape 收起；切换关卡（包括顶部全局搜索跳转）时同步收起。展开期间左侧题面缩短并在自身卡片内滚动，右侧工作台保持不动；收起后题面立即恢复完整高度。保留已通过进度实时勾选，题单不参与判分逻辑。
  - 响应式沿用双栏工作台断点：桌面左上面板宽 450px 左右，展开高度约 271px；1280×720 下仍可在题面卡片内滚动；390px 移动端左右分栏在左栏内部保留「知识点导航 + 题目列表」两列，320px 左右窄屏再改为分组标签换行、题目列表独占一行。沿用墨水主色、粉彩高亮与暗色主题变量。
  - `README.md` 同步最终交互说明：默认收起、按 7 个知识点分组、浏览不换题、选题后自动收起、点击当前题保留草稿、外部点击与 Esc 收起。
- **人工修改内容**：用户先要求将题单移到左上并按知识点分组，在 AI 做好常驻展开版后进一步指出要「展开查看」「想想看人类的操作逻辑」。最终版本据此改为默认收起的按需展开面板，并围绕防误触、保留草稿、自动收起与重新定位当前组完善交互；用户未直接改写代码。
- **修改比例**：本轮仅修改 `src/views/QuestView.vue`（由 1,365 行增至 1,798 行），并同步 `README.md` 与追加本记录；无新增组件文件、运行时依赖或联网资源，SQL 引擎与判分逻辑未改动。
- **修改原因**：24 道题若一直展开会像永久的二级导航，挤占题面空间；作为答题工作台，题单应当是按需查阅的选题目录。收起时专注当前题，展开时按知识点定位，选定即自动退回答题现场，这符合查阅题目、选择、继续作答的自然流程。

### 环节 N 验证记录

- 工作台题单专项检查（Edge CDP，离线打开构建产物）：21/21 项通过。
  - 1440×900：默认 `aria-expanded=false`、题单主体隐藏；左上概览栏高 58px，题面卡高 691px。展开后题单高 271px、题面卡高 478px 并保有独立滚动。7 个分组依次为 3 / 3 / 2 / 3 / 5 / 3 / 5 题，共 24 题；基础查询组首题为当前高亮。
  - 浏览「多表连接」组显示 5 题：两表内连接、连接后聚合、左连接保留未匹配行、三表关联查询、自连接对比；此时当前题仍为单表全列查询，URL 与编辑器状态未变，原分组保留当前位置标记。
  - 点击「两表内连接」后标题与 URL 切换为 `advanced_join_01` 且题单自动收起；随后输入 `SELECT * FROM students LIMIT 2;` 执行返回 2 行 6 列。再次展开自动定位「多表连接」并高亮当前题；点击当前题只收起，编辑器 SQL 保留。Escape 与点击列表外部均验证可收起；暗色主题展开状态截图核对通过。
  - 1280×720：收起时题面卡高约 510px；展开后题单 271px、题面 298px，题面滚动区 `overflow-y=auto`（内容 404px / 可视 233px），可正常滚动阅读。390×844：默认收起、文档宽 390px 无横向溢出；展开后「数据定义与修改」组长名称完整显示并可见 5 道题，选择「条件更新数据」后加载 `advanced_dml_01` 并自动收起。全程无未捕获异常、无外部请求。
- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304；退出码 0。
- `npm run acceptance:offline`：Edge 159 离线验收 36/36 通过；无 console 错误、无非本地网络请求。
- `npm run build`：通过，`dist/index.html` 约 2,036.75 kB（gzip 802.78 kB）。

## 环节 O：题单全高抽屉与展开 / 收起动画

- **时间**：2026-12-17
- **提示词原文**：
  1. 「参考这种展开方式」（附牛客题目列表展开与普通答题两态截图：展开时左侧为全高分组题单，右侧界面压暗；收起时左上仅保留题目列表入口）
  2. 「加上动画」
- **AI 输出摘要**：
  - 将上一版「展开后在左栏内挤压题面、知识点切换只筛选单组」调整为参考图所示的全高抽屉：保留左上 58px 概览栏作为收起态入口；点击后由 `.quest-bank-pane.is-open` 绝对定位覆盖整个左栏（桌面端 450×762px，与题面卡片同边同底），题面卡片仍在下方保持全高，收起后直接恢复。
  - 增加半透明 `.quest-bank-scrim` 覆盖整个工作台并置于抽屉下层（`z-index:20` / 抽屉 `30`），右侧编辑器、操作栏和结果区随遮罩压暗。点击遮罩、概览按钮、按 Esc 或成功选题均可关闭；与项目现有 `--backdrop`、墨黑主色、粉彩标签和暗色变量一致，没有照搬牛客的深色编辑器与品牌元素。
  - 抽屉主体从紧凑的知识点切换栏改为连续滚动目录：7 个知识点按 `LEVEL_META` 顺序纵向分段，每段头部包含两位数圆角序号、知识点名称、题目数量、该组真实通过进度；段头在滚动时吸顶。24 道题逐行展示全局序号、关卡标题、真实难度（基础 / 进阶 / 综合）与通过状态（已通过 / 未通过，已通过带勾选），当前题以薄荷底色与反色序号高亮。没有虚构牛客截图中的通过率百分比或题目编号格式。
  - 保留并优化人的选题逻辑：打开时按当前题位置自动居中滚动（首组停在顶部，靠后分组如「视图创建与查询」展开后滚动至可见）；浏览目录不影响当前关卡；点选另一题后加载、更新 URL 并收起；点击当前题只收起并保留 SQL 草稿与运行结果。快速收起后立即重开可取消关闭定时器并无缝重新展开。
  - 使用状态驱动的动画替代脆弱的进出场类切换：`bankOpen` 管理逻辑开关，`bankVisible` 管理挂载，`bankClosing` 驱动 230ms 离场状态；`closeBank` 负责清理定时器与卸载。针对测试中发现的「入场动画尚未结束时关闭会让遮罩节点滞留」与「关闭过程中重开被外部点击判断误关」，改为显式状态类与独立的 `bankTriggerRef` / `bankRef` 命中检查，使中断、重开、外部点击均稳定。
  - 动效规格：遮罩 240ms 淡入 / 230ms 淡出；抽屉使用 `clip-path` 从 58px 概览栏高度向下展开到全高，340ms 自定义缓动，结束后保持展开；内容区 380ms 上滑 8px 并淡入；收起 230ms 沿原路径折回概览栏并淡出，离场期间禁用指针事件。中途重开会切换回展开关键帧、取消旧定时器并重新播放内容入场。
  - 可访问性与系统偏好：`aria-expanded`、`aria-controls`、`aria-label` 与按钮语义保留；`prefers-reduced-motion: reduce` 下 CSS 动画关闭，初始化时读取同一媒体查询并把关闭定时器降为 0，立即卸载过渡节点。移动端抽屉继承左栏宽度并覆盖题面，高度取当前左栏实际高度，内部滚动。
  - `README.md` 更新为全高抽屉、连续分段、自动定位与动效 / 减少动态偏好说明。
- **人工修改内容**：用户以两张牛客截图指定「参考这种展开方式」，随后要求「加上动画」。据此由内联分组筛选改为遮罩 + 左栏全高抽屉、连续知识点分段与吸顶标题；按项目实际使用真实难度、通过状态与进度，不引入无数据来源的百分比。用户未直接改写代码。
- **修改比例**：仅修改 `src/views/QuestView.vue`（由 1,798 行增至 2,025 行），并同步 `README.md` 与追加本记录；无新增运行时依赖、联网资源或判分逻辑变更。
- **修改原因**：内联展开会挤压题面与工作台上下文，类似牛客的全高抽屉让选题成为专注的临场操作；动画让展开、收起和重开在空间上可理解，并需在动画被打断时仍保持状态正确。减少动态偏好与显式清理保证不同操作速度下都可用。

### 环节 O 验证记录

- 题单抽屉专项检查（Edge CDP，离线打开最终构建产物）：20/20 项通过。涵盖默认收起、左栏全高覆盖、遮罩压暗、7 组 24 题与真实进度、靠后当前题自动居中滚动、选题后换关并执行 SQL、当前题保留草稿、Esc、遮罩点击、暗色主题、1280×720 内部滚动，以及 390×844 移动端展开、滚动、选题与自动收起；无未捕获异常、无外部请求。
- 动效专项检查：8/8 项通过。展开时计算动画为 `bank-fade-in` 240ms、`bank-unfold` 340ms、`bank-content-in` 380ms；收起时切换为 `bank-fade-out` 230ms、`bank-fold` 230ms，内容入场动画停止。验证收起动画尚未完成时重开能重新播放展开动画、取消旧定时器并在 1.4s 后仍保持打开；验证减少动态效果偏好下三类动画均为 `none` 且关闭后节点即时清理。
- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304；退出码 0。
- `npm run acceptance:offline`：Edge 159 离线验收 36/36 通过，无 console 错误、无非本地网络请求。
- `npm run build`：通过，最终 `dist/index.html` 约 2,040.66 kB（gzip 803.49 kB）。

## 环节 P：深色模式配色重做（墨蓝夜色）

- **时间**：2026-12-20
- **提示词原文**：
  1. 「这个深色界面看着有点不协调 为深色模式重新选择一个合适的色调」（附首页深色截图）
- **AI 输出摘要**：
  - 问题定位：浅色主题的粉彩卡片在深色下被直接压暗成高彩度的深绿、深紫、深粉、土黄与深蓝，五张大卡片各自为政；中性表面是纯灰，和这些带色相的卡片色温不一致；粉彩卡片上的标签、统计小块仍用深色卡片底，看起来像在色块上挖出的黑块。
  - 重新选择深色基调为「墨蓝夜色」：页面 `#0B1015`、卡片 `#131921`、次级表面 `#1B222B`、悬停 `#242C36`、激活 `#2E3743`，所有中性表面共用冷蓝色相；主色改为冷调纸白 `#E8EDF4`（沿用浅色墨黑主色的反相）；文字 `#E9EDF2` / `#A6AFBB` / `#7D8795`，边框 `#21272F`，选中文本 `#2C4462`；语义色、图表与代码高亮同步换到同一冷色温。
  - 把「卡片表面」与「粉彩强调色」拆成两组令牌：新增 `--surface-mint / pink / butter / lavender / sky`，浅色下直接引用原 `--tint-*`（像素不变），深色下沉入墨蓝家族、只保留很轻的色相倾向（`#1E2A28 / #2E2428 / #2A271D / #28252E / #1F292E`）；`--tint-*` 与 `--tint-*-deep` 仅用于标签、图标、小面积底色与不规则装饰色块，五色统一明度与彩度、只换色相（`#193C38 / #462C38 / #3E341B / #383148 / #1D3947`，深一档 `#174C46 / #593645 / #4F411D / #463C5C / #1F485B`）。
  - 新增 `--surface-on-tint` / `--surface-on-tint-hover` / `--tint-hover-filter`：粉彩卡片上的标签、统计小块、次要按钮、箭头圆钮在浅色下仍是白底，深色下改为 9% / 16% 半透明白，随所在卡片的底色带上各自色相；悬停滤镜在深色下由压暗改为提亮；`.bento-card.is-*`、首页与学习分析的建议行改用 `--surface-*`；首页当前关卡圆点的留白环改用 `--surface-mint`。
  - 细节修正：`select.field` 的下拉箭头在深色下改用次要文字色描边；`::selection` 改走 `--selection-bg`。
  - `ui_design.md` 色彩系统补充深色主题色值与使用约定。
- **人工修改内容**：用户仅提供截图并指出深色不协调、要求重新选色调，未直接改写代码。方案先后对比了三版深色取值（多色夜用高亮 → 低彩度表面 + 彩色强调 → 墨蓝表面 + 强调色分离），最终选择第三版，并逐页截图核对首页、学习分析、实训闯关、知识手册、错题本、设置弹窗与学习助手面板。
- **修改比例**：修改 `src/assets/base.css`（新增 6 个令牌、重写深色令牌块）、`src/assets/main.css`（卡片表面、标签浮层、深色下拉箭头）、`src/views/HomeView.vue`、`src/views/AnalysisView.vue`、`src/views/ManualView.vue`、`ui_design.md` 并追加本记录；无新增依赖、无业务逻辑与判分改动，浅色主题取值不变。
- **修改原因**：深色下大面积低明度多色块会显得脏且互不关联；把彩色收进小面积强调与装饰，让大面积表面统一在同一冷色家族，既保留「墨黑 + 粉彩」的品牌识别，又让深色界面像一个整体。

### 环节 P 验证记录

- 深色主题逐页核对（Edge CDP，离线打开构建产物，1440×900，收起侧栏）：首页顶部 / 学习概览 / 快捷入口 / 底部备份与数据说明、学习分析指标卡与柱状图、学习助手面板、实训闯关工作台与题单抽屉及提示条、知识手册、错题本、设置弹窗共 15 张截图，另放大核对主卡片与快捷入口细节；无未捕获异常、无外部请求。
- 浅色回归（同一脚本在改动前后构建上各截 12 张浅色截图，开启减少动态效果）：10 张逐字节一致；实训闯关 2 张仅 28 / 1,296,000 像素存在最大 13 级的文字抗锯齿差异，无颜色或布局变化。
- 对比度抽检（WCAG）：主要文字对五张卡片表面 12.6–12.8，次要文字 6.46–6.56（浮层小块上 4.9–5.1），`--ink-soft` 8.78–8.92，主按钮 15.7，成功 / 失败 / 警告文字对其底色 6.6–8.1，粉彩标签上主要文字 10.2–10.7。
- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304；退出码 0。
- `npm run acceptance:offline`：Edge 159 离线验收 36/36 通过，无 console 错误、无非本地网络请求。
- `npm run build`：通过，`dist/index.html` 约 2,100.70 kB（gzip 824.17 kB）。

## 环节 Q：深色模式改为 Material You 配色

- **时间**：2026-12-20
- **提示词原文**：
  1. 「将深色模式的配色改成Material You配色风格」
- **AI 输出摘要**：
  - 深色主题整体改为 Material 3（Material You）深色方案：中性表面带 305° 紫调，按 surface container 阶梯取 `#141218`（页面）/ `#1D1B20`（卡片）/ `#211F26`（次级表面）/ `#2B2930`（悬停）/ `#36343B`（激活）；主色为 M3 紫色 `#D0BCFF`（tone 80），按钮文字 `#381E72`（tone 20）；文字 `#E6E0E9` / `#CAC4D0` / `#938F99`，边框 `#49454F` / `#2B2930`。
  - 五张粉彩卡片映射为 M3 色调容器（tone 30）：薄荷 `#00513D`、粉 `#633B48`（M3 基线 tertiaryContainer）、奶油 `#564500`、淡紫 `#4F378B`（M3 基线 primaryContainer）、天蓝 `#004C6E`；标签与小面积底色共用同一档容器色，装饰色取 tone 50（`#2C856A / #9A6979 / #8C7528 / #7F67BE / #007FB4`）。
  - 新增容器 on 色令牌 `--on-{mint,pink,butter,lavender,sky}`（tone 90）、`--on-*-label`（tone 86）、`--on-*-soft`（tone 80）；在 `main.css` 中以 `[data-theme='dark'] .bento-card.is-*` 为五类色调容器卡片覆写 `--text-1 / --text-2 / --text-3 / --ink-soft`，卡内标题、正文、次要说明、图标自动取各自容器的 on 色，浮层小块上的小字保持 4.6 以上对比度。
  - 语义色按同一 tone 规则重配：成功 `#80D7B8 / #00513D`，警告 `#E1C473 / #564500`，错误 `#F2B8B5 / #8C1D18`（M3 基线 errorContainer），边框取各自 tone 50；图表柱与代码关键字改用主色 `#D0BCFF`，字符串、数字、类型分别取薄荷、奶油、天蓝的 tone 80；`--selection-bg` 改为 32% 主色叠加，`--focus-ring` 改为主色光晕，深色下拉箭头描边改为 `#CAC4D0`。
  - `ui_design.md` 深色主题章节由「墨蓝夜色」更新为 Material You 色值与 tone 规则说明。
- **人工修改内容**：用户仅提出改为 Material You 风格，未直接改写代码。方案按 M3 的 tone 30 / 50 / 80 / 86 / 90 规则重新推导五套色相（薄荷、粉、奶油、淡紫、天蓝），对比了多组色相与彩度后选定当前取值，并逐页截图核对首页、学习分析、实训闯关、题单抽屉、提示条、知识手册、错题本、设置弹窗与学习助手面板。
- **修改比例**：修改 `src/assets/base.css`（重写 `[data-theme='dark']` 令牌块并新增 15 个 on 色令牌）、`src/assets/main.css`（五类色调容器卡片的深色 on 色覆写、深色下拉箭头）、`ui_design.md` 并追加本记录；无新增依赖、无业务逻辑与判分改动，浅色主题未改。
- **修改原因**：Material You 以种子色推导出的 tonal palette 组织界面，明度（tone）而非色相承担层级；把深色界面统一到这套规则下，卡片、标签、文字、语义色与图表共享同一明度阶梯，既保留原有粉彩卡片的功能分区，又获得 Material You 特有的紫调中性表面、薰衣草主色与色调容器观感。

### 环节 Q 验证记录

- 深色主题逐页核对（Edge CDP，离线打开构建产物，1440×900，收起侧栏，减少动态效果）：首页顶部 / 学习概览 / 快捷入口 / 底部备份与数据说明、学习分析指标卡与柱状图、学习助手面板、实训闯关工作台与提交结果 / 题单抽屉 / 提示条、知识手册、错题本、设置弹窗共 19 张截图，另放大核对主卡片、知识手册横幅、助手面板、悬浮按钮与顶栏状态；无未捕获异常、无外部请求。
- 对比度抽检（WCAG）：主要文字对页面 / 卡片 / 次级表面 14.35 / 13.17 / 9.56，次要文字对卡片 10.02，弱化文字对卡片 5.39；主色对卡片 10.02，主按钮文字对主色 7.71；五类容器上主文字 7.20–7.26、次要文字 5.18–5.49，10% 白浮层上主文字 5.41–5.61、浮层小字 4.62–4.74；成功 / 错误 / 警告文字对其底色 5.34–5.49；标签文字对五类容器底色 7.17–7.22。
- `npm test`：关卡 175/175 断言、130/130 检查；统计 59/59；备份 52/52；知识手册 304/304；退出码 0。
- `npm run acceptance:offline`：Edge 159 离线验收 36/36 通过，无 console 错误、无非本地网络请求。
- `npm run build`：通过，`dist/index.html` 约 2,101.83 kB（gzip 824.37 kB）。

## 环节 R：深色模式粉彩卡片改为浅色容器

- **时间**：2026-12-20
- **提示词原文**：
  1. 「改的太丑了，把这个亮色部分替换成浅色 框里面的字改成对应色相的深色文字 外面白色的字颜色不变」
- **AI 输出摘要**：
  - 保留 Material You 深色基底（紫调中性表面、薰衣草紫主色、深色界面上的浅色文字与语义色全部不变），只重做五张粉彩卡片：`--surface-*` 由 tone 30 深色容器改为 tone 90 浅色容器（薄荷 `#B8EED9`、粉 `#FFD9E4`、奶油 `#F4E1B5`、淡紫 `#E9DDFF`、天蓝 `#CAE6FF`）。
  - `--on-*` 由浅色 on 色改为同色相深色：主文字 tone 10（`#002117 / #3B051E / #231B00 / #1D1244 / #001E2F`），次要文字与强调 tone 30（`#00513D / #6E3449 / #544516 / #4B3594 / #004C6E`），弱化文字 tone 40（`#126B53 / #884C61 / #6D5D2C / #664DAF / #006590`），新增 `--on-*-strong`（tone 35）作为主按钮悬停；新增 `--deco-*`（tone 80）作为浅色卡片里的装饰色。
  - `[data-theme='dark'] .bento-card.is-*` 覆写补齐卡片内整套令牌：`color`、`--text-1/2/3`、`--ink-soft`、`--primary*`、`--on-primary: #ffffff`、`--surface-on-tint: #ffffff`（悬停 62% 白）、`--track`、`--track-tint`、`--border*`、`--bg-*`、`--shadow-btn`、`--focus-ring`、`--selection-bg`、`--tint-hover-filter` 与 `--tint-*-deep`，卡内进度条、进度环、主按钮与标题波浪线、进度环衬底自动改用同色相深色与浅色装饰；卡片本身补 `color: var(--text-1)`，修正快捷入口标题继承正文浅色的问题。
  - 学习建议与推荐练习两处小行原用 `--surface-mint` 作底色，改用 `--tint-mint`，继续留在深色界面上配浅色文字；`--tint-*` 与 `--tint-*-deep` 的深色取值保留给卡片外的标签、图标与装饰。
  - `ui_design.md` 深色主题章节更新为浅色容器与深色 on 色色值。
- **人工修改内容**：用户指出上一版深色容器卡片太丑，要求把亮色块换成浅色、框内文字改成对应色相深色、框外浅色文字不动；未直接改写代码。按 M3 tone 规则重新计算浅色容器（tone 90）、深色文字（tone 10 / 30 / 40 / 35）与浅色装饰（tone 80），并逐页截图核对。
- **修改比例**：修改 `src/assets/base.css`（重写深色 `--surface-*`、`--on-*`，新增 `--on-*-strong` 与 `--deco-*`）、`src/assets/main.css`（深色卡片内令牌覆写块）、`src/views/HomeView.vue` 与 `src/views/AnalysisView.vue`（建议行底色改用 `--tint-mint`）、`ui_design.md` 并追加本记录；无新增依赖、无业务逻辑与判分改动，浅色主题取值不变。
- **修改原因**：深色界面里五块高彩度深色卡片彼此抢眼、显脏；把卡片恢复为浅色便签、文字与进度改用对应色相的深色，既保留粉彩分区识别，又让卡片与深色背景形成清晰层次，卡片之外的深色界面与浅色文字保持原样。

### 环节 R 验证记录

- 深色主题逐页核对（Edge CDP，离线打开构建产物，1440×900，收起侧栏，减少动态效果）：首页顶部 / 学习概览 / 快捷入口 / 底部备份与数据说明、学习分析指标卡与柱状图、实训闯关工作台与题单抽屉、知识手册、错题本共 8 张截图；无未捕获异常。
- 对比度抽检（WCAG）：五张浅色容器上主文字 13.23–13.30、次要文字 7.20–7.27、弱化文字 4.99–5.01，白色浮层上次要文字 9.30–9.39、弱化文字 6.43–6.47，主按钮白字对其底色 7.76–7.80，装饰色对容器底色 1.32；卡片之外的深色表面、浅色文字与语义色沿用上一版取值。
- `npm test`：全部通过（统计 59/59、备份 52/52、知识手册 304/304、关卡回归通过，退出码 0）。
- `npm run acceptance:offline`：Edge 159 离线验收 36/36 通过，无 console 错误、无非本地网络请求。
- `npm run build`：通过，`dist/index.html` 约 2,103.49 kB（gzip 824.69 kB）。
