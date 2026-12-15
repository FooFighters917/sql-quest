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

