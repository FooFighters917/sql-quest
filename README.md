# SQL Quest · 智数闯关

数据库交互式学习助手（“天翼杯”TeleAgent 学习创新大赛 · 学习创新赛道）。
纯前端离线单页应用，解压后双击 `index.html` 即可使用，无需服务器、无需联网、无需注册。

## 功能
- SQL 实训闯关：24 道关卡，基础/进阶/综合三级，真实执行 SQL 并自动判分
- SQL 知识手册：7 类知识点，支持搜索与跳转练习
- 错题复练：错误自动收录，复练通过更新掌握状态
- 学习分析：完成率、正确率、薄弱知识点，全部由真实记录派生
- 结果可视化：查询结果表格 + Chart.js 柱状图

## 技术栈
Vue 3 · Vite · Vue Router（Hash 模式）· Pinia · sql.js（WebAssembly）·
IndexedDB · Chart.js · CodeMirror 6

## 快速开始
```bash
npm install      # 安装依赖
npm run dev      # 开发服务器 http://localhost:5173
npm run build    # 构建离线单文件到 dist/