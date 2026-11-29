# DebateTimer V3 稳定化与局部重写路线图

> 版本：v1.1  
> 制定日期：2026-11-21  
> 适用基线：`chore/cleanup-root-files` @ `910ed7f`  
> 约束对象：所有在本仓库工作的 AI Agent 与人类开发者  
> 权威性：本文件是阶段性执行约束。Agent 必须同时遵守根目录 `AGENTS.md`；如需偏离，先获得用户明确批准并更新本文件。

---

## 1. 目标与非目标

### 1.1 总目标

在**不进行全量重写**的前提下，用 **3–5 周（2 名开发）** 将当前代码库推进到“可安全上线、可继续演进”的状态：

- 修复部署链路、权限边界、数据一致性等高优先级问题；
- 为赛程、计时、Bot、认证等核心逻辑建立回归测试安全网；
- 只对边界清晰的模块做局部重写；
- 保持现有 Nuxt / Nitro / Prisma / Pinia / Vue 架构不变。

### 1.2 非目标

本路线**明确不做**以下事情：

- ❌ 全量重写前端、后端或数据模型；
- ❌ 更换 Nuxt / Nitro / Prisma / SQLite；
- ❌ 大规模 UI 改版或产品功能扩张；
- ❌ 一次性消灭全部 1093 条 ESLint warning；
- ❌ 在没有特征测试的情况下重写 `bracket-generator`、`bot-*`、`debate` store、`TimerRunner`；
- ❌ 为了“代码好看”而做与阶段目标无关的重构。

### 1.3 核心判断

当前代码库的主要问题集中在“最后一公里”：

- 运维/部署链路；
- 权限与会话边界；
- 比赛状态与软删除口径；
- 运行时校验与文档。

这些是**局部可修复问题**，不是架构性失败。全量重写的成本约为本路线的 4–8 倍，且回归风险显著更高。

---

## 2. 总原则

### 2.1 补丁优先，局部重写为辅

| 类型             | 处理方式                     | 示例                                            |
| ---------------- | ---------------------------- | ----------------------------------------------- |
| 边界清晰的工程层 | **允许局部重写**             | CI、`start.mjs`、认证/会话、上传、校验层        |
| 业务逻辑层       | **只允许补丁 + 特征测试**    | 赛程生成、计时引擎、Bot 网关、积分统计          |
| 大型页面         | **先补丁，Phase 5 再拆分**   | `schedule.vue`、`topic-votes.vue`、`result.vue` |
| 数据模型         | **只允许迁移，不允许重设计** | `Match`、`Tournament`、`UserLoginSession`       |

### 2.2 阶段闸门

- 每个阶段必须独立分支、独立 PR；
- **上一阶段 Exit Gate 未通过，不得开始下一阶段**；
- 每个阶段完成后更新本文件的“执行进度”；
- 紧急 Hotfix 可以例外，但必须补测试、补文档，并在 Decision Log 记录原因。

### 2.3 兼容性优先

- 不改变现有公开 API 路径、请求/响应字段，除非阶段任务明确要求；
- 不删除现有页面路由；
- 数据库变更必须有迁移脚本、备份和回滚说明；
- 前端与后端必须同步更新，不允许留下“半套契约”。

### 2.4 先测试，后动刀

任何涉及以下模块的修改，必须先有或同时补特征测试：

- `server/utils/bracket-generator.ts`
- `server/lib/bot-*.ts`
- `app/stores/debate.ts`
- `app/components/TimerRunner.vue`
- `app/pages/tournaments/[id]/schedule.vue`
- `app/pages/tournaments/[id]/topic-votes.vue`

---

## 3. 阶段总览

| 阶段    | 名称                 | 预计工期 | 核心产出                       | 是否允许局部重写 |
| ------- | -------------------- | -------- | ------------------------------ | ---------------- |
| Phase 0 | 安全网与基线         | 3–5 天   | 测试基线、覆盖率、生产冒烟脚本 | 否               |
| Phase 1 | 运维层局部重写       | 3–5 天   | CI/start/seed/migrations 可用  | 是               |
| Phase 2 | 安全边界局部重写     | 3–5 天   | 鉴权、越权、注销、上传加固     | 是               |
| Phase 3 | 数据一致性修复       | 3–5 天   | 状态统一、软删除过滤、数据迁移 | 否（只补丁）     |
| Phase 4 | 运行时校验与文档收口 | 1–2 周   | Zod 校验落地、文档同步         | 部分（校验层）   |
| Phase 5 | 技术债与持续演进     | 长期     | 拆页面、降 `any`、补 E2E       | 逐模块审批       |

> 2 名开发按阶段串行推进，Phase 0–4 合计约 3–5 周；1 名开发约 6–10 周。  
> Phase 5 不设固定截止时间，按季度规划。

---

## 4. Phase 0：安全网与基线

### 4.1 目标

在改部署、权限和数据逻辑之前，先建立“改坏了能发现”的能力。

### 4.2 范围

**允许修改：**

- `tests/**`
- `vitest.config.ts`
- `package.json` 中测试相关脚本/依赖
- 新增 `scripts/smoke-*.mjs`
- 必要的测试夹具与临时数据库工具

**禁止修改：**

- 业务逻辑（除非测试暴露明确 bug，且只做最小修复）
- 数据库 Schema
- 部署文件

### 4.3 任务

1. 安装并启用 `@vitest/coverage-v8`，恢复 `npm run test:coverage`。
2. 建立集成测试夹具：
   - 每个测试套件使用独立临时 SQLite 文件；
   - 不复用 `prisma/dev.db`；
   - 提供用户、团队、赛事、比赛、软删除数据的最小 fixture。
3. 补核心路径回归测试（以当前正确行为为准）：
   - 登录、确认登录、被踢下线；
   - 赛果录入 → 积分榜 → 晋级（不含软删除数据）；
   - 六种赛制的基础生成与轮空；
   - 计时器状态流转（开始、暂停、继续、重置、切换环节）。
   - 已知缺陷（注销不失效、未鉴权接口、跨团队越权、状态混用、软删除污染）**不纳入 Phase 0 Gate**；Phase 2/3 先写失败测试，修复后转绿。
4. 新增生产冒烟脚本 `scripts/smoke-prod.mjs`：
   - 启动构建产物；
   - 请求 `/` 与一个只读 API；
   - 断言 HTTP 200；
   - 超时退出并清理进程；
   - Phase 0 只要求脚本可运行并记录基线结果；当前部署链路未修复前允许失败，Phase 1 Gate 必须通过。
5. 记录基线指标：
   - 测试文件数/用例数；
   - 覆盖率；
   - ESLint error/warning 数；
   - 构建耗时与产物大小。

### 4.4 Exit Gate

- `npm run test` 全部通过（已知缺陷用例不计入本阶段 Gate）；
- `npm run test:coverage` 可生成报告；
- `npm run typecheck` 通过；
- `npm run lint` 0 error；
- `npm run build` 通过；
- `scripts/smoke-prod.mjs` 已添加并可运行，基线结果已记录（通过/失败均可，失败原因必须写明）；
- 基线指标已写入本文件“执行进度”。

### 4.5 回滚

本阶段只增加测试与脚本，回滚成本低；如测试不稳定，先标记 skip 并记录原因，不得删除测试。

---

## 5. Phase 1：运维层局部重写

### 5.1 目标

让“干净克隆 → 安装 → 初始化数据库 → 构建 → 启动”在本地与 CI 两条路径上一致可用。

### 5.2 允许局部重写的文件

- `start.mjs`
- `scripts/fix-nitro-output.mjs`
- `scripts/lib/resolve-output-dir.js`
- `.github/workflows/*.yml`
- `scripts/*.mjs`（部署/冒烟相关）
- `prisma.config.ts`
- `server/db/seed.ts`
- `package.json` 中部署/数据库相关脚本

**禁止修改：**

- `app/**` 业务页面与组件
- `server/api/**` 业务接口
- `server/utils/bracket-generator.ts`、`server/lib/bot-*.ts`、`app/stores/debate.ts`

### 5.3 任务

1. **统一构建输出解析**
   - 提取唯一的 `resolveOutputDir()` 逻辑，供构建、修复脚本、启动脚本共用；
   - 禁止 `start.mjs` 写死 `os.tmpdir()`；
   - 明确优先级：显式环境变量 → `BUILD_IN_PLACE=.build` → Windows 本地临时目录 → 项目 `.output`（构建与运行时共用同一顺序）；
   - 找不到入口时输出可操作的错误信息并退出非 0。

