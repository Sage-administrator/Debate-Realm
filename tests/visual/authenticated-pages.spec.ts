import { test, expect } from '@playwright/test'

/**
 * 登录后的视觉回归：使用 visual-server 准备的临时库与固定管理员账号。
 * 只截取空数据列表页，避免业务数据导致基线漂移。
 */
test('authenticated pages', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', {
    data: { username: 'system-admin', password: 'visual-admin-password' },
  })
  expect(login.ok()).toBeTruthy()
  const loginBody = await login.json()
  expect(loginBody.needConfirm).toBe(false)

  await page.goto('/tournaments')
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveScreenshot('tournaments.png', { fullPage: true })

  await page.goto('/tournaments/create')
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveScreenshot('tournament-create.png', { fullPage: true })

  await page.goto('/timer/projects')
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveScreenshot('timer-projects.png', { fullPage: true })
})
