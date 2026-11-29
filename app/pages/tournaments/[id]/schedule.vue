<script setup lang="ts">
// 赛程管理页面（Phase 5 拆分：状态/操作见 useSchedulePage，展示见 components/schedule）
import ScheduleCreateMatchModal from '~/components/schedule/ScheduleCreateMatchModal.vue'
import ScheduleDrawLotsModal from '~/components/schedule/ScheduleDrawLotsModal.vue'
import ScheduleEditMatchModal from '~/components/schedule/ScheduleEditMatchModal.vue'
import ScheduleGenerateModal from '~/components/schedule/ScheduleGenerateModal.vue'
import ScheduleJudgeEditor from '~/components/schedule/ScheduleJudgeEditor.vue'
import ScheduleListView from '~/components/schedule/ScheduleListView.vue'
import ScheduleResultModal from '~/components/schedule/ScheduleResultModal.vue'
import ScheduleResultSettingsModal from '~/components/schedule/ScheduleResultSettingsModal.vue'
import ScheduleTeamEditor from '~/components/schedule/ScheduleTeamEditor.vue'

definePageMeta({ layout: 'tournament' })

const {
  tournament,
  tournamentId,
  matches,
  editingTeams,
  editingJudges,
  newTeamInput,
  newJudgeInput,
  savingTeams,
  savingJudges,
  teamList,
  judgeList,
  teamItems,
  judgeItems,
  addTeam,
  removeTeam,
  saveTeams,
  cancelEditTeams,
  addJudge,
  removeJudge,
  saveJudges,
  cancelEditJudges,
  matchLocks,
  matchesByRound,
  viewMode,
  formatDisplay,
  forceListView,
  bracketMatches,
  showCreateModal,
  createForm,
  openCreateModal,
  switchToManualAdd,
  handleCreateMatch,
  showEditModal,
  editingMatch,
  editForm,
  openEditModal,
  handleEditMatch,
  showResultModal,
  resultMatch,
  resultForm,
  openResultModal,
  handleSubmitResult,
  handleDeleteMatch,
  handleRestoreMatch,
  handleReopenMatch,
  showGenerateModal,
  generateForm,
  openGenerateModal,
  handleGenerate,
  showDrawLotsModal,
  drawLotsForm,
  openDrawLotsModal,
  addTopic,
  removeTopic,
  downloadTopicTemplate,
  handleTopicCsvUpload,
  runDrawLots,
  exportSchedule,
  showResultSettingsModal,
  resultSettingsForm,
  openResultSettingsModal,
  saveResultSettings,
} = useSchedulePage()

function closeCreate() {
  showCreateModal.value = false
}

function closeEdit() {
  showEditModal.value = false
  editingMatch.value = null
}

function closeResult() {
  showResultModal.value = false
}

function closeGenerate() {
  showGenerateModal.value = false
}

function closeDrawLots() {
  showDrawLotsModal.value = false
}

function closeResultSettings() {
  showResultSettingsModal.value = false
}
</script>

