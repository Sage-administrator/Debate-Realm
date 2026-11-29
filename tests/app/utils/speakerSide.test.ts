import { describe, it, expect } from 'vitest'
import {
  parseSpeakerRoles,
  getStageSpeakerPlan,
  formatSpeakerDisplay,
  formatReverseDisplay,
} from '../../../app/utils/speakerSide'

describe('parseSpeakerRoles', () => {
  it('parses arrays and separator strings', () => {
    expect(parseSpeakerRoles(['正方·一辩', '反方·一辩'])).toEqual(['正方一辩', '反方一辩'])
    expect(parseSpeakerRoles('正方·一辩、反方·一辩/评委')).toEqual(['正方一辩', '反方一辩', '评委'])
  })

  it('returns empty for empty/invalid values', () => {
    expect(parseSpeakerRoles(null)).toEqual([])
    expect(parseSpeakerRoles('')).toEqual([])
    expect(parseSpeakerRoles(123)).toEqual([])
  })
})

describe('getStageSpeakerPlan', () => {
  it('returns default for empty stage', () => {
    expect(getStageSpeakerPlan(null)).toEqual({ mode: 'default' })
    expect(getStageSpeakerPlan({})).toEqual({ mode: 'default' })
  })

  it('uses bilateral speakers and falls back to both', () => {
    expect(
      getStageSpeakerPlan({
        type: 'bilateral_debate',
        positiveSpeakers: ['正方·一辩'],
        negativeSpeakers: ['反方·一辩'],
      }),
    ).toEqual({ mode: 'roles', roles: ['正方一辩', '反方一辩'] })
    expect(getStageSpeakerPlan({ type: 'free_debate' })).toEqual({ mode: 'both' })
  })

  it('parses no-timer speakers from array or JSON string', () => {
    expect(getStageSpeakerPlan({ type: 'no_timer', speakers: ['评委'] })).toEqual({
      mode: 'roles',
      roles: ['评委'],
    })
    expect(getStageSpeakerPlan({ type: 'no_timer', speakers: '["评委","观众"]' })).toEqual({
      mode: 'roles',
      roles: ['评委', '观众'],
    })
  })

  it('parses PPT and speech roles', () => {
    expect(getStageSpeakerPlan({ type: 'ppt_replace', speakers: ['评委'] })).toEqual({
      mode: 'roles',
      roles: ['评委'],
    })
    expect(getStageSpeakerPlan({ type: 'single_speech', speaker: '正方·一辩' })).toEqual({
      mode: 'roles',
      roles: ['正方一辩'],
    })
  })

  it('combines questioner and responders', () => {
    expect(
      getStageSpeakerPlan({
        type: 'single_question',
        questioner: '反方·二辩',
        responders: ['正方·一辩', '正方·二辩'],
      }),
    ).toEqual({ mode: 'roles', roles: ['反方二辩', '正方一辩', '正方二辩'] })
  })

  it('falls back to default when roles are empty', () => {
    expect(getStageSpeakerPlan({ type: 'single_speech' })).toEqual({ mode: 'default' })
  })
})

describe('speaker display helpers', () => {
  it('formats normal and reverse displays', () => {
    expect(formatSpeakerDisplay('正方·一辩', 0)).toBe('正方 · 一辩')
    expect(formatSpeakerDisplay('', 0)).toBe('')
    expect(formatReverseDisplay('正方·一辩、正方·二辩')).toBe('正方除一辩二辩外任意辩手')
  })
})
