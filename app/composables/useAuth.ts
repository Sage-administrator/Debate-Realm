/**
 * useAuth — 认证
 */
export interface ExistingSessionInfo {
  id: string
  deviceInfo: string
  ipAddress: string | null
  loggedInAt: string
  isActive?: boolean
  lastSeenAt?: string
}

export function useAuth() {
  const api = useApi()
  const store = useAuthStore()

  async function logout() {
    // 先让服务端失效会话与令牌，再清理本地状态；网络异常时仍保证本地退出。
    try {
      await api.auth.logout()
    } catch {
      // 令牌已失效或网络不可用时忽略，本地退出优先
    }
    store.clearAuth()
    if (import.meta.client) navigateTo('/login')
  }

  return {
    login: (body: { username: string; password: string }) => api.auth.login(body),
    confirmLogin: (body: { username: string; password: string }) => api.auth.confirmLogin(body),
    loginStatus: () => api.auth.loginStatus(),
    fetchUser: () => api.auth.me(),
    changePassword: (oldPassword: string, newPassword: string) =>
      api.auth.changePassword({ oldPassword, newPassword }),
    updateProfile: (body: {
      username?: string
      nickname?: string
      email?: string
      avatar?: string
    }) => api.auth.updateProfile(body),
    terminateOthers: () => api.auth.terminateOthers(),
    logout,
  }
}
