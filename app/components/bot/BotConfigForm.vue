<script setup lang="ts">
defineProps<{ saving: boolean }>()

const emit = defineEmits<{ save: [] }>()

const appId = defineModel<string>('appId', { required: true })
const appSecret = defineModel<string>('appSecret', { required: true })
const channelId = defineModel<string>('channelId', { required: true })
const botDomain = defineModel<'public' | 'private'>('botDomain', { required: true })

const botDomainItems = [
  { label: '公域机器人', value: 'public' },
  { label: '私域机器人', value: 'private' },
]
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="font-bold">Bot 配置</h2>
    </template>
    <div class="space-y-4">
      <UFormField label="Bot App ID" required>
        <UInput v-model="appId" placeholder="请输入 QQ Bot App ID" />
      </UFormField>
      <UFormField label="Bot App Secret" required>
        <UInput v-model="appSecret" type="password" placeholder="请输入 QQ Bot App Secret" />
      </UFormField>
      <UFormField label="机器人类型" hint="私域仅频道主可用且可收全量消息；公域可被任意频道添加">
        <USelect v-model="botDomain" :items="botDomainItems" />
      </UFormField>
      <UFormField label="频道 ID（可选）" hint="Bot 默认发送消息的目标频道 ID">
        <UInput v-model="channelId" placeholder="请输入默认频道 ID" />
      </UFormField>
      <UButton color="primary" :loading="saving" block @click="emit('save')">保存配置</UButton>
    </div>
  </UCard>
</template>
