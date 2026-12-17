<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  Check,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-vue-next'

import { useEscapeKey } from '../composables/useEscapeKey'
import { HANDBOOK_ENTRIES, getHandbookEntry } from '../data/handbook'
import { getLevelConfig } from '../data/levelConfigs'
import { DIFFICULTY_LABELS } from '../data/levels'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'
import { formatDateTime, formatPercent } from '../utils/format'

/** 学习助手模式，默认离线 */
const ASSISTANT_MODE = Object.freeze({
  OFFLINE: 'offline',
  ONLINE: 'online',
})

const AI_CONFIG_STORAGE_KEY = 'sql-quest:ai-assistant-config'
const DRAG_THRESHOLD = 8
const THUMB_TRAVEL = 81
const REQUEST_TIMEOUT_MS = 45000

const MODE_META = Object.freeze({
  [ASSISTANT_MODE.OFFLINE]: { label: '离线', icon: WifiOff },
  [ASSISTANT_MODE.ONLINE]: { label: '在线', icon: Wifi },
})

const OFFLINE_QUICK_PROMPTS = Object.freeze([
  { label: '今日练习', question: '我今天有练习吗？' },
  { label: '当前关卡', question: '我现在闯到第几关了？' },
  { label: '学习数据', question: '我的正确率和掌握度怎么样？' },
  { label: '错题情况', question: '我的错题情况怎么样？' },
  { label: '练习建议', question: '接下来练什么比较好？' },
])

/**
 * 常见 OpenAI 兼容接口的厂商预设。
 * models 为离线兜底列表，点击“自动获取”时会请求 `/models` 覆盖它。
 */
const AI_PROVIDERS = Object.freeze([
  {
    id: 'deepseek',
    name: 'DeepSeek（深度求索）',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
  },
  {
    id: 'dashscope',
    name: '阿里云百炼（通义千问）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-turbo', 'qwen-max', 'qwen-long'],
  },
  {
    id: 'moonshot',
    name: '月之暗面 Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
  },
  {
    id: 'zhipu',
    name: '智谱 AI（GLM）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-flash', 'glm-4-air', 'glm-4-plus'],
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    models: ['Qwen/Qwen2.5-7B-Instruct', 'deepseek-ai/DeepSeek-V3'],
  },
  {
    id: 'doubao',
    name: '火山方舟（豆包）',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    models: [],
  },
  {
    id: 'hunyuan',
    name: '腾讯混元',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    models: ['hunyuan-turbos-latest', 'hunyuan-lite'],
  },
  {
    id: 'qianfan',
    name: '百度千帆（文心）',
    baseUrl: 'https://qianfan.baidubce.com/v2',
    models: ['ernie-4.5-turbo-128k', 'ernie-speed-128k'],
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    models: ['MiniMax-Text-01', 'abab6.5s-chat'],
  },
  {
    id: 'xai',
    name: 'xAI（Grok）',
    baseUrl: 'https://api.x.ai/v1',
    models: ['grok-3-mini', 'grok-3'],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet'],
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    models: ['mistral-small-latest', 'mistral-large-latest'],
  },
  {
    id: 'ollama',
    name: 'Ollama（本地模型）',
    baseUrl: 'http://localhost:11434/v1',
    models: [],
    keyOptional: true,
  },
  {
    id: 'custom',
    name: '自定义（OpenAI 兼容）',
    baseUrl: '',
    models: [],
  },
])

/**
 * @typedef {Object} AssistantChatMessage
 * @property {number} id 消息序号
 * @property {'user'|'assistant'} role 消息角色
 * @property {string} content 消息正文
 * @property {'offline'|'online'} mode 所属模式
 * @property {boolean} isError 是否为错误提示
 */

/**
 * @typedef {Object} AssistantAiConfig
 * @property {string} provider 厂商预设 id
 * @property {string} baseUrl 兼容 OpenAI Chat Completions 的接口地址
 * @property {string} apiKey 接口密钥，仅保存在本机浏览器
 * @property {string} models 模型列表，逗号或换行分隔
 * @property {string} model 当前选中的模型
 */

const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

const assistantOpen = ref(false)
const mode = ref(ASSISTANT_MODE.OFFLINE)
const messages = ref(/** @type {AssistantChatMessage[]} */ ([]))
const draft = ref('')
const isSending = ref(false)
const configOpen = ref(false)
const configError = ref('')
const modelsLoading = ref(false)
const modelsStatus = ref('')
const modelsStatusError = ref(false)
const modelFilter = ref('')
const manualModel = ref('')
const messagesEl = ref(null)

const gestureActive = ref(false)
const thumbOffset = ref(0)
const isPressing = ref(false)
const isDraggingThumb = ref(false)
const railCurrentMode = ref(ASSISTANT_MODE.OFFLINE)
const railNextMode = ref(ASSISTANT_MODE.ONLINE)

const aiConfig = reactive(
  /** @type {AssistantAiConfig} */ ({
    provider: 'custom',
    baseUrl: '',
    apiKey: '',
    models: '',
    model: '',
  }),
)

let messageSeq = 0
let activeAbortController = null
let modelsAbortController = null

const pressState = {
  pointerId: null,
  startX: 0,
  startY: 0,
  gestureOriginX: 0,
  active: false,
}

const todaySubmissions = computed(() =>
  progress.submissions.filter((entry) => isSameLocalDay(entry.submittedAt)),
)
const todayPassed = computed(
  () => todaySubmissions.value.filter((entry) => entry.passed).length,
)
const nextLevel = computed(
  () => levels.list.find((level) => !progress.isPassed(level.id)) || null,
)
const currentLevelNumber = computed(() => {
  if (!nextLevel.value) return levels.totalCount
  const index = levels.list.findIndex((level) => level.id === nextLevel.value.id)
  return index >= 0 ? index + 1 : levels.totalCount
})

const activeMessages = computed(() =>
  messages.value.filter((message) => message.mode === mode.value),
)

const modelOptions = computed(() =>
  aiConfig.models
    .split(/[,，\n]/)
    .map((model) => model.trim())
    .filter(Boolean),
)

const filteredModelOptions = computed(() => {
  const keyword = modelFilter.value.trim().toLowerCase()
  if (!keyword) return modelOptions.value
  return modelOptions.value.filter((model) => model.toLowerCase().includes(keyword))
})

const onlineReady = computed(() => validateAiConfig() === '')

const currentProvider = computed(
  () => AI_PROVIDERS.find((item) => item.id === aiConfig.provider) || AI_PROVIDERS[AI_PROVIDERS.length - 1],
)

const apiKeyRequired = computed(() => currentProvider.value.keyOptional !== true)

const configChecklist = computed(() => [
  {
    key: 'baseUrl',
    label: '接口地址',
    ok: Boolean(
      aiConfig.baseUrl.trim() && /^https?:\/\//i.test(aiConfig.baseUrl.trim()),
    ),
  },
  {
    key: 'apiKey',
    label: 'API Key',
    ok: !apiKeyRequired.value || Boolean(aiConfig.apiKey.trim()),
  },
  { key: 'models', label: '可选模型', ok: modelOptions.value.length > 0 },
  { key: 'model', label: '当前模型', ok: modelOptions.value.includes(aiConfig.model) },
])

const railProgress = computed(() =>
  Math.min(1, Math.max(0, thumbOffset.value / THUMB_TRAVEL)),
)

const previewActive = computed(() => railProgress.value >= 0.5)

const fabStyle = computed(() => ({
  '--assistant-drag-x': `${thumbOffset.value}px`,
}))

