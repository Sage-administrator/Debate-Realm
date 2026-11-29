# 🗄️ 数据库迁移与部署说明书

> 适用版本：Prisma 7 / SQLite / Nuxt 4  
> 生产环境禁止执行 `prisma db push --accept-data-loss`。  
> 所有 Schema 变更必须通过 `prisma/migrations` 与 `prisma migrate deploy` 落地。

---

## 📋 目录

1. [环境要求](#1-环境要求)
2. [从干净克隆启动](#2-从干净克隆启动)
3. [本地开发](#3-本地开发)
4. [生产部署](#4-生产部署)
5. [已有数据库基线化](#5-已有数据库基线化)
6. [回滚方案](#6-回滚方案)
7. [常见问题](#7-常见问题)

---

## 1. 环境要求

| 组件    | 版本                     |
| ------- | ------------------------ |
| Node.js | >= 20（推荐 22 LTS）     |
| npm     | >= 9                     |
| Prisma  | 7.x（随 `package.json`） |
| 数据库  | SQLite（默认，文件型）   |

环境变量参考 [`.env.example`](./.env.example)：

| 变量               | 必填     | 说明                                                 |
| ------------------ | -------- | ---------------------------------------------------- |
| `JWT_SECRET`       | 生产必填 | 至少 32 字符随机字符串                               |
| `INTERNAL_API_KEY` | 生产必填 | 内部计时器 / Bot 调用密钥                            |
| `DATABASE_URL`     | 可选     | 默认 `file:./prisma/dev.db`                          |
| `ADMIN_USERNAME`   | 可选     | seed 创建的管理员用户名，默认 `system-admin`         |
| `ADMIN_PASSWORD`   | 生产必填 | seed 管理员密码，至少 8 位，禁止使用 `admin123`      |
| `BUILD_IN_PLACE`   | 可选     | `true` 时构建产物写入项目内 `.build/output`          |
| `NITRO_OUTPUT_DIR` | 可选     | 显式指定构建输出目录，优先级最高                     |
| `TRUST_PROXY`      | 可选     | 仅受信反向代理后设为 `true`；默认关闭                |
| `UPLOAD_DIR`       | 可选     | 上传根目录，默认 `public/uploads`，需映射 `/uploads` |

> 构建、修复、启动、冒烟共用 `scripts/lib/resolve-output-dir.js` 的解析逻辑：
> `NITRO_OUTPUT_DIR` → `BUILD_IN_PLACE=.build/output` → Windows 本地临时目录 → 项目 `.output`。

### 1.1 反向代理与客户端 IP

- 直连部署保持 `TRUST_PROXY=false`：`X-Forwarded-For` / `X-Real-IP` 可被客户端伪造，不能作为限流与审计依据。
- 应用部署在 Nginx / CDN 之后时设置 `TRUST_PROXY=true`，并确保代理覆盖（而非追加）客户端传入的转发头。
- 登录、公开报名、辩题投票均按客户端 IP 做基础限流；限流为单实例内存实现，多实例部署需在 Phase 5 评估共享存储。

### 1.2 上传目录与静态访问

- 默认上传到 `<项目>/public/uploads`，对外路径为 `/uploads/**`。
- 自定义 `UPLOAD_DIR` 时，必须由反向代理把 `/uploads/` 映射到该目录，否则上传成功但无法访问。
- 仅允许 PNG/JPEG/GIF/WEBP 与 MP3/WAV/OGG/WEBM；SVG/HTML 会被拒绝；文件名由服务端生成。

---

## 2. 从干净克隆启动

```bash
npm ci
npm run db:migrate:deploy   # 在空库上创建全部表
ADMIN_USERNAME=system-admin ADMIN_PASSWORD='change-me-strong' npm run db:seed
npm run build
npm run start
```

访问 `http://localhost:3000`。`npm run start` 会先执行幂等的
`scripts/fix-nitro-output.mjs`，再从统一解析出的输出目录拉起 Nitro 产物。

生产冒烟：

```bash
node scripts/smoke-prod.mjs
```

离线 artifact 验证（不依赖 CI，发布前推荐）：

```bash
npm run smoke:artifact
```

脚本会以 `BUILD_IN_PLACE=true` 构建、补齐原生模块、打包为 `tar.gz` 并解包到临时目录，
再在全新临时数据库上执行 `migrate deploy` + `db:seed`，最后从解包目录启动并断言
`/`、只读 API 返回 200，seed 管理员可登录，并继续执行 HTTP E2E：
创建团队 → 创建赛事 → 生成单败赛程 → 读取赛程 → 录入赛果 → 查询积分榜。
可选环境变量：`ARTIFACT_SKIP_BUILD=1`（复用现有产物）、`ARTIFACT_KEEP=1`（保留临时目录）、`ARTIFACT_PORT`。

---

## 3. 本地开发

```bash
npm ci
npm run db:migrate      # 修改 schema 后生成并应用迁移（开发环境）
npm run db:seed         # 可重复执行；未提供 ADMIN_PASSWORD 时使用开发默认密码
npm run dev
```

开发默认管理员：

| 用户名         | 密码       |
| -------------- | ---------- |
| `system-admin` | `admin123` |

> 仅限本地开发。`NODE_ENV=production` 时 seed 会拒绝默认密码。

---

## 4. 生产部署

### 步骤 0：备份数据库

```powershell
Copy-Item "prisma\dev.db" "prisma\dev.db.backup_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
```

### 步骤 1：停止服务

```bash
pm2 stop debate-timer   # 或 systemctl stop debate-timer
```

### 步骤 2：应用迁移

```bash
npm run db:migrate:deploy
```

该命令只应用 `prisma/migrations/` 中尚未执行的迁移，不会重置数据。

### 步骤 3：初始化管理员（仅首次或需要重置密码时）

```bash
ADMIN_USERNAME=system-admin \
ADMIN_PASSWORD='<至少 8 位的强密码>' \
npm run db:seed
```

seed 是幂等的：

- 管理员不存在 → 创建；
- 已存在且角色为 `system_admin` → 仅在提供 `ADMIN_PASSWORD` 时更新密码；
- 已存在但角色不是 `system_admin` → 直接失败，避免意外提权。

### 步骤 4：构建并启动

```bash
npm run build
npm run start
```

### 步骤 5：冒烟测试

```bash
node scripts/smoke-prod.mjs
```

脚本会启动构建产物、请求 `/` 与 `/api/tournaments/public.list`，断言 HTTP 200，
并在退出时清理子进程。

视觉回归（公开页 + 登录后空列表页）：

```bash
npm run test:visual
```

首次或页面有意调整后更新基线：

```bash
npm run test:visual:update
```

视觉回归通过 `scripts/visual-server.mjs` 在 `.data/visual-e2e.db` 重建临时库并 seed 固定管理员，
不会读写本机 `prisma/dev.db`。基线位于 `tests/visual/*-snapshots/`，当前为 Windows/Chromium；跨平台需分别生成。

离线 artifact 验证（验证产物可打包、解包后独立启动，并覆盖新库迁移 + seed + 登录 + HTTP E2E）：

```bash
npm run smoke:artifact
```

---

## 5. 已有数据库基线化

已有生产库由旧版 `db push` 创建，没有 `_prisma_migrations` 记录。
直接执行 `migrate deploy` 会报 `P3005: The database schema is not empty`。

正确处理顺序：

1. **先备份数据库文件**；
2. 确认现有库结构已与 `prisma/schema.prisma` 一致；
3. 将初始迁移标记为已应用：

```bash
npx prisma migrate resolve --applied 20261121000000_init
npx prisma migrate status
```

此后新增迁移一律使用 `npm run db:migrate:deploy`。

---

## 6. 回滚方案

### 迁移失败且数据库尚未修改

解决报错后重新执行即可。

### 迁移已执行但应用异常

1. 停止服务；
2. 用备份覆盖当前数据库文件；
3. 回滚代码到上一个稳定 commit；
4. 重启并执行冒烟测试。

SQLite 不支持完整的迁移自动回滚，恢复备份是唯一可靠路径。

> 注意：恢复备份后，`_prisma_migrations` 中对应记录也会一并回退。

---

## 7. 日志与可观测性

- 服务端日志统一为 JSON 行，包含 `time / level / event` 与上下文字段。
- `LOG_LEVEL` 控制级别（默认 `info`）；`LOG_REQUESTS=0` 可关闭 HTTP 请求日志（测试环境自动关闭）。
- 请求日志只记录 `pathname`，不记录 query，避免把 token 等参数写入日志。
- 日志会自动脱敏 `token / password / secret / authorization / cookie / apiKey` 等字段。
- 关键写操作会输出 `event=audit` 审计日志：注销、录入赛果、文件上传。

---

## 8. 常见问题

### Q1：`prisma migrate deploy` 报 P3005

见 [已有数据库基线化](#5-已有数据库基线化)。

### Q2：启动时报找不到 `server/index.mjs`

```bash
npm run build
# 或显式指定：
NITRO_OUTPUT_DIR=./.build/output npm run start
```

CI 构建需设置 `BUILD_IN_PLACE=true`。

### Q3：seed 提示生产环境必须设置 `ADMIN_PASSWORD`

这是预期的安全保护。生产环境请显式提供至少 8 位、且不等于 `admin123` 的密码。

### Q4：为什么生产不再使用 `prisma db push`？

`db push` 不做迁移记录、可能触发数据丢失确认，无法审计与回滚。
生产统一使用 `prisma migrate deploy`。

### Q5：如何新增一次 Schema 变更？

```bash
# 本地
npm run db:migrate -- --name describe_your_change
# 提交 prisma/migrations/** 后，生产执行
npm run db:migrate:deploy
```

---

**Schema 定义**：[prisma/schema.prisma](prisma/schema.prisma)  
**迁移目录**：[prisma/migrations](prisma/migrations)
