import { describe, it, expect } from 'vitest'
import {
  displayTopic,
  parseVoterTypes,
  formatDeadlineForEditor,
  formatVoteDate,
  buildVoteLink,
  summarizeVotes,
  isDuplicateTopic,
  topicFromLibrary,
  mapVoteTopicsToFormTopics,
  normalizeVoteTopics,
  parseCsv,
  parseTopicCsvImport,
  buildTopicCsvTemplate,
  resolveTopicVoteErrorMessage,
  TOPIC_VOTE_STATUS_META,
  TOPIC_VOTER_TYPE_LABELS,
  DEFAULT_ALLOWED_VOTERS,
  type TopicVoteItem,
} from '../../../app/utils/topicVotesPage'

function makeVote(overrides: Partial<TopicVoteItem> = {}): TopicVoteItem {
  return {
    id: 'v1',
    title: '投票',
    topics: [],
    status: 'open',
    totalVotes: 0,
    ...overrides,
  }
}

describe('displayTopic', () => {
  it('prefers affirmative/negative pairs', () => {
    expect(displayTopic({ affirmative: '正', negative: '反' })).toBe('正方：正 ｜ 反方：反')
    expect(displayTopic({ affirmative: '正' })).toBe('正方：正')
    expect(displayTopic({ negative: '反' })).toBe('反方：反')
  })

  it('falls back to text and trims', () => {
    expect(displayTopic({ text: '  纯文本  ' })).toBe('纯文本')
    expect(displayTopic('字符串')).toBe('字符串')
  })

  it('returns empty for missing values', () => {
    expect(displayTopic(null)).toBe('')
    expect(displayTopic(undefined)).toBe('')
    expect(displayTopic({})).toBe('')
  })
})

describe('parseVoterTypes', () => {
  it('parses JSON arrays', () => {
    expect(parseVoterTypes('["debater","judge"]')).toEqual(['debater', 'judge'])
  })

  it('falls back for missing/invalid/non-array values', () => {
    expect(parseVoterTypes(null)).toEqual([...DEFAULT_ALLOWED_VOTERS])
    expect(parseVoterTypes('')).toEqual([...DEFAULT_ALLOWED_VOTERS])
    expect(parseVoterTypes('not-json')).toEqual([...DEFAULT_ALLOWED_VOTERS])
    expect(parseVoterTypes('{"a":1}')).toEqual([...DEFAULT_ALLOWED_VOTERS])
  })
})

describe('date helpers', () => {
  it('formats deadline for datetime-local', () => {
    expect(formatDeadlineForEditor('2026-11-28T10:20:30.000Z')).toBe('2026-11-28T10:20')
    expect(formatDeadlineForEditor(null)).toBe('')
    expect(formatDeadlineForEditor('')).toBe('')
  })

  it('formats Chinese date and missing value', () => {
    expect(formatVoteDate(null)).toBe('未设置')
    expect(formatVoteDate(undefined)).toBe('未设置')
    const value = '2026-11-28T10:20:30.000Z'
    expect(formatVoteDate(value)).toBe(new Date(value).toLocaleString('zh-CN', { hour12: false }))
  })
})

describe('buildVoteLink', () => {
  it('builds relative path without origin', () => {
    expect(buildVoteLink('t1', 'v1')).toBe('/tournaments/t1/topic-vote?vote=v1')
  })

  it('prefixes origin when provided', () => {
    expect(buildVoteLink('t1', 'v1', 'https://example.com')).toBe(
      'https://example.com/tournaments/t1/topic-vote?vote=v1',
    )
  })
})

describe('summarizeVotes', () => {
  it('counts statuses and votes', () => {
    expect(
      summarizeVotes([
        makeVote({ status: 'open', totalVotes: 3 }),
        makeVote({ status: 'open', totalVotes: 2 }),
        makeVote({ status: 'closed', totalVotes: 5 }),
        makeVote({ status: 'draft', totalVotes: 1 }),
        makeVote({ status: 'unknown', totalVotes: 4 }),
      ]),
    ).toEqual({ total: 5, open: 2, closed: 1, draft: 1, totalVotes: 15 })
  })

  it('handles empty lists', () => {
    expect(summarizeVotes([])).toEqual({ total: 0, open: 0, closed: 0, draft: 0, totalVotes: 0 })
  })
})

describe('isDuplicateTopic', () => {
  const existing = [
    { text: '文本', affirmative: '正A', negative: '反A', sourceTopicId: 'src-1' },
    { text: '', affirmative: '正B', negative: '反B' },
  ]

  it('detects duplicate source id', () => {
    expect(isDuplicateTopic(existing, { sourceTopicId: 'src-1' })).toBe(true)
  })

  it('detects duplicate affirmative/negative pair case-insensitively', () => {
    expect(isDuplicateTopic(existing, { affirmative: ' 正b ', negative: '反b' })).toBe(true)
  })

  it('detects duplicate text', () => {
    expect(isDuplicateTopic(existing, { text: '文本' })).toBe(true)
  })

  it('returns false for a new topic', () => {
    expect(isDuplicateTopic(existing, { text: '新文本' })).toBe(false)
  })

  it('does not match when only one side is provided', () => {
    expect(isDuplicateTopic(existing, { affirmative: '正B' })).toBe(false)
  })
})