loadAiConfig()

watch(
  modelOptions,
  (options) => {
    if (!options.length) {
      aiConfig.model = ''
      return
    }
    if (!options.includes(aiConfig.model)) aiConfig.model = options[0]
  },
  { immediate: true },
)

useEscapeKey(assistantOpen, closeAssistant)

onMounted(() => {
  if (!messages.value.length) {
    pushMessage('assistant', buildTodayAnswer(), { mode: ASSISTANT_MODE.OFFLINE })
  }
})

onBeforeUnmount(() => {
  if (activeAbortController) activeAbortController.abort()
  if (modelsAbortController) modelsAbortController.abort()
})

function isSameLocalDay(timestamp) {
  if (!timestamp) return false
  const date = new Date(timestamp)
  const now = new Date()
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

function loadAiConfig() {
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return
    if (typeof parsed.baseUrl === 'string') aiConfig.baseUrl = parsed.baseUrl
    if (typeof parsed.apiKey === 'string') aiConfig.apiKey = parsed.apiKey
    if (typeof parsed.models === 'string') aiConfig.models = parsed.models
    if (typeof parsed.model === 'string') aiConfig.model = parsed.model
    if (typeof parsed.provider === 'string') {
      aiConfig.provider = parsed.provider
    } else if (aiConfig.baseUrl) {
      const matched = AI_PROVIDERS.find(
        (item) =>
          item.id !== 'custom' &&
          item.baseUrl &&
          normalizeBaseUrl(item.baseUrl).toLowerCase() ===
            normalizeBaseUrl(aiConfig.baseUrl).toLowerCase(),
      )
      aiConfig.provider = matched ? matched.id : 'custom'
    }
    if (!AI_PROVIDERS.some((item) => item.id === aiConfig.provider)) {
      aiConfig.provider = 'custom'
    }
  } catch {
    /* 本地配置损坏时保持空配置 */
  }
}

function persistAiConfig() {
  try {
    window.localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(aiConfig))
  } catch {
    /* 无痕模式等场景下写入失败，忽略即可 */
  }
}

function normalizeBaseUrl(url) {
  return url.trim().replace(/\/+$/, '')
}

function resolveChatEndpoint(url) {
  const base = normalizeBaseUrl(url)
  if (/\/chat\/completions$/i.test(base)) return base
  return `${base}/chat/completions`
}

function resolveModelsEndpoint(url) {
  const base = normalizeBaseUrl(url)
  if (/\/models$/i.test(base)) return base
  if (/\/chat\/completions$/i.test(base)) {
    return base.replace(/\/chat\/completions$/i, '/models')
  }
  return `${base}/models`
}

function extractModelIds(payload) {
  const source = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload?.models)
      ? payload.models
      : Array.isArray(payload)
        ? payload
        : []
  const ids = source
    .map((item) =>
      typeof item === 'string' ? item : item?.id || item?.name || item?.model || '',
    )
    .map((item) => String(item).trim())
    .filter(Boolean)
  return [...new Set(ids)]
}

