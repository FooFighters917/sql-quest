# AGENTS.md

> 本文件是面向 AI 编码助手的项目上下文与约束说明。

---

## 1. Project Overview（项目基础信息）

**项目名称**：SQL Quest · 智数闯关——数据库交互式学习助手
**交付形态**：纯前端离线单页应用。最终交付物为**单个可双击打开的 HTML 文件**，不依赖服务器、不依赖网络、不要求注册。

**技术栈**

| 层 | 选型 | 说明 |
|---|---|---|
| 框架 | Vue 3（Composition API） | 组织多模块联动页面 |
| 构建 | Vite + `vite-plugin-singlefile` | 将全部 JS/CSS/资源内联为单 HTML |
| 路由 | Vue Router（`createWebHashHistory`） | Hash 模式是 `file://` 下页面跳转的唯一可行方式 |
| 状态 | Pinia | 学习进度、错题、统计的单一数据源 |
| SQL 引擎 | sql.js（SQLite 编译为 WebAssembly） | 运行于 Web Worker，WASM 以 Base64 内联 |
| 持久化 | IndexedDB + JSON 导出/导入 | 学习记录本地存储与备份 |
| 可视化 | Chart.js（按需引入） | 仅用于增强图表，表格是核心能力 |
| 编辑器 | CodeMirror 6（离线打包） | SQL 语法高亮 |

**包管理器与版本要求**
- 包管理器：**npm**（锁文件 `package-lock.json` 必须提交）
- Node.js：**≥ 20.19**（Vite 要求，低于此版本构建会失败）
- 禁止使用 yarn / pnpm 混装，避免依赖树不一致

**关键约束（违反即视为错误实现）**

1. **禁止任何形式的网络请求**：不得使用 CDN、外部字体、外部图标库、远程 API、在线图片。所有资源必须本地打包或内联。
2. **禁止使用 `createWebHistory`**：路由必须使用 `createWebHashHistory`，否则 `file://` 下双击白屏。
3. **禁止将 SQL 执行放在主线程**：所有 SQL 执行必须经 Web Worker 封装，主线程不得直接调用 sql.js。
4. **禁止以 SQL 文本比对作为判分依据**：判分必须基于结果集比对，等价写法必须被认可。
5. **禁止硬编码或预设学习统计**：完成率、正确率、知识点掌握度必须由 Pinia 中的真实记录派生，空状态必须显示明确的“数据不足”提示。
6. **禁止在 `views` 中直接 `import` sql.js 或直接操作 IndexedDB**：必须经 `engine` / `storage` 层。
7. **禁止 WASM 通过 URL 加载**：WASM 必须以 Base64 内联，`locateFile` 返回解码后的 `ArrayBuffer`，不得返回任何 URL。
8. **禁止忽略 TeleAgent 过程记录**：每个核心开发环节完成后须在 `docs/teleagent-log.md` 追加记录，事后补写不计入有效过程。
9. **禁止在代码中生成日志类注释**：开发过程中修改文件或创建文件后不得生成, 携带或保留日志类注释

---

## 2. Setup & Development（环境搭建与开发流程）

**依赖安装**

```bash
npm install
```

依赖变更后提交更新的 `package-lock.json`。CI 或答辩机器上使用 `npm ci` 保证可复现安装。

**开发命令**

```bash
npm run dev        # 开发服务器，默认 http://localhost:5173
npm run build      # 构建离线单文件到 dist/
```

**离线验证（必须掌握，不可省略）**

```bash
npm run build
# 然后直接在文件管理器中双击 dist/index.html
```

⚠️ **`npm run preview` 走 HTTP 协议，会绕过 `file://` 的安全限制，不能用于验证离线能力。** 唯一可靠的离线验证方式是构建后双击产物文件，并在断网状态下操作五大模块。

**数据初始化说明**

- 本项目**没有独立数据库服务**。每道关卡初始化时，通过 sql.js 在浏览器内存中创建独立的 SQLite 数据库实例，执行该关卡的建表语句与种子数据。
- 关卡数据（schema、seedData、参考答案、判分规则）统一存放在 `src/data/` 下，以声明式配置组织，新增关卡无需修改引擎代码。
- 用户学习记录存于 IndexedDB，数据库名与版本号变更需同步更新迁移逻辑，禁止直接清空用户数据。

**禁止的开发操作**

- 禁止在 `dist/` 内手动修改任何文件（构建产物，会被下次构建覆盖）
- 禁止直接删除或重建用户 IndexedDB（会破坏学习记录与错题本）
- 禁止在未更新 `docs/teleagent-log.md` 的情况下开始下一个核心环节

