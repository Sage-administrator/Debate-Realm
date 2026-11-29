# ADR 0001：认证存储模型（httpOnly Cookie + CSRF）

- 状态：Proposed（仅评估，未实施）
- 日期：2026-11-29
- 关联阶段：Phase 5 / 认证存储评估

## 背景

当前前端认证采用：

- JWT 同时写入 `auth_token` / `auth_user` Cookie 与 `localStorage`；
- Cookie 由客户端脚本写入，`httpOnly: false`，前端可通过 JS 读取；
- API 主要使用 `Authorization: Bearer <token>`，中间件也支持 Cookie 快速路径；
- 没有 CSRF Token 机制。

优点是实现简单、刷新后状态恢复直接；风险是：

1. XSS 一旦执行，可直接读取 `localStorage`/Cookie 中的 JWT；
2. Cookie 可被脚本改写，服务端无法区分正常登录与脚本注入；
3. 未来若改为纯 Cookie 鉴权，需要 CSRF 防护；
4. 多标签页/多设备策略依赖前端清理，容易出现 `needConfirm` 误报。

## 决策（建议）

分阶段迁移到 **httpOnly Cookie 为主、Bearer 为兼容**：

1. 新增 httpOnly 认证 Cookie（建议 `Secure + SameSite=Lax + Path=/`），JWT 不再写入 `localStorage`；
2. 保留 `Authorization: Bearer` 供脚本/API 客户端使用；
3. 对 Cookie 鉴权的写接口增加 CSRF 防护（Double Submit Token 或 SameSite + 自定义 Header 校验）；
4. 登录/确认登录/注销继续以服务端 `UserLoginSession` 为准，前端只保存非敏感用户摘要；
5. 提供灰度开关（例如 `AUTH_HTTPONLY_COOKIE=true`），新旧模式并存一个版本。

## 迁移步骤（未执行）

1. 增加 httpOnly Cookie 写入与读取逻辑，保留旧 Cookie/localStorage 清理；
2. 中间件优先读取 httpOnly Cookie，其次 Bearer；
3. 写接口接入 CSRF 校验；
4. 前端 `useAuth` 改为不再持久化 token，只保留用户摘要；
5. 观察一个版本后移除旧 Cookie 与 localStorage 回退。

## 影响与风险

- 需要同步修改 `server/utils/auth.ts`、`server/middleware/auth.ts`、`app/stores/auth.ts`、`app/composables/useAuth.ts`；
- 现有依赖 Bearer 的脚本/内部调用不受影响；
- CSRF 接入初期可能误伤第三方客户端，需要灰度与白名单；
- 属于结构性安全变更，必须单独 ADR 批准、单独 PR、独立回滚。

## 不采用的方案

- 继续把 JWT 放 `localStorage`：XSS 风险不可接受；
- 仅依赖 `SameSite=Strict`：跨站跳转/嵌入场景兼容性差；
- 立即移除 Bearer：会破坏现有脚本与 API 客户端。