function validateAiConfig() {
  const baseUrl = aiConfig.baseUrl.trim()
  if (!baseUrl) return '请填写厂商接口地址。'
  if (!/^https?:\/\//i.test(baseUrl)) return '接口地址需要以 http:// 或 https:// 开头。'
  if (apiKeyRequired.value && !aiConfig.apiKey.trim()) return '请填写 API Key。'
  if (!modelOptions.value.length) return '请至少填写一个模型名称。'
  if (!modelOptions.value.includes(aiConfig.model)) return '请选择一个可用的模型。'
  return ''
}

function resetModelsStatus() {
  modelsStatus.value = ''
  modelsStatusError.value = false
}

function selectProvider(providerId) {
  aiConfig.provider = providerId
  resetModelsStatus()
  configError.value = ''
  modelFilter.value = ''
  manualModel.value = ''

  const preset = AI_PROVIDERS.find((item) => item.id === providerId)
  if (!preset) return
  aiConfig.baseUrl = preset.baseUrl
  aiConfig.models = preset.models.join(', ')
  aiConfig.model = preset.models[0] || ''
  aiConfig.apiKey = ''
}

function addManualModel() {
  const id = manualModel.value.trim()
  if (!id) return
  if (!modelOptions.value.includes(id)) {
    aiConfig.models = [...modelOptions.value, id].join(', ')
  }
  aiConfig.model = id
  manualModel.value = ''
  modelFilter.value = ''
  resetModelsStatus()
}

async function fetchModelList() {
  if (modelsLoading.value) return

  const baseUrl = aiConfig.baseUrl.trim()
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    modelsStatus.value = '请先填写正确的厂商接口地址，再获取模型列表。'
    modelsStatusError.value = true
    return
  }
  if (apiKeyRequired.value && !aiConfig.apiKey.trim()) {
    modelsStatus.value = '请先填写 API Key，再自动获取模型列表。'
    modelsStatusError.value = true
    return
  }

  const controller = new AbortController()
  modelsAbortController = controller
  const timeout = window.setTimeout(() => controller.abort(), 15000)
  modelsLoading.value = true
  resetModelsStatus()

  try {
    const headers = { Accept: 'application/json' }
    const apiKey = aiConfig.apiKey.trim()
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`

    const response = await fetch(resolveModelsEndpoint(baseUrl), {
      method: 'GET',
      headers,
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      const suffix = detail ? `：${detail.slice(0, 160)}` : ''
      throw new Error(`接口返回 ${response.status}${suffix}`)
    }

    const ids = extractModelIds(await response.json())
    if (!ids.length) throw new Error('接口没有返回可用的模型列表')

    aiConfig.models = ids.join(', ')
    if (!ids.includes(aiConfig.model)) aiConfig.model = ids[0]
    modelFilter.value = ''
    modelsStatus.value = `已获取 ${ids.length} 个模型，点击左侧列表即可切换当前模型。`
    modelsStatusError.value = false
  } catch (error) {
    let message = error instanceof Error && error.message ? error.message : '未知错误'
    if (error?.name === 'AbortError') {
      message = '请求超时，请检查网络或接口地址'
    } else if (error instanceof TypeError) {
      message = '无法连接接口，请检查网址、网络，以及厂商是否允许浏览器跨域访问'
    }
    modelsStatus.value = `获取失败：${message}`
    modelsStatusError.value = true
  } finally {
    window.clearTimeout(timeout)
    modelsLoading.value = false
    if (modelsAbortController === controller) modelsAbortController = null
  }
}

function pushMessage(role, content, options = {}) {
  const { mode: targetMode = mode.value, isError = false } = options
  messages.value.push({
    id: (messageSeq += 1),
    role,
    content,
    mode: targetMode,
    isError,
  })
  scrollMessages()
}

function scrollMessages() {
  nextTick(() => {
    if (messagesEl.value) {
      messagesEl.value.scrollTop = messagesEl.value.scrollHeight
    }
  })
}

function levelCountSummary() {
  return `已通过 ${progress.passedCount} / ${levels.totalCount} 关（完成率 ${formatPercent(stats.completionRate)}）`
}

function buildLevelAnswer() {
  if (!nextLevel.value) {
    return `你已通过全部 ${levels.totalCount} 关，${levelCountSummary()}。可以去错题本复练未掌握的题目，或翻知识手册巩固细节。`
  }
  const remaining = Math.max(0, levels.totalCount - progress.passedCount)
  return `你当前闯关到第 ${currentLevelNumber.value} 关《${nextLevel.value.title}》，知识点是「${nextLevel.value.knowledgePoint}」，难度为「${difficultyLabel(nextLevel.value.difficulty)}」。${levelCountSummary()}，还剩 ${remaining} 关。`
}

function buildLevelTaskAnswer() {
  if (!nextLevel.value) {
    return '你已通过全部关卡，目前没有待完成的关卡任务，可以去错题本复练未掌握题目，或问我「练习建议」。'
  }
  const config = getLevelConfig(nextLevel.value.id)
  const taskText = config?.task ? `任务是：${config.task}` : '请打开关卡页查看任务说明。'
  return `第 ${currentLevelNumber.value} 关《${nextLevel.value.title}》${taskText}\n知识点：「${nextLevel.value.knowledgePoint}」，难度「${difficultyLabel(nextLevel.value.difficulty)}」。\n需要思路可以问我「给点提示」。`
}

function buildLevelHintAnswer() {
  if (!nextLevel.value) {
    return '你已通过全部关卡，当前没有关卡需要提示。可以到错题本复练未掌握的题目。'
  }
  const config = getLevelConfig(nextLevel.value.id)
  const hint = config?.hints?.[0] || ''
  const entry = getHandbookEntry(nextLevel.value.knowledgePoint)
  const lines = [`第 ${currentLevelNumber.value} 关《${nextLevel.value.title}》的思路提示：`]
  if (config?.task) lines.push(`先明确任务：${config.task}`)
  if (hint) lines.push(`提示 1：${hint}`)
  if (entry?.summary) {
    lines.push(`知识点「${nextLevel.value.knowledgePoint}」：${entry.summary}`)
  }
  lines.push('还想看更多提示，可以在关卡页逐步点开提示；建议先按思路自己试一次。')
  return lines.join('\n')
}

function buildStatsAnswer() {
  if (stats.isEmpty) {
    return `目前还没有提交记录，暂时没有正确率和掌握度数据。${levelCountSummary()}。先完成一次提交，分析页就会开始生成你的学习数据。`
  }
  const masteryText = stats.knowledgeMastery
    .map((entry) => `${entry.knowledgePoint} ${formatPercent(entry.rate)}`)
    .join('、')
  const totalMistakes = mistakes.items.length
  const mistakeText = totalMistakes
    ? `错题本共 ${totalMistakes} 题，已掌握 ${totalMistakes - mistakes.unmastered.length} 题，未掌握 ${mistakes.unmastered.length} 题，掌握率 ${formatPercent(mistakes.masteryRate)}。`
    : '错题本目前是空的。'
  return [
    `累计提交 ${stats.totalSubmissions} 次，通过 ${stats.passedSubmissions} 次，正确率 ${formatPercent(stats.accuracyRate)}。`,
    `闯关进度：${levelCountSummary()}。`,
    `知识点掌握度：${masteryText}。`,
    mistakeText,
  ].join('\n')
}

function buildMistakeAnswer() {
  const total = mistakes.items.length
  if (!total) {
    return '错题本目前是空的，说明你还没有留下错题，继续保持！遇到新错题时系统会自动收录，也可以在「错题本」里复练。'
  }
  const unmastered = mistakes.unmastered
  const lines = [
    `错题本共收录 ${total} 题，已掌握 ${total - unmastered.length} 题，未掌握 ${unmastered.length} 题，掌握率 ${formatPercent(mistakes.masteryRate)}。`,
  ]
  if (unmastered.length) {
    const list = [...unmastered]
      .sort((a, b) => b.wrongCount - a.wrongCount)
      .slice(0, 3)
      .map((item, index) => {
        const title = levels.byId(item.levelId)?.title || item.levelId
        const error = item.lastErrorMessage
          ? `，最近错误：${String(item.lastErrorMessage).slice(0, 40)}`
          : ''
        return `${index + 1}. 《${title}》[${item.knowledgePoint}] 答错 ${item.wrongCount} 次${error}`
      })
      .join('\n')
    lines.push(`优先复练：\n${list}`)
    lines.push('可以打开「错题本」逐题重做，复练通过后会自动标记为已掌握。')
  } else {
    lines.push('所有错题都已掌握，可以继续推进新关卡，偶尔回错题本巩固手感。')
  }
  return lines.join('\n')
}

function buildTodayAnswer() {
  const total = todaySubmissions.value.length
  const passed = todayPassed.value
  const levelText = nextLevel.value
    ? `下一关是第 ${currentLevelNumber.value} 关《${nextLevel.value.title}》，知识点是「${nextLevel.value.knowledgePoint}」。`
    : `你已经通过全部 ${levels.totalCount} 关，可以去错题本复练保持手感。`

  if (!total) {
    return `今天还没有练习记录。${levelText}当前${levelCountSummary()}。先完成一次提交，再回来看分析数据的变化吧。`
  }

  let encouragement = '今天还在找感觉，别急，先对照反馈里的差异，再逐步试出正确写法。'
  if (passed === total) {
    encouragement = '今天每次提交都通过了，状态很稳，继续保持！'
  } else if (passed > 0) {
    encouragement = '今天有关卡通过，也有需要再打磨的地方，把未通过的反馈看一遍再试一次。'
  }

  return `今天已经提交 ${total} 次，通过 ${passed} 次。${encouragement}${levelText}`
}

function buildAdviceAnswer() {
  if (!stats.totalSubmissions) {
    return '还没有提交记录，建议先从第 1 关开始。完成一次提交后，我才能根据真实数据给出练习建议。'
  }

  const weak = stats.weakKnowledgePoints(3)
  if (!weak.length) {
    return '目前还没有足够的薄弱点数据，可以先按关卡顺序继续推进，或在错题本里复练未掌握的题目。'
  }

  const weakText = weak
    .map(
      (entry) =>
        `${entry.knowledgePoint}（掌握度 ${formatPercent(entry.rate)}，错题 ${entry.mistakeCount} 条）`,
    )
    .join('、')
  const recommendation = stats.recommendedLevels.slice(0, 3)
  if (!recommendation.length) {
    return `当前优先补强：${weakText}。这些知识点下的关卡都已通过，可以到错题本复练未掌握题目。`
  }

  const levelText = recommendation
    .map((level) => `《${level.title}》（${level.knowledgePoint}）`)
    .join('、')
  return `当前优先补强：${weakText}。建议接下来练：${levelText}。`
}

function matchHandbookEntry(question) {
  const normalized = question.toLowerCase()
  let best = null
  let bestScore = 0

  for (const entry of HANDBOOK_ENTRIES) {
    let score = 0
    if (normalized.includes(entry.knowledgePoint.toLowerCase())) score += 3
    for (const keyword of entry.keywords) {
      const kw = String(keyword).toLowerCase().trim()
      if (!kw) continue
      if (/^[a-z0-9_ -]+$/.test(kw)) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        if (new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`).test(normalized)) {
          score += 1
        }
      } else if (normalized.includes(kw)) {
        score += 1
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = entry
    }
  }
  return bestScore > 0 ? best : null
}

function buildHandbookAnswer(entry) {
  const example = entry.examples?.[0]
  const mistake = entry.commonMistakes?.[0]
  const lines = [`【${entry.knowledgePoint}】${entry.summary}`]
  if (example) {
    lines.push(`示例 · ${example.title}：\n${example.sql}\n${example.note}`)
  }
  if (mistake) {
    lines.push(`常见错误：${mistake.mistake}\n正确做法：${mistake.fix}`)
  }
  lines.push('更多示例可到「知识手册」对应章节查看，也可以切到在线模式继续追问。')
  return lines.join('\n')
}

