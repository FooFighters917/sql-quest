import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distIndex = path.join(rootDir, 'dist', 'index.html')
const fileUrl = pathToFileURL(distIndex).href
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const browserCandidates = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)

const browserPath = browserCandidates.find((candidate) => existsSync(candidate))
if (!browserPath) {
  console.error('未找到可用的 Chromium 内核浏览器，可通过 BROWSER_PATH 指定浏览器路径')
  process.exit(1)
}
if (!existsSync(distIndex)) {
  console.error('未找到 dist/index.html，请先执行 npm run build')
  process.exit(1)
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

class Cdp {
  constructor(url) {
    this.nextId = 1
    this.pending = new Map()
    this.errors = []
    this.requests = []
    this.ws = new WebSocket(url)
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve
      this.ws.onerror = reject
    })
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.id) {
        const pending = this.pending.get(message.id)
        if (!pending) return
        this.pending.delete(message.id)
        if (message.error) pending.reject(new Error(message.error.message))
        else pending.resolve(message.result)
        return
      }
      if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(message.params.exceptionDetails?.text || '未捕获异常')
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        this.errors.push(
          message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '),
        )
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        this.errors.push(message.params.entry.text)
      }
      if (message.method === 'Network.requestWillBeSent') {
        this.requests.push(message.params.request.url)
      }
    }
  }

  async send(method, params = {}) {
    await this.ready
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text ||
          '页面脚本执行失败',
      )
    }
    return result.result.value
  }

  async waitFor(expression, label, timeoutMs = 20000) {
    const startedAt = Date.now()
    let lastError = null
    while (Date.now() - startedAt < timeoutMs) {
      try {
        if (await this.evaluate(expression)) return true
      } catch (error) {
        lastError = error
      }
      await sleep(120)
    }
    throw new Error(
      `等待超时：${label}${lastError ? `（${lastError.message}）` : ''}`,
    )
  }
}

const checks = []
function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail })
  if (condition) {
    console.log(`PASS ${name}`)
  } else {
    console.error(`FAIL ${name}${detail ? `：${detail}` : ''}`)
  }
}

const port = await freePort()
const profileDir = mkdtempSync(path.join(os.tmpdir(), 'sql-quest-edge-'))
const downloadDir = mkdtempSync(path.join(os.tmpdir(), 'sql-quest-download-'))
const child = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--mute-audio',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--remote-allow-origins=*',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

let cdp = null
let browserVersion = ''

async function clickButton(label, exact = false) {
  const comparison = exact
    ? `=== ${JSON.stringify(label)}`
    : `.includes(${JSON.stringify(label)})`
  const clicked = await cdp.evaluate(`(() => {
    const normalize = (value) => String(value || '').replace(/\\s+/g, ' ').trim()
    const target = [...document.querySelectorAll('button')].find((button) =>
      normalize(button.textContent) ${comparison}
    )
    if (!target) return false
    target.click()
    return true
  })()`)
  if (!clicked) throw new Error(`未找到按钮：${label}`)
}

async function waitButtonEnabled(label) {
  await cdp.waitFor(
    `(() => {
      const normalize = (value) => String(value || '').replace(/\\s+/g, ' ').trim()
      const target = [...document.querySelectorAll('button')].find((button) =>
        normalize(button.textContent).includes(${JSON.stringify(label)})
      )
      return Boolean(target) && !target.disabled
    })()`,
    `按钮可用：${label}`,
  )
}

async function setEditorSql(sql) {
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'SQL 编辑器')
  await waitButtonEnabled('提交答案')
  await cdp.evaluate("(() => { document.querySelector('.cm-content').focus(); return true })()")
  await cdp.send('Input.insertText', { text: sql })
  await sleep(200)
  const editorText = await cdp.evaluate("document.querySelector('.cm-content')?.innerText || ''")
  const normalizedEditor = editorText.replace(/\s+/g, ' ').trim()
  const normalizedSql = sql.replace(/\s+/g, ' ').trim()
  check(`编辑器输入成功（${normalizedSql.slice(0, 24)}…）`, normalizedEditor.includes(normalizedSql))
}

