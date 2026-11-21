# AGENTS.md — DebateTimer V3 Agent 执行约束

> 本文件对在本仓库工作的所有 AI Agent 具有约束力。  
> 开始任何代码修改前，必须按顺序阅读：
>
> 1. 本文件 `AGENTS.md`
> 2. `docs/REFACTOR_ROADMAP.md`（阶段路线与 Gate）
> 3. `docs/AGENT_PROMPT.md`（通用工程 SOP）
> 4. 与本次任务相关的源码、测试与文档

---

## 1. 最高优先级路线

本项目采用：

> **补丁优先 + 局部重写，禁止全量重写。**

全量重写、框架替换、数据模型重设计、UI 大改，均不属于当前路线；除非用户明确要求并批准更新 `docs/REFACTOR_ROADMAP.md`。

### 1.1 文档优先级

发生冲突时，按以下顺序执行：

1. 用户在当前会话中的明确指令；
2. 本文件 `AGENTS.md`；
3. `docs/REFACTOR_ROADMAP.md`；
4. `docs/AGENT_PROMPT.md`；
5. 其他项目文档与历史约定。

如果用户指令与本文件或路线冲突：

- **不得静默执行**；
- 必须先指出冲突点；
- 说明会影响哪个阶段/Gate；
- 请求用户确认是否临时越权；
- 如获批准，更新 `docs/REFACTOR_ROADMAP.md` 的 Decision Log。

### 1.2 当前阶段

当前阶段以 `docs/REFACTOR_ROADMAP.md` 第 13 节“执行进度”为准。  
Agent 必须在回复开头声明本次工作属于哪个阶段。无法判断时，默认只能执行 Phase 0 或用户明确指定的任务。

---

## 2. 阶段约束

| 阶段                         | 允许的工作                                          | 禁止的工作                      |
| ---------------------------- | --------------------------------------------------- | ------------------------------- |
| Phase 0 安全网与基线         | 测试、覆盖率、冒烟脚本、测试夹具                    | 业务重构、部署重写、Schema 变更 |
| Phase 1 运维层局部重写       | Docker、CI、`start.mjs`、seed、migrations、部署文档 | 修改业务 API/页面/领域逻辑      |
| Phase 2 安全边界局部重写     | 认证、会话、权限守卫、上传、限流                    | 重写赛程/计时/Bot 核心          |
| Phase 3 数据一致性修复       | 状态统一、软删除过滤、数据迁移                      | 重设计数据模型、重写赛制算法    |
| Phase 4 运行时校验与文档收口 | Zod 校验、API/路由/部署文档                         | UI 改版、业务功能扩张           |
| Phase 5 技术债与持续演进     | 经批准的单模块重构、测试、可观测性                  | 未经批准的领域模块重写          |

**硬性规则：**

- 上一阶段 Exit Gate 未通过，不得开始下一阶段；
- 一次只做一个阶段；
- 每个阶段独立分支、独立 PR；
- 禁止把多个阶段混进一个 PR；
- 紧急 Hotfix 可以例外，但必须补测试、补文档，并写入 Decision Log。

---

## 3. 允许局部重写的范围

只有以下“边界清晰”的模块允许局部重写：

- `Dockerfile`、`.dockerignore`、`docker-compose.yml`
- `start.mjs`、`scripts/fix-nitro-output.mjs`
- `.github/workflows/*.yml`
- `prisma.config.ts`、`server/db/seed.ts`
- 认证/会话：`server/utils/auth.ts`、`server/middleware/auth.ts`、`server/api/auth/**`
- 权限辅助：`server/utils/tournament-auth.ts`
- 上传：`server/api/upload.post.ts`
- 校验层：`server/utils/validate.ts`

以下模块**默认只允许补丁**，不得重写：

- `server/utils/bracket-generator.ts`
- `server/lib/bot-ws.ts`
- `server/lib/bot-*.ts`
- `server/lib/scheduler.ts`
- `app/stores/debate.ts`
- `app/components/TimerRunner.vue`
- `app/pages/tournaments/[id]/schedule.vue`
- `app/pages/tournaments/[id]/topic-votes.vue`
- `app/pages/tournaments/[id]/result.vue`

如确需重写上述模块：

1. 先补充分的特征测试/回归测试；
2. 在 `docs/REFACTOR_ROADMAP.md` 的 Decision Log 记录；
3. 获得用户明确批准；
4. 单独 PR、单独回滚。

---

## 4. 每次任务开始前

Agent 必须完成以下检查：

- [ ] 确认本次任务属于哪个 Phase；
- [ ] 阅读该 Phase 在 `docs/REFACTOR_ROADMAP.md` 中的范围与 Exit Gate；
- [ ] 搜索是否已有可复用的 composable、工具函数、组件、Schema；
- [ ] 找出所有受影响文件与调用方；
- [ ] 确认是否需要新增/修改测试；
- [ ] 确认是否涉及数据库、环境变量、API 契约或文档；
- [ ] 确认当前工作区状态（`git status`），不要覆盖用户未提交的改动。

如果不确定需求，先问用户，不自行假设。

---

## 5. 质量门禁

每个阶段结束、每个 PR 合并前，至少执行：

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

### 5.1 门禁标准

- `lint` 必须 **0 error**；
- warning 数不得超过路线文件中记录的基线；
- 不新增 `any`；
- 不新增 `eslint-disable`、`@ts-ignore`、`@ts-expect-error`；
- 不降低现有测试覆盖；
- 不删除或跳过既有测试来“通过”；
- 生产构建必须可启动（Phase 1 后）；
- 文档与代码必须同步。

### 5.2 测试要求

