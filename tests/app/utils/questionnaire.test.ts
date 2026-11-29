/**
 * app/utils/questionnaire.ts 单元测试
 * 覆盖选项解析（字符串/对象/逗号分隔/已解析数组）与量表配置归一化。
 */
import { describe, it, expect } from 'vitest'
import {
  parseQuestionnaireOptions,
  resolveScaleMeta,
  buildScaleValues,
} from '../../../app/utils/questionnaire'

describe('parseQuestionnaireOptions', () => {
  it('解析字符串数组 JSON', () => {
    expect(parseQuestionnaireOptions('["A","B"]')).toEqual([
      { label: 'A', value: 'A' },
      { label: 'B', value: 'B' },
    ])
  })

  it('解析 {label,value} 对象数组 JSON', () => {
    expect(parseQuestionnaireOptions('[{"label":"甲","value":"a"}]')).toEqual([
      { label: '甲', value: 'a' },
    ])
  })

  it('对象缺少 value 时以 label 兜底', () => {
    expect(parseQuestionnaireOptions('[{"label":"甲"}]')).toEqual([{ label: '甲', value: '甲' }])
  })

  it('非 JSON 字符串按逗号分隔', () => {
    expect(parseQuestionnaireOptions('A, B ,,C')).toEqual([
      { label: 'A', value: 'A' },
      { label: 'B', value: 'B' },
      { label: 'C', value: 'C' },
    ])
  })

  it('已解析数组直接归一化，忽略非法项', () => {
    expect(parseQuestionnaireOptions(['A', 3, null, { label: 'B', value: 'b' }])).toEqual([
      { label: 'A', value: 'A' },
      { label: 'B', value: 'b' },
    ])
  })

  it('空值/非法类型返回空数组', () => {
    expect(parseQuestionnaireOptions(undefined)).toEqual([])
    expect(parseQuestionnaireOptions(null)).toEqual([])
    expect(parseQuestionnaireOptions('')).toEqual([])
    expect(parseQuestionnaireOptions(42)).toEqual([])
  })
})

describe('resolveScaleMeta', () => {
  it('缺失时回退默认值', () => {
    expect(resolveScaleMeta(undefined)).toEqual({
      min: 1,
      max: 5,
      step: 1,
      leftLabel: '差',
      rightLabel: '好',
    })
  })

  it('读取自定义值并忽略非法类型', () => {
    expect(resolveScaleMeta({ min: 0, max: '10', step: 0.5, leftLabel: '低' })).toEqual({
      min: 0,
      max: 5,
      step: 0.5,
      leftLabel: '低',
      rightLabel: '好',
    })
  })
})

describe('buildScaleValues', () => {
  it('按步长生成分值序列', () => {
    expect(buildScaleValues({ min: 1, max: 5, step: 2 })).toEqual([1, 3, 5])
  })

  it('支持小数步长且不产生浮点尾差', () => {
    expect(buildScaleValues({ min: 0, max: 1, step: 0.25 })).toEqual([0, 0.25, 0.5, 0.75, 1])
  })

  it('步长非法时回退为 1', () => {
    expect(buildScaleValues({ min: 1, max: 3, step: 0 })).toEqual([1, 2, 3])
  })
})
