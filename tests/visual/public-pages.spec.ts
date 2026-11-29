import { test, expect } from '@playwright/test'

/**
 * 公开页面视觉回归：不依赖登录与业务数据，确保基础页面没有明显变样。
 */
test.describe('public pages', () => {
  test('landing page', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await expect(page).toHaveScreenshot('landing.png', { fullPage: true })
  })

  test('login page', async ({ page }) => {
    await page.goto('/login')
    await page.waitForLoadState('networkidle')
    await expect(page).toHaveScreenshot('login.png', { fullPage: true })
  })
})