2. **重写 CI**
   - 构建时显式设置 `BUILD_IN_PLACE=true`，产物留在工作区；
   - 上传构建 artifact；
   - 构建后执行 `fix-nitro-output.mjs`；
   - 启动产物做冒烟测试；
   - `deploy.yml` 要么实现真实部署，要么删除占位 Job，禁止“假绿”；
   - 不依赖 CI 的等价验证：`npm run smoke:artifact`（构建 → 打包 → 解包到独立目录 → 新库迁移/seed → 启动 → 200/登录）。

3. **数据库初始化**
   - 建立 `prisma/migrations` 基线（在数据库副本上生成 `init` 迁移）；
   - 生产使用 `prisma migrate deploy`，禁止 `db push --accept-data-loss`；
   - `prisma.config.ts` 的 `datasource.url` 改为读取 `DATABASE_URL`，保留开发默认值；
   - 增加可重复执行的 seed：创建管理员账号，支持 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 环境变量；
   - seed 不得在生产环境使用公开默认密码。

4. **文档**
   - 更新 `DEPLOYMENT.md`：Prisma 版本、初始化顺序、环境变量；
   - 更新 `README.md` 的默认账号与初始化步骤。

### 5.4 Exit Gate

必须同时满足：

- 干净克隆后：
  - `npm ci`
  - `db:seed`
  - `npm run build`
  - `npm run start`
  - 访问 `/` 返回 HTTP 200；
- 构建产物可打包、解包到独立目录后独立启动：`npm run smoke:artifact` 通过（`/` 200、只读 API 200、seed 管理员可登录）；
- 空数据库执行 `prisma migrate deploy` + seed 后可以登录；
- `npm run typecheck`、`npm run test`、`npm run lint` 通过。

### 5.5 回滚

- 保留旧启动路径直到新路径通过全部 Gate；
- 每个改动独立 commit；
- 数据库迁移前必须备份；SQLite 迁移失败时按“恢复备份 + 回滚代码”处理。

---

## 6. Phase 2：安全边界局部重写

### 6.1 目标

修复匿名访问、跨团队越权、注销不失效、上传风险，建立可验证的权限矩阵。

### 6.2 允许局部重写的文件

- `server/utils/auth.ts`
- `server/middleware/auth.ts`
- `server/utils/tournament-auth.ts`
- `server/utils/internal-auth.ts`
- `server/utils/common.ts`（仅 IP/请求辅助）
- `server/api/auth/**`
- `server/api/upload.post.ts`
- 需要补权限守卫的 `server/api/**` handler（只加守卫/字段裁剪，不重写业务）

**禁止修改：**

- `server/utils/bracket-generator.ts`
- `server/lib/bot-*.ts`
- `app/stores/debate.ts`
- `app/components/TimerRunner.vue`
- 认证存储模型（httpOnly/CSRF）在本阶段不做结构性变更；如需变更，先写 ADR 并经用户批准。

### 6.3 任务

1. **会话生命周期**
   - 新增 `POST /api/auth/logout`，将当前 `UserLoginSession` 标记为 `isActive=false`；
   - 登录时清理已过期/已失效会话，避免 `needConfirm` 误报；
   - 评估 `lastSeenAt` 更新策略；
   - 确保“注销 → 再次登录”不再提示其他设备。

2. **鉴权守卫**
   - 为以下接口补登录与团队范围校验：
     - `GET /api/teams/[teamId]`
     - `GET /api/teams/[teamId]/members`
     - `GET /api/teams/[teamId]/tournaments`
     - `GET /api/matches/[id]`
   - 团队详情/成员接口默认不返回邮箱、手机号等敏感字段；仅本人或 system_admin 可见。
   - `GET /api/tournaments/[id]/scores` 补 `requireReadTournament`，并校验 `matchId` 属于该赛事。

3. **中间件修复**
   - 修正 `event.context.cookies` 不存在导致的 Cookie 快速路径失效；
   - 统一 `getUserFromEvent` / `getUserFromEventWithSession` 的行为；
   - 避免中间件与 handler 重复查询。

4. **上传加固**
   - 禁止 `image/svg+xml`；
   - 校验文件魔数，不只信任 MIME；
   - 文件名由服务端生成，不保留用户扩展名；
   - 限制目录与大小；
   - 明确生产环境上传目录与静态访问路径；
   - 评估是否需要 `Content-Disposition` / 安全响应头。

5. **限流与代理信任**
   - 登录、公开报名、投票接口增加基础限流；
   - 内部 API Key 优先从 Header 读取，逐步废弃 query 传参；
   - `X-Forwarded-For` 仅在受信代理后启用，提供 `TRUST_PROXY` 配置。

### 6.4 Exit Gate

安全矩阵测试必须覆盖每个敏感接口：

| 调用者                    | 预期                      |
| ------------------------- | ------------------------- |
| 匿名                      | 401/404，不泄露资源存在性 |
| 其他团队 admin            | 403                       |
| 本团队 subaccount/debater | 只读允许，写拒绝          |
| 本团队 admin              | 允许                      |
| system_admin              | 允许                      |

另外：

- 注销后再次登录不再出现 `needConfirm`；
- 上传 SVG / HTML 被拒绝，PNG / MP3 正常；
- 内部 API 使用 Header 鉴权通过；
- `npm run typecheck`、`npm run test`、`npm run lint` 通过。

### 6.5 回滚

- 权限收紧可能影响现有客户端，必须先跑权限矩阵测试；
- 如需灰度，可用环境变量开关控制严格模式；
- 上传规则变更保留旧文件可读，不做批量删除。

---

## 7. Phase 3：数据一致性修复

### 7.1 目标

统一比赛状态，修复软删除污染，确保 Web 与 Bot 两条赛果路径口径一致。

### 7.2 范围

**允许修改：**

- `shared/schemas/common.ts` 中 `MatchStatus`
- `server/lib/bot-scoring.ts`
- `server/api/matches/[id]/result.post.ts`
- `server/api/tournaments/[id]/standings.get.ts`
- `server/utils/bracket-generator.ts`（只加 `deletedAt` 过滤与测试，不重构算法）
- 数据迁移脚本

**禁止修改：**

- 赛制算法本身（除非测试证明有 bug）
- 计时器与 Bot 网关核心
- UI 视觉改版

### 7.3 决策

**统一使用 `finished` 作为比赛完成状态。**

理由：

- Web 赛果录入已写入 `finished`；
- `bracket-generator` 的轮次判断使用 `finished`；
- `standings` 的完赛统计使用 `finished`；
- 改动面最小。

需要同步修改：

- `shared/schemas/common.ts` 的 `MatchStatus`；
- `server/lib/bot-scoring.ts` 的写入、统计、重复评分守卫；
- 任何读取 `completed` 的代码；
- 历史数据迁移：`UPDATE Match SET status='finished' WHERE status='completed'`。

### 7.4 任务

1. **状态统一**
   - 完成上述代码替换；
   - 增加 Web 路径与 Bot 路径的交叉测试；
   - 确保同一场比赛不能被重复结算。

2. **软删除过滤**
   - `findTargetMatch`
   - `autoPairNextSwissRound`
   - `autoPromoteFromGroupsToKnockout`
   - 所有参与积分、轮次判断、晋级填充的查询
   - 统一补 `deletedAt: null`

3. **接口一致性**
   - `GET /api/matches/[id]` 不返回已软删除比赛；
   - `standings`、Bot 统计、赛程生成使用同一过滤口径。

4. **数据迁移**
   - 迁移前备份数据库；
   - 先 dry-run 统计受影响行数；
   - 迁移后校验：完赛场次数、积分榜、晋级结果与迁移前一致（除已删除比赛外）。

### 7.5 Exit Gate

- 单元/集成测试覆盖：
  - 单败、双败、循环、佩寄、瑞士、小组+淘汰；
  - 轮空、软删除、恢复；
  - Web 赛果 → 排名；Bot 赛果 → 排名；
- 迁移脚本在数据库副本上执行成功；
- 迁移前后关键计数对比有记录；
- `npm run typecheck`、`npm run test`、`npm run lint` 通过。

### 7.6 回滚

- 迁移前必须备份 `prisma/dev.db` 或生产数据库；
- SQLite 不支持完整迁移回滚，失败时恢复备份 + 回滚代码；
- 迁移脚本保留在 `scripts/migrations/` 并注明版本。

---

## 8. Phase 4：运行时校验与文档收口

### 8.1 目标

让共享 Zod Schema 真正成为运行时契约，并让文档与代码一致。

### 8.2 范围

**允许修改：**

- `server/utils/validate.ts`
- `server/api/**` 中为写接口接入 `validateBody` / `validateQuery`
- `shared/schemas/**`
- `API.md`、`ROUTES.md`、`CODE_WIKI.md`、`README.md`、`DEPLOYMENT.md`

**禁止修改：**

