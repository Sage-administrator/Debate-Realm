<template>
  <UCard>
    <template #header>
      <h2 class="font-bold">使用说明</h2>
    </template>
    <div class="text-sm text-[var(--color-text-secondary)] space-y-2">
      <p>
        1. <strong>App ID 和 App Secret</strong> 在
        <a href="https://q.qq.com/" target="_blank" class="text-primary underline">QQ 开放平台</a>
        创建机器人后获取。
      </p>
      <p>
        2. 配置完成后，系统会自动连接 Bot WebSocket，<strong>频道列表</strong>显示 Bot
        所在的服务器。
      </p>
      <p>
        3. <strong>连接/断开</strong>可控制 WebSocket
        状态；<strong>解绑</strong>会清除所有配置和连接。
      </p>
      <p>4. Bot 支持命令：</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-1">
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/ping</code>
          <span class="text-xs text-[var(--color-text-muted)]">测试连接</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/help</code>
          <span class="text-xs text-[var(--color-text-muted)]">帮助信息</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs"
            >/设置赛场 赛场名 4v4</code
          >
          <span class="text-xs text-[var(--color-text-muted)]">创建赛场（赛场名必填，≤8字）</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/结束比赛</code>
          <span class="text-xs text-[var(--color-text-muted)]">关闭赛场</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/认领 正方一辩</code>
          <span class="text-xs text-[var(--color-text-muted)]">认领身份</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/取消认领</code>
          <span class="text-xs text-[var(--color-text-muted)]">取消身份</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/赛场状态</code>
          <span class="text-xs text-[var(--color-text-muted)]">查看赛场</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/辩题</code>
          <span class="text-xs text-[var(--color-text-muted)]">查看辩题库</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/赛程</code>
          <span class="text-xs text-[var(--color-text-muted)]">查看赛程</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/下一场</code>
          <span class="text-xs text-[var(--color-text-muted)]">下一场比赛</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">/排名</code>
          <span class="text-xs text-[var(--color-text-muted)]">查看排名</span>
        </div>
        <div>
          <code class="bg-[var(--color-bg-tertiary)] px-1 rounded text-xs">状态</code>
          <span class="text-xs text-[var(--color-text-muted)]">查看 Bot 状态</span>
        </div>
      </div>
    </div>
  </UCard>
</template>
