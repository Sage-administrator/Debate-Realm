import { describe, it, expect } from 'vitest'
import {
  extractNameList,
  groupScheduleMatchesByRound,
  getScheduleViewMode,
  toBracketMatches,
  estimateScheduleMatches,
  getScheduleFormatDisplay,
  getScheduleMatchStatusLabel,
  getScheduleMatchStatusClass,
  buildScheduleCsv,
  parseCsvLine,
  parseTopicPoolCsv,
  parseTopicPool,
  resolveScheduleErrorMessage,
  TOURNAMENT_FORMATS,
  type ScheduleMatch,
} from '../../../app/utils/schedulePage'

function makeMatch(overrides: Partial<ScheduleMatch> = {}): ScheduleMatch {
  return {
    id: 'm1',
    round: '第1轮',
    orderNum: 1,
    teamA: 'Alpha',
    teamB: 'Beta',
    scoreA: null,
    scoreB: null,
    winner: null,
    status: 'pending',
    scheduledAt: null,
    deletedAt: null,
    ...overrides,
  }
}

describe('extractNameList', () => {
  it('returns empty for non-array or empty arrays', () => {
    expect(extractNameList(null)).toEqual([])
    expect(extractNameList(undefined)).toEqual([])
    expect(extractNameList([])).toEqual([])
  })

  it('returns string arrays as-is', () => {
    expect(extractNameList(['A', 'B'])).toEqual(['A', 'B'])
  })

  it('maps object arrays by name', () => {
    expect(extractNameList([{ name: 'A' }, { name: 'B' }])).toEqual(['A', 'B'])
  })

  it('returns empty for object arrays without names', () => {
    expect(extractNameList([{ id: 'x' }])).toEqual([])
  })
})

describe('groupScheduleMatchesByRound', () => {
  it('groups by round string order and sorts by orderNum', () => {
    const groups = groupScheduleMatchesByRound([
      makeMatch({ id: 'b', round: '第2轮', orderNum: 2 }),
      makeMatch({ id: 'a', round: '第1轮', orderNum: 2 }),
      makeMatch({ id: 'c', round: '第1轮', orderNum: 1 }),
    ])
    expect(groups.map(([round]) => round)).toEqual(['第1轮', '第2轮'])
    expect(groups[0]![1].map((match) => match.id)).toEqual(['c', 'a'])
    expect(groups[1]![1].map((match) => match.id)).toEqual(['b'])
  })

  it('does not mutate the source array', () => {
    const source = [
      makeMatch({ id: 'a', round: '2', orderNum: 2 }),
      makeMatch({ id: 'b', round: '1', orderNum: 1 }),
    ]
    groupScheduleMatchesByRound(source)
    expect(source.map((match) => match.id)).toEqual(['a', 'b'])
  })

  it('handles empty input', () => {
    expect(groupScheduleMatchesByRound([])).toEqual([])
  })
})

describe('getScheduleViewMode', () => {
  it('returns bracket for knockout/elimination/single/double formats', () => {
    expect(getScheduleViewMode('single_elimination')).toBe('bracket')
    expect(getScheduleViewMode('double_elimination')).toBe('bracket')
    expect(getScheduleViewMode('group_knockout')).toBe('bracket')
    expect(getScheduleViewMode('something-knockout')).toBe('bracket')
  })

  it('returns list for other or missing formats', () => {
    expect(getScheduleViewMode('round_robin')).toBe('list')
    expect(getScheduleViewMode('swiss')).toBe('list')
    expect(getScheduleViewMode('')).toBe('list')
    expect(getScheduleViewMode(null)).toBe('list')
  })
})

