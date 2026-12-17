import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distIndex = path.join(rootDir, 'dist', 'index.html')
const fileUrl = pathToFileURL(distIndex).href
const outDir = path.join(rootDir, 'docs', 'demo-assets')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

if (!existsSync(distIndex)) {
  console.error('未找到 dist/index.html，请先执行 npm run build')
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })

const browserPath =
  [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((candidate) => candidate && existsSync(candidate)) || ''
if (!browserPath) {
  console.error('未找到可用的 Chromium 内核浏览器，可通过 BROWSER_PATH 指定')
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
    this.ws = new WebSocket(url)
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve
      this.ws.onerror = reject
    })
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (!message.id) return
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      if (message.error) pending.reject(new Error(message.error.message))
      else pending.resolve(message.result)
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
        result.exceptionDetails.exception?.description || result.exceptionDetails.text || '脚本错误',
      )
    }
    return result.result.value
  }

  async waitFor(expression, label, timeoutMs = 20000) {
    const startedAt = Date.now()
    while (Date.now() - startedAt < timeoutMs) {
      try {
        if (await this.evaluate(expression)) return true
      } catch {}
      await sleep(120)
    }
    throw new Error(`等待超时：${label}`)
  }
}

const port = await freePort()
const profileDir = mkdtempSync(path.join(os.tmpdir(), 'sql-quest-capture-'))
const downloadDir = mkdtempSync(path.join(os.tmpdir(), 'sql-quest-capture-dl-'))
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
const captured = []

