/**
 * 问卷工具（Phase 5 类型收口）
 *
 * QuestionnaireFill / QuestionnairePreview / FormDesigner 共用：
 * - 选项 JSON 解析（字符串数组 / {label,value} 数组 / 逗号分隔）
 * - 量表 meta 归一化与分值序列生成
 */

export interface QuestionnaireOption {
  label: string
  value: string
}

export interface QuestionnaireScaleMeta {
  min: number
  max: number
  step: number
  leftLabel: string
  rightLabel: string
}

const DEFAULT_SCALE_META: QuestionnaireScaleMeta = {
  min: 1,
  max: 5,
  step: 1,
  leftLabel: '差',
  rightLabel: '好',
}

/** 归一化单个选项：字符串或 { label, value } 对象 */
function normalizeOptionItem(item: unknown): QuestionnaireOption | null {
  if (typeof item === 'string') {
    const text = item.trim()
    return text ? { label: text, value: text } : null
  }
  if (item && typeof item === 'object') {
    const label = 'label' in item ? String(item.label ?? '') : ''
    const value = 'value' in item ? String(item.value ?? '') : label
    if (!label && !value) return null
    return { label: label || value, value: value || label }
  }
  return null
}

function normalizeOptionList(list: readonly unknown[]): QuestionnaireOption[] {
  return list.map(normalizeOptionItem).filter((opt): opt is QuestionnaireOption => opt !== null)
}

/**
 * 解析选项字段。
 * 兼容：JSON 字符串（字符串数组或 {label,value} 数组）、逗号分隔字符串、已解析数组。
 */
export function parseQuestionnaireOptions(raw: unknown): QuestionnaireOption[] {
  if (raw === null || raw === undefined || raw === '') return []

  if (Array.isArray(raw)) return normalizeOptionList(raw as readonly unknown[])

  if (typeof raw !== 'string') return []

  try {
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) return normalizeOptionList(parsed as readonly unknown[])
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => ({ label: s, value: s }))
  }
  return []
}

/** 从题目 meta 中读取量表配置，缺失或非法时回退默认值 */
export function resolveScaleMeta(
  meta: Record<string, unknown> | null | undefined,
): QuestionnaireScaleMeta {
  const m = meta && typeof meta === 'object' ? meta : {}
  return {
    min: typeof m.min === 'number' ? m.min : DEFAULT_SCALE_META.min,
    max: typeof m.max === 'number' ? m.max : DEFAULT_SCALE_META.max,
    step: typeof m.step === 'number' ? m.step : DEFAULT_SCALE_META.step,
    leftLabel: typeof m.leftLabel === 'string' ? m.leftLabel : DEFAULT_SCALE_META.leftLabel,
    rightLabel: typeof m.rightLabel === 'string' ? m.rightLabel : DEFAULT_SCALE_META.rightLabel,
  }
}

/** 生成量表分值序列（含浮点步长容差） */
export function buildScaleValues(meta: Record<string, unknown> | null | undefined): number[] {
  const { min, max, step } = resolveScaleMeta(meta)
  const safeStep = step > 0 ? step : 1
  const vals: number[] = []
  for (let v = min; v <= max + 1e-9; v = Math.round((v + safeStep) * 1e6) / 1e6) {
    vals.push(v)
  }
  return vals
}