describe('topicFromLibrary', () => {
  it('maps a library item and trims values', () => {
    expect(
      topicFromLibrary({
        id: 't1',
        affirmative: ' 正方 ',
        negative: ' 反方 ',
        category: '政策辩',
      }),
    ).toEqual({
      text: '',
      affirmative: '正方',
      negative: '反方',
      sourceTopicId: 't1',
      category: '政策辩',
    })
  })

  it('uses null for empty values', () => {
    expect(topicFromLibrary({ id: 't1', affirmative: '', negative: '' })).toEqual({
      text: '',
      affirmative: null,
      negative: null,
      sourceTopicId: 't1',
      category: null,
    })
  })
})

describe('mapVoteTopicsToFormTopics', () => {
  it('returns one empty input when there are no topics', () => {
    expect(mapVoteTopicsToFormTopics([])).toEqual([{ text: '' }])
    expect(mapVoteTopicsToFormTopics(null)).toEqual([{ text: '' }])
  })

  it('maps existing topics', () => {
    expect(
      mapVoteTopicsToFormTopics([
        { text: '文本', affirmative: '正', negative: '反', sourceTopicId: 's1', category: 'c' },
      ]),
    ).toEqual([
      { text: '文本', affirmative: '正', negative: '反', sourceTopicId: 's1', category: 'c' },
    ])
  })
})

describe('normalizeVoteTopics', () => {
  it('removes empty items and duplicates, keeping order', () => {
    expect(
      normalizeVoteTopics([
        { text: ' A ' },
        { text: '' },
        { affirmative: '正', negative: '反' },
        { text: 'A' },
        { affirmative: '正', negative: '反' },
        { text: 'B' },
      ]).map((topic) => displayTopic(topic)),
    ).toEqual(['A', '正方：正 ｜ 反方：反', 'B'])
  })

  it('drops items with only one side and no text', () => {
    expect(normalizeVoteTopics([{ affirmative: '正' }, { text: '文本' }])).toEqual([
      {
        text: '文本',
        affirmative: null,
        negative: null,
        sourceTopicId: null,
        category: null,
      },
    ])
  })
})

describe('parseCsv', () => {
  it('parses simple rows and strips blank rows', () => {
    expect(parseCsv('a,b\n1,2\n\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('supports quotes, escaped quotes, commas and newlines inside fields', () => {
    expect(parseCsv('a,"b,c"\n"d""e","f\ng"')).toEqual([
      ['a', 'b,c'],
      ['d"e', 'f\ng'],
    ])
  })

  it('supports CRLF and a final row without newline', () => {
    expect(parseCsv('a,b\r\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })
})

describe('parseTopicCsvImport', () => {
  it('parses rows by header names and strips BOM', () => {
    const text =
      '\uFEFF正方立场,反方立场,分类标签,备注\n' +
      '人工智能利大于弊,人工智能弊大于利,政策辩,备注一\n' +
      '网络匿名利大于弊,网络匿名弊大于利,,\n'
    expect(parseTopicCsvImport(text)).toEqual({
      rows: [
        {
          affirmative: '人工智能利大于弊',
          negative: '人工智能弊大于利',
          category: '政策辩',
          note: '备注一',
        },
        {
          affirmative: '网络匿名利大于弊',
          negative: '网络匿名弊大于利',
          category: undefined,
          note: undefined,
        },
      ],
      invalid: 0,
      totalRows: 3,
    })
  })

  it('counts rows missing affirmative/negative as invalid', () => {
    const text = '正方,反方\n只有正方,\n,只有反方\n完整,完整反方'
    expect(parseTopicCsvImport(text)).toEqual({
      rows: [{ affirmative: '完整', negative: '完整反方', category: undefined, note: undefined }],
      invalid: 2,
      totalRows: 4,
    })
  })

  it('returns empty result when there is no data row', () => {
    expect(parseTopicCsvImport('正方,反方')).toEqual({ rows: [], invalid: 0, totalRows: 1 })
    expect(parseTopicCsvImport('')).toEqual({ rows: [], invalid: 0, totalRows: 0 })
  })

  it('treats rows as invalid when headers are missing', () => {
    expect(parseTopicCsvImport('a,b\n1,2')).toEqual({ rows: [], invalid: 1, totalRows: 2 })
  })
})

describe('buildTopicCsvTemplate', () => {
  it('includes BOM, headers and example rows', () => {
    const csv = buildTopicCsvTemplate()
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('正方立场,反方立场,分类标签,备注')
    expect(csv).toContain('人工智能利大于弊')
    expect(csv).toContain('网络匿名利大于弊')
  })
})

describe('resolveTopicVoteErrorMessage', () => {
  it('uses data.statusMessage when present', () => {
    expect(resolveTopicVoteErrorMessage({ data: { statusMessage: '后端错误' } }, '默认错误')).toBe(
      '后端错误',
    )
  })

  it('falls back for missing/invalid errors', () => {
    expect(resolveTopicVoteErrorMessage(null, '默认错误')).toBe('默认错误')
    expect(resolveTopicVoteErrorMessage({ data: {} }, '默认错误')).toBe('默认错误')
    expect(resolveTopicVoteErrorMessage({ data: { statusMessage: '' } }, '默认错误')).toBe(
      '默认错误',
    )
  })
})

describe('label maps', () => {
  it('keeps status and voter type labels', () => {
    expect(TOPIC_VOTE_STATUS_META.open).toEqual({ label: '进行中', color: 'success' })
    expect(TOPIC_VOTE_STATUS_META.closed.label).toBe('已关闭')
    expect(TOPIC_VOTER_TYPE_LABELS.debater).toBe('辩手')
    expect(TOPIC_VOTER_TYPE_LABELS.public).toBe('公开')
  })
})