---

## 3. Testing Guidelines（测试规范）

**测试框架**：Vitest（与 Vite 同源，零额外配置成本）

**测试命令**

```bash
npm run test           # 单次运行全部测试
npm run test:watch     # 监听模式，开发时使用
npm run test:coverage  # 生成覆盖率报告
```

**覆盖率要求**

- 判分引擎（`src/engine/judge`）：**≥ 90%**（核心逻辑，必须覆盖等价写法、部分正确、错误分类、空结果等场景）
- 存储层（`src/storage`）：**≥ 80%**（覆盖保存、读取、导出、导入、版本迁移）
- 统计派生（Pinia 中派生指标）：**≥ 80%**
- UI 组件与视图：不强制覆盖率，但关键交互（执行、提交、重置、查看答案）须有行为测试
- 整体门槛：**≥ 80%**

**测试编写要求**

- 判分引擎的测试必须包含**至少 3 种等价写法**（如 JOIN vs 子查询、WHERE vs HAVING、不同列别名）均判对的用例
- 必须包含**错误输入不崩溃**的用例：语法错误、对象不存在、结果列不符、结果行不符、超时
- 必须包含**统计空状态**的用例：无任何记录时不得返回虚构数值
- 新增关卡时必须为其补充至少一条判分回归测试（用该关的参考答案与一条错误写法各跑一次）

**禁止事项**

- 禁止跳过（`skip`）、注释掉或删除失败的测试来“让流水线变绿（隐藏报错）”
- 禁止修改测试预期结果去迁就实现错误；若确属需求变更，须先更新需求理解并在提交信息中说明
- 禁止在测试中依赖真实网络、外部服务或非确定性的当前时间（时间相关逻辑须可注入时钟）

---

## 4. Code Style（代码风格）

**ESLint / Prettier**

- 使用项目内置的 ESLint 配置（`eslint-plugin-vue` + `eslint:recommended`），提交前必须通过 `npm run lint`
- Prettier 格式化：单引号、无分号、2 空格缩进、行宽 100
- 禁止通过 `// eslint-disable` 大范围关闭规则；单行豁免须注明原因

**类型与数据结构定义**

- 项目使用 **JavaScript**（非 TypeScript），但**所有跨模块传递的数据结构必须用 JSDoc 注释声明**，尤其是：
  - 关卡配置（`LevelConfig`）
  - 判分结果（`JudgeResult`）
  - 学习记录（`LearningRecord`）
  - 错题条目（`MistakeEntry`）
- 枚举类取值（如难度、掌握状态、错误分类）使用**冻结的常量对象**，禁止在业务代码中硬编码字符串字面量

**命名规范**

| 类别 | 规范 | 示例 |
|---|---|---|
| 组件文件 | PascalCase | `SqlEditor.vue`、`ResultTable.vue` |
| 组合式函数 | camelCase，`use` 前缀 | `useSqlEngine.js`、`useJudge.js` |
| Pinia store | camelCase，`useXxxStore` | `useProgressStore.js` |
| 普通变量/函数 | camelCase | `parseResultSet`、`currentLevelId` |
| 常量 | SNAKE_CASE 全大写 | `EXEC_TIMEOUT_MS`、`ERROR_TYPES` |
| 关卡 ID | snake_case，`难度_知识点_序号` | `basic_where_01`、`advanced_join_03` |
| CSS 类名 | kebab-case，模块前缀 | `quest-task-panel`、`handbook-search` |
| IndexedDB 对象仓库 | camelCase | `learningRecords`、`mistakeEntries` |

**示例：关卡配置的 JSDoc 声明**

```javascript
/**
 * @typedef {Object} LevelConfig
 * @property {string} id                 唯一标识，格式 难度_知识点_序号
 * @property {'basic'|'advanced'|'comprehensive'} difficulty 难度级别
 * @property {string} knowledgePoint     知识点标签，须与知识手册条目对应
 * @property {string} background         任务背景描述
 * @property {string} task               任务目标与操作要求
 * @property {string} schema             建表语句
 * @property {string} seedData           种子数据 INSERT 语句
 * @property {string[]} referenceQueries 参考答案（至少一条，建议覆盖等价写法）
 * @property {ResultRules} resultRules   判分规则
 * @property {string[]} hints            提示（逐条递进）
 * @property {string} explanation        知识点解析
 */
```

**示例：判分结果结构**

```javascript
/**
 * @typedef {Object} JudgeResult
 * @property {'correct'|'partial'|'wrong'|'error'} status 判定状态
 * @property {string} message           面向初学者的反馈文案（不得直接抛原始报错）
 * @property {string} [errorType]       error 状态下的错误分类
 * @property {Object} [expected]        预期结果摘要，用于对照展示
 * @property {Object} [actual]          学生结果摘要
 */
```

