<script setup>
import { computed } from 'vue'
import { CircleAlert, CircleCheck, Clock, Table2 } from 'lucide-vue-next'

import { formatCellForDisplay } from '../engine/judge/normalize'

const props = defineProps({
  result: {
    type: Object,
    default: null,
  },
  maxRows: {
    type: Number,
    default: 200,
  },
})

const columns = computed(() => props.result?.columns || [])
const rows = computed(() => props.result?.rows || [])
const visibleRows = computed(() => rows.value.slice(0, props.maxRows))
const hiddenRowCount = computed(() => Math.max(0, rows.value.length - visibleRows.value.length))
const isError = computed(() => props.result?.status === 'error')
const isEmpty = computed(() => props.result?.status === 'empty')
</script>

<template>
  <section class="quest-result">
    <div v-if="!result" class="quest-result-placeholder">
      <Table2 />
      <p>写好 SQL 后点击「执行查询」，结果会显示在这里。</p>
    </div>

    <template v-else-if="isError">
      <div class="quest-result-error" role="alert">
        <div class="quest-result-error-head">
          <CircleAlert />
          <span class="tag is-danger">{{ result.errorCategory }}</span>
          <span class="quest-result-meta">耗时 {{ result.durationMs }} ms</span>
        </div>
        <p class="quest-result-message">{{ result.message }}</p>
      </div>
    </template>

    <template v-else>
      <div class="quest-result-bar">
        <span class="tag" :class="isEmpty ? 'is-butter' : 'is-mint'">
          <CircleCheck v-if="!isEmpty" />
          {{ isEmpty ? '0 行' : `${result.rowCount} 行` }}
        </span>
        <span class="tag">{{ columns.length }} 列</span>
        <span class="quest-result-meta">
          <Clock />
          耗时 {{ result.durationMs }} ms
        </span>
      </div>

      <p v-if="isEmpty" class="quest-result-empty">查询执行成功，但没有返回任何数据行。</p>

      <div v-if="columns.length" class="table-wrap quest-result-table-wrap">
        <table class="data-table quest-result-table">
          <thead>
            <tr>
              <th v-for="column in columns" :key="column" scope="col">{{ column }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rowIndex) in visibleRows" :key="rowIndex">
              <td
                v-for="(column, columnIndex) in columns"
                :key="column"
                :class="{ 'is-null': row[columnIndex] === null }"
              >
                {{ formatCellForDisplay(row[columnIndex]) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="hiddenRowCount" class="quest-result-footnote">
        为了保证页面流畅，这里只显示前 {{ maxRows }} 行，还有 {{ hiddenRowCount }} 行未展示。
      </p>
    </template>
  </section>
</template>

<style scoped>
.quest-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.quest-result-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 44px 20px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 13px;
  text-align: center;
}

.quest-result-placeholder :deep(svg) {
  width: 22px;
  height: 22px;
  color: var(--text-3);
}

.quest-result-error {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--danger-bg);
}

.quest-result-error-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-result-error-head :deep(svg) {
  width: 16px;
  height: 16px;
  color: var(--danger);
}

.quest-result-error-head .tag {
  background: var(--bg-card);
}

.quest-result-message {
  font-size: 13px;
  line-height: 1.65;
  color: var(--danger);
  word-break: break-word;
}

.quest-result-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-result-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.quest-result-meta :deep(svg) {
  width: 13px;
  height: 13px;
}

.quest-result-empty {
  padding: 20px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 13px;
  text-align: center;
}

.quest-result-table-wrap {
  max-height: 440px;
}

.quest-result-table td {
  font-variant-numeric: tabular-nums;
}

.quest-result-table td.is-null {
  color: var(--text-3);
  font-style: italic;
}

.quest-result-footnote {
  font-size: 12px;
  color: var(--text-2);
}
</style>
