<script setup lang="ts">
import {
  TOURNAMENT_FORMATS,
  estimateScheduleMatches,
  type ScheduleFormatOption,
} from '../../utils/schedulePage'

const emit = defineEmits<{
  generate: []
  switchManual: []
  cancel: []
}>()

defineProps<{ teamList: string[] }>()

const open = defineModel<boolean>('open', { required: true })
const format = defineModel<ScheduleFormatOption['value']>('format', { required: true })
const seedMethod = defineModel<'random' | 'rating' | 'name'>('seedMethod', { required: true })
const roundRobinMode = defineModel<'single' | 'double'>('roundRobinMode', { required: true })
const enableRevivalFinal = defineModel<boolean>('enableRevivalFinal', { required: true })
const rounds = defineModel<number>('rounds', { required: true })
const pairingAlgo = defineModel<'standard' | 'simplified'>('pairingAlgo', { required: true })
const groupSize = defineModel<number>('groupSize', { required: true })
const promotePerGroup = defineModel<number>('promotePerGroup', { required: true })
const clearExisting = defineModel<boolean>('clearExisting', { required: true })

function estimateMatches(formatValue: string, teamCount: number) {
  return estimateScheduleMatches(formatValue, teamCount, groupSize.value, promotePerGroup.value)
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 bg-[var(--overlay-overlay)] flex items-center justify-center z-50"
    @click.self="emit('cancel')"
  >
    <div class="glass-modal rounded-xl shadow-lg w-full max-w-4xl p-6 max-h-[90vh] overflow-y-auto">
      <div class="flex items-center gap-2 mb-2">
        <UIcon name="i-lucide-sparkles" class="w-5 h-5 text-purple-600" />
        <h3 class="text-lg font-bold text-[var(--color-text-primary)]">自动生成赛程</h3>
      </div>
      <p class="text-sm text-[var(--color-text-muted)] mb-4">
        选择赛制，输入参赛队伍，系统将自动生成完整对阵表并按轮次分组
      </p>
      <div
        class="mb-6 p-3 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg text-sm flex items-center justify-between"
      >
        <span class="text-[var(--color-text-secondary)]">想要自己逐场添加？</span>
        <button
          class="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
          @click="emit('switchManual')"
        >
          <UIcon name="i-lucide-arrow-right" class="w-4 h-4" /> 切换到手动添加比赛
        </button>
      </div>

      <div class="space-y-6">
        <div>
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >① 选择赛制</label
          >
          <div class="grid grid-cols-3 gap-3">
            <button
              v-for="item in TOURNAMENT_FORMATS"
              :key="item.value"
              class="p-4 text-sm rounded-lg border-2 transition-all text-left"
              :class="
                format === item.value
                  ? 'border-purple-500 bg-purple-500/15 text-purple-700 dark:text-purple-300 shadow-sm'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] hover:border-[var(--color-border)]'
              "
              @click="format = item.value"
            >
              <div class="flex items-center gap-2 mb-2">
                <UIcon
                  :name="item.icon"
                  class="w-4 h-4"
                  :class="
                    format === item.value ? 'text-purple-600' : 'text-[var(--color-text-muted)]'
                  "
                />
                <span class="font-bold text-[var(--color-text-primary)]">{{ item.name }}</span>
              </div>
              <p class="text-xs text-[var(--color-text-muted)] leading-relaxed mb-2">
                {{ item.desc }}
              </p>
              <p class="text-xs text-[var(--color-text-muted)]">推荐：{{ item.recommend }}</p>
            </button>
          </div>
        </div>

        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="block text-sm font-semibold text-[var(--color-text-primary)]">
              ② 参赛队伍（与顶部设置一致，需改队伍请先关闭本弹窗到顶部操作）
              <span v-if="teamList.length > 0" class="text-xs text-green-600 font-normal ml-1"
                >✓ 已同步顶部设置</span
              >
            </label>
            <span class="text-xs font-medium text-purple-600">{{ teamList.length }} 支</span>
          </div>

          <div
            v-if="teamList.length === 0"
            class="py-3 text-center text-sm text-[var(--color-text-muted)] border border-dashed border-[var(--color-border)] rounded-lg"
          >
            暂未设置参赛队伍，请先关闭本弹窗，到赛程页顶部的「参赛队伍」区添加
          </div>
          <div v-else class="flex flex-wrap gap-2 py-1">
            <span
              v-for="(name, index) in teamList"
              :key="`gen-sync-${name}-${index}`"
              class="inline-flex items-center px-3 py-1 text-sm text-[var(--color-text-primary)] bg-purple-500/15 rounded-full"
            >
              {{ name }}
            </span>
          </div>

          <div class="flex items-center justify-between mt-3">
            <p class="text-xs text-[var(--color-text-muted)]">
              💡 提示：淘汰赛建议 2 的幂次（2/4/8/16/32）；非 2 的幂次将自动生成轮空位
            </p>
            <p class="text-xs text-purple-700 font-medium">
              预计 {{ estimateMatches(format, teamList.length) }}
            </p>
          </div>
        </div>

        <div>
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >③ 种子排序方式</label
          >
          <div class="grid grid-cols-3 gap-3">
            <button
              class="px-3 py-2 text-sm rounded-lg border transition-all"
              :class="
                seedMethod === 'rating'
                  ? 'border-purple-500 bg-purple-50 text-purple-700 font-semibold'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="seedMethod = 'rating'"
            >
              按输入顺序（默认）
            </button>
            <button
              class="px-3 py-2 text-sm rounded-lg border transition-all"
              :class="
                seedMethod === 'random'
                  ? 'border-purple-500 bg-purple-50 text-purple-700 font-semibold'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="seedMethod = 'random'"
            >
              随机
            </button>
            <button
              class="px-3 py-2 text-sm rounded-lg border transition-all"
              :class="
                seedMethod === 'name'
                  ? 'border-purple-500 bg-purple-50 text-purple-700 font-semibold'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="seedMethod = 'name'"
            >
              按名称字典序
            </button>
          </div>
        </div>

        <div v-if="format === 'round_robin'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 循环赛参数</label
          >
          <div class="space-y-2">
            <div class="flex items-center gap-3">
              <button
                class="px-4 py-2 text-sm rounded-lg border transition-all"
                :class="
                  roundRobinMode === 'single'
                    ? 'border-purple-500 bg-purple-500/15 text-purple-600 dark:text-purple-400 font-semibold'
                    : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
                "
                @click="roundRobinMode = 'single'"
              >
                单循环（推荐）
              </button>
              <button
                class="px-4 py-2 text-sm rounded-lg border transition-all"
                :class="
                  roundRobinMode === 'double'
                    ? 'border-purple-500 bg-purple-50 text-purple-700 font-semibold'
                    : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
                "
                @click="roundRobinMode = 'double'"
              >
                双循环（主客场）
              </button>
            </div>
            <p class="text-xs text-[var(--color-text-muted)] ml-1">
              双循环比赛场次是单循环的 2 倍，每支队伍相遇两次（主客场各一次）
            </p>
          </div>
        </div>

        <div v-if="format === 'double_elimination'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 双败淘汰参数</label
          >
          <div class="flex items-center gap-2 p-3 bg-[var(--color-bg-secondary)] rounded-lg">
            <input
              v-model="enableRevivalFinal"
              type="checkbox"
              class="rounded border-[var(--color-border)] text-purple-500 focus:ring-purple-500"
            />
            <label class="text-sm text-[var(--color-text-primary)]"
              >启用「复活赛决赛」（败者组冠军若击败胜者组冠军，再赛一场）</label
            >
          </div>
        </div>

        <div v-if="format === 'swiss'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 瑞士制参数</label
          >
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-[var(--color-text-secondary)] mb-1.5">总轮数</label>
              <input
                v-model.number="rounds"
                type="number"
                min="1"
                max="20"
                class="w-full px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
              />
              <p class="text-xs text-[var(--color-text-muted)] mt-1.5">
                推荐：⌈log₂(队伍数)⌉ 轮（如 8 队 → 3 轮）
              </p>
            </div>
            <div>
              <label class="block text-xs text-[var(--color-text-secondary)] mb-1.5"
                >配对算法</label
              >
              <USelect
                v-model="pairingAlgo"
                :items="[
                  { label: '简化版（按积分直接配对）', value: 'simplified' },
                  { label: '标准版（严格避免重复对阵）', value: 'standard' },
                ]"
                class="w-full"
                :ui="{ base: 'input-glass' }"
              />
            </div>
          </div>
        </div>

        <div v-if="format === 'group_knockout'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 小组+淘汰赛参数</label
          >
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-[var(--color-text-secondary)] mb-1.5"
                >每组队伍数</label
              >
              <USelect
                v-model.number="groupSize"
                :items="[
                  { label: '2 支', value: 2 },
                  { label: '3 支', value: 3 },
                  { label: '4 支（推荐）', value: 4 },
                  { label: '5 支', value: 5 },
                  { label: '6 支', value: 6 },
                ]"
                class="w-full"
                :ui="{ base: 'input-glass' }"
              />
            </div>
            <div>
              <label class="block text-xs text-[var(--color-text-secondary)] mb-1.5"
                >每组晋级数</label
              >
              <USelect
                v-model.number="promotePerGroup"
                :items="[
                  { label: '1 支', value: 1 },
                  { label: '2 支（推荐）', value: 2 },
                  { label: '3 支', value: 3 },
                ]"
                class="w-full"
                :ui="{ base: 'input-glass' }"
              />
            </div>
          </div>
          <p class="text-xs text-[var(--color-text-muted)] mt-2">
            ① 先按蛇形分组进行循环赛；② 每组前 {{ promotePerGroup }}
            名进入单败淘汰赛，按交叉对阵规则决出冠军
          </p>
        </div>

        <div v-if="format === 'page_playoff'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 佩寄制说明</label
          >
          <div
            class="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg text-xs text-purple-700 dark:text-purple-300 leading-relaxed"
          >
            <p class="font-semibold mb-1">经典 4 队 5 场流程：</p>
            <p>• R1：第 1 名 vs 第 4 名，第 2 名 vs 第 3 名</p>
            <p>• R2：R1 两位胜者对决（胜者直接进入 R4 决赛）</p>
            <p>• R3：R2 败者 vs R1 败者中获胜的队伍</p>
            <p>• R4 决赛：R2 胜者 vs R3 胜者</p>
            <p class="mt-1 text-purple-700">
              ⚠️ 佩寄制只在恰好 4 支队伍时有效，否则将降级为单败淘汰赛
            </p>
          </div>
        </div>

        <div v-if="format === 'single_elimination'">
          <label class="block text-sm font-semibold text-[var(--color-text-primary)] mb-3"
            >④ 单败淘汰赛提示</label
          >
          <div
            class="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg text-xs text-purple-700 dark:text-purple-300 leading-relaxed"
          >
            <p>
              • 当前 {{ teamList.length }} 支队伍，预计生成
              {{ estimateMatches('single_elimination', teamList.length) }}
            </p>
            <p>• 若队伍数不是 2 的幂，首轮将自动生成轮空位（BYE），让种子高的队伍直接晋级</p>
            <p>• 录入比赛结果后，胜者将自动填入下一轮对阵位置</p>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <input
            v-model="clearExisting"
            type="checkbox"
            class="rounded border-[var(--color-border)] text-purple-500 focus:ring-purple-500"
          />
          <label class="text-sm text-[var(--color-text-primary)]"
            >覆盖当前已有赛程（推荐选中，避免与旧赛程混合）</label
          >
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-[var(--color-border)]">
        <button
          class="px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] transition-colors"
          @click="emit('cancel')"
        >
          取消
        </button>
        <button
          class="px-5 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
          @click="emit('generate')"
        >
          <UIcon name="i-lucide-zap" class="w-4 h-4" /> 生成赛程
        </button>
      </div>
    </div>
  </div>
</template>
