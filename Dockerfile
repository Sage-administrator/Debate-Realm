# ─── Stage 1: 构建 ───────────────────────────────────────────
# 构建产物写入项目内 .build/output（BUILD_IN_PLACE=true），
# 由 scripts/lib/resolve-output-dir.js 统一解析，避免依赖 /tmp。
FROM node:22-alpine AS build

WORKDIR /app

# 缓存依赖层：先复制 package.json 和 lockfile
COPY package.json package-lock.json ./
# --ignore-scripts: 此时源码尚未复制，postinstall 里的 prisma generate 无法运行；
# Prisma Client 在源码就绪后显式生成。
RUN npm ci --ignore-scripts

# 复制全部源码（.dockerignore 已排除 node_modules/.env/*.db）
COPY . .

ENV BUILD_IN_PLACE=true
ENV NODE_ENV=production
RUN npx prisma generate
RUN npm run build
RUN node scripts/fix-nitro-output.mjs

# ─── Stage 2: 运维工具（迁移 / seed） ────────────────────────
# 复用构建阶段的完整依赖（含 prisma CLI 与 tsx），供 `docker compose run --rm ops ...` 使用。
FROM build AS ops

# 以非 root 用户执行迁移/seed，保证命名 volume 中的数据库文件运行时仍可被 node 用户写入
RUN mkdir -p /app/prisma/data && chown -R node:node /app/prisma/data
USER node

# 默认执行迁移；seed 请显式覆盖命令：
#   docker compose run --rm ops npx prisma db seed
CMD ["npx", "prisma", "migrate", "deploy"]

# ─── Stage 3: 运行时 ─────────────────────────────────────────
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV NITRO_PORT=3000
ENV DATABASE_URL=file:/app/prisma/data/dev.db

# Nitro 产物已包含运行所需 node_modules，无需复制根目录依赖。
COPY --from=build /app/.build/output ./.output
COPY --from=build /app/start.mjs ./start.mjs
COPY --from=build /app/scripts/lib ./scripts/lib
# 迁移文件与 Schema 随镜像分发；迁移由 ops 阶段显式执行，不在启动时隐式改表。
COPY --from=build /app/prisma ./prisma

# SQLite 数据目录：命名 volume 首次挂载时会继承该目录的属主
RUN mkdir -p /app/prisma/data && chown -R node:node /app/prisma/data

EXPOSE 3000

VOLUME ["/app/prisma/data"]

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1

CMD ["node", "start.mjs"]