describe('toBracketMatches', () => {
  it('converts round strings to numeric rounds', () => {
    const result = toBracketMatches(
      [
        makeMatch({ id: 'a', round: '淘汰赛第2轮' }),
        makeMatch({ id: 'b', round: '第3轮' }),
        makeMatch({ id: 'c', round: '无数字轮次' }),
      ],
      'single_elimination',
    )
    expect(result.map((match) => [match.id, match.round])).toEqual([
      ['a', 2],
      ['b', 3],
      ['c', 1],
    ])
  })

  it('filters group-stage matches in group_knockout mode', () => {
    const result = toBracketMatches(
      [
        makeMatch({ id: 'group-a', round: 'A组第1轮' }),
        makeMatch({ id: 'group-b', round: '小组赛第2轮' }),
        makeMatch({ id: 'ko-1', round: '淘汰赛第1轮' }),
        makeMatch({ id: 'plain-1', round: '1' }),
      ],
      'group_knockout',
    )
    expect(result.map((match) => match.id)).toEqual(['ko-1', 'plain-1'])
  })

  it('keeps all matches for non-group formats', () => {
    const matches = [makeMatch({ id: 'a', round: 'A组第1轮' }), makeMatch({ id: 'b', round: '1' })]
    expect(toBracketMatches(matches, 'single_elimination')).toHaveLength(2)
  })
})

describe('estimateScheduleMatches', () => {
  it('returns 0 for fewer than 2 teams', () => {
    expect(estimateScheduleMatches('single_elimination', 1)).toBe('0')
    expect(estimateScheduleMatches('round_robin', 0)).toBe('0')
  })

  it('estimates single elimination with byes', () => {
    expect(estimateScheduleMatches('single_elimination', 8)).toBe('7 场')
    expect(estimateScheduleMatches('single_elimination', 6)).toBe('7 场')
  })

  it('estimates double elimination and round robin', () => {
    expect(estimateScheduleMatches('double_elimination', 8)).toBe('14 场（胜者 + 败者组）')
    expect(estimateScheduleMatches('round_robin', 4)).toBe('6 场（单循环） / 12 场（双循环）')
  })

  it('estimates page playoff, swiss and group knockout', () => {
    expect(estimateScheduleMatches('page_playoff', 4)).toContain('5 场')
    expect(estimateScheduleMatches('swiss', 8)).toBe('3 轮，每 4 场')
    expect(estimateScheduleMatches('group_knockout', 8, 4, 2)).toBe(
      '12 场（小组赛） + 3 场（淘汰赛）',
    )
  })

  it('returns 0 for unknown format', () => {
    expect(estimateScheduleMatches('unknown', 8)).toBe('0')
  })
})

describe('getScheduleFormatDisplay', () => {
  it('describes manual/custom schedules', () => {
    expect(getScheduleFormatDisplay(null, 0).text).toBe('未设置赛制（点击"自动生成赛程"选择）')
    expect(getScheduleFormatDisplay('', 2).text).toBe('自定义赛制（手动添加）')
  })

  it('returns known format names and raw unknown values', () => {
    expect(getScheduleFormatDisplay('single_elimination', 0).text).toBe('单败淘汰赛')
    expect(getScheduleFormatDisplay('custom_format', 0).text).toBe('custom_format')
  })
})

describe('match status helpers', () => {
  it('maps labels', () => {
    expect(getScheduleMatchStatusLabel('finished')).toBe('已完赛')
    expect(getScheduleMatchStatusLabel('running')).toBe('进行中')
    expect(getScheduleMatchStatusLabel('pending')).toBe('待开始')
    expect(getScheduleMatchStatusLabel(null)).toBe('待开始')
  })

  it('maps classes', () => {
    expect(getScheduleMatchStatusClass('finished')).toContain('green')
    expect(getScheduleMatchStatusClass('running')).toContain('indigo')
    expect(getScheduleMatchStatusClass('pending')).toContain('bg-tertiary')
  })
})

describe('buildScheduleCsv', () => {
  it('builds BOM CSV with headers, sorting, escaping and file name', () => {
    const result = buildScheduleCsv(
      [
        makeMatch({
          id: 'b',
          round: '第2轮',
          orderNum: 2,
          teamA: 'A,队',
          teamB: 'B"队',
          scoreA: 3,
          scoreB: 1,
          winner: 'teamA',
          status: 'finished',
          scheduledAt: '2026-11-29T10:00:00.000Z',
        }),
        makeMatch({ id: 'a', round: '第1轮', orderNum: 1, status: 'pending' }),
      ],
      '春季/赛',
      new Date('2026-11-29T00:00:00.000Z'),
    )
    expect(result.count).toBe(2)
    expect(result.fileName).toBe('春季_赛_2026-11-29.csv')
    expect(result.content.startsWith('\uFEFF')).toBe(true)
    expect(result.content).toContain('轮次,场次,队伍A,队伍B,比分A,比分B,胜者,状态,开始时间')
    expect(result.content).toContain('"A,队"')
    expect(result.content).toContain('"B""队"')
    expect(result.content).toContain('未开始')
  })

  it('does not mutate source order', () => {
    const matches = [makeMatch({ id: 'a', round: '2' }), makeMatch({ id: 'b', round: '1' })]
    buildScheduleCsv(matches, 'x')
    expect(matches.map((match) => match.id)).toEqual(['a', 'b'])
  })
})