async function clickButton(label) {
  const clicked = await cdp.evaluate(`(() => {
    const normalize = (value) => String(value || '').replace(/\\s+/g, ' ').trim()
    const target = [...document.querySelectorAll('button')].find((button) =>
      normalize(button.textContent).includes(${JSON.stringify(label)})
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

async function navigate(hash) {
  await cdp.send('Page.navigate', { url: `${fileUrl}${hash}` })
  await sleep(450)
  await cdp.evaluate('window.scrollTo(0, 0)').catch(() => {})
}

async function capture(name) {
  await cdp.evaluate(`(() => {
    document.querySelectorAll('.app-toast-close').forEach((button) => button.click())
    return true
  })()`).catch(() => {})
  await sleep(450)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  const filePath = path.join(outDir, `${name}.png`)
  writeFileSync(filePath, Buffer.from(data, 'base64'))
  captured.push(name)
  console.log(`captured docs/demo-assets/${name}.png`)
}

async function enterSql(sql) {
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'SQL 编辑器')
  await waitButtonEnabled('提交答案')
  await cdp.evaluate("(() => { document.querySelector('.cm-content').focus(); return true })()")
  await cdp.send('Input.insertText', { text: sql })
  await sleep(250)
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  })
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  })
  await sleep(200)
}

async function submitSql(sql, title) {
  await enterSql(sql)
  await clickButton('提交答案')
  await cdp.waitFor(
    `document.querySelector('.quest-feedback-title')?.textContent.includes(${JSON.stringify(title)})`,
    `判定结果：${title}`,
    30000,
  )
}

async function scrollToSelector(selector) {
  await cdp.evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)})
    if (!element) return false
    const top = element.getBoundingClientRect().top + window.scrollY - 24
    window.scrollTo({ top, behavior: 'instant' })
    return true
  })()`)
  await sleep(350)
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
  await cdp.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  })
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await cdp.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadDir,
    eventsEnabled: true,
  })

  await navigate('#/')
  await cdp.waitFor("!!document.querySelector('.home-page')", '首页')
  await capture('01-home-empty')

  await navigate('#/analysis')
  await cdp.waitFor("!!document.querySelector('.empty-state')", '分析空态')
  await capture('02-analysis-empty')

  await navigate('#/manual')
  await cdp.waitFor("!!document.querySelector('.handbook-page')", '知识手册')
  await capture('03-manual')
  await cdp.evaluate(`(() => {
    const input = document.querySelector('.handbook-search input')
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(input, 'JOIN')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await sleep(400)
  await capture('04-manual-search')

  await navigate('#/quest?level=basic_select_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", '基础关卡')
  await enterSql('SELECT * FROM students')
  await capture('05-quest-typed')
  await clickButton('执行查询')
  await cdp.waitFor(
    "document.querySelector('.quest-result-bar')?.innerText.includes('10 行')",
    '查询结果',
  )
  await capture('06-quest-result')
  await clickButton('提交答案')
  await cdp.waitFor(
    "document.querySelector('.quest-feedback-title')?.textContent.includes('判定通过')",
    '基础关通过',
    30000,
  )
  await capture('07-quest-pass')

  await navigate('#/analysis')
  await cdp.waitFor("!!document.querySelector('.analysis-metric')", '分析指标')
  await cdp.waitFor("document.querySelectorAll('.bar-chart-canvas canvas').length >= 2", '柱状图')
  await capture('08-analysis-one')

  await navigate('#/quest?level=basic_select_02')
  await cdp.waitFor("!!document.querySelector('.cm-content')", '第二关')
  await submitSql('SELECT name FROM students', '判定未通过')
  await capture('09-quest-wrong')

  await navigate('#/wrong-book')
  await cdp.waitFor("!!document.querySelector('.wrongbook-card')", '错题卡片')
  await capture('10-wrongbook')

  await navigate('#/quest?level=advanced_dml_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'DML 关卡')
  await submitSql(
    "SELECT name, score + 2 AS score FROM students WHERE city = '北京' ORDER BY id",
    '判定未通过',
  )
  await capture('11-quest-dml-fail')

  await navigate('#/analysis')
  await cdp.waitFor("!!document.querySelector('.analysis-metric')", '分析页')
  await navigate('#/quest?level=advanced_dml_01')
  await cdp.waitFor("!!document.querySelector('.cm-content')", 'DML 关卡重入')
  await submitSql(
    "UPDATE students SET score = score + 2 WHERE city = '北京'; SELECT name, score FROM students WHERE city = '北京' ORDER BY id",
    '判定通过',
  )
  await capture('12-quest-dml-pass')

  await navigate('#/analysis')
  await cdp.waitFor("!!document.querySelector('.analysis-metric')", '最终分析')
  await cdp.waitFor("document.querySelectorAll('.bar-chart-canvas canvas').length >= 2", '柱状图')
  await cdp.evaluate('window.scrollTo(0, 0)')
  await capture('13-analysis-top')
  await scrollToSelector('.analysis-difficulty-chart')
  await capture('14-analysis-charts')
  await cdp.evaluate(`(() => {
    const card = [...document.querySelectorAll('.bento-card')].find((item) =>
      item.querySelector('.card-title')?.textContent.includes('知识点明细')
    )
    if (!card) return false
    const top = card.getBoundingClientRect().top + window.scrollY - 24
    window.scrollTo({ top, behavior: 'instant' })
    return true
  })()`)
  await sleep(350)
  await capture('15-analysis-detail')

  await navigate('#/')
  await cdp.waitFor("!!document.querySelector('.home-page')", '首页')
  await capture('16-home-dashboard')
  await scrollToSelector('.backup-panel')
  await capture('17-backup-panel')

  await clickButton('导出备份')
  await cdp.waitFor(
    "document.querySelector('.backup-status.is-success')?.textContent.includes('已导出') === true",
    '导出成功',
  )
  await capture('18-backup-exported')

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
  if (exportedFile) {
    const exportedText = readFileSync(exportedFile, 'utf8')
    await cdp.evaluate(`(() => {
      const input = document.querySelector('.backup-file-input')
      if (!input) return false
      const file = new File([${JSON.stringify(exportedText)}], 'sql-quest-backup.json', {
        type: 'application/json',
      })
      const transfer = new DataTransfer()
      transfer.items.add(file)
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)
    await cdp.waitFor("!!document.querySelector('.backup-confirm')", '导入确认')
    await cdp.evaluate(`(() => {
      const panel = document.querySelector('.backup-confirm')
      if (!panel) return false
      const top = panel.getBoundingClientRect().top + window.scrollY - 90
      window.scrollTo({ top, behavior: 'instant' })
      return true
    })()`).catch(() => {})
    await sleep(300)
    await capture('19-backup-import-confirm')
  }

  console.log(`\n已生成 ${captured.length} 张演示截图`)
} catch (error) {
  console.error('截图失败：', error instanceof Error ? error.stack : String(error))
  process.exitCode = 1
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
