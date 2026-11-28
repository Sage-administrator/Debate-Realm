// Phase 0：把 Nitro / Nuxt 的「服务端自动导入」桥接到 vitest（node 环境）。
//
// server/api/** 的 handler 使用 defineEventHandler / createError / readBody 等
// 裸标识符（由 Nitro unimport 注入）。vitest 不做该转换，直接 import handler
// 会在运行时抛 ReferenceError。这里挂载 h3 的真实实现，行为与生产一致，
// 不改变任何生产代码。
import {
  createError,
  defineEventHandler,
  getCookie,
  getHeader,
  getQuery,
  getRouterParam,
  readBody,
  readFormData,
  readMultipartFormData,
  setCookie,
  setResponseHeader,
  setResponseStatus,
} from 'h3'
import { validateBody, validateQuery } from '../../server/utils/validate'

const g = globalThis as unknown as Record<string, unknown>

g.defineEventHandler = defineEventHandler
g.createError = createError
g.readBody = readBody
g.readFormData = readFormData
g.readMultipartFormData = readMultipartFormData
g.getRouterParam = getRouterParam
g.getQuery = getQuery
g.getHeader = getHeader
g.getCookie = getCookie
g.setCookie = setCookie
g.setResponseHeader = setResponseHeader
g.setResponseStatus = setResponseStatus
g.validateBody = validateBody
g.validateQuery = validateQuery