describe('parseCsvLine', () => {
  it('parses quotes, escaped quotes and commas', () => {
    expect(parseCsvLine('a,b')).toEqual(['a', 'b'])
    expect(parseCsvLine('"a,b",c')).toEqual(['a,b', 'c'])
    expect(parseCsvLine('"a""b",c')).toEqual(['a"b', 'c'])
  })

  it('keeps empty trailing fields', () => {
    expect(parseCsvLine('a,')).toEqual(['a', ''])
  })
})

describe('parseTopicPoolCsv', () => {
  it('detects and skips the header row', () => {
    const result = parseTopicPoolCsv(
      '正方辩题,反方辩题\n人工智能利大于弊,人工智能弊大于利\n网络匿名利大于弊,网络匿名弊大于利',
    )
    expect(result).toEqual({
      rows: [
        { pro: '人工智能利大于弊', con: '人工智能弊大于利' },
        { pro: '网络匿名利大于弊', con: '网络匿名弊大于利' },
      ],
      skipped: 0,
      isEmpty: false,
    })
  })

  it('skips empty sides and malformed lines', () => {
    const result = parseTopicPoolCsv('正方,反方\n,反方\n正方,\n只有一列\n完整,完整反方')
    expect(result.rows).toEqual([{ pro: '完整', con: '完整反方' }])
    expect(result.skipped).toBe(2)
  })

  it('reports empty input', () => {
    expect(parseTopicPoolCsv('')).toEqual({ rows: [], skipped: 0, isEmpty: true })
    expect(parseTopicPoolCsv('\n\n')).toEqual({ rows: [], skipped: 0, isEmpty: true })
  })
})

describe('parseTopicPool', () => {
  it('parses JSON object arrays', () => {
    expect(parseTopicPool('[{"pro":"正","con":"反"}]')).toEqual([{ pro: '正', con: '反' }])
  })

  it('converts legacy string arrays', () => {
    expect(parseTopicPool('["辩题一","辩题二"]')).toEqual([
      { pro: '辩题一', con: '辩题一' },
      { pro: '辩题二', con: '辩题二' },
    ])
  })

  it('accepts arrays directly and falls back for invalid data', () => {
    expect(parseTopicPool([{ pro: '正', con: '反' }])).toEqual([{ pro: '正', con: '反' }])
    expect(parseTopicPool(null)).toEqual([])
    expect(parseTopicPool('bad-json')).toEqual([])
    expect(parseTopicPool('{}')).toEqual([])
  })
})

describe('resolveScheduleErrorMessage', () => {
  it('prefers data.statusMessage', () => {
    expect(
      resolveScheduleErrorMessage(
        { data: { statusMessage: '后端错误' }, message: '普通错误' },
        '默认',
      ),
    ).toBe('后端错误')
  })

  it('optionally falls back to message', () => {
    expect(resolveScheduleErrorMessage({ message: '普通错误' }, '默认', true)).toBe('普通错误')
    expect(resolveScheduleErrorMessage({ message: '普通错误' }, '默认')).toBe('默认')
  })

  it('falls back for missing errors', () => {
    expect(resolveScheduleErrorMessage(null, '默认')).toBe('默认')
    expect(resolveScheduleErrorMessage({ data: {} }, '默认')).toBe('默认')
  })
})

describe('TOURNAMENT_FORMATS', () => {
  it('keeps all six formats with values', () => {
    expect(TOURNAMENT_FORMATS.map((item) => item.value)).toEqual([
      'single_elimination',
      'double_elimination',
      'round_robin',
      'page_playoff',
      'swiss',
      'group_knockout',
    ])
  })
})
