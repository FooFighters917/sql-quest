<script setup>
import { computed } from 'vue'

import DataBackupPanel from '../components/DataBackupPanel.vue'
import { DATASET_INFO } from '../data/datasets'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'

const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

function percentText(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${(rate * 100).toFixed(1).replace(/\.0$/, '')}%`
}

const lastLevel = computed(() =>
  progress.lastLevelId ? levels.byId(progress.lastLevelId) : null,
)
const nextLevel = computed(
  () => levels.list.find((level) => !progress.isPassed(level.id)) || null,
)
const hasActivity = computed(
  () => Boolean(progress.lastLevelId) || progress.submissions.length > 0,
)
const continueTarget = computed(() => {
  if (lastLevel.value && !progress.isPassed(lastLevel.value.id)) {
    return { name: 'Quest', query: { level: lastLevel.value.id } }
  }
  if (nextLevel.value) {
    return { name: 'Quest', query: { level: nextLevel.value.id } }
  }
  if (lastLevel.value) {
    return { name: 'Quest', query: { level: lastLevel.value.id } }
  }
  return { name: 'Quest' }
})

const moduleCards = computed(() => [
  {
    name: 'Manual',
    index: '01',
    title: '知识手册',
    description: '7 个知识点的讲解、示例、常见错误与出处，可直接跳转到对应关卡。',
    meta: '7 个知识点分类',
    action: '打开手册',
  },
  {
    name: 'Quest',
    index: '02',
    title: '实训闯关',
    description: '在真实 SQLite 中执行 SQL，按结果集判分；支持提示、重置与查看答案。',
    meta: `${progress.passedCount} / ${levels.totalCount} 关已通过`,
    action: '进入闯关',
  },
  {
    name: 'WrongBook',
    index: '03',
    title: '错题本',
    description: '答错自动收录，按知识点与掌握状态筛选，复练通过后更新掌握状态。',
    meta: mistakes.items.length
      ? `${mistakes.unmastered.length} 条未掌握 / 共 ${mistakes.items.length} 条`
      : '暂无错题',
    action: '查看错题',
  },
  {
    name: 'Analysis',
    index: '04',
    title: '学习分析',
    description: '完成率、正确率、知识点掌握度与柱状图，全部由真实记录实时派生。',
    meta: stats.isEmpty ? '暂无提交记录' : `累计提交 ${stats.totalSubmissions} 次`,
    action: '查看分析',
  },
])
</script>

<template>
  <section class="home-page">
    <div class="home-hero">
      <div class="home-hero-copy">
        <p class="home-eyebrow">TeleAgent 学习创新大赛 · 学习创新赛道</p>
        <h1>SQL Quest · 智数闯关</h1>
        <p class="home-lead">
          数据库交互式学习助手：在浏览器里真实运行 SQLite，边做题、边看结果、边补知识点。
          纯前端离线运行，无需服务器、无需联网、无需注册。
        </p>
        <div class="home-hero-actions">
          <RouterLink class="home-button is-primary" :to="continueTarget">
            {{ hasActivity ? '继续练习' : '开始闯关' }}
          </RouterLink>
          <RouterLink class="home-button" :to="{ name: 'Analysis' }">查看学习分析</RouterLink>
        </div>
        <ul class="home-badges">
          <li>{{ levels.totalCount }} 道关卡</li>
          <li>7 个知识点</li>
          <li>纯前端离线</li>
          <li>零网络请求</li>
        </ul>
      </div>

      <aside class="home-progress">
        <p class="home-progress-eyebrow">学习进度</p>
        <template v-if="stats.isEmpty">
          <h2 class="home-progress-title">尚无学习记录</h2>
          <p class="home-progress-empty">
            提交第一道题后，这里会显示真实的完成率、正确率与错题情况。
          </p>
          <RouterLink class="home-button is-primary" :to="continueTarget">
            从第一关开始
          </RouterLink>
        </template>
        <template v-else>
          <div class="home-progress-grid">
            <div class="home-progress-item">
              <span>完成率</span>
              <strong>{{ percentText(stats.completionRate) }}</strong>
              <small>{{ progress.passedCount }} / {{ levels.totalCount }} 关</small>
            </div>
            <div class="home-progress-item">
              <span>正确率</span>
              <strong>{{ percentText(stats.accuracyRate) }}</strong>
              <small>{{ stats.passedSubmissions }} / {{ stats.totalSubmissions }} 次提交</small>
            </div>
            <div class="home-progress-item">
              <span>未掌握错题</span>
              <strong>{{ mistakes.unmastered.length }}</strong>
              <small>共 {{ mistakes.items.length }} 条</small>
            </div>
          </div>
          <p v-if="lastLevel" class="home-progress-note">上次练习：{{ lastLevel.title }}</p>
          <p v-if="nextLevel" class="home-progress-note">下一关：{{ nextLevel.title }}</p>
          <p v-else class="home-progress-note">24 关已全部通过。</p>
          <RouterLink class="home-button is-primary" :to="continueTarget">继续练习</RouterLink>
        </template>
      </aside>
    </div>

    <section class="home-modules">
      <header class="home-section-head">
        <h2>学习模块</h2>
        <p>闯关、手册、错题与分析共用一份本地学习记录。</p>
      </header>
      <div class="home-module-grid">
        <article v-for="card in moduleCards" :key="card.name" class="home-module-card">
          <span class="home-module-index">{{ card.index }}</span>
          <h3>{{ card.title }}</h3>
          <p class="home-module-desc">{{ card.description }}</p>
          <p class="home-module-meta">{{ card.meta }}</p>
          <RouterLink class="home-link" :to="{ name: card.name }">
            {{ card.action }} →
          </RouterLink>
        </article>
      </div>
    </section>

    <DataBackupPanel />

    <section class="home-dataset">
      <div>
        <h2>内置数据说明</h2>
        <p>
          所有内置数据均为{{ DATASET_INFO.label }}，共 {{ DATASET_INFO.totalRows }}
          条基础记录，不含任何真实个人信息；学习记录只保存在本机浏览器，不上传任何服务。
        </p>
      </div>
      <details>
        <summary>查看数据表与记录数</summary>
        <ul>
          <li v-for="table in DATASET_INFO.tables" :key="table.name">
            <code>{{ table.name }}</code> · {{ table.label }} · {{ table.rowCount }} 条
          </li>
        </ul>
      </details>
    </section>
  </section>
</template>

<style scoped>
.home-page {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}

.home-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(18rem, 0.85fr);
  gap: 1.5rem;
  padding: 1.6rem;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background:
    linear-gradient(135deg, hsla(160, 100%, 37%, 0.14), transparent 62%),
    var(--color-background-soft);
}

.home-eyebrow {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: hsla(160, 100%, 30%, 1);
}

.home-hero-copy h1 {
  margin-top: 0.4rem;
  font-size: clamp(1.7rem, 3vw, 2.4rem);
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-heading);
}

.home-lead {
  max-width: 42rem;
  margin-top: 0.8rem;
  font-size: 0.9375rem;
  line-height: 1.75;
  opacity: 0.82;
}

.home-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 1.1rem;
}

.home-button {
  display: inline-block;
  padding: 0.5rem 0.95rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
  text-decoration: none;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}

.home-button:hover {
  background: var(--color-background-mute);
}

.home-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.home-button.is-primary:hover {
  background: hsla(160, 100%, 26%, 1);
}

.home-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 1.1rem;
  list-style: none;
}

.home-badges li {
  padding: 0.15rem 0.6rem;
  border: 1px solid hsla(160, 100%, 37%, 0.35);
  border-radius: 999px;
  background: hsla(160, 100%, 37%, 0.08);
  font-size: 0.75rem;
  color: hsla(160, 100%, 26%, 1);
}

.home-progress {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background);
}

.home-progress-eyebrow {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  opacity: 0.65;
}

.home-progress-title {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--color-heading);
}

.home-progress-empty {
  font-size: 0.8125rem;
  line-height: 1.65;
  opacity: 0.72;
}

.home-progress-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  width: 100%;
}

.home-progress-item {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-background-soft);
}

.home-progress-item span {
  font-size: 0.7rem;
  opacity: 0.65;
}

.home-progress-item strong {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-heading);
}

.home-progress-item small {
  font-size: 0.65rem;
  opacity: 0.6;
}

.home-progress-note {
  font-size: 0.75rem;
  opacity: 0.75;
}

.home-section-head h2,
.home-dataset h2 {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.home-section-head p {
  margin-top: 0.2rem;
  font-size: 0.8125rem;
  opacity: 0.65;
}

.home-modules {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.home-module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.9rem;
}

.home-module-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
  transition:
    border-color 0.2s,
    transform 0.2s;
}

.home-module-card:hover {
  border-color: hsla(160, 100%, 37%, 0.5);
  transform: translateY(-1px);
}

.home-module-index {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: hsla(160, 100%, 32%, 1);
  opacity: 0.8;
}

.home-module-card h3 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.home-module-desc {
  flex: 1;
  font-size: 0.8125rem;
  line-height: 1.65;
  opacity: 0.78;
}

.home-module-meta {
  font-size: 0.75rem;
  font-weight: 600;
  color: hsla(160, 100%, 28%, 1);
}

.home-link {
  align-self: flex-start;
  margin-top: 0.15rem;
  font-size: 0.8125rem;
  color: hsla(160, 100%, 30%, 1);
  text-decoration: none;
}

.home-link:hover {
  text-decoration: underline;
}

.home-dataset {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1rem 1.1rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 12px;
  font-size: 0.8125rem;
}

.home-dataset p {
  margin-top: 0.2rem;
  line-height: 1.65;
  opacity: 0.75;
}

.home-dataset details {
  margin-top: 0.2rem;
}

.home-dataset summary {
  cursor: pointer;
  font-size: 0.75rem;
  opacity: 0.75;
}

.home-dataset ul {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin-top: 0.4rem;
  padding-left: 1.1rem;
  font-size: 0.75rem;
  opacity: 0.8;
}

.home-dataset code {
  padding: 0.05rem 0.3rem;
  border-radius: 4px;
  background: var(--color-background-mute);
  font-size: 0.72rem;
}

@media (max-width: 900px) {
  .home-hero {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .home-hero {
    padding: 1.1rem;
  }

  .home-progress-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