- 业务算法
- 页面视觉与交互
- 数据模型（如需新增字段，回到 Phase 3 走迁移）

### 8.3 任务

1. **校验落地**
   - 优先覆盖所有 `POST/PUT/DELETE` 写接口；
   - 至少覆盖：
     - 登录/确认登录/改密
     - 团队与成员管理
     - 赛事与比赛
     - 报名与报名字段
     - 辩题投票
     - 问卷提交
   - 对无效请求统一返回 400，并给出字段级错误；
   - 删除或使用长期未引用的 Schema，避免“死 Schema”。

2. **文档同步**
   - 修正 README 默认账号、初始化步骤、缺失的 `reference/` 链接；
   - 修正 CODE_WIKI 中不存在的 `app/stores/chat.ts`、composables 数量、`server/middleware` 描述、seed 路径；
   - 修正 DEPLOYMENT 中 Prisma 5.x、部署命令；
   - 修正 ROUTES 页面数量；
   - 更新 API.md 的鉴权、错误格式、新增 logout 等接口。

3. **契约测试**
   - 对核心写接口增加“合法 payload 通过 / 非法 payload 400”测试；
   - 对公开 API 增加响应字段快照，防止误泄露敏感字段。

### 8.4 Exit Gate

- 核心写接口全部使用共享 Schema；
- 非法 payload 测试返回 400；
- 文档中的命令、账号、路径、数量与代码一致；
- `npm run format:check`、`npm run typecheck`、`npm run test`、`npm run lint` 通过。

### 8.5 回滚

- 校验接入按接口分批提交；
- 如某接口 Schema 与真实客户端不兼容，先修 Schema 或回退该接口，不得直接放宽为 `any`。

---

## 9. Phase 5：技术债与持续演进

### 9.1 目标

在 Phase 0–4 稳定后，逐步降低维护成本；**不是**重写业务。

### 9.2 候选工作

- 拆分超大页面：
  - `schedule.vue`（约 2663 行；2026-11-29 已拆分为 9 个组件 + 1 个 composable + 1 个纯逻辑工具）
  - `topic-votes.vue`（约 1949 行；2026-11-28 已拆分为 10 个组件 + 1 个 composable + 1 个纯逻辑工具）
  - `result.vue`（约 1249 行；2026-11-28 已拆分为 9 个组件 + 2 个 composable + 1 个纯逻辑工具）
  - `bot/index.vue`（约 1352 行；2026-11-28 已拆分为 10 个组件 + 1 个 composable + 1 个纯逻辑工具）
- 按目录逐步消除 `any`，并逐条把 ESLint 规则从 `warn` 升回 `error`；
- 增加组件测试、E2E、视觉回归；
- 结构化日志、错误监控、审计日志；
- 评估认证存储模型（httpOnly + CSRF）；
- 评估多实例部署：SQLite、内存态 Bot 实例、调度器的无状态化。

### 9.3 约束

- 每次只重构一个模块；
- 必须有特征测试或 E2E 覆盖；
- 必须单独 PR、单独回滚；
- 重构前后行为必须一致；
- 不得以“顺手”为由重写 `bracket-generator`、`bot-*`、`debate` store、`TimerRunner`。

---

## 10. 跨阶段规则

### 10.1 分支与提交

- 分支：`phase/0-safety-net`、`phase/1-ops`、`phase/2-security`、`phase/3-data`、`phase/4-validation-docs`；
- 提交信息遵循 `docs/AGENT_PROMPT.md` 的 Conventional Commits；
- 一个 commit 只做一件事；
- 禁止直接向 `master` 提交。

### 10.2 每个 PR 必须包含

- 所属阶段与目标；
- 变更文件清单；
- 新增/修改的测试；
- Gate 命令执行结果；
- 风险与回滚方式；
- 文档更新情况。

### 10.3 质量门禁

每个阶段结束至少执行：

```bash
npm run typecheck
npm run test
npm run lint
npm run format:check
npm run build
npm run validate:templates
npx prisma validate
```

Phase 0 起额外执行：

```bash
npm run test:coverage
```

Phase 1 起额外执行：

```bash
node scripts/smoke-prod.mjs
```

要求：

- `lint` 0 error；
- warning 数不得超过基线；
- 不新增 `any`；
- 不新增 `eslint-disable`；
- 不降低现有测试覆盖；
- 不提交 `.env`、`*.db`、`server/lib/generated`。

### 10.4 数据库规则

- 禁止在生产执行 `prisma db push --accept-data-loss`；
- 所有 Schema 变更必须有 migration；
- 迁移前备份；
- 迁移脚本必须可重复执行或明确标注一次性；
- 不允许在启动时隐式改表。

### 10.5 安全规则

- 默认拒绝：新接口默认需要鉴权，公开接口必须显式声明；
- 不信任客户端 MIME、文件名、`X-Forwarded-For`；
- 不在日志中输出 token、密码、API Key、Bot Secret；
- 不在 query 中传递长期密钥（内部 API 逐步迁移到 Header）；
- 敏感字段响应白名单化。

### 10.6 文档规则

- 改 API → 更新 `API.md`；
- 改路由 → 更新 `ROUTES.md`；
- 改架构/部署 → 更新 `docs/ARCHITECTURE.md` / `DEPLOYMENT.md`；
- 改环境变量 → 更新 `.env.example`；
- 改阶段计划 → 更新本文件并在 Decision Log 记录。

---

## 11. 风险登记

| 风险                            | 影响         | 缓解                             |
| ------------------------------- | ------------ | -------------------------------- |
| 运维层重写破坏 Windows 本地构建 | 开发阻塞     | 保留显式兼容路径；三平台冒烟     |
| 权限收紧导致现有页面 403        | 功能回退     | 权限矩阵测试 + 分接口提交        |
| 状态迁移导致历史赛果丢失        | 数据事故     | 备份 + dry-run + 计数校验        |
| 软删除过滤改变积分结果          | 排名错误     | 六种赛制 + 轮空/删除的金标准测试 |
| 大页面拆分引入交互回归          | 用户体验下降 | 组件测试 + 截图/手测             |
| 领域模块被“顺手重写”            | 高回归风险   | `AGENTS.md` 明令禁止；需用户批准 |
| 文档再次漂移                    | 新人无法上手 | Phase 4 文档 Gate + PR 检查      |

---

## 12. 问题与阶段映射

| 诊断问题                                        | 处理阶段               |
| ----------------------------------------------- | ---------------------- |
| CI / `start.mjs` / 环境变量 / seed / migrations | Phase 1                |
| 团队/成员/比赛接口未鉴权                        | Phase 2                |
| `scores.get` 跨团队越权                         | Phase 2                |
| 注销不失效会话                                  | Phase 2                |
| SVG 上传 / MIME 信任 / 上传目录                 | Phase 2                |
| 登录/报名/投票无限流                            | Phase 2                |
| 内部 API Key 放 query / XFF 信任                | Phase 2                |
| `finished` / `completed` 混用                   | Phase 3                |
| 软删除污染赛程/积分                             | Phase 3                |
| Zod 运行时校验未接入                            | Phase 4                |
| README / CODE_WIKI / DEPLOYMENT / ROUTES 漂移   | Phase 4                |
| 1093 条 lint warning / 692 处 `any`             | Phase 0 基线 + Phase 5 |
| 测试覆盖不足 / 无集成测试                       | Phase 0 + 各阶段       |
| 超大页面                                        | Phase 5                |

---

## 13. 执行进度

> Agent 每完成一个阶段必须更新本表；未更新视为阶段未完成。

| 阶段                         | 状态   | 开始日期   | 完成日期   | 负责人 | Gate 结果                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | ------ | ---------- | ---------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 0 安全网与基线         | 已完成 | 2026-11-21 | 2026-11-21 | Agent  | 全部通过                                                                                                                                                                                                                                                                                                                                    |
| Phase 1 运维层局部重写       | 已完成 | 2026-11-21 | 2026-11-25 | Agent  | 本地离线 artifact + typecheck/test/lint 通过；CI workflow 未运行                                                                                                                                                                                                                                                                            |
| Phase 2 安全边界局部重写     | 已完成 | 2026-11-25 | 2026-11-25 | Agent  | 权限矩阵/注销/上传/限流测试通过；typecheck/test/lint/format/build/coverage/smoke 通过                                                                                                                                                                                                                                                       |
| Phase 3 数据一致性修复       | 已完成 | 2026-11-26 | 2026-11-26 | Agent  | typecheck/test(324)/lint/format/build/coverage/smoke 通过；前端状态对齐与迁移副本验证通过                                                                                                                                                                                                                                                   |
| Phase 4 运行时校验与文档收口 | 已完成 | 2026-11-26 | 2026-11-26 | Agent  | typecheck/test(345)/lint(0 error)/format/build/coverage/validate:templates/prisma validate/smoke:prod/smoke:artifact 通过                                                                                                                                                                                                                   |
| Phase 5 技术债与持续演进     | 进行中 | 2026-11-28 | —          | Agent  | 四个页面拆分、收尾修复、composable 测试、`any` 清理（utils/stores/composables 清零，components 仅剩 TimerRunner 19 处）、HTTP E2E、日志/审计、ADR、计时配置类型统一、公开页+3 个登录后页面视觉回归完成；typecheck/test(568)/lint(0 error)/format/build/coverage/validate:templates/prisma validate/smoke:prod/smoke:artifact/visual(3) 通过 |

