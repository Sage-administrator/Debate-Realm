<script setup lang="ts">
defineProps<{ teamName: string }>()
</script>

<template>
  <div class="mb-6">
    <div class="flex items-center gap-3 mb-2">
      <UIcon name="i-lucide-bot" class="w-8 h-8 text-primary" />
      <h1 class="text-2xl font-bold">机器人管理</h1>
    </div>
    <p class="text-[var(--color-text-muted)]">
      {{ teamName }}
      <UBadge label="QQ频道模式" color="primary" size="xs" variant="soft" class="ml-2" />
    </p>
    <div class="mt-3">
      <UButton
        as="NuxtLink"
        to="/bot/scheduled"
        variant="outline"
        size="sm"
        icon="i-lucide-calendar-clock"
      >
        定时发布
      </UButton>
    </div>
  </div>
</template>
