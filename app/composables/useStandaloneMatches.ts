/**
 * useStandaloneMatches — 独立赛事
 */
import type { CreateMatchRequest } from '#shared/schemas/match'

export function useStandaloneMatches() {
  const api = useApi()

  return {
    list: () => api.standalone.list(),
    get: (id: string) => api.standalone.get(id),
    create: (data: Record<string, unknown>) => api.standalone.create(data),
    update: (id: string, data: Record<string, unknown>) => api.standalone.update(id, data),
    delete: (id: string) => api.standalone.delete(id),
    createMatch: (id: string, data: CreateMatchRequest) => api.standalone.createMatch(id, data),
  }
}
