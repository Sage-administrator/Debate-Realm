/**
 * Admin schemas (Batch A9)
 */
import { z } from 'zod'

/** 可创建的角色（与 admin/users.post.ts 的校验保持一致） */
export const AdminCreatableRole = z.enum(['system_admin', 'admin', 'subaccount', 'individual'])
export type AdminCreatableRole = z.infer<typeof AdminCreatableRole>

/** 可创建的模式（system 会在落库时映射为 team） */
export const AdminCreatableMode = z.enum(['qq_bot', 'team', 'individual', 'system'])
export type AdminCreatableMode = z.infer<typeof AdminCreatableMode>

/** Admin create user */
export const AdminCreateUserRequest = z.object({
  username: z.string().min(2),
  password: z.string().min(6),
  role: AdminCreatableRole,
  mode: AdminCreatableMode,
  teamId: z.string().optional(),
})
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequest>

/** Admin reset user password */
export const AdminResetPasswordRequest = z.object({
  newPassword: z.string().min(6),
})
export type AdminResetPasswordRequest = z.infer<typeof AdminResetPasswordRequest>