function buildGreetingAnswer() {
  const todayCount = todaySubmissions.value.length
  const progressLine = nextLevel.value
    ? `你现在在第 ${currentLevelNumber.value} 关《${nextLevel.value.title}》，${levelCountSummary()}。`
    : `你已经通过全部 ${levels.totalCount} 关，${levelCountSummary()}。`
  const todayLine = todayCount
    ? `今天已经练习 ${todayCount} 次，继续保持！`
    : '今天还没有练习记录，随时可以开始。'
  return `你好呀，我是 SQL 学习小助手。${progressLine}${todayLine}\n离线模式下可以问我：今日练习、当前关卡、学习数据、错题情况、练习建议，或直接问 SQL 知识点（如 WHERE、JOIN、GROUP BY）。`
}

function buildHelpAnswer() {
  return [
    '离线模式可以帮你：',
    '· 今日练习：今天有没有练、练得怎么样',
    '· 闯关进度：当前第几关、还差几关',
    '· 学习数据：正确率、知识点掌握度、错题情况',
    '· 练习建议：薄弱知识点和下一关推荐',
    '· 本关提示：当前关卡任务与第一层思路',
    '· 知识点讲解：WHERE、JOIN、GROUP BY、子查询、视图等',
    '直接提问即可，例如「今天练了吗」「我的正确率怎么样」「JOIN 怎么用」。更开放的问题可以按住笑脸向右滑动切换到在线模式。',
  ].join('\n')
}

function buildModeAnswer() {
  return '按住笑脸向右拖动，拖过中间松手即可切换离线 / 在线；再次向右滑动可以切回来。在线模式需要先选择厂商并填写 API Key，配置面板里可以自动获取模型列表；离线模式不需要联网，也不需要密钥。'
}

function buildFallbackAnswer() {
  return [
    '离线模式下我还没完全听懂这个问题。你可以试试问我：',
    '· 今天练了吗 / 我现在第几关',
    '· 我的正确率、掌握度或错题情况',
    '· 接下来练什么 / 给点本关提示',
    '· SQL 知识点，例如「WHERE 怎么用」「JOIN 是什么」',
    '如果是更开放的问题，可以按住笑脸向右滑动切换到在线模式。',
  ].join('\n')
}

function answerOffline(rawQuestion) {
  const question = String(rawQuestion ?? '').trim()
  if (!question) return buildFallbackAnswer()

  if (/^(你好|您好|嗨|哈喽|hello|hi|hey|在吗)(呀|啊|哦|老师)?[!！。.\s~～]*$/i.test(question)) {
    return buildGreetingAnswer()
  }
  if (/离线|在线|切换|模式/.test(question)) return buildModeAnswer()
  if (/能做什么|会什么|帮助|使用说明|功能介绍|支持什么|你是谁|怎么使用/.test(question)) {
    return buildHelpAnswer()
  }
  if (/今天|今日/.test(question)) return buildTodayAnswer()
  if (/错题|未掌握/.test(question)) return buildMistakeAnswer()
  if (/正确率|准确率|掌握度|学习数据|学习情况|数据概览|概览|成绩|表现/.test(question)) {
    return buildStatsAnswer()
  }

  const handbookEntry = matchHandbookEntry(question)
  if (handbookEntry) return buildHandbookAnswer(handbookEntry)

  if (/建议|练什么|薄弱|推荐|下一步|接下来|复习/.test(question)) return buildAdviceAnswer()
  if (/提示|思路|不会|卡住|怎么写|怎么做|帮我/.test(question)) return buildLevelHintAnswer()
  if (/这关|本关|这一关|当前关卡|题目|任务/.test(question)) return buildLevelTaskAnswer()
  if (/第几关|哪一关|哪关|闯到|进度|关卡/.test(question)) return buildLevelAnswer()

  return buildFallbackAnswer()
}

function buildOnlineWelcome() {
  return '在线模式已就绪。提问时我会自动带上当前关卡、完成率、正确率、薄弱知识点和最近提交记录。你可以问：这一关为什么总卡住、下一步该练什么、这个知识点怎么理解。'
}

function buildLearningContext() {
  const current = nextLevel.value
  const currentConfig = current ? getLevelConfig(current.id) : null
  const weak = stats.weakKnowledgePoints(3)
  const recent = progress.submissions
    .slice(-6)
    .map((entry) => ({
      levelId: entry.levelId,
      levelTitle: levels.byId(entry.levelId)?.title || entry.levelId,
      passed: entry.passed,
      submittedAt: formatDateTime(entry.submittedAt),
    }))
  const recentMistakes = mistakes.items.slice(0, 8).map((item) => ({
    levelId: item.levelId,
    levelTitle: levels.byId(item.levelId)?.title || item.levelId,
    knowledgePoint: item.knowledgePoint,
    wrongCount: item.wrongCount,
    mastered: item.mastered,
    lastErrorMessage: item.lastErrorMessage || '',
  }))

  return JSON.stringify(
    {
      progress: {
        passedLevels: progress.passedCount,
        totalLevels: levels.totalCount,
        completionRate: formatPercent(stats.completionRate),
        currentLevel: current
          ? {
              number: currentLevelNumber.value,
              id: current.id,
              title: current.title,
              difficulty: difficultyLabel(current.difficulty),
              knowledgePoint: current.knowledgePoint,
              task: currentConfig?.task || '',
            }
          : { allPassed: true, totalLevels: levels.totalCount },
      },
      today: {
        submissions: todaySubmissions.value.length,
        passed: todayPassed.value,
      },
      analysis: {
        totalSubmissions: stats.totalSubmissions,
        accuracyRate:
          stats.accuracyRate === null ? '暂无提交记录' : formatPercent(stats.accuracyRate),
        knowledgeMastery: stats.knowledgeMastery.map((entry) => ({
          knowledgePoint: entry.knowledgePoint,
          passed: entry.passed,
          total: entry.total,
          mastery: formatPercent(entry.rate),
        })),
        weakPoints: weak.map((entry) => ({
          knowledgePoint: entry.knowledgePoint,
          mastery: formatPercent(entry.rate),
          mistakes: entry.mistakeCount,
          unmasteredMistakes: entry.unmasteredCount,
        })),
        recommendedLevels: stats.recommendedLevels.slice(0, 5).map((level) => ({
          id: level.id,
          title: level.title,
          knowledgePoint: level.knowledgePoint,
          difficulty: difficultyLabel(level.difficulty),
        })),
        recentSubmissions: recent,
        recentMistakes,
      },
    },
    null,
    2,
  )
}

function buildSystemPrompt() {
  return `你是“SQL Quest · 智数闯关”的学习助手，面向正在学习 SQL 的初学者。请用中文回答，语气温和、具体、循序渐进。
以下 JSON 是系统自动提供的当前学习上下文，请结合它回答；不要编造上下文中不存在的学习数据。
${buildLearningContext()}

回答要求：
1. 优先解释思路和知识点，不要直接给出完整答案 SQL；必要时给出最小示例。
2. 如果用户问当前关卡，请结合关卡任务、知识点和历史错题给出可执行的下一步。
3. 数据为空时明确说明“暂无记录”，不要虚构。
4. 回答尽量控制在 300 字以内，必要时再展开。`
}

function buildOnlineHistory() {
  return messages.value
    .filter((message) => message.mode === ASSISTANT_MODE.ONLINE && !message.isError)
    .slice(-8)
    .map((message) => ({ role: message.role, content: message.content }))
}

