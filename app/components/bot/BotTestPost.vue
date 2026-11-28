<script setup lang="ts">
import type { BotChannelSelectGroups, BotGuild } from '../../utils/botPage'

defineProps<{
  guildList: BotGuild[]
  guildListError: string
  loadingGuilds: boolean
  forumChannelGroups: BotChannelSelectGroups
  subChannelError: string
  loadingSubChannels: boolean
  postingThread: boolean
}>()

const emit = defineEmits<{
  guildChange: [guildId: string]
  post: []
}>()

const guildId = defineModel<string>('guildId', { required: true })
const forumChannelId = defineModel<string>('forumChannelId', { required: true })
const title = defineModel<string>('title', { required: true })
const content = defineModel<string>('content', { required: true })

function onGuildChange(value: unknown) {
  emit('guildChange', value == null ? '' : String(value))
}
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="font-bold">测试发帖</h2>
    </template>
    <div class="space-y-4">
      <UFormField label="选择服务器/频道" hint="Bot 所在的频道服务器">
        <USelect
          v-model="guildId"
          :items="guildList.map((g) => ({ label: g.name, value: g.id }))"
          placeholder="请选择服务器/频道"
          :loading="loadingGuilds"
          :disabled="loadingGuilds"
          @update:model-value="onGuildChange"
        />
        <p v-if="guildListError" class="text-red-500 text-xs mt-1">
          {{ guildListError }}
        </p>
        <p
          v-else-if="!loadingGuilds && guildList.length === 0"
          class="text-[var(--color-text-muted)] text-xs mt-1"
        >
          未找到任何频道，请确认 Bot 已被添加到频道中。
        </p>
      </UFormField>

      <UFormField label="选择论坛子频道" hint="该服务器下的帖子子频道（type 10007），发帖实际目标">
        <USelect
          v-model="forumChannelId"
          :items="forumChannelGroups"
          placeholder="请选择论坛子频道"
          :loading="loadingSubChannels"
          :disabled="!guildId || loadingSubChannels"
        />
        <p v-if="subChannelError" class="text-red-500 text-xs mt-1">
          {{ subChannelError }}
        </p>
        <p
          v-else-if="guildId && !loadingSubChannels && forumChannelGroups.length === 0"
          class="text-[var(--color-text-muted)] text-xs mt-1"
        >
          该服务器下没有帖子子频道（type 10007）
        </p>
      </UFormField>

      <UFormField label="帖子标题" required>
        <UInput v-model="title" placeholder="请输入帖子标题" />
      </UFormField>

      <UFormField label="帖子内容" required hint="每行作为一段落">
        <UTextarea v-model="content" placeholder="请输入帖子内容，每行一段" :rows="5" />
      </UFormField>

      <UButton
        color="primary"
        variant="outline"
        :loading="postingThread"
        block
        @click="emit('post')"
      >
        发送测试帖
      </UButton>
    </div>
  </UCard>
</template>
