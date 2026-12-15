<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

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

const canvasRef = ref(null)
const loadError = ref(false)
const hasData = computed(() => props.labels.length > 0 && props.values.length > 0)

let chart = null
let renderToken = 0
let themeMedia = null

function prefersDark() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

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

function buildOptions() {
  const dark = prefersDark()
  const textColor = dark ? '#e5e7eb' : '#2c3e50'
  const gridColor = dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(44, 62, 80, 0.1)'
  const suffix = props.suffix

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 240 },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label || '数值'}：${context.parsed.y}${suffix}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: textColor, font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        ...(props.max === null || props.max === undefined ? {} : { max: props.max }),
        grid: { color: gridColor },
        ticks: {
          color: textColor,
          font: { size: 11 },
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
    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: [...props.labels],
        datasets: [
          {
            label: props.datasetLabel,
            data: [...props.values],
            backgroundColor: 'rgba(16, 185, 129, 0.72)',
            borderColor: 'rgba(5, 150, 105, 1)',
            borderWidth: 1,
            borderRadius: 5,
            maxBarThickness: 48,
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

function handleThemeChange() {
  renderChart()
}

onMounted(async () => {
  await nextTick()
  renderChart()
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    themeMedia = window.matchMedia('(prefers-color-scheme: dark)')
    if (typeof themeMedia.addEventListener === 'function') {
      themeMedia.addEventListener('change', handleThemeChange)
    }
  }
})

watch(
  () => [props.labels, props.values, props.datasetLabel, props.suffix, props.max],
  () => {
    renderChart()
  },
  { deep: true },
)

onBeforeUnmount(() => {
  renderToken += 1
  if (chart) {
    chart.destroy()
    chart = null
  }
  if (themeMedia && typeof themeMedia.removeEventListener === 'function') {
    themeMedia.removeEventListener('change', handleThemeChange)
  }
  themeMedia = null
})
</script>

<template>
  <div class="bar-chart">
    <p v-if="loadError" class="bar-chart-error" role="alert">图表组件加载失败，请刷新页面重试。</p>
    <template v-else-if="hasData">
      <div class="bar-chart-canvas">
        <canvas ref="canvasRef" role="img" :aria-label="ariaLabel"></canvas>
      </div>
    </template>
    <p v-else class="bar-chart-empty">暂无可展示的数据。</p>
  </div>
</template>

<style scoped>
.bar-chart {
  width: 100%;
}

.bar-chart-canvas {
  position: relative;
  width: 100%;
  height: 260px;
}

.bar-chart-empty,
.bar-chart-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 260px;
  border: 1px dashed var(--color-border-hover);
  border-radius: 10px;
  font-size: 0.8125rem;
  opacity: 0.7;
}

.bar-chart-error {
  color: rgb(153, 27, 27);
  opacity: 1;
}
</style>