async function requestAiAnswer() {
  const controller = new AbortController()
  activeAbortController = controller
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    const apiKey = aiConfig.apiKey.trim()
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`

    const response = await fetch(resolveChatEndpoint(aiConfig.baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: aiConfig.model,
        temperature: 0.4,
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          ...buildOnlineHistory(),
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      const suffix = detail ? `：${detail.slice(0, 200)}` : ''
      throw new Error(`接口返回 ${response.status}${suffix}`)
    }

    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('接口没有返回可用的回答内容')
    }
    return content.trim()
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('请求超时，请检查网络或接口地址')
    }
    if (error instanceof TypeError) {
      throw new Error('无法连接接口，请检查网址、网络，以及厂商是否允许浏览器跨域访问')
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
    if (activeAbortController === controller) activeAbortController = null
  }
}

async function sendQuestion(text) {
  const question = String(text ?? '').trim()
  if (!question || isSending.value) return

  const requestMode = mode.value

  if (requestMode === ASSISTANT_MODE.OFFLINE) {
    pushMessage('user', question)
    draft.value = ''
    pushMessage('assistant', answerOffline(question))
    return
  }

  const configIssue = validateAiConfig()
  if (configIssue) {
    configOpen.value = true
    configError.value = configIssue
    return
  }

  pushMessage('user', question)
  draft.value = ''
  isSending.value = true

  try {
    const answer = await requestAiAnswer()
    pushMessage('assistant', answer, { mode: requestMode })
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : '未知错误'
    pushMessage('assistant', `暂时没能拿到回答：${message}`, {
      mode: requestMode,
      isError: true,
    })
  } finally {
    isSending.value = false
  }
}

function sendMessage() {
  if (mode.value === ASSISTANT_MODE.ONLINE && !onlineReady.value) {
    openAiConfig()
    return
  }
  sendQuestion(draft.value)
}

function askQuick(question) {
  sendQuestion(question)
}

function setMode(nextMode) {
  if (mode.value === nextMode) return
  mode.value = nextMode

  if (nextMode === ASSISTANT_MODE.OFFLINE) {
    configOpen.value = false
    configError.value = ''
    if (!messages.value.some((message) => message.mode === ASSISTANT_MODE.OFFLINE)) {
      pushMessage('assistant', buildTodayAnswer(), { mode: ASSISTANT_MODE.OFFLINE })
    }
    return
  }

  const issue = validateAiConfig()
  if (issue) {
    configOpen.value = true
    configError.value = issue
    assistantOpen.value = true
    if (!messages.value.some((message) => message.mode === ASSISTANT_MODE.ONLINE)) {
      pushMessage(
        'assistant',
        '在线模式需要先完成 AI 接口配置。填写 API Key、厂商接口地址和模型列表后，提问会自动携带当前闯关与分析信息。',
        { mode: ASSISTANT_MODE.ONLINE },
      )
    }
    return
  }

  configOpen.value = false
  configError.value = ''
  if (!messages.value.some((message) => message.mode === ASSISTANT_MODE.ONLINE)) {
    pushMessage('assistant', buildOnlineWelcome(), { mode: ASSISTANT_MODE.ONLINE })
  }
}

function openAiConfig() {
  configOpen.value = true
  resetModelsStatus()
  modelFilter.value = ''
  manualModel.value = ''
  configError.value = validateAiConfig() || ''
}

function closeConfig() {
  configOpen.value = false
  configError.value = ''
}

function saveAiConfig() {
  const issue = validateAiConfig()
  if (issue) {
    configError.value = issue
    return
  }

  aiConfig.baseUrl = normalizeBaseUrl(aiConfig.baseUrl)
  aiConfig.apiKey = aiConfig.apiKey.trim()
  persistAiConfig()
  configOpen.value = false
  configError.value = ''
  pushMessage('assistant', 'AI 配置已保存。现在可以直接提问，我会自动带上当前关卡和分析数据。', {
    mode: ASSISTANT_MODE.ONLINE,
  })
}

function toggleAssistant() {
  if (assistantOpen.value) {
    closeAssistant()
    return
  }
  assistantOpen.value = true
  scrollMessages()
}

function closeAssistant() {
  assistantOpen.value = false
  resetPressState()
  finishGesture()
  isPressing.value = false
}

function resetPressState() {
  pressState.pointerId = null
  pressState.startX = 0
  pressState.startY = 0
  pressState.gestureOriginX = 0
  pressState.active = false
}

function finishGesture() {
  gestureActive.value = false
  thumbOffset.value = 0
  isDraggingThumb.value = false
}

function otherMode(value) {
  return value === ASSISTANT_MODE.OFFLINE ? ASSISTANT_MODE.ONLINE : ASSISTANT_MODE.OFFLINE
}

function activateGesture(event) {
  pressState.active = true
  pressState.gestureOriginX = event.clientX
  railCurrentMode.value = mode.value
  railNextMode.value = otherMode(mode.value)
  gestureActive.value = true
  isDraggingThumb.value = false
  thumbOffset.value = 0
  event.preventDefault()
}

function onFabPointerDown(event) {
  if (event.button !== 0 || pressState.pointerId !== null) return

  const pointerId = event.pointerId
  pressState.pointerId = pointerId
  pressState.startX = event.clientX
  pressState.startY = event.clientY
  pressState.gestureOriginX = event.clientX
  pressState.active = false
  isPressing.value = true
  isDraggingThumb.value = false

  try {
    event.currentTarget.setPointerCapture(pointerId)
  } catch {
    /* 部分环境不支持指针捕获，不影响点击与滑动判断 */
  }
  event.preventDefault()
}

function onFabPointerMove(event) {
  if (event.pointerId !== pressState.pointerId) return

  const deltaX = event.clientX - pressState.startX
  const deltaY = event.clientY - pressState.startY

  if (!pressState.active) {
    if (Math.abs(deltaX) < DRAG_THRESHOLD || Math.abs(deltaX) < Math.abs(deltaY)) return
    activateGesture(event)
    return
  }

  const offset = event.clientX - pressState.gestureOriginX
  thumbOffset.value = Math.min(THUMB_TRAVEL, Math.max(0, offset))
  isDraggingThumb.value = true
  event.preventDefault()
}

function releaseFabPointerCapture(element, pointerId) {
  try {
    if (element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId)
    }
  } catch {
    /* 指针已释放或环境不支持捕获时忽略 */
  }
}

function onFabPointerUp(event) {
  if (event.pointerId !== pressState.pointerId) return

  const wasGesture = pressState.active
  const deltaX = event.clientX - pressState.gestureOriginX

  isPressing.value = false
  releaseFabPointerCapture(event.currentTarget, event.pointerId)

  if (wasGesture) {
    if (deltaX >= THUMB_TRAVEL / 2) {
      setMode(otherMode(mode.value))
    }
    finishGesture()
  } else {
    toggleAssistant()
  }

  resetPressState()
}

function onFabPointerCancel(event) {
  if (event.pointerId !== pressState.pointerId) return
  releaseFabPointerCapture(event.currentTarget, event.pointerId)
  isPressing.value = false
  finishGesture()
  resetPressState()
}

function onFabKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  toggleAssistant()
}

function difficultyLabel(difficulty) {
  return DIFFICULTY_LABELS[difficulty] || difficulty
}
</script>

<template>
  <Teleport to="body">
    <Transition name="assistant-rail-fade">
      <div
        v-if="gestureActive"
        class="assistant-gesture-rail"
        :class="{
          'is-target-online': railNextMode === ASSISTANT_MODE.ONLINE,
          'is-target-offline': railNextMode === ASSISTANT_MODE.OFFLINE,
          'is-preview': previewActive,
        }"
        aria-hidden="true"
      >
        <span class="assistant-gesture-option is-current">
          <component :is="MODE_META[railCurrentMode].icon" />
          {{ MODE_META[railCurrentMode].label }}
        </span>
        <span class="assistant-gesture-option is-next">
          <component :is="MODE_META[railNextMode].icon" />
          {{ MODE_META[railNextMode].label }}
          <ChevronRight class="assistant-gesture-arrow" />
        </span>
      </div>
    </Transition>

    <Transition name="assistant-pop">
      <section
        v-if="assistantOpen"
        class="assistant-panel"
        :class="{ 'is-config': configOpen }"
        role="dialog"
        aria-label="SQL 学习小助手"
      >
        <header class="assistant-head">
          <div class="assistant-heading">
            <span class="assistant-name">SQL 学习小助手</span>
            <span
              class="assistant-mode-badge"
              :class="{ 'is-online': mode === ASSISTANT_MODE.ONLINE }"
            >
              {{ mode === ASSISTANT_MODE.OFFLINE ? '离线' : '在线' }}
            </span>
          </div>
          <button
            v-if="mode === ASSISTANT_MODE.ONLINE"
            type="button"
            class="icon-btn assistant-head-btn"
            aria-label="AI 配置"
            title="AI 配置"
            @click="openAiConfig"
          >
            <Settings2 />
          </button>
          <button
            type="button"
            class="icon-btn assistant-head-btn"
            aria-label="关闭学习助手"
            @click="closeAssistant"
          >
            <X />
          </button>
        </header>

        <p class="assistant-mode-hint">
          按住右下角笑脸向右滑动，可切换离线 / 在线
        </p>

        <div v-if="configOpen" class="assistant-config">
          <p class="assistant-config-lead">
            在线模式使用兼容 OpenAI Chat Completions 的接口。左侧点选要用的模型，右侧填写厂商与密钥；模型列表可以一键自动获取。
          </p>
          <ul class="assistant-check-list" aria-label="AI 配置检查">
            <li
              v-for="item in configChecklist"
              :key="item.key"
              :class="{ 'is-ok': item.ok }"
            >
              <Check v-if="item.ok" />
              <span v-else class="assistant-check-dot" aria-hidden="true"></span>
              {{ item.label }}
            </li>
          </ul>

          <div class="assistant-config-grid">
            <section class="assistant-config-pane assistant-model-pane">
              <div class="assistant-pane-head">
                <div class="assistant-pane-heading">
                  <span class="assistant-pane-title">模型</span>
                  <span class="assistant-pane-sub">
                    {{ aiConfig.model ? `当前：${aiConfig.model}` : '点选切换当前模型' }}
                  </span>
                </div>
                <button
                  type="button"
                  class="assistant-fetch-btn"
                  :disabled="modelsLoading"
                  @click="fetchModelList"
                >
                  <LoaderCircle v-if="modelsLoading" class="assistant-spin" />
                  <RefreshCw v-else />
                  {{ modelsLoading ? '获取中…' : '自动获取' }}
                </button>
              </div>

              <input
                v-if="modelOptions.length > 8"
                v-model="modelFilter"
                class="field assistant-config-input assistant-model-filter"
                type="text"
                placeholder="筛选模型…"
                autocomplete="off"
                spellcheck="false"
                aria-label="筛选模型"
              />

              <div
                v-if="filteredModelOptions.length"
                class="assistant-model-list"
                role="listbox"
                aria-label="模型列表"
              >
                <button
                  v-for="model in filteredModelOptions"
                  :key="model"
                  type="button"
                  class="assistant-model-option"
                  :class="{ 'is-selected': model === aiConfig.model }"
                  role="option"
                  :aria-selected="model === aiConfig.model"
                  @click="aiConfig.model = model"
                >
                  <Check v-if="model === aiConfig.model" />
                  <span class="assistant-model-name">{{ model }}</span>
                </button>
              </div>
              <p v-else class="assistant-model-empty">
                {{
                  modelOptions.length
                    ? '没有匹配的模型，换个关键词试试。'
                    : '还没有模型。点击「自动获取」，或在下方手动添加一个模型 ID。'
                }}
              </p>

              <p
                v-if="modelsStatus"
                class="assistant-models-status"
                :class="{ 'is-error': modelsStatusError }"
                :role="modelsStatusError ? 'alert' : 'status'"
              >
                {{ modelsStatus }}
              </p>

              <div class="assistant-model-add">
                <input
                  v-model.trim="manualModel"
                  class="field assistant-config-input"
                  type="text"
                  placeholder="手动添加模型 ID"
                  autocomplete="off"
                  spellcheck="false"
                  aria-label="手动添加模型 ID"
                  @keydown.enter.prevent="addManualModel"
                />
                <button
                  type="button"
                  class="btn is-ghost is-sm assistant-model-add-btn"
                  :disabled="!manualModel"
                  @click="addManualModel"
                >
                  添加
                </button>
              </div>
            </section>

            <section class="assistant-config-pane">
              <span class="assistant-pane-title">接口与其他配置</span>
              <label class="assistant-field">
                <span class="assistant-field-label">服务厂商</span>
                <select
                  class="field assistant-config-input"
                  :value="aiConfig.provider"
                  @change="selectProvider($event.target.value)"
                >
                  <option v-for="provider in AI_PROVIDERS" :key="provider.id" :value="provider.id">
                    {{ provider.name }}
                  </option>
                </select>
              </label>
              <label class="assistant-field">
                <span class="assistant-field-label">厂商接口地址</span>
                <input
                  v-model.trim="aiConfig.baseUrl"
                  class="field assistant-config-input"
                  type="url"
                  placeholder="https://api.example.com/v1"
                  autocomplete="off"
                  spellcheck="false"
                />
              </label>
              <label class="assistant-field">
                <span class="assistant-field-label">
                  API Key
                  <span v-if="!apiKeyRequired" class="assistant-field-optional">（本地模型可留空）</span>
                </span>
                <input
                  v-model.trim="aiConfig.apiKey"
                  class="field assistant-config-input"
                  type="password"
                  :placeholder="apiKeyRequired ? 'sk-...' : '本地 Ollama 可留空'"
                  autocomplete="off"
                  spellcheck="false"
                />
              </label>
            </section>
          </div>

          <p class="assistant-config-note">
            API Key 只保存在本机浏览器，不会写入源码，也不会发送到其他服务。提问时只会把当前学习上下文发送到你填写的接口。
          </p>
          <p v-if="configError" class="assistant-config-error" role="alert">
            {{ configError }}
          </p>
          <div class="assistant-config-actions">
            <button type="button" class="btn is-ghost is-sm" @click="closeConfig">
              取消
            </button>
            <button type="button" class="btn is-primary is-sm" @click="saveAiConfig">
              保存配置
            </button>
          </div>
        </div>

        <template v-else>
          <div ref="messagesEl" class="assistant-messages">
            <div
              v-for="message in activeMessages"
              :key="message.id"
              class="assistant-message"
              :class="[`is-${message.role}`, { 'is-error': message.isError }]"
            >
              <span
                v-if="message.role === 'assistant'"
                class="assistant-avatar"
                aria-hidden="true"
              >
                <Sparkles />
              </span>
              <div class="assistant-bubble">{{ message.content }}</div>
            </div>
            <div v-if="isSending" class="assistant-message is-assistant">
              <span class="assistant-avatar" aria-hidden="true">
                <Sparkles />
              </span>
              <div class="assistant-bubble assistant-typing" aria-label="正在生成回答">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>

          <div v-if="mode === ASSISTANT_MODE.ONLINE && !onlineReady" class="assistant-notice">
            <span>在线模式还没有完成配置。</span>
            <button type="button" class="btn is-sm" @click="openAiConfig">去配置</button>
          </div>

          <div v-if="mode === ASSISTANT_MODE.OFFLINE" class="assistant-quick">
            <button
              v-for="item in OFFLINE_QUICK_PROMPTS"
              :key="item.label"
              type="button"
              @click="askQuick(item.question)"
            >
              {{ item.label }}
            </button>
          </div>

          <form class="assistant-compose" @submit.prevent="sendMessage">
            <input
              v-model="draft"
              class="assistant-input"
              type="text"
              :placeholder="
                mode === ASSISTANT_MODE.OFFLINE
                  ? '问问练习、错题、进度或 SQL 知识点…'
                  : '问我关于闯关或分析的问题…'
              "
              :disabled="isSending || (mode === ASSISTANT_MODE.ONLINE && !onlineReady)"
              aria-label="向学习助手提问"
              autocomplete="off"
            />
            <button
              type="submit"
              class="assistant-send"
              :disabled="
                !draft.trim() ||
                isSending ||
                (mode === ASSISTANT_MODE.ONLINE && !onlineReady)
              "
              aria-label="发送"
            >
              <LoaderCircle v-if="isSending" class="assistant-spin" />
              <Send v-else />
            </button>
          </form>
        </template>
      </section>
    </Transition>

    <button
      type="button"
      class="assistant-fab"
      :class="{
        'is-open': assistantOpen,
        'is-online': mode === ASSISTANT_MODE.ONLINE,
        'is-pressing': isPressing,
        'is-gesturing': gestureActive,
        'is-dragging': isDraggingThumb,
      }"
      :style="fabStyle"
      :aria-expanded="assistantOpen"
      aria-label="打开 SQL 学习小助手；按住向右滑动可切换模式"
      title="点击打开助手；按住向右滑动切换模式"
      @pointerdown="onFabPointerDown"
      @pointermove="onFabPointerMove"
      @pointerup="onFabPointerUp"
      @pointercancel="onFabPointerCancel"
      @keydown="onFabKeydown"
      @contextmenu.prevent
    >
      <svg class="assistant-face" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21.5" fill="var(--tint-butter)" />
        <circle
          cx="24"
          cy="24"
          r="21.5"
          fill="none"
          stroke="var(--text-1)"
          stroke-width="2.2"
        />
        <circle
          class="assistant-face-eye"
          cx="17.5"
          cy="20"
          r="2.3"
          fill="var(--text-1)"
        />
        <circle
          class="assistant-face-eye"
          cx="30.5"
          cy="20"
          r="2.3"
          fill="var(--text-1)"
        />
        <circle cx="14" cy="27" r="2.2" fill="var(--tint-pink-deep)" opacity="0.7" />
        <circle cx="34" cy="27" r="2.2" fill="var(--tint-pink-deep)" opacity="0.7" />
        <path
          d="M16.5 29.5c2.1 3.2 4.6 4.7 7.5 4.7s5.4-1.5 7.5-4.7"
          fill="none"
          stroke="var(--text-1)"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
      <span
        v-if="mode === ASSISTANT_MODE.ONLINE"
        class="assistant-fab-dot"
        aria-hidden="true"
      ></span>
    </button>
  </Teleport>
</template>

<style scoped>
.assistant-gesture-rail {
  position: fixed;
  right: 8px;
  bottom: 20px;
  z-index: 46;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  width: 172px;
  height: 66px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: var(--radius-tag);
  background: var(--bg-card);
  box-shadow: var(--shadow-pop);
  transform-origin: 45px 50%;
  pointer-events: none;
}

.assistant-gesture-option {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 50px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.assistant-gesture-option :deep(svg) {
  width: 14px;
  height: 14px;
  flex: none;
}

.assistant-gesture-option.is-current {
  color: var(--text-3);
}

.assistant-gesture-option.is-next {
  gap: 3px;
  margin: 0 2px 0 3px;
  padding: 0 4px 0 8px;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  box-shadow: inset 0 0 0 1px var(--border);
  color: var(--text-2);
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.assistant-gesture-arrow {
  color: var(--text-3);
  animation: assistant-nudge 1.8s ease-in-out infinite;
}

.assistant-gesture-rail.is-target-online.is-preview .assistant-gesture-option.is-next {
  background: var(--tint-sky);
  box-shadow: inset 0 0 0 1px var(--border-tint);
  color: var(--text-1);
}

.assistant-gesture-rail.is-target-offline.is-preview .assistant-gesture-option.is-next {
  background: var(--tint-butter);
  box-shadow: inset 0 0 0 1px var(--border-tint);
  color: var(--text-1);
}

.assistant-gesture-rail.is-preview .assistant-gesture-arrow {
  color: var(--text-1);
  animation: none;
  transform: translateX(2px);
}

.assistant-rail-fade-enter-active {
  transition:
    opacity 220ms var(--ease),
    transform 260ms var(--ease);
}

.assistant-rail-fade-leave-active {
  transition:
    opacity 600ms var(--ease),
    transform 600ms var(--ease);
}

.assistant-rail-fade-enter-from {
  opacity: 0;
  transform: scale(0.84);
}

.assistant-rail-fade-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

.assistant-fab {
  position: fixed;
  right: 105.5px;
  bottom: 24px;
  z-index: 47;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  padding: 5px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-card);
  box-shadow: var(--shadow-pop);
  transform: translateX(var(--assistant-drag-x, 0px));
  touch-action: none;
  user-select: none;
  -webkit-touch-callout: none;
  transition:
    transform var(--dur-base) var(--ease),
    box-shadow var(--dur-base) var(--ease);
}

.assistant-fab:hover {
  transform: translateX(var(--assistant-drag-x, 0px)) translateY(-3px);
  box-shadow: var(--shadow-hover);
}

.assistant-fab:active,
.assistant-fab.is-open {
  transform: translateX(var(--assistant-drag-x, 0px)) scale(0.94);
}

.assistant-fab.is-pressing {
  transform: translateX(var(--assistant-drag-x, 0px)) scale(1.04);
}

.assistant-fab.is-gesturing {
  transform: translateX(var(--assistant-drag-x, 0px)) scale(1.02);
  box-shadow: var(--shadow-hover);
  transition:
    transform 140ms var(--ease),
    box-shadow var(--dur-base) var(--ease);
}

.assistant-fab.is-gesturing.is-dragging {
  transition: box-shadow var(--dur-base) var(--ease);
}

.assistant-fab:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.assistant-face {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.assistant-face-eye {
  transform-box: fill-box;
  transform-origin: center;
  animation: assistant-blink 5.2s var(--ease) infinite;
}

.assistant-fab-dot {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 11px;
  height: 11px;
  border: 2px solid var(--bg-card);
  border-radius: 50%;
  background: var(--success);
}

.assistant-panel {
  position: fixed;
  right: 24px;
  bottom: 96px;
  z-index: 48;
  display: flex;
  flex-direction: column;
  width: 360px;
  height: min(540px, calc(100vh - 120px));
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 120px);
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 22px;
  background: var(--bg-card);
  box-shadow: var(--shadow-pop);
  transform-origin: bottom right;
  transition: width 240ms var(--ease);
}

.assistant-panel.is-config {
  width: min(640px, calc(100vw - 24px));
}

.assistant-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding: 12px 10px 6px 14px;
}

.assistant-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.assistant-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assistant-mode-badge {
  flex: none;
  padding: 2px 8px;
  border-radius: var(--radius-tag);
  background: var(--tint-mint);
  color: var(--text-1);
  font-size: 10.5px;
  font-weight: 600;
}

.assistant-mode-badge.is-online {
  background: var(--tint-sky);
}

.assistant-head-btn {
  width: 30px;
  height: 30px;
}

.assistant-head-btn :deep(svg) {
  width: 16px;
  height: 16px;
}

.assistant-mode-hint {
  flex: none;
  padding: 0 14px 8px;
  color: var(--text-3);
  font-size: 11px;
  line-height: 1.5;
}

.assistant-messages {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 2px 14px 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.assistant-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.assistant-message.is-user {
  flex-direction: row-reverse;
}

.assistant-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  margin-top: 2px;
  border-radius: 50%;
  background: var(--tint-butter);
  color: var(--text-1);
}

.assistant-avatar :deep(svg) {
  width: 13px;
  height: 13px;
}

.assistant-bubble {
  max-width: 82%;
  padding: 9px 12px;
  border-radius: 14px;
  border-top-left-radius: 4px;
  background: var(--bg-subtle);
  color: var(--text-1);
  font-size: 12.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

.assistant-message.is-user .assistant-bubble {
  border-top-left-radius: 14px;
  border-top-right-radius: 4px;
  background: var(--primary-solid);
  color: var(--on-primary);
}

.assistant-message.is-error .assistant-bubble {
  background: var(--danger-bg);
  color: var(--danger);
}

.assistant-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: none;
  margin: 0 14px 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--warning-bg);
  color: var(--warning);
  font-size: 11.5px;
  line-height: 1.5;
}

.assistant-quick {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 14px 8px;
}

.assistant-quick button {
  padding: 5px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11.5px;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.assistant-quick button:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.assistant-compose {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--border);
}

.assistant-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  color: var(--text-1);
  font-size: 12.5px;
  outline: none;
  transition: box-shadow var(--dur-fast) var(--ease);
}

.assistant-input::placeholder {
  color: var(--text-3);
}

.assistant-input:focus {
  box-shadow: var(--focus-ring);
}

.assistant-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.assistant-send {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border: none;
  border-radius: 50%;
  background: var(--primary-solid);
  color: var(--on-primary);
  transition:
    background-color var(--dur-fast) var(--ease),
    transform var(--dur-fast) var(--ease);
}

.assistant-send:hover:not(:disabled) {
  background: var(--primary-solid-hover);
}

.assistant-send:active:not(:disabled) {
  transform: scale(0.94);
}

.assistant-send:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.assistant-send :deep(svg) {
  width: 16px;
  height: 16px;
}

.assistant-spin {
  animation: assistant-spin 0.9s linear infinite;
}

.assistant-typing {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 18px;
}

.assistant-typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-3);
  animation: assistant-typing 1.1s ease-in-out infinite;
}

.assistant-typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.assistant-typing span:nth-child(3) {
  animation-delay: 0.3s;
}

.assistant-config {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 2px 14px 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.assistant-config-lead {
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.65;
}

.assistant-config-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.assistant-config-pane {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

.assistant-config-pane + .assistant-config-pane {
  padding-left: 14px;
  border-left: 1px dashed var(--border);
}

.assistant-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.assistant-pane-heading {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.assistant-pane-title {
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 600;
}

.assistant-pane-sub {
  overflow: hidden;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assistant-model-filter {
  min-height: 32px;
  font-size: 11.5px;
}

.assistant-model-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 158px;
  padding: 1px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.assistant-model-option {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 7px 9px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 12px;
  text-align: left;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease);
}

.assistant-model-option:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.assistant-model-option.is-selected {
  border-color: var(--border-tint);
  background: var(--tint-sky);
  color: var(--text-1);
  font-weight: 600;
}

.assistant-model-option :deep(svg) {
  width: 12px;
  height: 12px;
  flex: none;
}

.assistant-model-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assistant-model-empty {
  padding: 8px 2px;
  color: var(--text-3);
  font-size: 11.5px;
  line-height: 1.6;
}

.assistant-model-add {
  display: flex;
  align-items: center;
  gap: 6px;
}

.assistant-model-add .assistant-config-input {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  font-size: 11.5px;
}

.assistant-model-add-btn {
  flex: none;
  white-space: nowrap;
}

.assistant-check-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.assistant-check-list li {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  color: var(--text-3);
  font-size: 11px;
}

.assistant-check-list li.is-ok {
  background: var(--success-bg);
  color: var(--success);
}

.assistant-check-list :deep(svg) {
  width: 12px;
  height: 12px;
}

.assistant-check-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--border-strong);
}

.assistant-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.assistant-field-label {
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 600;
}

.assistant-field-optional {
  color: var(--text-3);
  font-weight: 400;
}

.assistant-field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.assistant-fetch-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border: 1px solid var(--border);
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.assistant-fetch-btn:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-1);
}

.assistant-fetch-btn:disabled {
  cursor: progress;
  opacity: 0.65;
}

.assistant-fetch-btn :deep(svg) {
  width: 12px;
  height: 12px;
}

.assistant-models-status {
  color: var(--success);
  font-size: 11px;
  line-height: 1.5;
}

.assistant-models-status.is-error {
  color: var(--danger);
}

.assistant-config-input {
  min-height: 36px;
  font-size: 12.5px;
}

.assistant-config-note {
  color: var(--text-3);
  font-size: 11px;
  line-height: 1.6;
}

.assistant-config-error {
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 11.5px;
  line-height: 1.5;
}

.assistant-config-actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 2px;
}

.assistant-pop-enter-active,
.assistant-pop-leave-active {
  transition:
    opacity var(--dur-base) var(--ease),
    transform var(--dur-base) var(--ease);
}

.assistant-pop-enter-from,
.assistant-pop-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.96);
}

@keyframes assistant-blink {
  0%,
  92%,
  100% {
    transform: scaleY(1);
  }

  95% {
    transform: scaleY(0.15);
  }
}

@keyframes assistant-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes assistant-nudge {
  0%,
  100% {
    transform: translateX(0);
  }

  50% {
    transform: translateX(2px);
  }
}

@keyframes assistant-typing {
  0%,
  60%,
  100% {
    opacity: 0.45;
    transform: translateY(0);
  }

  30% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

@media (max-width: 720px) {
  .assistant-gesture-rail {
    right: 6px;
    bottom: 6px;
  }

  .assistant-fab {
    right: 105.5px;
    bottom: 12px;
    width: 54px;
    height: 54px;
  }

  .assistant-panel {
    right: 12px;
    bottom: 80px;
    width: calc(100vw - 24px);
    height: min(520px, calc(100vh - 96px));
    max-height: calc(100vh - 96px);
  }

  .assistant-config-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .assistant-config-pane + .assistant-config-pane {
    padding-top: 12px;
    padding-left: 0;
    border-top: 1px dashed var(--border);
    border-left: none;
  }

  .assistant-model-list {
    max-height: 136px;
  }
}
</style>
