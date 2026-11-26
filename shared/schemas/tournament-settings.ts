/**
 * Tournament settings schemas (Batch A2)
 */
import { z } from 'zod'
import { BestDebaterMode } from './common'

/** Update result settings */
export const ResultSettingsRequest = z.object({
  bestDebaterMode: BestDebaterMode,
})
export type ResultSettingsRequest = z.infer<typeof ResultSettingsRequest>

/** Update default registration fields */
export const DefaultFieldsRequest = z.object({
  fields: z.array(
    z.object({
      // 端点会跳过不在 DEFAULT_FIELDS 白名单中的 key，这里不强制枚举，避免旧客户端整单 400
      fieldKey: z.string(),
      appliesTo: z.string().optional(),
      required: z.boolean().optional(),
    }),
  ),
})
export type DefaultFieldsRequest = z.infer<typeof DefaultFieldsRequest>