**当前阶段：Phase 5 进行中（用户已批准启动，按“单模块 + 独立分支 + 先补特征测试”推进）。四个超大页面、收尾修复、composable 测试、`any` 清理、HTTP E2E、日志/审计、ADR、计时配置类型统一、公开页与登录后视觉回归已完成；后续继续按目录清理页面/服务端历史 `any`，并按需扩展视觉基线。**

### 13.1 Phase 0 基线指标（2026-11-21）

| 指标            | 基线值                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------ |
| 测试文件 / 用例 | 13 个文件 / 244 个用例，全部通过                                                           |
| 代码覆盖率      | Statements 50.06% / Branches 43.82% / Functions 44.44% / Lines 50.69%                      |
| ESLint          | 0 error / 1095 warning（新增测试文件未引入 warning）                                       |
| 构建            | `npm run build` 通过，耗时约 134.5s                                                        |
| 构建产物        | 约 14.1 MB（gzip 3.96 MB）                                                                 |
| 生产冒烟        | `node scripts/smoke-prod.mjs` 通过：`/` 200，`/api/tournaments/public.list` 200            |
| 测试数据库      | 每次运行由 `prisma db push` 生成临时模板，每个测试文件复制独立副本；不读写 `prisma/dev.db` |

> 说明：ESLint warning 基线为 1095，较路线制定时的 1093 多 2 条，属既有代码漂移，本阶段未新增 warning。
> 冒烟脚本首次运行时把只读 API 路径误写为 `/api/tournaments/public/list`，已修正为 Nitro 实际路由 `/api/tournaments/public.list`。

### 13.2 Phase 3 迁移记录（2026-11-26）

迁移脚本：`scripts/migrations/20261126000000-unify-match-status.mjs`

在 `prisma/dev.db` 副本上构造 `completed=2 / finished=1 / pending=1` 后执行：

| 步骤           | 结果                                                       |
| -------------- | ---------------------------------------------------------- |
| `--dry-run`    | 待迁移 `completed` 行数 2，未写库                          |
| `--apply`      | 自动备份数据库，更新 2 行；迁移后 `finished=3 / pending=1` |
| 再次 `--apply` | 待迁移 0 行，提示可安全重复执行                            |
| 迁移后校验     | `completed` 记录为 0                                       |

> 生产执行前仍须人工备份数据库；SQLite 失败时按“恢复备份 + 回滚代码”处理。

### 13.3 Phase 4 校验与文档收口记录（2026-11-26）

- `server/utils/validate.ts` 升级：`validateBody` / `validateQuery` 统一返回 400，错误体包含
  `data.issues: [{ path, message, code }]`；空请求体按 `{}` 处理，删除类接口无需强制带 body。
- 写接口接入：认证/账户、后台用户、团队与成员、赛事/比赛、报名与报名字段、辩题投票、问卷提交、
  独立赛事、计时器项目/配置、定时发布、Bot 与内部 API 的 `POST/PUT/DELETE` 均改用共享 Schema。
- 契约测试：新增 `tests/server/api/validation-contract.test.ts`（10 个用例），覆盖登录、成员、比赛创建/更新、
  赛果、报名、投票、评分及公开 API 字段白名单；`tests/server/utils/validate.test.ts`（7 个用例）锁定错误结构。
- 评分接口兼容历史客户端：`dimensions` 支持数组或 JSON 字符串，字符串项 `{ name, scoreA, scoreB }`
  归一化为 `{ name, score }`，避免 judge 页提交直接 500。
- 文档：README 移除不存在的 `reference/` 链接并补充 API/路由/架构入口；CODE_WIKI 更新 composables（16）、
  stores（auth/debate）、server utils（16）与 docs 目录说明；ROUTES 页面数更新为 48；API 错误格式补充字段级 issues。
- 门禁：tests 345 通过；lint 0 error / 1078 warning（低于基线 1095）；coverage 65.6% statements。

### 13.4 Phase 5 首个模块：`result.vue` 拆分记录（2026-11-28）

- 分支：`phase/5-tech-debt`（Phase 5 未在 §10.1 预定义分支名，按同构命名）。
- 先测试后拆分：
  - 新增 `app/utils/tournamentResult.ts`，提纯筛选、轮次分组、状态统计、轮次命名、状态/胜方样式、积分榜 CSV、评分映射等纯逻辑。
  - 新增 `tests/app/utils/tournamentResult.test.ts`（35 个用例，工具覆盖率 100% statements）。
  - 新增 `tests/app/components/result.test.ts`（13 个用例，SSR 渲染锁定拆分后的模板输出与空态）。
- 组件拆分（`app/components/result/`）：`ResultOverview`、`ResultProgress`、`ResultStandings`、`ResultGroupStandings`、`ResultBestDebaters`、`ResultJudgeRankings`、`ResultMatchList`、`ResultScoreStats`、`ResultSurveyDesigner`。
- 逻辑拆分（`app/composables/`）：`useTournamentResult`（数据加载与派生状态）、`useScoreSurveyDesigner`（评分问卷设计器状态与保存）。
- 结果：`result.vue` 由 1249 行降至 129 行；页面行为、API 调用、导出 CSV 格式与问卷保存载荷保持不变。
- 门禁：tests 393 通过（原 345 + 48）；lint 0 error / 1062 warning（低于 Phase 4 的 1078）；coverage 66.85% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。
- 说明：`vitest.config.ts` 增加 `@vitejs/plugin-vue` 以支持组件测试；组件测试使用 SSR + 渲染桩，不引入 DOM 依赖。

### 13.5 Phase 5 第二个模块：`bot/index.vue` 拆分记录（2026-11-28）

- 分支：`phase/5-bot-page`（基于 `phase/5-tech-debt` 的堆叠分支，便于单独 PR / 回滚）。
- 先测试后拆分：
  - 新增 `app/utils/botPage.ts`，提纯频道分组、连接状态文案/配色/圆点、时长格式化、错误文案优先级、动作/阵营标签与共享类型。
  - 新增 `tests/app/utils/botPage.test.ts`（20 个用例，工具覆盖率 100% statements / branches / functions）。
  - 新增 `tests/app/components/bot.test.ts`（18 个用例，SSR 渲染锁定状态卡、配置表单、测试消息/发帖、赛场/权限日志、详情弹窗与使用说明）。
- 组件拆分（`app/components/bot/`）：`BotHeader`、`BotStatusCard`、`BotConfigForm`、`BotControlPanel`、`BotTestMessage`、`BotTestPost`、`BotArenaPanel`、`BotPermLogsPanel`、`BotArenaDetailModal`、`BotUsageGuide`。
- 逻辑拆分（`app/composables/`）：`useBotPage`（WebSocket 状态同步、频道/权限日志/赛场数据加载、配置与赛场操作）。
- 结果：`bot/index.vue` 由 1352 行降至 202 行；WebSocket 状态同步、HTTP 调用、提示文案、权限日志/赛场操作与测试消息/发帖载荷保持不变。
- 顺带清理（无可见行为变化）：原页面重复注册的两个 `onUnmounted` 合并为一次清理；删除未被模板使用的 `unclaimingUser` 状态。
- 门禁：tests 431 通过（在 `result.vue` 的 393 基础上 +38）；lint 0 error / 1042 warning（低于上一模块的 1062）；coverage 67.89% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。

### 13.6 Phase 5 第三个模块：`topic-votes.vue` 拆分记录（2026-11-28）

- 分支：`phase/5-topic-votes`（基于已合并 result/bot 的 `master`，独立 PR / 回滚）。
- 先测试后拆分：
  - 新增 `app/utils/topicVotesPage.ts`：辩题展示文本、投票者类型解析、截止时间格式化、投票链接、问卷汇总、候选去重、CSV 解析/导入、导入模板与错误文案。
  - 新增 `tests/app/utils/topicVotesPage.test.ts`（33 个用例）。
  - 新增 `tests/app/components/topic-votes.test.ts`（17 个用例，SSR 锁定列表、编辑器、辩题库、统计/删除/表单/导入弹窗）。
