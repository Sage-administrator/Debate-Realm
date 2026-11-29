import { defineConfig, devices } from '@playwright/test'

/**
 * 视觉回归配置（Phase 5）
 *
 * 运行前需要构建产物：`npm run test:visual` 会先执行 `npm run build`。
 * 服务端使用 start.mjs 启动构建产物，端口 3300，避免与开发服务器冲突。
 */
export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      maxDiffPixelRatio: 0.01,
    },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3300',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
        colorScheme: 'light',
        locale: 'zh-CN',
        timezoneId: 'Asia/Shanghai',
      },
    },
  ],
  webServer: {
    command: 'node scripts/visual-server.mjs',
    url: 'http://127.0.0.1:3300',
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      PORT: '3300',
      NITRO_PORT: '3300',
      NODE_ENV: 'production',
      LOG_REQUESTS: '0',
      BOT_AUTO_RESTART: 'false',
    },
  },
})