async function submitSqlAndWait(sql, expectedTitle) {
  await setEditorSql(sql)
  await clickButton('提交答案')
  await cdp.waitFor(
    `document.querySelector('.quest-feedback-title')?.textContent.includes(${JSON.stringify(
      expectedTitle,
    )})`,
    `判定结果：${expectedTitle}`,
    30000,
  )
}

async function navigate(hash) {
  await cdp.send('Page.navigate', { url: `${fileUrl}${hash}` })
}

async function metrics() {
  return cdp.evaluate(`Object.fromEntries(
    [...document.querySelectorAll('.analysis-metric')].map((card) => [
      card.querySelector('.analysis-metric-label')?.textContent.trim(),
      {
        value: card.querySelector('.analysis-metric-value')?.textContent.trim(),
        detail: card.querySelector('.analysis-metric-detail')?.textContent.trim(),
      },
    ])
  )`)
}

async function waitAnalysis() {
  await cdp.waitFor("!!document.querySelector('.analysis-page')", '学习分析页面')
  await cdp.waitFor(
    "document.querySelector('.analysis-metric') || document.querySelector('.empty-state')",
    '分析页指标或空态',
  )
}

try {
  let target = null
  for (let attempt = 0; attempt < 100 && !target; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await response.json()
      target = list.find((entry) => entry.type === 'page')
    } catch {}
    if (!target) await sleep(200)
  }
  if (!target) throw new Error('浏览器调试端口未就绪')

  cdp = new Cdp(target.webSocketDebuggerUrl)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')
  await cdp.send('Log.enable')
  browserVersion = await cdp
    .send('Browser.getVersion')
    .then((info) => info.product)
    .catch(() => browserPath)

  await cdp.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  })

  await navigate('#/analysis')
  await cdp.waitFor("!!document.querySelector('.app-shell')", '应用挂载')
  await waitAnalysis()
  check(
    '空态：分析页在无提交时显示“数据不足”',
    await cdp.evaluate(
      "document.querySelector('.empty-state')?.innerText.includes('数据不足') === true",
    ),
  )
  check(
    '空态：分析页不渲染任何指标卡与图表',
    (await cdp.evaluate(
      "document.querySelectorAll('.analysis-metric').length + document.querySelectorAll('.bar-chart-canvas').length",
    )) === 0,
  )

  await navigate('#/quest?level=basic_select_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", '闯关页编辑器')
  await waitButtonEnabled('执行查询')
  await setEditorSql('SELECT * FROM students')
  await clickButton('执行查询')
  await cdp.waitFor(
    "(() => { const text = document.querySelector('.quest-result-bar')?.innerText || ''; return text.includes('10 行') && text.includes('6 列') })()",
    '查询返回 10 行 6 列',
    20000,
  )
  check(
    '执行查询：结果表格显示 10 行 6 列',
    (await cdp.evaluate("document.querySelectorAll('.quest-result-table tbody tr').length")) ===
      10,
  )
  await clickButton('提交答案')
  await cdp.waitFor(
    "document.querySelector('.quest-feedback-title')?.textContent.includes('判定通过')",
    '基础关判定通过',
    30000,
  )
  check(
    '提交答案：基础关判定通过并标记已通过',
    await cdp.evaluate(
      "document.querySelector('.quest-task-meta .tag.is-success')?.textContent.includes('已通过') === true",
    ),
  )

  await navigate('#/analysis')
  await waitAnalysis()
  let current = await metrics()
  check('分析（1 次提交）：完成率 4.2%（1 / 24）', current['完成率']?.value === '4.2%' && current['完成率']?.detail === '1 / 24 关已通过', JSON.stringify(current['完成率']))
  check('分析（1 次提交）：正确率 100%（1 / 1）', current['正确率']?.value === '100%' && current['正确率']?.detail === '1 / 1 次提交通过', JSON.stringify(current['正确率']))
  check('分析（1 次提交）：累计提交 1', current['累计提交']?.value === '1', JSON.stringify(current['累计提交']))
  check('分析（1 次提交）：错题掌握率显示暂无错题', current['错题掌握率']?.value === '暂无错题', JSON.stringify(current['错题掌握率']))
  await cdp.waitFor(
    "document.querySelectorAll('.bar-chart-canvas canvas').length >= 2",
    'Chart.js 柱状图渲染',
  )
  // 柱形颜色取自 --chart-bar 令牌，按颜色匹配像素，避免和文字、网格线混淆
  const barPixels = `((canvas) => {
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--chart-bar').trim()
    const match = /^#([0-9a-f]{6})$/i.exec(bar)
    const target = match
      ? [0, 2, 4].map((start) => parseInt(match[1].slice(start, start + 2), 16))
      : [31, 35, 40]
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let colored = 0
    for (let index = 0; index < pixels.length; index += 4) {
      if (
        pixels[index + 3] > 0 &&
        Math.abs(pixels[index] - target[0]) <= 12 &&
        Math.abs(pixels[index + 1] - target[1]) <= 12 &&
        Math.abs(pixels[index + 2] - target[2]) <= 12
      ) {
        colored += 1
      }
    }
    return colored
  })`
  // 入场动画期间柱形高度从 0 增长，等柱形画完再统计
  await cdp.waitFor(
    `[...document.querySelectorAll('.bar-chart-canvas canvas')].length >= 2 && [...document.querySelectorAll('.bar-chart-canvas canvas')].every((canvas) => ${barPixels}(canvas) >= 50)`,
    '柱状图柱形绘制完成',
  )
  const chartSummary = await cdp.evaluate(`([...document.querySelectorAll('.bar-chart-canvas canvas')].map((canvas) => {
    const rect = canvas.getBoundingClientRect()
    return { width: canvas.width, height: canvas.height, cssWidth: rect.width, cssHeight: rect.height, colored: ${barPixels}(canvas) }
  }))`)
  check(
    '分析：Chart.js 按需加载并绘制两张柱状图',
    chartSummary.length >= 2 &&
      chartSummary.every((chart) => chart.width > 0 && chart.height > 0 && chart.cssWidth > 0),
    JSON.stringify(chartSummary),
  )
  check(
    '分析：柱状图包含真实绘制的柱形像素',
    chartSummary.every((chart) => chart.colored >= 50),
    JSON.stringify(chartSummary.map((chart) => chart.colored)),
  )
  check(
    '分析：图表组件无加载错误提示',
    (await cdp.evaluate("document.querySelectorAll('.bar-chart-error').length")) === 0,
  )
  check(
    '分析：知识点明细表含基础查询 1 / 3',
    await cdp.evaluate(
      "[...document.querySelectorAll('.analysis-table tbody tr')].some((row) => row.innerText.includes('基础查询') && row.innerText.includes('1 / 3') && row.innerText.includes('33.3%'))",
    ),
  )
  check(
    '分析：最近提交记录显示单表全列查询通过',
    await cdp.evaluate(
      "[...document.querySelectorAll('.analysis-table tbody tr')].some((row) => row.innerText.includes('单表全列查询') && row.innerText.includes('通过'))",
    ),
  )

  await navigate('#/quest?level=basic_select_02')
  await cdp.waitFor("!!document.querySelector('.cm-content')", '第二关编辑器')
  await submitSqlAndWait('SELECT name FROM students', '判定未通过')
  await navigate('#/wrong-book')
  await cdp.waitFor("!!document.querySelector('.wrongbook-page')", '错题本页面')
  await cdp.waitFor("!!document.querySelector('.wrongbook-card')", '错题卡片')
  check(
    '错题本：答错后自动收录并显示未掌握',
    await cdp.evaluate(
      "[...document.querySelectorAll('.wrongbook-card')].some((card) => card.innerText.includes('选择指定列') && card.innerText.includes('未掌握'))",
    ),
  )

  await navigate('#/quest?level=advanced_dml_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'DML 关卡编辑器')
  await submitSqlAndWait(
    "SELECT name, score + 2 AS score FROM students WHERE city = '北京' ORDER BY id",
    '判定未通过',
  )
  check(
    'DML 校验：只查询不修改会被判为未通过并提示数据修改未生效',
    await cdp.evaluate(
      "document.querySelector('.quest-feedback-text')?.textContent.includes('数据修改未按题目要求生效') === true",
    ),
  )

  await navigate('#/analysis')
  await waitAnalysis()
  await navigate('#/quest?level=advanced_dml_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'DML 关卡重新进入')
  await submitSqlAndWait(
    "UPDATE students SET score = score + 2 WHERE city = '北京'; SELECT name, score FROM students WHERE city = '北京' ORDER BY id",
    '判定通过',
  )
  check(
    'DML 关卡：真实修改数据后提交判为通过',
    true,
  )

  await navigate('#/analysis')
  await waitAnalysis()
  current = await metrics()
  check('分析（4 次提交）：完成率 8.3%（2 / 24）', current['完成率']?.value === '8.3%' && current['完成率']?.detail === '2 / 24 关已通过', JSON.stringify(current['完成率']))
  check('分析（4 次提交）：正确率 50%（2 / 4）', current['正确率']?.value === '50%' && current['正确率']?.detail === '2 / 4 次提交通过', JSON.stringify(current['正确率']))
  check('分析（4 次提交）：累计提交 4', current['累计提交']?.value === '4', JSON.stringify(current['累计提交']))
  check('分析（4 次提交）：错题掌握率 50%（1 / 2）', current['错题掌握率']?.value === '50%' && current['错题掌握率']?.detail === '1 条未掌握 / 共 2 条', JSON.stringify(current['错题掌握率']))
  check(
    '分析：数据定义与修改知识点掌握度为 1 / 5，错题未掌握 0 / 1',
    await cdp.evaluate(
      "[...document.querySelectorAll('.analysis-table tbody tr')].some((row) => row.innerText.includes('数据定义与修改') && row.innerText.includes('1 / 5') && row.innerText.includes('20%') && row.innerText.includes('0 / 1'))",
    ),
  )

  await cdp.send('Page.reload', { ignoreCache: true })
  await cdp.waitFor("!!document.querySelector('.app-shell')", '刷新后应用挂载')
  await waitAnalysis()
  current = await metrics()
  check(
    '持久化：刷新后 4 次提交与 2 关通过仍在',
    current['累计提交']?.value === '4' &&
      current['完成率']?.value === '8.3%' &&
      current['正确率']?.value === '50%',
    JSON.stringify(current),
  )

  await navigate('#/')
  await cdp.waitFor("!!document.querySelector('.backup-panel')", '首页备份面板')
  try {
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: downloadDir,
      eventsEnabled: true,
    })
  } catch {
    await cdp.send('Page.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: downloadDir,
    })
  }
  await clickButton('导出备份')
  await cdp.waitFor(
    "document.querySelector('.backup-status.is-success')?.textContent.includes('已导出') === true",
    '导出成功提示',
  )
  let exportedFile = null
  for (let attempt = 0; attempt < 80 && !exportedFile; attempt += 1) {
    const files = readdirSync(downloadDir).filter((name) => name.endsWith('.json'))
    const ready = files.find((name) => {
      const filePath = path.join(downloadDir, name)
      return existsSync(filePath) && statSync(filePath).size > 0
    })
    if (ready) exportedFile = path.join(downloadDir, ready)
    else await sleep(150)
  }
  let exported = null
  if (exportedFile) {
    try {
      exported = JSON.parse(readFileSync(exportedFile, 'utf8'))
    } catch {}
  }
  check('备份导出：下载生成 JSON 文件', Boolean(exportedFile) && Boolean(exported))
  check(
    '备份导出：包含真实记录 3 条、提交 4 次、错题 2 条',
    exported?.app === 'sql-quest' &&
      exported?.format === 'sql-quest-backup' &&
      exported?.schemaVersion === 1 &&
      Object.keys(exported?.data?.records || {}).length === 3 &&
      exported?.data?.submissions?.length === 4 &&
      exported?.data?.mistakes?.length === 2,
    JSON.stringify({
      records: Object.keys(exported?.data?.records || {}).length,
      submissions: exported?.data?.submissions?.length,
      mistakes: exported?.data?.mistakes?.length,
    }),
  )

  const invalidText = '{invalid-json'
  const triggerImport = (text, fileName) =>
    cdp.evaluate(`(() => {
      const input = document.querySelector('.backup-file-input')
      if (!input) return false
      const file = new File([${JSON.stringify(text)}], ${JSON.stringify(fileName)}, {
        type: 'application/json',
      })
      const transfer = new DataTransfer()
      transfer.items.add(file)
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)

  await triggerImport(invalidText, 'invalid.json')
  await cdp.waitFor(
    "document.querySelector('.backup-status.is-error')?.textContent.includes('无法导入') === true",
    '非法备份错误提示',
  )
  check('备份导入：非法文件被拒绝且给出错误提示', true)

  const importedBackup = {
    app: 'sql-quest',
    format: 'sql-quest-backup',
    schemaVersion: 1,
    exportedAt: new Date(1700000000000).toISOString(),
    data: {
      records: {
        basic_select_01: {
          levelId: 'basic_select_01',
          passed: true,
          submissionCount: 1,
          firstPassedAt: 1700000000000,
          bestSql: 'SELECT * FROM students',
          durationMs: 0,
        },
      },
      submissions: [{ levelId: 'basic_select_01', passed: true, submittedAt: 1700000000000 }],
      mistakes: [],
      meta: { lastActivityAt: 1700000000000, lastLevelId: 'basic_select_01' },
    },
  }
  await triggerImport(JSON.stringify(importedBackup), 'import-test.json')
  await cdp.waitFor("!!document.querySelector('.backup-confirm')", '导入确认面板')
  check(
    '备份导入：确认面板显示待导入数量',
    await cdp.evaluate(
      "document.querySelector('.backup-confirm')?.innerText.includes('关卡记录 1 条、提交 1 次、错题 0 条') === true",
    ),
  )
  await clickButton('确认覆盖导入')
  await cdp.waitFor(
    "document.querySelector('.backup-status.is-success')?.textContent.includes('导入完成') === true",
    '导入完成提示',
  )
  check('备份导入：覆盖导入成功提示', true)

  await navigate('#/analysis')
  await waitAnalysis()
  current = await metrics()
  check(
    '备份导入：分析页立即按导入数据重算（1 / 24、100%、1 次提交）',
    current['完成率']?.value === '4.2%' &&
      current['正确率']?.value === '100%' &&
      current['累计提交']?.value === '1' &&
      current['错题掌握率']?.value === '暂无错题',
    JSON.stringify(current),
  )
  check(
    '备份导入：图表仍可正常渲染',
    (await cdp.evaluate("document.querySelectorAll('.bar-chart-canvas canvas').length")) >= 2,
  )

  await cdp.send('Page.reload', { ignoreCache: true })
  await cdp.waitFor("!!document.querySelector('.app-shell')", '导入后刷新应用挂载')
  await waitAnalysis()
  current = await metrics()
  check(
    '持久化：导入结果刷新后保持（1 次提交）',
    current['累计提交']?.value === '1' && current['完成率']?.value === '4.2%',
    JSON.stringify(current),
  )

  const nonFileRequests = cdp.requests.filter(
    (url) =>
      !url.startsWith('file:') &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:') &&
      !url.startsWith('devtools:'),
  )
  check('离线：全程未发起任何非本地网络请求', nonFileRequests.length === 0, JSON.stringify(nonFileRequests.slice(0, 5)))
  check('稳定：全程无未捕获异常或 console.error', cdp.errors.length === 0, JSON.stringify(cdp.errors.slice(0, 5)))
} catch (error) {
  console.error('验收中断：', error instanceof Error ? error.stack : String(error))
  if (cdp) console.error('页面错误记录：', JSON.stringify(cdp.errors.slice(-5)))
  if (cdp) console.error('当前地址：', await cdp.evaluate('location.href').catch(() => 'unknown'))
  check('验收脚本执行完成', false, error instanceof Error ? error.message : String(error))
} finally {
  if (cdp) {
    try {
      cdp.ws.close()
    } catch {}
  }
  child.kill()
  await sleep(600)
  for (const directory of [profileDir, downloadDir]) {
    try {
      rmSync(directory, { recursive: true, force: true })
    } catch {}
  }
}

const failed = checks.filter((entry) => !entry.ok)
console.log(`\n${checks.length - failed.length}/${checks.length} acceptance checks passed`)
console.log(`浏览器：${browserVersion || browserPath}`)
console.log(`产物：${fileUrl}`)
if (failed.length) {
  console.error(`${failed.length} acceptance check(s) failed`)
  process.exitCode = 1
}
