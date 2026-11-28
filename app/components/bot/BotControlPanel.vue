<script setup lang="ts">
defineProps<{
  connectionStatus: string
  actionLoading: string
}>()

const emit = defineEmits<{
  connect: []
  disconnect: []
  unbind: []
}>()
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
    <UButton
      v-if="connectionStatus !== 'connected'"
      color="success"
      icon="i-lucide-plug"
      :loading="actionLoading === 'connect'"
      @click="emit('connect')"
    >
      连接 Bot
    </UButton>
    <UButton
      v-if="connectionStatus === 'connected'"
      color="info"
      variant="outline"
      icon="i-lucide-plug-zap"
      :loading="actionLoading === 'disconnect'"
      @click="emit('disconnect')"
    >
      断开连接
    </UButton>
    <UButton
      color="error"
      variant="outline"
      icon="i-lucide-trash-2"
      :loading="actionLoading === 'unbind'"
      @click="emit('unbind')"
    >
      解绑 Bot
    </UButton>
  </div>
</template>
