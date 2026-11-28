<script setup lang="ts">
import type { BotChannelSelectGroups, BotGuild } from '../../utils/botPage'

defineProps<{
  guildList: BotGuild[]
  guildListError: string
  loadingGuilds: boolean
  subChannelGroups: BotChannelSelectGroups
  subChannelError: string
  loadingSubChannels: boolean
  sendingMessage: boolean
}>()

const emit = defineEmits<{
  guildChange: [guildId: string]
  send: []
}>()

const guildId = defineModel<string>('guildId', { required: true })
const subChannelId = defineModel<string>('subChannelId', { required: true })
const content = defineModel<string>('content', { required: true })

function onGuildChange(value: unknown) {
  emit('guildChange', value == null ? '' : String(value))
}
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="font-bold">测试消息</h2>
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

      <UFormField
        label="选择子频道"
        hint="该服务器下可发消息的子频道（按分组归类，消息实际发送目标）"
      >
        <USelect
          v-model="subChannelId"
          :items="subChannelGroups"
          placeholder="请选择子频道"
          :loading="loadingSubChannels"
          :disabled="!guildId || loadingSubChannels"
        />
        <p v-if="subChannelError" class="text-red-500 text-xs mt-1">
          {{ subChannelError }}
        </p>
      </UFormField>

      <UFormField label="消息内容" required>
        <UTextarea v-model="content" placeholder="请输入要发送的测试消息内容" :rows="3" />
      </UFormField>
      <UButton
        color="primary"
        variant="outline"
        :loading="sendingMessage"
        block
        @click="emit('send')"
      >
        发送测试消息
      </UButton>
    </div>
  </UCard>
</template>
