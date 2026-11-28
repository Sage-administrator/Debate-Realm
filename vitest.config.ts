import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  // 组件测试需要编译 .vue 单文件组件（Phase 5）
  plugins: [vue()],
  resolve: {
    alias: {
      // #shared 别名：与 nuxt.config.ts 保持一致，确保测试代码可引用共享模块
      '#shared': resolve(__dirname, 'shared'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    // 每个测试文件运行前：准备独立临时 SQLite，并桥接 Nuxt/Nitro 自动导入
    globalSetup: ['./tests/setup/global-setup.ts'],
    setupFiles: [
      './tests/setup/test-db.ts',
      './tests/setup/auto-imports.ts',
      './tests/setup/server-bridge.ts',
    ],
    include: ['tests/**/*.test.ts'],
    exclude: ['node_modules', '.output', '.build', '.nuxt'],
    // 测试超时时间（某些集成测试可能需要更长时间）
    testTimeout: 10000,
    // 覆盖率（Phase 0 基线）：npm run test:coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'json-summary'],
      include: [
        'server/utils/**',
        'server/lib/bot-scoring.ts',
        'app/utils/**',
        'shared/schemas/**',
        'app/stores/**',
      ],
      exclude: ['server/lib/generated/**'],
    },
  },
})
