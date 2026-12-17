<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useUiState } from '../composables/useUiState'

const props = defineProps({
  labels: {
    type: Array,
    default: () => [],
  },
  values: {
    type: Array,
    default: () => [],
  },
  datasetLabel: {
    type: String,
    default: '数值',
  },
  suffix: {
    type: String,
    default: '',
  },
  max: {
    type: Number,
    default: null,
  },
  ariaLabel: {
    type: String,
    default: '柱状图',
  },
})

const { isDark } = useUiState()

const canvasRef = ref(null)
const loadError = ref(false)
const hasData = computed(() => props.labels.length > 0 && props.values.length > 0)

let chart = null
let renderToken = 0

function readChartApi() {
  return import('chart.js').then((module) => {
    module.Chart.register(
      module.BarController,
      module.BarElement,
      module.CategoryScale,
      module.LinearScale,
      module.Tooltip,
    )
    return module.Chart
  })
}

let chartApiPromise = null

function loadChartApi() {
  if (!chartApiPromise) {
    chartApiPromise = readChartApi().catch((error) => {
      chartApiPromise = null
      throw error
    })
  }
  return chartApiPromise
}

/** 图表颜色跟随主题令牌，切换主题时随 watch 重新渲染 */
function readThemeTokens() {
  const styles = window.getComputedStyle(document.documentElement)
  const token = (name, fallback) => styles.getPropertyValue(name).trim() || fallback
  return {
    text: token('--text-2', '#666a71'),
    grid: token('--chart-grid', '#ececea'),
    surface: token('--bg-card', '#ffffff'),
    bar: token('--chart-bar', '#1f2328'),
  }
}

function buildOptions() {
  const colors = readThemeTokens()
  const suffix = props.suffix

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 280, easing: 'easeOutCubic' },
    layout: { padding: { top: 4 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: colors.surface,
        titleColor: colors.text,
        bodyColor: colors.text,
        borderColor: colors.grid,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: (context) => `${context.dataset.label || '数值'}：${context.parsed.y}${suffix}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: colors.grid },
        // 标签放不下时由 Chart.js 自动旋转，避免窄屏下互相重叠
        ticks: { color: colors.text, font: { size: 11 }, autoSkip: false, maxRotation: 50 },
      },
      y: {
        beginAtZero: true,
        ...(props.max === null || props.max === undefined ? {} : { max: props.max }),
        border: { display: false },
        grid: { color: colors.grid },
        ticks: {
          color: colors.text,
          font: { size: 11 },
          stepSize: props.max === 100 ? 25 : undefined,
          callback: (value) => `${value}${suffix}`,
        },
      },
    },
  }
}

async function renderChart() {
  const token = ++renderToken
  const canvas = canvasRef.value
  if (!canvas) return
  if (!hasData.value) {
    if (chart) {
      chart.destroy()
      chart = null
    }
    return
  }

  try {
    const Chart = await loadChartApi()
    if (token !== renderToken || !canvasRef.value) return
    if (chart) {
      chart.destroy()
      chart = null
    }
    loadError.value = false
    const colors = readThemeTokens()
    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: [...props.labels],
        datasets: [
          {
            label: props.datasetLabel,
            data: [...props.values],
            backgroundColor: colors.bar,
            borderWidth: 0,
            borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
            borderSkipped: 'bottom',
            maxBarThickness: 24,
          },
        ],
      },
      options: buildOptions(),
    })
  } catch {
    if (token === renderToken) {
      loadError.value = true
      chart = null
    }
  }
}

onMounted(async () => {
  await nextTick()
  renderChart()
})

watch(
  () => [props.labels, props.values, props.datasetLabel, props.suffix, props.max],
  () => {
    renderChart()
  },
  { deep: true },
)

watch(isDark, () => {
  renderChart()
})

onBeforeUnmount(() => {
  renderToken += 1
  if (chart) {
    chart.destroy()
    chart = null
  }
})
</script>

<template>
  <div class="bar-chart">
    <p v-if="loadError" class="bar-chart-error" role="alert">图表暂时无法显示，请刷新页面重试。</p>
    <template v-else-if="hasData">
      <div class="bar-chart-canvas">
        <canvas ref="canvasRef" role="img" :aria-label="ariaLabel"></canvas>
      </div>
    </template>
    <p v-else class="bar-chart-empty">暂时没有可以展示的数据。</p>
  </div>
</template>

<style scoped>
.bar-chart {
  width: 100%;
}

.bar-chart-canvas {
  position: relative;
  width: 100%;
  height: 248px;
  overflow: hidden;
}

.bar-chart-empty,
.bar-chart-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 248px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-inner);
  font-size: 13px;
  color: var(--text-2);
}

.bar-chart-error {
  border-color: var(--danger-border);
  background: var(--danger-bg);
  color: var(--danger);
}
</style>