以下改动必须补测试：

- 认证、权限、会话；
- 赛果录入、积分榜、晋级；
- 软删除、恢复、赛程生成；
- 计时器状态流转；
- 数据迁移；
- 任何 bug fix（先写失败测试，再修复）。

测试使用独立临时 SQLite，不得依赖或污染 `prisma/dev.db`。

---

## 6. 数据库与迁移规则

- 禁止在生产执行 `prisma db push --accept-data-loss`；
- 所有 Schema 变更必须有 migration；
- 迁移前必须备份数据库；
- 迁移脚本必须可重复执行，或明确标注一次性；
- 不允许在应用启动时隐式 `ALTER TABLE`；
- 不允许把 `prisma/dev.db`、`*.db`、备份文件提交到 Git；
- 不允许编辑 `server/lib/generated/**`（由 `prisma generate` 生成）。

Phase 1 之前，不允许新增/修改数据库字段；Phase 3 的数据迁移必须单独提交并附回滚说明。

---

## 7. 安全规则

- 新接口默认需要鉴权；公开接口必须显式声明并说明理由；
- 不信任客户端提供的 MIME、文件名、`X-Forwarded-For`；
- 不在日志中输出 token、密码、API Key、Bot Secret；
- 不在 query 中新增长期密钥；内部 API 逐步迁移到 Header；
- 敏感字段响应必须白名单化；
- 上传文件必须校验魔数、限制类型与大小、服务端生成文件名；
- 不允许为了“先跑通”而临时关闭鉴权或放宽权限。

---

## 8. 禁止事项

Agent 不得：

- ❌ 全量重写应用、替换框架、重设计数据模型；
- ❌ 在未获批准时重写赛程/计时/Bot 核心模块；
- ❌ 跳过阶段顺序或合并多个阶段；
- ❌ 直接向 `master` 提交或 force push；
- ❌ 修改与当前阶段无关的代码；
- ❌ 新增 `any` 或降低 TypeScript 严格度；
- ❌ 删除测试、跳过测试、把失败测试标记为 skip 来过关；
- ❌ 提交 `.env`、`*.db`、`server/lib/generated`、密钥、证书；
- ❌ 删除 `.codebuddy`、`.workbuddy` 或项目配置文件；
- ❌ 留下一次性脚本、临时文件、未使用代码；
- ❌ 在未验证的情况下声称“已修复”“已上线”“CI 通过”。

---

## 9. 文档与提交

### 9.1 文档同步

- 改 API → 更新 `API.md`
- 改路由 → 更新 `ROUTES.md`
- 改架构/部署 → 更新 `docs/ARCHITECTURE.md` / `DEPLOYMENT.md`
- 改环境变量 → 更新 `.env.example`
- 改阶段计划 → 更新 `docs/REFACTOR_ROADMAP.md` 与 Decision Log
- 改认证/权限/数据口径 → 更新相关诊断或架构文档

### 9.2 提交规范

遵循 `docs/AGENT_PROMPT.md`：

```text
类型(范围): 简短描述
```

示例：

```text
fix(auth): 补充注销接口并失效服务端会话
refactor(deploy): 统一构建输出目录解析
fix(bracket): 赛程生成过滤软删除比赛
test(auth): 增加权限矩阵集成测试
```

一个 commit 只做一件事；每个 commit 必须可独立回滚。

### 9.3 分支

```text
phase/0-safety-net
phase/1-ops
phase/2-security
phase/3-data
phase/4-validation-docs
```

---

## 10. 冲突、偏离与紧急情况

### 10.1 用户要求超出当前阶段

Agent 必须：

1. 指出该要求属于哪个阶段；
2. 说明为什么当前阶段不应做；
3. 给出两个选项：
   - 先完成当前阶段 Gate，再做该要求；
   - 用户明确批准越权，并记录 Decision Log。
4. 未获批准前，不执行越权修改。

### 10.2 紧急 Hotfix

允许跳过阶段顺序，但必须：

- 只做最小修复；
- 补回归测试；
- 更新 Decision Log；
- 在下一阶段开始前完成补课。

### 10.3 发现路线错误

如果路线本身存在明显问题：

- 停止执行；
- 说明证据与影响；
- 提出替代方案；
- 等用户确认后再改路线。

---

## 11. 完成后的输出格式

Agent 完成任务后，回复必须包含：

```text
阶段：Phase X
目标：一句话说明
变更：
- 文件与关键改动
测试：
- 新增/修改的测试
- 执行命令与结果
Gate：
- typecheck / test / lint / format / build / smoke 结果
风险与回滚：
- 已知风险
- 回滚方式
文档：
- 更新了哪些文档
下一步：
- 下一个 Gate 或待确认事项
```

如果任何 Gate 未通过，必须明确写出“未通过”，不得用“基本完成”“应该没问题”等模糊表述。

---

## 12. 快速参考

| 事项     | 规则                        |
| -------- | --------------------------- |
| 当前路线 | 补丁 + 局部重写             |
| 全量重写 | 禁止                        |
| 阶段顺序 | Phase 0 → 1 → 2 → 3 → 4 → 5 |
| 领域核心 | 只补丁，不重写              |
| 数据库   | 先迁移、先备份              |
| 新接口   | 默认鉴权                    |
| 新代码   | 不引入 `any`                |
| 测试     | 核心路径必须覆盖            |
| 文档     | 与代码同步                  |
| 冲突     | 先停下，问用户              |

---

**最后更新：2026-11-21**  
**路线详情：`docs/REFACTOR_ROADMAP.md`**  
**通用 SOP：`docs/AGENT_PROMPT.md`**
