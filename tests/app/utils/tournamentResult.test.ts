import { describe, it, expect } from 'vitest'
import {
  filterResultMatches,
  groupResultMatchesByRound,
  computeResultMatchStatusStats,
  getResultRoundName,
  getResultStatusColor,
  getResultStatusText,
  getResultWinnerStyle,
  buildStandingsCsv,
  buildStandingsCsvFilename,
  getSubmissionCountByMatch,
  findResultMatch,
  formatResultPercent,
  mapScoreQuestionsToFields,
  mapDesignerFieldsToQuestions,
  SCORE_AUDIENCE_LABELS,
  type TournamentResultMatch,
  type ResultStandingsTeam,
} from '../../../app/utils/tournamentResult'

function makeMatch(overrides: Partial<TournamentResultMatch> = {}): TournamentResultMatch {
  return {
    id: 'm1',
    round: 1,
    orderNum: 1,
    status: 'pending',
    teamA: 'Alpha',
    teamB: 'Beta',
    scoreA: null,
    scoreB: null,
    topic: null,
    winner: null,
    bestDebaterA: null,
    bestDebaterB: null,
    ...overrides,
  }
}

describe('filterResultMatches', () => {
  const matches = [
    makeMatch({ id: 'm1', status: 'finished', teamA: 'Alpha', teamB: 'Beta', topic: 'AI 与教育' }),
    makeMatch({ id: 'm2', status: 'in_progress', teamA: 'Gamma', teamB: 'Delta', topic: null }),
    makeMatch({ id: 'm3', status: 'pending', teamA: 'Epsilon', teamB: 'Zeta', topic: '城市未来' }),
  ]

  it('returns all matches when status is all and query empty', () => {
    expect(filterResultMatches(matches, 'all', '').map((m) => m.id)).toEqual(['m1', 'm2', 'm3'])
  })

  it('filters by status', () => {
    expect(filterResultMatches(matches, 'finished', '').map((m) => m.id)).toEqual(['m1'])
    expect(filterResultMatches(matches, 'in_progress', '').map((m) => m.id)).toEqual(['m2'])
    expect(filterResultMatches(matches, 'pending', '').map((m) => m.id)).toEqual(['m3'])
  })

  it('matches team names case-insensitively and trims query', () => {
    expect(filterResultMatches(matches, 'all', '  alpha ').map((m) => m.id)).toEqual(['m1'])
    expect(filterResultMatches(matches, 'all', 'DELTA').map((m) => m.id)).toEqual(['m2'])
  })

  it('matches topic text', () => {
    expect(filterResultMatches(matches, 'all', '教育').map((m) => m.id)).toEqual(['m1'])
  })

  it('combines status and query filters', () => {
    expect(filterResultMatches(matches, 'finished', 'beta').map((m) => m.id)).toEqual(['m1'])
    expect(filterResultMatches(matches, 'pending', 'beta')).toEqual([])
  })

  it('ignores missing team/topic fields', () => {
    const sparse = [makeMatch({ id: 'x', teamA: null, teamB: null, topic: null })]
    expect(filterResultMatches(sparse, 'all', 'anything')).toEqual([])
  })

  it('does not mutate the source array', () => {
    const source = [...matches]
    filterResultMatches(source, 'finished', 'a')
    expect(source.map((m) => m.id)).toEqual(['m1', 'm2', 'm3'])
  })
})

describe('groupResultMatchesByRound', () => {
  it('groups by round, falls back to round 1 and sorts rounds numerically', () => {
    const matches = [
      makeMatch({ id: 'r10', round: 10, orderNum: 2 }),
      makeMatch({ id: 'no-round', round: null, orderNum: 1 }),
      makeMatch({ id: 'r2', round: 2, orderNum: 1 }),
      makeMatch({ id: 'r1', round: 1, orderNum: 2 }),
    ]

    const groups = groupResultMatchesByRound(matches)
    expect(groups.map((g) => g.round)).toEqual([1, 2, 10])
    expect(groups[0]?.matches.map((m) => m.id)).toEqual(['no-round', 'r1'])
  })

  it('sorts matches within a round by orderNum with fallback 0', () => {
    const groups = groupResultMatchesByRound([
      makeMatch({ id: 'c', orderNum: 3 }),
      makeMatch({ id: 'a', orderNum: null }),
      makeMatch({ id: 'b', orderNum: 1 }),
    ])
    expect(groups[0]?.matches.map((m) => m.id)).toEqual(['a', 'b', 'c'])
  })

  it('returns an empty list for no matches', () => {
    expect(groupResultMatchesByRound([])).toEqual([])
  })
})

