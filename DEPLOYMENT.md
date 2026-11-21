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
5. [Docker 部署](#5-docker-部署)
6. [已有数据库基线化](#6-已有数据库基线化)
7. [回滚方案](#7-回滚方案)
8. [常见问题](#8-常见问题)

---

## 1. 环境要求

| 组件    | 版本                        |
| ------- | --------------------------- |
| Node.js | >= 20（推荐 22 LTS）        |
| npm     | >= 9                        |
| Prisma  | 7.x（随 `package.json`）    |
| 数据库  | SQLite（默认，文件型）      |
| Docker  | 可选，用于标准化 Linux 部署 |

环境变量参考 [`.env.example`](./.env.example)：

| 变量               | 必填     | 说明                                            |
| ------------------ | -------- | ----------------------------------------------- |
| `JWT_SECRET`       | 生产必填 | 至少 32 字符随机字符串                          |
| `INTERNAL_API_KEY` | 生产必填 | 内部计时器 / Bot 调用密钥                       |
| `DATABASE_URL`     | 可选     | 默认 `file:./prisma/dev.db`                     |
| `ADMIN_USERNAME`   | 可选     | seed 创建的管理员用户名，默认 `system-admin`    |
| `ADMIN_PASSWORD`   | 生产必填 | seed 管理员密码，至少 8 位，禁止使用 `admin123` |
| `BUILD_IN_PLACE`   | 可选     | `true` 时构建产物写入项目内 `.build/output`     |
| `NITRO_OUTPUT_DIR` | 可选     | 显式指定构建输出目录，优先级最高                |

> 构建、修复、启动、冒烟共用 `scripts/lib/resolve-output-dir.js` 的解析逻辑：
> `NITRO_OUTPUT_DIR` → `BUILD_IN_PLACE=.build/output` → 项目 `.output` → Windows 本地临时目录。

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

---

## 5. Docker 部署

### 构建镜像

```bash
docker compose build
```

### 初始化数据库

首次启动前，先对空库执行迁移与 seed（使用与运行容器相同的 volume）：

```bash
docker compose run --rm ops npx prisma migrate deploy
docker compose run --rm ops npx prisma db seed
```

`ADMIN_PASSWORD` 必须通过宿主机环境或 `.env` 注入：

```ini
JWT_SECRET=your-strong-secret-key
INTERNAL_API_KEY=your-internal-api-key
ADMIN_USERNAME=system-admin
ADMIN_PASSWORD=change-me-to-a-strong-password
DATABASE_URL=file:/app/prisma/data/dev.db
```

### 启动

```bash
docker compose up -d
docker compose ps          # 等待 healthcheck 变为 healthy
```

### 运维命令

```bash
docker compose logs -f debate-timer
docker compose down
docker compose up -d --build
docker compose run --rm ops npx prisma migrate status
```

### 数据持久化

SQLite 数据写入命名 volume `debate-data`，容器内路径为 `/app/prisma/data/dev.db`，
与 `DATABASE_URL` 默认值一致。容器以非 root 用户 `node` 运行。

备份示例：

```bash
docker run --rm -v debate-timer_debate-data:/data -v "$PWD":/backup alpine \
  cp /data/dev.db /backup/dev.db.backup
```

> volume 实际名称以 `docker volume ls` 为准（通常为 `<项目目录名>_debate-data`）。

---

## 6. 已有数据库基线化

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

## 7. 回滚方案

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

## 8. 常见问题

### Q1：`prisma migrate deploy` 报 P3005

见 [已有数据库基线化](#6-已有数据库基线化)。

### Q2：启动时报找不到 `server/index.mjs`

```bash
npm run build
# 或显式指定：
NITRO_OUTPUT_DIR=./.build/output npm run start
```

Docker/CI 构建需设置 `BUILD_IN_PLACE=true`。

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