- 组件拆分（`app/components/topic-votes/`）：`TopicVoteTabs`、`TopicVoteSummaryCards`、`TopicVoteListTab`、`TopicVoteEditor`、`DebateTopicLibrary`、`TopicVoteStatsModal`、`TopicVoteDeleteModal`、`DebateTopicFormModal`、`DebateTopicDeleteModal`、`DebateTopicImportModal`。
- 逻辑拆分（`app/composables/`）：`useTopicVotesPage`（列表/筛选、创建编辑、辩题库、CSV 导入、统计与删除）。
- 样式：原页面 scoped 的 `.side-badge` / `.fd-input` / 滚动条样式移入 `app/assets/css/topic-votes.css`，由页面引入。
- 结果：`topic-votes.vue` 由 1949 行降至 229 行；列表筛选、编辑回填、保存载荷、辩题库 CRUD/导入、统计与删除行为保持不变。
- 门禁：tests 481 通过（在 `bot` 的 431 基础上 +50）；lint 0 error / 1007 warning（低于上一模块的 1042）；coverage 70.35% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。

### 13.7 Phase 5 第四个模块：`schedule.vue` 拆分记录（2026-11-29）

- 分支：`phase/5-schedule`（基于已合并 result/bot/topic-votes 的 `master`）。
- 先测试后拆分：
  - 新增 `app/utils/schedulePage.ts`：名称提取、轮次分组、视图模式、对阵图数据转换、赛程估算、比赛状态文案、赛程 CSV 导出、抽签 CSV 解析、辩题库解析与错误文案。
  - 新增 `tests/app/utils/schedulePage.test.ts`（33 个用例）。
  - 新增 `tests/app/components/schedule.test.ts`（15 个用例，SSR 锁定队伍/评委编辑、列表/对阵图、创建/编辑/录分/抽签/佳辩设置/自动生成弹窗）。
- 组件拆分（`app/components/schedule/`）：`ScheduleTeamEditor`、`ScheduleJudgeEditor`、`ScheduleListView`、`ScheduleCreateMatchModal`、`ScheduleEditMatchModal`、`ScheduleResultModal`、`ScheduleDrawLotsModal`、`ScheduleResultSettingsModal`、`ScheduleGenerateModal`。
- 逻辑拆分（`app/composables/`）：`useSchedulePage`（队伍/评委、比赛 CRUD、录分/晋级、自动生成、抽签、导出、佳辩设置）。
- 结果：`schedule.vue` 由 2663 行降至 280 行；轮次分组、对阵图/列表切换、创建/编辑/录分、自动生成参数、抽签与 CSV 导出行为保持不变。
- 说明：原页面中未被模板使用的 `loading`、`getFormatDisplay` 已移除；抽签 CSV 文件输入的清空改由弹窗组件内部处理。
- 门禁：tests 531 通过（在 `topic-votes` 的 481 基础上 +50）；lint 0 error / 973 warning（低于上一模块的 1007）；coverage 72.23% statements（`schedulePage.ts` 99.28% statements）；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。

### 13.8 Phase 5 收尾修复与 composable 测试（2026-11-29）

- `schedule.vue` 补充可见操作入口：当前赛制、自动生成赛程、抽签管理、导出赛程、佳辩设置；此前这些功能只有弹窗/函数、没有按钮。
- `handleDeleteMatch` 改为仅在写锁成功时提示“比赛已删除”，失败时保留错误提示，不再假报成功。
- `useBotPage` 的 WebSocket 状态监听移到所有 ref 声明之后，避免已有状态触发 immediate 回调时访问未初始化 ref（TDZ）。
- 新增 `tests/app/composables/pages.test.ts`（10 个用例）：
  - `useTournamentResult`：筛选/分组/状态统计/评分数/设计权限。
  - `useScoreSurveyDesigner`：默认字段、保存载荷、受众/多次提交设置、保存后切回统计。
  - `useBotPage`：WebSocket 状态同步、测试消息校验与发送载荷。
  - `useTopicVotesPage`：筛选参数、候选去重与保存载荷、从辩题库引用。
  - `useSchedulePage`：队伍/赛制展示、自动生成队伍种子、删除失败不再提示成功。
- `getScheduleFormatDisplay` 恢复为页面头部实际使用的工具函数，并补 2 个单测。
- 门禁：tests 543 通过（在 531 基础上 +12）；lint 0 error / 973 warning；coverage 72.34% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。

### 13.9 Phase 5 `any` 清理第一批（2026-11-29）

- 范围：`app/utils`、`app/stores`、`app/composables`（不涉及组件与页面视觉）。
- 结果：
  - `app/utils`：3 → 0（证书数据、发言方解析改用明确接口）。
  - `app/stores`：4 → 0（音频缓存、环节类型、缓存 store 引用）。
  - `app/composables`：35 → 7（Bot WS 消息、报名/团队/赛事/独立赛事/投票接口参数改用具名类型）。
  - `useTimerConfig` 因与多个页面/`TimerPreviewCard` 的 `FullConfig` 结构强耦合，暂保留 7 处 `any`，留待“计时配置类型统一”单独处理。
- 新增 `tests/app/utils/speakerSide.test.ts`（9 个用例），覆盖发言方解析、双边/无计时/PPT/单方发言/质询发言方案与展示文本。
- 门禁：tests 552 通过（在 543 基础上 +9）；lint 0 error / 936 warning（低于上一批 973）；coverage 74.71% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod 通过。

### 13.10 Phase 5 HTTP E2E（2026-11-29）

- 扩展 `scripts/smoke-artifact.mjs`，在临时数据库 + 解包产物上执行真实 HTTP 全链路：
  1. seed 管理员登录；
  2. 创建团队；
  3. 创建赛事（含参赛队伍）；
  4. 生成单败淘汰赛程；
  5. 读取赛程并选择未完赛比赛；
  6. 录入赛果；
  7. 查询积分榜并断言至少 2 支队伍。
- 检查项由 3 项扩展到 9 项；失败时输出具体失败标签。
- 未引入 Playwright/浏览器依赖；视觉回归仍留待后续批次（需新增依赖与基线截图）。
- 文档：`DEPLOYMENT.md` 同步说明 `smoke:artifact` 现包含 HTTP E2E。
- 验证：`ARTIFACT_SKIP_BUILD=1 npm run smoke:artifact` 通过（9/9）。

### 13.11 Phase 5 结构化日志与审计（2026-11-29）

- 新增 `server/utils/logger.ts`：
  - JSON 行日志，统一 `time / level / event`；
  - `LOG_LEVEL` 控制 debug/info/warn/error；
  - 自动脱敏 `token / password / secret / authorization / cookie / apiKey`，限制嵌套深度与字符串长度。
- 新增 `server/middleware/request-log.ts`：
  - 记录 method / pathname / status / durationMs；
  - 不记录 query，避免令牌入日志；
  - `LOG_REQUESTS=0` 或 `NODE_ENV=test` 时关闭。
- 关键写操作接入 `logAudit`：注销、录入赛果、文件上传。
- `.env.example` 补充 `LOG_LEVEL` / `LOG_REQUESTS`；`DEPLOYMENT.md` 增加“日志与可观测性”章节。
- 新增 `tests/server/utils/logger.test.ts`（5 个用例）：脱敏、截断、级别过滤、审计事件。
- 门禁：tests 557 通过（在 552 基础上 +5）；lint 0 error / 936 warning；coverage 74.98% statements；typecheck / format / build / validate:templates / prisma validate / smoke:prod / smoke:artifact 通过。

### 13.12 Phase 5 架构评估 ADR（2026-11-29）

- 新增 `docs/adr/0001-auth-storage-http-only-csrf.md`：
  - 评估当前 Cookie/localStorage 双存储与无 CSRF 的风险；
  - 建议分阶段迁移到 httpOnly Cookie + CSRF，保留 Bearer 兼容；
  - 明确灰度开关、迁移步骤与回滚要求（状态 Proposed，未改代码）。
- 新增 `docs/adr/0002-multi-instance-readiness.md`：
  - 盘点 SQLite、Bot 内存实例、调度器、限流、上传等单实例依赖；
  - 结论：短期继续单实例，多实例需先切数据库、单 leader 调度、共享限流/存储；
  - 给出触发条件与改造顺序（状态 Proposed，未改代码）。
- `docs/ARCHITECTURE.md` 增加 ADR 索引。
- 无代码/数据库/接口变更；门禁沿用 557 用例与上一批构建结果。

### 13.13 Phase 5 计时配置类型统一（2026-11-29）