describe('computeResultMatchStatusStats', () => {
  it('counts total, finished, ongoing and pending', () => {
    const stats = computeResultMatchStatusStats([
      makeMatch({ status: 'finished' }),
      makeMatch({ status: 'finished' }),
      makeMatch({ status: 'in_progress' }),
      makeMatch({ status: 'pending' }),
      makeMatch({ status: 'unknown' }),
    ])
    expect(stats).toEqual({ total: 5, finished: 2, ongoing: 1, pending: 1 })
  })

  it('returns zeroes for empty list', () => {
    expect(computeResultMatchStatusStats([])).toEqual({
      total: 0,
      finished: 0,
      ongoing: 0,
      pending: 0,
    })
  })
})

describe('getResultRoundName', () => {
  it('names the final rounds from the end', () => {
    expect(getResultRoundName(4, 4)).toBe('决赛')
    expect(getResultRoundName(3, 4)).toBe('半决赛')
    expect(getResultRoundName(2, 4)).toBe('四分之一决赛')
    expect(getResultRoundName(1, 4)).toBe('八分之一决赛')
  })

  it('falls back to numbered round', () => {
    expect(getResultRoundName(1, 6)).toBe('第 1 轮')
  })

  it('handles a single-round tournament', () => {
    expect(getResultRoundName(1, 1)).toBe('决赛')
  })
})

describe('getResultStatusColor / getResultStatusText', () => {
  it('maps finished status', () => {
    expect(getResultStatusColor('finished')).toContain('success')
    expect(getResultStatusText('finished')).toBe('已结束')
  })

  it('maps in_progress status', () => {
    expect(getResultStatusColor('in_progress')).toContain('warning')
    expect(getResultStatusText('in_progress')).toBe('进行中')
  })

  it('uses default for other statuses', () => {
    expect(getResultStatusColor('pending')).toContain('bg-tertiary')
    expect(getResultStatusText('pending')).toBe('待进行')
  })
})

describe('getResultWinnerStyle', () => {
  it('returns empty before match finished', () => {
    expect(getResultWinnerStyle(makeMatch({ status: 'pending' }), 'Alpha')).toBe('')
  })

  it('highlights winner by side', () => {
    const match = makeMatch({ status: 'finished', winner: 'teamA' })
    expect(getResultWinnerStyle(match, 'Alpha')).toContain('font-bold')
    expect(getResultWinnerStyle(match, 'Beta')).toContain('text-muted')
  })

  it('highlights teamB winner', () => {
    const match = makeMatch({ status: 'finished', winner: 'teamB' })
    expect(getResultWinnerStyle(match, 'Beta')).toContain('font-bold')
    expect(getResultWinnerStyle(match, 'Alpha')).toContain('text-muted')
  })

  it('weakens both sides for draw or unknown winner', () => {
    const draw = makeMatch({ status: 'finished', winner: 'draw' })
    expect(getResultWinnerStyle(draw, 'Alpha')).toContain('text-muted')
    expect(getResultWinnerStyle(draw, 'Beta')).toContain('text-muted')
  })
})

describe('buildStandingsCsv', () => {
  const rows: ResultStandingsTeam[] = [
    {
      id: 't1',
      name: 'Alpha',
      groupLabel: null,
      played: 3,
      wins: 2,
      draws: 1,
      losses: 0,
      scoreDiff: 5,
      points: 7,
    },
    {
      id: 't2',
      name: 'Beta',
      groupLabel: 'A',
      played: 3,
      wins: 0,
      draws: 0,
      losses: 3,
      scoreDiff: -5,
      points: 0,
    },
  ]

  it('builds headers and rows in the existing format', () => {
    expect(buildStandingsCsv(rows)).toBe(
      [
        '排名,队伍,分组,场次,胜,平,负,净胜分,积分',
        '1,Alpha,-,3,2,1,0,5,7',
        '2,Beta,A,3,0,0,3,-5,0',
      ].join('\n'),
    )
  })

  it('does not prepend BOM (caller keeps legacy behaviour)', () => {
    expect(buildStandingsCsv(rows).startsWith('\uFEFF')).toBe(false)
  })

  it('builds a filename with fallback', () => {
    expect(buildStandingsCsvFilename('春季赛')).toBe('春季赛_积分榜.csv')
    expect(buildStandingsCsvFilename(null)).toBe('赛事_积分榜.csv')
    expect(buildStandingsCsvFilename('')).toBe('赛事_积分榜.csv')
  })
})