<template>
  <template v-if="tournament">
    <div class="space-y-6">
      <!-- ═══════════════════════ 辩题投票快捷入口 ═══════════════════════ -->
      <NuxtLink
        :to="`/tournaments/${tournamentId}/topic-votes`"
        class="block glass-card p-4 hover:bg-[var(--color-bg-tertiary)] transition-colors group"
      >
        <div class="flex items-center gap-4">
          <div
            class="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center shrink-0"
          >
            <UIcon name="i-lucide-vote" class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div class="flex-1 min-w-0">
            <h3
              class="text-sm font-semibold text-[var(--color-text-primary)] flex items-center gap-2"
            >
              辩题投票
              <span class="text-xs font-normal text-[var(--color-text-muted)]">赛前征集辩题</span>
            </h3>
            <p class="text-xs text-[var(--color-text-muted)] mt-0.5">
              创建投票让辩手、评委、管理员或公众从候选辩题中投票选定，支持赛事级与场次级
            </p>
          </div>
          <UIcon
            name="i-lucide-arrow-right"
            class="w-5 h-5 text-[var(--color-text-muted)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:translate-x-1 transition-all shrink-0"
          />
        </div>
      </NuxtLink>

      <!-- 赛程操作入口 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="text-sm text-[var(--color-text-secondary)]">
          当前赛制：<span :class="formatDisplay.style">{{ formatDisplay.text }}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton size="sm" color="primary" icon="i-lucide-sparkles" @click="openGenerateModal">
            自动生成赛程
          </UButton>
          <UButton size="sm" variant="outline" icon="i-lucide-shuffle" @click="openDrawLotsModal">
            抽签管理
          </UButton>
          <UButton size="sm" variant="outline" icon="i-lucide-download" @click="exportSchedule">
            导出赛程
          </UButton>
          <UButton
            size="sm"
            variant="outline"
            icon="i-lucide-award"
            @click="openResultSettingsModal"
          >
            佳辩设置
          </UButton>
        </div>
      </div>

      <ScheduleTeamEditor
        v-model:new-team-input="newTeamInput"
        :team-list="teamList"
        :editing="editingTeams"
        :saving="savingTeams"
        @edit="editingTeams = true"
        @save="saveTeams"
        @cancel="cancelEditTeams"
        @add="addTeam"
        @remove="removeTeam"
      />

      <ScheduleJudgeEditor
        v-model:new-judge-input="newJudgeInput"
        :judge-list="judgeList"
        :editing="editingJudges"
        :saving="savingJudges"
        @edit="editingJudges = true"
        @save="saveJudges"
        @cancel="cancelEditJudges"
        @add="addJudge"
        @remove="removeJudge"
      />

      <!-- ─── 空状态 ─── -->
      <div v-if="matches.length === 0" class="glass-card-strong p-12 text-center">
        <UIcon
          name="i-lucide-calendar-days"
          class="w-16 h-16 text-[var(--color-text-muted)] mx-auto mb-4"
        />
        <h3 class="text-base font-semibold text-[var(--color-text-primary)] mb-2">暂无赛程安排</h3>
        <p class="text-sm text-[var(--color-text-muted)] mb-6">
          点击下方按钮，快速生成赛程或手动添加比赛
        </p>
        <div class="flex justify-center gap-3">
          <button
            class="px-5 py-2.5 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors inline-flex items-center gap-2"
            @click="openGenerateModal"
          >
            <UIcon name="i-lucide-sparkles" class="w-4 h-4" /> 自动生成赛程
          </button>
          <button
            class="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
            @click="openCreateModal"
          >
            <UIcon name="i-lucide-plus" class="w-4 h-4" /> 手动添加比赛
          </button>
        </div>
      </div>

      <!-- ─── 有数据：根据 viewMode 切换视图 ─── -->
      <ScheduleListView
        v-else
        v-model:force-list-view="forceListView"
        :matches="matches"
        :matches-by-round="matchesByRound"
        :view-mode="viewMode"
        :bracket-matches="bracketMatches"
        :locked-ids="matchLocks"
        @edit="openEditModal"
        @result="openResultModal"
        @delete="handleDeleteMatch"
        @restore="handleRestoreMatch"
        @reopen="handleReopenMatch"
      />
    </div>

    <ScheduleCreateMatchModal
      v-model:open="showCreateModal"
      v-model:round="createForm.round"
      v-model:order-num="createForm.orderNum"
      v-model:team-a="createForm.teamA"
      v-model:team-b="createForm.teamB"
      v-model:scheduled-at="createForm.scheduledAt"
      :team-items="teamItems"
      @create="handleCreateMatch"
      @cancel="closeCreate"
    />

    <ScheduleEditMatchModal
      v-model:open="showEditModal"
      v-model:round="editForm.round"
      v-model:order-num="editForm.orderNum"
      v-model:team-a="editForm.teamA"
      v-model:team-b="editForm.teamB"
      v-model:scheduled-at="editForm.scheduledAt"
      :team-items="teamItems"
      @save="handleEditMatch"
      @cancel="closeEdit"
    />

    <ScheduleResultModal
      v-model:open="showResultModal"
      v-model:score-a="resultForm.scoreA"
      v-model:score-b="resultForm.scoreB"
      v-model:winner="resultForm.winner"
      v-model:best-debater-a="resultForm.bestDebaterA"
      v-model:best-debater-b="resultForm.bestDebaterB"
      v-model:judge="resultForm.judge"
      :match="resultMatch"
      :judge-items="judgeItems"
      :best-debater-mode="tournament.bestDebaterMode"
      @submit="handleSubmitResult"
      @cancel="closeResult"
    />

    <ScheduleDrawLotsModal
      v-model:open="showDrawLotsModal"
      v-model:topic-pool="drawLotsForm.topicPool"
      v-model:new-topic-pro="drawLotsForm.newTopicPro"
      v-model:new-topic-con="drawLotsForm.newTopicCon"
      v-model:group-count="drawLotsForm.groupCount"
      @add="addTopic"
      @remove="removeTopic"
      @download="downloadTopicTemplate"
      @upload="handleTopicCsvUpload"
      @groups="runDrawLots('groups')"
      @topics="runDrawLots('topics_sides')"
      @all="runDrawLots('all')"
      @cancel="closeDrawLots"
    />

    <ScheduleResultSettingsModal
      v-model:open="showResultSettingsModal"
      v-model:mode="resultSettingsForm.bestDebaterMode"
      @save="saveResultSettings"
      @cancel="closeResultSettings"
    />

    <ScheduleGenerateModal
      v-model:open="showGenerateModal"
      v-model:format="generateForm.format"
      v-model:seed-method="generateForm.seedMethod"
      v-model:round-robin-mode="generateForm.roundRobinMode"
      v-model:enable-revival-final="generateForm.enableRevivalFinal"
      v-model:rounds="generateForm.rounds"
      v-model:pairing-algo="generateForm.pairingAlgo"
      v-model:group-size="generateForm.groupSize"
      v-model:promote-per-group="generateForm.promotePerGroup"
      v-model:clear-existing="generateForm.clearExisting"
      :team-list="teamList"
      @generate="handleGenerate"
      @switch-manual="switchToManualAdd"
      @cancel="closeGenerate"
    />
  </template>
</template>
