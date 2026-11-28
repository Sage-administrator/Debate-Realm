<script setup lang="ts">
import type { SurveyFormSettings } from '~/utils/tournamentResult'

// 使用 tournament 布局，继承三阶段导航卡片
definePageMeta({ layout: 'tournament' })

const result = useTournamentResult()
const {
  tournamentId,
  stats,
  matches,
  loading,
  searchQuery,
  statusFilter,
  activeTab,
  scoreTemplate,
  scoreStats,
  filteredMatches,
  matchesByRound,
  statusStats,
  submissionCountByMatch,
  canDesign,
  exportStandingsCSV,
} = result

const { audience, allowMultiple, fields, formSettings, savingDesign, saveDesign } =
  useScoreSurveyDesigner({
    tournamentId,
    scoreTemplate,
    activeTab,
    reloadScoreData: () => result.loadScoreData(),
  })

const resultTabs = [
  { key: 'stats' as const, label: '赛果统计', icon: 'i-lucide-bar-chart' },
  { key: 'design' as const, label: '评分问卷', icon: 'i-lucide-pencil' },
]

function onFormSettingsChange(value: SurveyFormSettings) {
  Object.assign(formSettings, value)
}
</script>

<template>
  <div>
    <UButton
      v-if="stats?.standings?.length"
      color="primary"
      variant="outline"
      size="sm"
      class="mb-6"
      @click="exportStandingsCSV"
    >
      <UIcon name="i-lucide-download" class="w-4 h-4 mr-1" />
      导出积分榜
    </UButton>

    <!-- ═══ 加载状态 ═══ -->
    <div v-if="loading" class="text-center py-12">
      <UIcon
        name="i-lucide-loader-2"
        class="w-8 h-8 animate-spin text-[var(--color-text-muted)] mx-auto"
      />
      <p class="text-sm text-[var(--color-text-muted)] mt-3">加载中...</p>
    </div>

    <!-- ═══ Tab 切换栏（仅组织者可见）：赛果统计 / 评分问卷 ═══ -->
    <div
      v-if="canDesign && !loading"
      class="inline-flex gap-1 p-1 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)] mb-6"
    >
      <button
        v-for="tab in resultTabs"
        :key="tab.key"
        type="button"
        class="px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5"
        :class="
          activeTab === tab.key
            ? 'bg-[var(--color-accent-bg)] text-[var(--color-accent-primary)]'
            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]'
        "
        @click="activeTab = tab.key"
      >
        <UIcon :name="tab.icon" class="w-4 h-4" /> {{ tab.label }}
      </button>
    </div>

    <!-- ═══ 数据内容：赛果统计 ═══ -->
    <div v-if="!loading && (!canDesign || activeTab === 'stats')">
      <ResultOverview v-if="stats?.matchStats" :match-stats="stats.matchStats" />
      <ResultProgress v-if="stats?.matchStats" :match-stats="stats.matchStats" />
      <ResultStandings v-if="stats?.standings?.length" :standings="stats.standings" />
      <ResultGroupStandings
        v-if="stats?.groupStandings?.length"
        :group-standings="stats.groupStandings"
      />
      <ResultBestDebaters v-if="stats?.bestDebaters?.length" :best-debaters="stats.bestDebaters" />
      <ResultJudgeRankings
        v-if="stats?.judgeRankings?.length"
        :judge-rankings="stats.judgeRankings"
      />
      <ResultMatchList
        v-if="matches.length"
        v-model:search-query="searchQuery"
        v-model:status-filter="statusFilter"
        :matches="matches"
        :filtered-matches="filteredMatches"
        :matches-by-round="matchesByRound"
        :status-stats="statusStats"
        :submission-count-by-match="submissionCountByMatch"
        :tournament-id="tournamentId"
      />
      <ResultScoreStats :score-stats="scoreStats" :matches="matches" />
    </div>

    <!-- ═══ 数据内容：评分问卷（设计器，仿报名管理页「报名问卷设计」Tab）═══ -->
    <ResultSurveyDesigner
      v-if="!loading && canDesign && activeTab === 'design'"
      v-model:audience="audience"
      v-model:allow-multiple="allowMultiple"
      v-model:fields="fields"
      :score-template="scoreTemplate"
      :saving="savingDesign"
      :form-settings="formSettings"
      @update:form-settings="onFormSettingsChange"
      @save="saveDesign"
    />
  </div>
</template>