---

## 5. Never Rules（禁止事项）

**目录与产物**

- 禁止手动修改 `dist/`、`node_modules/`、`.vite/` 等生成目录
- 禁止将 `dist/` 提交进版本库（通过 `.gitignore` 排除，交付时单独打包压缩包）
- 禁止在项目根目录散落临时测试文件；调试脚本放入 `scripts/` 并在完成后清理

**代码层面**

- 禁止使用 `any`（如后续引入 TypeScript）；JSDoc 中禁止用 `*` 类型敷衍结构
- 禁止内联 `style=""` 破坏主题统一；样式写入对应组件的 `<style scoped>` 或全局主题文件
- 禁止在组件内直接写 `fetch`、`XMLHttpRequest`、`import()` 远程 URL
- 禁止在 `views` / `components` 中直接 `import initSqlJs from 'sql.js'`
- 禁止在 `views` / `components` 中直接 `indexedDB.open(...)`，必须走 `src/storage`
- 禁止在业务代码中拼接 SQL 字符串后直接在**主线程**执行

**判分与统计**

- 禁止以“学生 SQL 与参考答案字符串相等”作为判定正确的条件
- 禁止按列位置盲目比对而不读取关卡的 `resultRules`（列顺序、别名容忍、排序敏感性须按配置处理）
- 禁止在学习分析中返回任何硬编码的示例数字或演示数据
- 禁止在记录不足时输出“暂无数据”以外的任何推断性结论

**跨层依赖**

- 依赖方向必须为：`views/components → stores → engine / storage / data`
- 禁止 `engine` 反向依赖 `views` 或 `stores`
- 禁止 `storage` 依赖 `engine`（存储层不应感知 SQL 执行细节）
- 禁止跨层调用：视图不得绕过 store 直接写 storage

**过程记录**

- 禁止在 `docs/teleagent-log.md` 中补写、伪造或美化 AI 使用记录
- 禁止将“未使用 TeleAgent 完成”的环节登记为 AI 生成

---

## 6. Conventions & Collaboration（约定与协作）
用于在输出文本末尾提供commit参考建议,本项目仅一个main主分支和develop副分支

**Commit 规范**（Conventional Commits）

```
<type>(<scope>): <subject>

type:  feat | fix | docs | style | refactor | test | chore | perf
scope: engine | judge | storage | quest | handbook | mistakes | analysis | layout | data | docs
```

示例：

```
feat(judge): 支持一关多参考答案与等价写法判定
fix(engine): 修复超时后 Worker 未重建导致后续查询失败
docs(teleagent-log): 记录判分引擎环节的提示词与人工修改
```

要求：一次提交只做一件事；涉及判分或存储逻辑变更时，必须同时提交对应测试。

**分支与合并**

- 主分支 `main` 保持可构建、可双击运行
- 功能分支命名 `feat/<scope>-<简短描述>`，合并前须通过 `npm run lint`、`npm run test`、`npm run build` 三连
- 合并前必须执行一次**双击离线验证**，并在 PR 描述中注明验证结果

**部署与交付流程**

1. `npm run lint && npm run test && npm run build`
2. 双击 `dist/index.html`，断网状态下逐项验证五个模块
3. 将 `dist/` 内容压缩为交付压缩包（不含源码，或按赛事要求附源码）
4. 更新 `README.md` 中的版本与功能状态
5. 确认 `docs/` 下交付材料齐全：设计文档、操作说明、演示视频、AI 制作过程说明、`teleagent-log.md`

**安全与隐私注意事项**

- 禁止收集或存储真实姓名、学号、身份证号等任何个人身份信息
- 内置数据中的个人信息必须脱敏；采用合成数据时须在数据文件与界面上明确标注“合成教学样例”
- 禁止将用户学习记录上传至任何服务；所有数据仅存于本地 IndexedDB
- 禁止在代码、注释、提交信息中写入任何密钥、令牌或账号信息
- 导出备份文件仅包含学习记录，不得夹带其他用户数据

**文档同步约定**

- 修改硬约束（尤其第 1、5 节）时，必须同步更新本文件与 `README.md`
- 新增关卡或知识点时，同步更新 `src/data/` 配置与知识手册条目，保持标签一致
- 每个核心环节完成后追加 `docs/teleagent-log.md`，格式：环节名称 / 提示词原文 / AI 输出摘要 / 人工修改内容 / 修改比例 / 修改原因