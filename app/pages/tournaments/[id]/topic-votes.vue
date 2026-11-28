<script setup lang="ts">
// 辩题投票问卷管理页面 — 列表 / 创建编辑 / 辩题库（Phase 5 拆分）
import { TOPIC_VOTER_TYPE_OPTIONS, type DebateTopicItem } from '~/utils/topicVotesPage'
import DebateTopicDeleteModal from '~/components/topic-votes/DebateTopicDeleteModal.vue'
import DebateTopicFormModal from '~/components/topic-votes/DebateTopicFormModal.vue'
import DebateTopicImportModal from '~/components/topic-votes/DebateTopicImportModal.vue'
import DebateTopicLibrary from '~/components/topic-votes/DebateTopicLibrary.vue'
import TopicVoteDeleteModal from '~/components/topic-votes/TopicVoteDeleteModal.vue'
import TopicVoteEditor from '~/components/topic-votes/TopicVoteEditor.vue'
import TopicVoteListTab from '~/components/topic-votes/TopicVoteListTab.vue'
import TopicVoteStatsModal from '~/components/topic-votes/TopicVoteStatsModal.vue'
import TopicVoteTabs from '~/components/topic-votes/TopicVoteTabs.vue'

definePageMeta({ layout: 'tournament' })

const {
  tournament,
  tournamentId,
  matches,
  votes,
  activeTab,
  filterStatus,
  filterScope,
  editingId,
  saving,
  formData,
  pickerOpen,
  libTopics,
  libLoading,
  libSearch,
  libCategory,
  libCategories,
  libFormOpen,
  libEditingId,
  libSaving,
  libForm,
  libDeleteOpen,
  libDeleteTarget,
  importOpen,
  importFile,
  importParsed,
  importInvalid,
  importBusy,
  importResult,
  statsModal,
  statsData,
  loadingStats,
  deleteModalOpen,
  deleteTarget,
  summaryStats,
  loadVotes,
  resetForm,
  addTopic,
  removeTopic,
  toggleVoterType,
  onPickTopic,
  startEdit,
  handleSubmit,
  cancelForm,
  confirmDelete,
  openDeleteModal,
  openStats,
  toggleStatus,
  copyVoteLink,
  libOpenCreate,
  libOpenEdit,
  libHandleSubmit,
  libOpenDelete,
  libConfirmDelete,
  libUseInVote,
  handleFile,
  openImport,
  confirmImport,
  downloadTemplate,
} = useTopicVotesPage()

function onTabSelect(tab: 'list' | 'create' | 'library') {
  activeTab.value = tab
  if (tab === 'create' && !editingId.value) resetForm()
}

function startCreate() {
  resetForm()
  activeTab.value = 'create'
}

function openPicker() {
  pickerOpen.value = true
}

function handlePickTopic(item: DebateTopicItem & { sourceTopicId?: string | null }) {
  onPickTopic(item)
}

function onDeleteCancel() {
  deleteModalOpen.value = false
  deleteTarget.value = null
}

function onLibDeleteCancel() {
  libDeleteOpen.value = false
  libDeleteTarget.value = null
}

function closeLibForm() {
  libFormOpen.value = false
}

function closeImport() {
  importOpen.value = false
}
</script>

<template>
  <template v-if="tournament">
    <div class="space-y-6">
      <TopicVoteTabs :active-tab="activeTab" :editing-id="editingId" @select="onTabSelect" />

      <TopicVoteListTab
        v-if="activeTab === 'list'"
        v-model:filter-status="filterStatus"
        v-model:filter-scope="filterScope"
        :votes="votes"
        :summary="summaryStats"
        @filter-change="loadVotes"
        @create="startCreate"
        @stats="openStats"
        @link="copyVoteLink"
        @edit="startEdit"
        @toggle="toggleStatus"
        @delete="openDeleteModal"
      />

      <TopicVoteEditor
        v-else-if="activeTab === 'create'"
        v-model:title="formData.title"
        v-model:description="formData.description"
        v-model:topics="formData.topics"
        v-model:match-id="formData.matchId"
        v-model:allowed-voters="formData.allowedVoters"
        v-model:multiple-choice="formData.multipleChoice"
        v-model:deadline="formData.deadline"
        v-model:show-results="formData.showResults"
        v-model:status="formData.status"
        :matches="matches"
        :voter-type-options="TOPIC_VOTER_TYPE_OPTIONS"
        :saving="saving"
        :editing-id="editingId"
        @cancel="cancelForm"
        @submit="handleSubmit"
        @add-topic="addTopic"
        @remove-topic="removeTopic"
        @toggle-voter="toggleVoterType"
        @open-picker="openPicker"
      />

      <DebateTopicLibrary
        v-else-if="activeTab === 'library'"
        v-model:search="libSearch"
        v-model:category="libCategory"
        :topics="libTopics"
        :loading="libLoading"
        :categories="libCategories"
        @download="downloadTemplate"
        @import="openImport"
        @create="libOpenCreate"
        @use="libUseInVote"
        @edit="libOpenEdit"
        @delete="libOpenDelete"
      />
    </div>

    <TopicVoteStatsModal
      v-model:open="statsModal"
      :loading="loadingStats"
      :stats-data="statsData"
    />

    <TopicVoteDeleteModal
      v-model:open="deleteModalOpen"
      :target="deleteTarget"
      @confirm="confirmDelete"
      @cancel="onDeleteCancel"
    />

    <!-- 辩题库选择器：从辩题库拉取辩题到候选列表 -->
    <DebateTopicPicker
      :open="pickerOpen"
      :tournament-id="tournamentId"
      :candidates="formData.topics"
      @update:open="(value: boolean) => (pickerOpen = value)"
      @select="handlePickTopic"
    />

    <DebateTopicFormModal
      v-model:open="libFormOpen"
      v-model:affirmative="libForm.affirmative"
      v-model:negative="libForm.negative"
      v-model:category="libForm.category"
      v-model:note="libForm.note"
      :editing-id="libEditingId"
      :saving="libSaving"
      @submit="libHandleSubmit"
      @cancel="closeLibForm"
    />

    <DebateTopicDeleteModal
      v-model:open="libDeleteOpen"
      :target="libDeleteTarget"
      @confirm="libConfirmDelete"
      @cancel="onLibDeleteCancel"
    />

    <DebateTopicImportModal
      v-model:open="importOpen"
      :file="importFile"
      :parsed="importParsed"
      :invalid="importInvalid"
      :busy="importBusy"
      :result="importResult"
      @file="handleFile"
      @download="downloadTemplate"
      @import="confirmImport"
      @cancel="closeImport"
    />
  </template>
</template>

<style src="../../../assets/css/topic-votes.css"></style>