describe('getSubmissionCountByMatch', () => {
  it('maps matchId to submissionCount', () => {
    expect(
      getSubmissionCountByMatch({
        matches: [
          { matchId: 'm1', submissionCount: 3, scales: [] },
          { matchId: 'm2', submissionCount: 0, scales: [] },
        ],
      }),
    ).toEqual({ m1: 3, m2: 0 })
  })

  it('returns empty map for missing stats', () => {
    expect(getSubmissionCountByMatch(null)).toEqual({})
    expect(getSubmissionCountByMatch({})).toEqual({})
  })
})

describe('findResultMatch / formatResultPercent', () => {
  it('finds a match by id', () => {
    const match = makeMatch({ id: 'target' })
    expect(findResultMatch([makeMatch({ id: 'other' }), match], 'target')).toBe(match)
    expect(findResultMatch([match], 'missing')).toBeNull()
  })

  it('formats percent values without rounding', () => {
    expect(formatResultPercent(0)).toBe('0%')
    expect(formatResultPercent(42.5)).toBe('42.5%')
  })
})

describe('mapScoreQuestionsToFields', () => {
  it('maps API question definitions into designer fields', () => {
    expect(
      mapScoreQuestionsToFields([
        {
          id: 'q1',
          title: '难度',
          fieldKey: 'field_scale_1',
          questionType: 'scale',
          options: { min: 1, max: 5 },
          required: true,
          sortOrder: 2,
          meta: { description: '请打分', min: 1, max: 5 },
        },
      ]),
    ).toEqual([
      {
        id: 'q1',
        fieldName: '难度',
        fieldKey: 'field_scale_1',
        fieldType: 'scale',
        fieldOptions: JSON.stringify({ min: 1, max: 5 }),
        required: true,
        sortOrder: 2,
        appliesTo: 'both',
        placeholder: '',
        description: '请打分',
        width: 'full',
        systemField: false,
        meta: { description: '请打分', min: 1, max: 5 },
      },
    ])
  })

  it('keeps string options as-is and defaults sortOrder to 0', () => {
    const [field] = mapScoreQuestionsToFields([
      { title: '选择', questionType: 'radio', options: 'a,b', sortOrder: null },
    ])
    expect(field).toMatchObject({
      fieldOptions: 'a,b',
      sortOrder: 0,
      description: '',
      meta: null,
    })
  })

  it('sets options to null when missing', () => {
    const [field] = mapScoreQuestionsToFields([{ title: '文本', questionType: 'text' }])
    expect(field?.fieldOptions).toBeNull()
  })

  it('handles null/undefined input', () => {
    expect(mapScoreQuestionsToFields(null)).toEqual([])
    expect(mapScoreQuestionsToFields(undefined)).toEqual([])
  })
})

describe('mapDesignerFieldsToQuestions', () => {
  it('maps designer fields back to API questions and reindexes sortOrder', () => {
    expect(
      mapDesignerFieldsToQuestions([
        {
          fieldName: '难度',
          fieldKey: 'field_scale_1',
          fieldType: 'scale',
          fieldOptions: '{"min":1}',
          required: true,
          description: '请打分',
          meta: { min: 1 },
        },
        {
          fieldName: '建议',
          fieldKey: 'field_text_1',
          fieldType: 'text',
        },
      ]),
    ).toEqual([
      {
        fieldKey: 'field_scale_1',
        title: '难度',
        questionType: 'scale',
        options: '{"min":1}',
        required: true,
        sortOrder: 0,
        meta: { min: 1 },
        description: '请打分',
      },
      {
        fieldKey: 'field_text_1',
        title: '建议',
        questionType: 'text',
        options: null,
        required: false,
        sortOrder: 1,
        meta: null,
        description: '',
      },
    ])
  })
})

describe('SCORE_AUDIENCE_LABELS', () => {
  it('keeps the existing audience labels', () => {
    expect(SCORE_AUDIENCE_LABELS).toEqual({
      public: '公开',
      loggedIn: '登录用户',
      judges: '评委',
    })
  })
})