- 新增 `app/utils/timerConfig.ts`：`SharedTimerConfig`、`TimerStageConfig`、`TimerUiConfig`、`TimerSkinConfig`、`TimerAudioConfig`、`TimerTeamLogoConfig`。
- `useTimerConfig` 的 7 处显式 `any` 清零：
  - `uiConfig` / `audioConfig` / `teamLogoConfig` / `stages` 改为具名类型；
  - API 响应与保存参数改用 `Partial<SharedTimerConfig>` / `TimerConfig` 断言，不再使用 `any`。
- `TimerPreviewCard` 的 `FullConfig` 复用 `SharedTimerConfig`，页面与预览组件共享同一份结构。
- `useStageEditor` 的 `Stage` 增加索引签名，模板套用处保留一次结构化断言。
- 兼容调整：计时配置页传给 `StageForm` 的 `responders` 由 `null` 改为 `undefined`（与可选 prop 语义一致）。
- 结果：`app/utils`、`app/stores`、`app/composables` 的显式 `any` 全部清零。
- 门禁：tests 557 通过；lint 0 error / 935 warning；coverage 74.98% statements；typecheck / format / build / smoke:prod / smoke:artifact 通过。

### 13.14 Phase 5 公开页与登录后视觉回归（2026-11-29）

- 引入 `@playwright/test` 与 Chromium（仅开发依赖/本地浏览器）。
- 新增 `scripts/visual-server.mjs`：每次启动视觉回归前，在 `.data/visual-e2e.db` 重建临时数据库并执行 `migrate deploy` + `db:seed`，固定管理员 `system-admin` / `visual-admin-password`。
- 新增 `playwright.config.ts`：
  - 使用 `scripts/visual-server.mjs` 启动构建产物；
  - 端口 3300，固定 1440×1000、zh-CN、Asia/Shanghai、light 主题；
  - 截图差异阈值 1%，动画关闭。
- 视觉用例：
  - `tests/visual/public-pages.spec.ts`：首页、登录页；
  - `tests/visual/authenticated-pages.spec.ts`：通过 API 登录后截取 `/tournaments` 与 `/timer/projects`。
- 新增 npm scripts：
  - `npm run test:visual`（先构建再跑视觉回归）
  - `npm run test:visual:update`（更新基线）
- `.gitignore` 增加 `test-results` / `playwright-report` / `blob-report`；基线 PNG 纳入版本控制。
- 验证：`npx playwright test` 3/3 通过。
- 说明：当前基线为 Windows/Chromium；跨平台基线需在对应平台单独生成。

### 13.15 Phase 5 视觉扩展与组件 `any` 清理第一批（2026-11-29）

- 视觉回归新增登录后页面：`/tournaments/create`（赛事列表、计时项目之外）。
  - 当前视觉用例 3 个，覆盖 5 张截图：landing、login、tournaments、tournament-create、timer-projects。
- 组件 `any` 清理第一批：
  - `StageForm`、`TimerBanner`、`MultiDeviceAlert`、`TimerConfig`、`ColorPicker`、`CertificateEditor`、`DebateTopicPicker`、`SpeechPermissionPanel` 改用具名类型/`unknown` 断言；
  - `TimerPreviewCard` 删除已不再使用的本地 `StageInfo/UIConfig/...` 接口，统一复用 `SharedTimerConfig`。
- 结果：`app/components` 显式 `any` 86 → 59；总 warning 933 → 901。
- 剩余大头：`FormDesigner`（14）、`QuestionnaireFill`（10）、`QuestionnairePreview`（7）、`TimerDisplay`（4）、`TimerPreview`（5）、`TimerRunner`（19，受保护，仅补丁）。
- 门禁：tests 557 通过；lint 0 error / 901 warning；typecheck / format / visual 3/3 通过。

### 13.16 Phase 5 组件 `any` 清理第二批与问卷工具收口（2026-11-29）

- 问卷组件改用具名类型：
  - `FormDesigner`：`modelValue` / `formSettings` 复用 `SurveyDesignerField`、`FormDesignerSettings`；量表 meta 与选项解析改走共享工具；
  - `QuestionnaireFill`：新增 `QuestionnaireDetail` / `FillQuestion` 类型，提交回调改 `unknown`；
  - `QuestionnairePreview`：复用 `SurveyDesignerField` / `FormDesignerSettings`；
  - `TimerDisplay` / `TimerPreview`：复用 `TimerUiConfigInput` / `TimerSkinConfigInput` / `TimerAudioConfigInput` / `TimerTeamLogoConfigInput` / `TimerStageConfig`。
- 新增共享工具 `app/utils/questionnaire.ts`：`parseQuestionnaireOptions`、`resolveScaleMeta`、`buildScaleValues`，消除三份重复解析逻辑。
- 新增测试 `tests/app/utils/questionnaire.test.ts`：11 个用例覆盖选项解析、量表归一化与浮点步长。
- `app/utils/timerConfig.ts` 补充组件入参用的宽松类型别名，并修正文件头注释编码。
- 结果：`app/components` 显式 `any` 59 → 19（仅剩受保护的 `TimerRunner`）；总 warning 901 → 856；tests 557 → 568。
- 门禁：typecheck / test(568) / lint(0 error) / format / build / smoke:prod / smoke:artifact(9/9) / visual(3) / validate:templates / prisma validate 通过。

---

## 14. Decision Log

