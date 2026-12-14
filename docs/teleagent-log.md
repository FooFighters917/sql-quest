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
