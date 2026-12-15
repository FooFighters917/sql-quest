<script setup>
import { computed } from 'vue'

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
    <p v-if="!result" class="quest-result-placeholder">
      执行查询后，列名、数据行、行数与耗时将显示在这里。
    </p>

    <template v-else-if="isError">
      <div class="quest-result-error" role="alert">
        <span class="quest-result-badge">{{ result.errorCategory }}</span>
        <p class="quest-result-message">{{ result.message }}</p>
        <p class="quest-result-meta">耗时 {{ result.durationMs }} ms</p>
      </div>
    </template>

    <template v-else>
      <p class="quest-result-meta">
        <span v-if="isEmpty">查询成功，但没有返回数据（0 行）</span>
        <span v-else>共 {{ result.rowCount }} 行 · {{ columns.length }} 列</span>
        <span> · 耗时 {{ result.durationMs }} ms</span>
      </p>

      <div v-if="columns.length" class="quest-result-table-wrap">
        <table class="quest-result-table">
          <thead>
            <tr>
              <th v-for="column in columns" :key="column" scope="col">{{ column }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rowIndex) in visibleRows" :key="rowIndex">
              <td v-for="(column, columnIndex) in columns" :key="column" :class="{ 'is-null': row[columnIndex] === null }">
                {{ formatCellForDisplay(row[columnIndex]) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="hiddenRowCount" class="quest-result-meta">
        为保证流畅，仅显示前 {{ maxRows }} 行，另有 {{ hiddenRowCount }} 行未展示。
      </p>
    </template>
  </section>
</template>

<style scoped>
.quest-result {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.quest-result-placeholder {
  padding: 1.5rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 10px;
  background: var(--color-background-soft);
  font-size: 0.875rem;
  opacity: 0.7;
}

.quest-result-error {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1rem;
  border: 1px solid rgba(220, 38, 38, 0.4);
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.08);
}

.quest-result-badge {
  align-self: flex-start;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: rgba(220, 38, 38, 0.16);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: rgb(185, 28, 28);
}

.quest-result-message {
  font-size: 0.875rem;
  color: rgb(153, 27, 27);
}

.quest-result-meta {
  font-size: 0.8125rem;
  opacity: 0.7;
}

.quest-result-table-wrap {
  max-height: 420px;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.quest-result-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.quest-result-table th,
.quest-result-table td {
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  white-space: nowrap;
}

.quest-result-table th {
  position: sticky;
  top: 0;
  background: var(--color-background-mute);
  font-weight: 600;
  color: var(--color-heading);
}

.quest-result-table tbody tr:last-child td {
  border-bottom: none;
}

.quest-result-table td.is-null {
  font-style: italic;
  opacity: 0.5;
}
</style>