| 日期       | 决策                                                                                                                                                                                                        | 原因                                                                                                                         | 影响                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-21 | 采用“补丁 + 局部重写”，不做全量重写                                                                                                                                                                         | 现有架构与技术栈未失效，问题集中在运维/权限/数据口径                                                                         | 所有后续工作按 Phase 0–5 执行                                                                                              |
| 2026-11-21 | 比赛完成状态统一为 `finished`                                                                                                                                                                               | Web 赛果与赛程生成已使用 `finished`，改动面最小                                                                              | Phase 3 修改 Schema、Bot 统计与历史数据                                                                                    |
| 2026-11-21 | 构建输出解析必须统一，禁止 `start.mjs` 写死临时目录                                                                                                                                                         | 当前 CI/本地两条路径不一致                                                                                                   | Phase 1 提取统一解析逻辑                                                                                                   |
| 2026-11-21 | 领域核心模块（赛程/计时/Bot）只补丁，不重写                                                                                                                                                                 | 领域规则复杂、回归风险高                                                                                                     | Phase 5 如需重构必须另行审批                                                                                               |
| 2026-11-21 | Phase 0 修复两处回归测试暴露的最小缺陷：单败首轮被误判为瑞士制而跳过晋级；积分重算只认 `teamA`/`teamB` 导致 Web 赛果按平局计分                                                                              | 两处均有失败测试复现，改动限定在条件收窄与胜方口径兼容；不改变存储契约与赛制算法                                             | 单败首轮恢复自动晋级；Web 赛果积分恢复为胜 3/负 0；Phase 3 仍需统一 Web/Bot 的 winner 字段存储口径与软删除过滤             |
| 2026-11-21 | Phase 0 收尾：补循环赛「不跨轮写队」回归测试；`@vitest/coverage-v8` 对齐 `vitest@4.1.10`                                                                                                                    | 评审发现单败修复放开了循环赛的晋级调用路径，需锁定既有「不写入其他轮次」行为；覆盖率依赖版本漂移可能导致后续采集异常         | 用例增至 244；冒烟脚本假绿加固与晋级显式白名单分别延后至 Phase 1 / Phase 3                                                 |
| 2026-11-21 | Phase 1：初始迁移 `20261121000000_init` 作为既有库基线；生产禁止 `db push`；seed 改由 `ADMIN_USERNAME`/`ADMIN_PASSWORD` 驱动                                                                                | 旧库由 `db push` 创建，直接 `migrate deploy` 会报 P3005；公开默认密码不可用于生产                                            | 既有库先 `migrate resolve --applied` 基线化；空库走 `migrate deploy + db:seed`；迁移/seed 由部署流程显式执行               |
| 2026-11-21 | Phase 1：删除占位 `deploy.yml`；CI 为每个 job 增加 `timeout-minutes` 并统一 npm 安装优化参数                                                                                                                | 占位部署会产生假绿；8 个 job 无超时，网络/冷缓存抖动时可能长时间挂起                                                         | 部署改由 DEPLOYMENT 的 PM2/Node 流程承担；CI 超时按实测耗时 3–8 倍设置                                                     |
| 2026-11-21 | 用户决定不采用 Docker：删除 Dockerfile、.dockerignore、docker-compose.yml 及全部 Docker 文档/Gate                                                                                                           | 实际部署环境不使用 Docker，保留会持续产生维护成本                                                                            | Phase 1 范围收敛为本地 + CI；后续部署按 DEPLOYMENT 的 Node/PM2 流程执行                                                    |
| 2026-11-21 | 构建与运行时输出目录统一为：`NITRO_OUTPUT_DIR` → `BUILD_IN_PLACE` → Windows 临时目录 → `.output`                                                                                                            | 评审发现两端顺序相反：Windows 本地构建写临时目录后，残留 `.output` 会被优先启动，导致运行旧代码                              | 运行时探测与 `resolveBuildOutputDir` 顺序一致；新增「临时目录优先于残留 .output」回归用例；冒烟修复脚本复用同一套环境变量  |
| 2026-11-25 | Phase 1 的 artifact 验证改为本地离线 `npm run smoke:artifact`，不再要求 CI 下载 artifact                                                                                                                    | 用户明确不采用 CI；Gate 的真实目的是验证产物完整、可搬运、可独立启动，本地可等价验证                                         | 新增 `scripts/smoke-artifact.mjs` 与 npm script；Gate 文案更新；CI workflow 保留但不再作为 Phase 1 Gate 证据               |
| 2026-11-25 | Phase 2：注销时递增 `tokenVersion` 并将会话置为 `isActive=false`；前端 `useAuth.logout()` 调用 `POST /api/auth/logout`；登录前清理陈旧会话                                                                  | 仅清本地 Cookie 时旧 JWT 仍可调用接口；残留活跃会话会导致注销后再次登录误报 `needConfirm`                                    | 注销后旧令牌立即 401；注销→再登录不再二次确认；`requireRole` 改为异步并带 `tokenVersion` 校验                              |
| 2026-11-25 | Phase 2：团队/成员/团队赛事/比赛详情/赛事评分接口补登录与范围校验；成员邮箱仅本人或 system_admin 可见；新增 `server/utils/team-auth.ts`                                                                     | 原接口匿名可读，泄露团队成员邮箱与对局关联用户；`scores` 只校验角色未校验赛事归属                                            | 匿名 401、跨团队 403、本团队只读允许；`scores?matchId=` 必须属于当前赛事；响应字段保持兼容（邮箱置 null）                  |
| 2026-11-25 | Phase 2：上传禁止 SVG，按文件魔数识别真实类型，服务端生成 UUID 文件名，支持 `UPLOAD_DIR`，`/uploads/**` 增加 nosniff/CSP                                                                                    | 原实现信任客户端 MIME 与文件名，SVG/HTML 可上传；用户扩展名可被保留                                                          | SVG/HTML/伪装图片返回 400；PNG/MP3 正常；文件名不可控；生产需把 `/uploads` 映射到 `UPLOAD_DIR`                             |
| 2026-11-25 | Phase 2：登录失败按 IP+用户名限流（10 次/10 分钟），公开报名 10 次/10 分钟，投票 30 次/分钟；`TRUST_PROXY` 默认关闭；内部 API 优先 Header                                                                   | 登录/报名/投票无限制，易被暴力破解或脚本刷单；无条件信任 `X-Forwarded-For` 可绕过限流                                        | 超限返回 429 + `Retry-After`；直连部署忽略伪造 XFF；内部 API 支持 `X-Internal-Key` / `Bearer`，query/body 仅过渡兼容       |
| 2026-11-25 | Phase 2：`lastSeenAt` 维持“登录/确认登录/强制下线时更新”，不做每请求写库                                                                                                                                    | 每请求更新会造成写放大；单设备策略下会话活跃度对该字段依赖低                                                                 | 后续如需在线状态精度，Phase 5 结合共享存储与节流再评估                                                                     |
| 2026-11-25 | Phase 2 审查修复：限流失败路径纳入统一桶上限；429 统一返回 `Retry-After`；上传按 `Content-Length` 预拒绝并区分 multipart 解析错误；团队子资源补 404；新增中间件 Cookie 回归测试                             | 审查发现失败计数可无界增长、文档与 429 响应不一致、大请求体在校验前被完整缓冲、system_admin 查不存在团队返回空列表           | 限流内存有上限（1 万桶，超限淘汰最旧）；上传超限返回 413；不存在的团队返回 404；Cookie 鉴权路径有自动化测试                |
| 2026-11-25 | Phase 2：团队 `botConfig` 继续仅返回 `botAppId` / `botChannelId`，不向任何角色返回 `botAppSecret`；可见范围维持全体团队成员                                                                                 | 团队设置页与 Bot 状态展示需要非敏感配置；secret 从未进入响应白名单                                                           | 如需进一步收紧为 admin/system_admin，需产品确认后单独变更                                                                  |
| 2026-11-26 | Phase 3：`MatchStatus` 统一为 `pending / in_progress / finished`；Bot 评分写入、重复结算守卫、通知与统计全部改用 `finished`；`standings` 的进行中统计改为 `in_progress`（响应键仍为 `ongoing`）             | Web 赛果、赛程晋级、积分榜均以 `finished` 为准，仅 Bot 评分仍写 `completed`；历史 `ongoing` 从未落库，前端旧键保留以维持契约 | 迁移后 `completed` 清零；前端状态展示（`TimerRunner`、`score-analysis`）同步只认 `finished`                                |
| 2026-11-26 | Phase 3：`findTargetMatch`、瑞士制整轮配对、小组晋级、佩寄制晋级、比赛详情、`standings`/Bot 评分统计统一补 `deletedAt: null`                                                                                | 软删除比赛此前可被晋级填充、计入小组积分或泄露详情/评分统计                                                                  | 软删除比赛不再参与赛程、积分与统计；恢复后重新进入统计                                                                     |
| 2026-11-26 | Phase 3：新增一次性迁移脚本 `scripts/migrations/20261126000000-unify-match-status.mjs`，默认 dry-run、`--apply` 前自动备份、可重复执行                                                                      | SQLite 不支持回滚迁移，必须可预演、可重复并保留备份                                                                          | 数据库副本验证：`completed=2` → `finished=3`，二次执行为 0 行；生产执行前仍需人工备份                                      |
| 2026-11-26 | Phase 3 范围扩展（用户明确批准）：前端比赛状态 `ongoing` 统一改为 `in_progress`，涉及 `result.vue`、`match-chart.vue`、`judge.vue`；`standings` 响应键 `ongoing` 保留                                       | 后端统计已改为 `in_progress`，但前端筛选仍按 `ongoing`，会出现“顶部 1 场、筛选 0 场”的不一致；本次批准一并修正               | 前端筛选/颜色/文案与数据库状态一致；BracketView 内部仍将 `in_progress` 映射为 `running`；API 响应字段保持兼容              |
| 2026-11-26 | Phase 4：`validateBody` / `validateQuery` 统一 400 + `data.issues` 字段级错误；空 body 按 `{}` 解析                                                                                                         | 原实现只拼 message 字符串，前端无法定位字段；删除接口通常不带 body，需允许缺省                                               | 所有写接口使用同一错误契约；测试 bridge 同步注入 `validateBody` / `validateQuery`                                          |
| 2026-11-26 | Phase 4：全部 `POST/PUT/DELETE` 写接口接入共享 Schema；赛事状态/赛制输入兼容历史值（`running`、`knockout:single` 等）                                                                                       | 数据库与旧前端仍存在历史字符串；直接收紧会破坏现有页面保存                                                                   | 非法 payload 统一 400；历史合法值继续可用；新增契约测试覆盖核心写接口                                                      |
| 2026-11-26 | Phase 4：评分接口兼容 `dimensions` 历史 JSON 字符串与 `{ name, scoreA, scoreB }` 结构，归一化为 `{ name, score }`                                                                                           | `judge.vue` 实际发送字符串且维度字段为 scoreA/scoreB，与共享 Schema 不一致，原链路会 500                                     | Schema 保持 `{name, score}[]` 输出；旧客户端 payload 可正常提交且总分校验成立；新增归一化测试                              |
| 2026-11-26 | Phase 4：文档收口（README/CODE_WIKI/ROUTES/API）；删除不存在的 `reference/` 链接，更新数量与错误格式                                                                                                        | 路线要求文档命令、账号、路径、数量与代码一致                                                                                 | 文档与实际目录/数量一致；API 文档补充 400 字段级错误示例                                                                   |
| 2026-11-28 | Phase 5 启动：用户明确批准，首个模块选定 `result.vue`；新建 `phase/5-tech-debt` 分支                                                                                                                        | Phase 5 要求逐模块审批；`result.vue` 在四个超大页面中耦合最低，适合作拆分试点                                                | 仅拆分 `result.vue` 一个模块；其他页面（schedule/topic-votes/bot）仍需单独确认                                             |
| 2026-11-28 | Phase 5：`result.vue` 1249 → 129 行；纯逻辑入 `app/utils/tournamentResult.ts`，数据/设计器入 composable，模板拆为 9 个展示组件                                                                              | 先补 48 个特征测试再拆分，确保拆分前后行为一致；同时消除页面内约 10 处 `any`                                                 | 页面行为/API/CSV 格式不变；组件可独立测试；coverage 65.6% → 66.85%；lint warning 1078 → 1062                               |
| 2026-11-28 | Phase 5 第二模块：用户选定 `bot/index.vue`；新建 `phase/5-bot-page` 分支（堆叠在 result 分支上）                                                                                                            | 该页面不在“默认只允许补丁”清单内，且与 Bot 网关核心解耦；作为第二个拆分试点风险可控                                          | 仅拆分 `bot/index.vue`；WebSocket/HTTP/提示文案保持原行为；后续 schedule/topic-votes 仍需单独确认                          |
| 2026-11-28 | Phase 5：`bot/index.vue` 1352 → 202 行；频道分组/状态/错误文案入 `app/utils/botPage.ts`，状态与操作入 `useBotPage`，模板拆为 10 个组件                                                                      | 先补 38 个特征测试再拆分；同时消除页面内 20+ 处 `any`，并把重复的频道分组逻辑收敛为一处                                      | 页面行为/API 载荷不变；组件可独立测试；coverage 66.85% → 67.89%；lint warning 1062 → 1042；重复 onUnmounted 合并为一次清理 |
| 2026-11-28 | Phase 5 第三模块：用户选定 `topic-votes.vue`；新建 `phase/5-topic-votes` 分支（基于已合并 result/bot 的 master）                                                                                            | 该页面在默认补丁清单内，用户明确批准拆分；此前 result/bot 已合并，分支可直接从 master 切出                                   | 仅拆分 `topic-votes.vue`；后续仅剩 schedule.vue                                                                            |
| 2026-11-28 | Phase 5：`topic-votes.vue` 1949 → 229 行；纯逻辑入 `app/utils/topicVotesPage.ts`，状态/操作入 `useTopicVotesPage`，模板拆为 10 个组件                                                                       | 先补 50 个特征测试再拆分；同时消除页面内 30+ 处 `any`，并把 CSV/去重/汇总逻辑收敛为可测函数                                  | 页面行为/API 载荷不变；组件可独立测试；coverage 67.89% → 70.35%；lint warning 1042 → 1007                                  |
| 2026-11-29 | Phase 5 第四模块：用户批准继续下一模块，完成 `schedule.vue`；新建 `phase/5-schedule` 分支                                                                                                                   | 这是最后一个超大页面；按既定“先测试后拆分”流程执行，不修改赛制算法/Bot/计时核心                                              | 四个超大页面全部拆分完成；未改赛程生成算法与 API 契约                                                                      |
| 2026-11-29 | Phase 5：`schedule.vue` 2663 → 280 行；纯逻辑入 `app/utils/schedulePage.ts`，状态/操作入 `useSchedulePage`，模板拆为 9 个组件                                                                               | 先补 50 个特征测试再拆分；同时移除未使用的 `loading`/`getFormatDisplay`，标签/分组/CSV 逻辑可独立测试                        | 页面行为/API 载荷不变；coverage 70.35% → 72.23%；lint warning 1007 → 973；`schedulePage.ts` 99.28% statements              |
| 2026-11-29 | Phase 5 收尾：恢复赛程页“自动生成/抽签/导出/佳辩设置”可见入口；删除比赛失败不再提示成功；修复 `useBotPage` immediate 监听 TDZ                                                                               | 拆分后发现原页面缺少操作按钮；删除失败假报成功会误导用户；Bot 监听早于 ref 声明存在运行时异常风险                            | 赛程操作可达；错误提示与真实结果一致；Bot 已有状态时不再抛初始化异常                                                       |
| 2026-11-29 | Phase 5：新增 `tests/app/composables/pages.test.ts`（10 个用例），覆盖 result/bot/topic-votes/schedule 的 composable 关键行为                                                                               | 拆分后的 composable 缺少直接测试；此前只能靠组件/纯逻辑测试间接覆盖                                                          | tests 531 → 543；coverage 72.23% → 72.34%；composable 的筛选/保存/生成/删除行为有回归保障                                  |
| 2026-11-29 | Phase 5：`app/utils` / `app/stores` 的显式 `any` 清零；`app/composables` 35 → 7；接口参数改用具名 Schema 类型或 `Parameters<typeof api...>`                                                                 | 按目录逐步收紧类型，优先清理低风险工具层与接口包装层；避免一次性大范围改型                                                   | lint warning 973 → 936；coverage 72.34% → 74.71%；新增 9 个发言方案测试；`useTimerConfig` 7 处 `any` 留待配置类型统一      |
| 2026-11-29 | Phase 5：扩展 `smoke-artifact` 为 HTTP E2E（登录→建团队→建赛事→生成→录分→积分榜），未引入 Playwright                                                                                                        | 无浏览器依赖即可覆盖关键业务链路，适合当前本地/无 CI 的验证方式；视觉回归需单独评估依赖与基线                                | 检查项 3 → 9；`ARTIFACT_SKIP_BUILD=1 npm run smoke:artifact` 9/9 通过；视觉回归延后                                        |
| 2026-11-29 | Phase 5：新增 `server/utils/logger.ts` 与请求日志中间件；注销/录分/上传接入审计事件；新增 `LOG_LEVEL` / `LOG_REQUESTS`                                                                                      | 现有日志为非结构化 console，难以采集且可能泄露 token；请求日志与审计需要统一格式                                             | 日志 JSON 行 + 自动脱敏；测试环境默认关闭请求日志；新增 5 个日志测试；coverage 74.71% → 74.98%                             |
| 2026-11-29 | Phase 5：新增认证存储与多实例就绪 ADR（Proposed，仅评估）                                                                                                                                                   | 这两项属于结构性变更，需先明确风险、迁移顺序与触发条件；当前不满足直接实施条件                                               | 不改代码/数据库；`ARCHITECTURE.md` 增加 ADR 索引；后续按 ADR 单独批准执行                                                  |
| 2026-11-29 | Phase 5：新增 `app/utils/timerConfig.ts`，`useTimerConfig` 的 7 处 `any` 清零；`TimerPreviewCard.FullConfig` 复用共享类型                                                                                   | 计时配置类型此前靠 `Record<string, any>` 推断，页面与预览组件结构靠隐式兼容；统一后可获得真实字段类型与重构保护              | `app/utils`/`app/stores`/`app/composables` 显式 `any` 全部清零；lint 936 → 935；`responders` 由 null 改 undefined          |
| 2026-11-29 | Phase 5：引入 Playwright，新增首页/登录页/登录后列表页视觉回归基线与 `test:visual` / `test:visual:update` 脚本                                                                                              | 公开页无登录/数据依赖，登录后页使用临时库 + 固定管理员，避免依赖本机 dev.db；列表页空数据稳定                                | 基线 PNG 纳入版本控制；`npx playwright test` 3/3 通过；跨平台基线需分别生成                                                |
| 2026-11-29 | Phase 5：视觉新增 `/tournaments/create`；组件 `any` 第一批清理（StageForm/TimerBanner/MultiDeviceAlert/TimerConfig/ColorPicker/CertificateEditor/DebateTopicPicker/SpeechPermissionPanel/TimerPreviewCard） | 选择无登录、空数据、无动态日期的页面扩展基线；先清小文件与已拆分模块，避免一次性改 FormDesigner/TimerRunner 大组件           | `app/components` 86 → 59；lint 933 → 901；视觉覆盖 5 张截图；FormDesigner/Questionnaire/TimerDisplay/TimerRunner 仍待处理  |
| 2026-11-29 | Phase 5：组件 `any` 第二批清理（FormDesigner/QuestionnaireFill/QuestionnairePreview/TimerDisplay/TimerPreview），新增 `app/utils/questionnaire.ts` 与 11 个单测                                             | 三份问卷选项/量表解析逻辑重复且靠 `any` 推断；抽共享工具可同时收口类型与行为；TimerRunner 属受保护模块，本轮不动             | `app/components` 59 → 19（仅 TimerRunner）；lint 901 → 856；tests 557 → 568；build/smoke/visual 全部通过                   |

---

## 15. 变更控制

- 新增/删除阶段、调整阶段顺序、扩大某阶段范围：**必须获得用户明确批准**，并更新本文件版本号与 Decision Log。
- 紧急 Hotfix：允许跳过阶段顺序，但必须：
  1. 在 Decision Log 记录原因；
  2. 补回归测试；
  3. 在下一个阶段开始前完成回填。
- 如发现路线本身存在明显错误，Agent 应停止执行并说明原因，不得自行改道。
