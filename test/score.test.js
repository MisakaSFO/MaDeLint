import test from 'node:test'
import assert from 'node:assert/strict'
import { lexicon, runReport } from '../src/report.js'
import { detector, createCounter } from '../src/analyze.js'
import { grade, madeScore, summarize, shareData } from '../ui/model.js'
import { sayings } from '../src/sayings.js'
import { locales } from '../ui/i18n.js'

const now = new Date('2026-12-24T12:00:00')
test('scores span 0–100, with exact inclusive grade boundaries and no empty score', () => {
  const titles = ['赛博圣人', '情绪稳定', '略失码德', '码德败坏', '祖安工程师', '不讲码德']
  for (const [i, [lo, hi]] of [
    [90, 100],
    [70, 89],
    [50, 69],
    [30, 49],
    [10, 29],
    [0, 9],
  ].entries()) {
    for (const score of [lo, hi]) {
      assert.equal(grade(score), i)
      assert.equal(locales['zh-Hans']['rank' + i], titles[i])
    }
  }
  assert.equal(grade(madeScore(0, 0)), null)
  assert.equal(madeScore(1, 0), 100)
  assert.equal(madeScore(50, 400), 0)
})
test('no penalty for complaints, one highest weight per message, filtering is independent of strict mode', () => {
  const messages = ['我服了', '卧槽', '笨蛋 卧槽', '笨蛋 蠢猪 蠢猪 卧槽', '蠢猪 操你妈 卧槽']
  const counter = createCounter(detector(lexicon))
  messages.forEach((text, i) =>
    counter.add({ agent: 'A', text, time: '2026-0' + (i + 1) + '-01T12:00:00' }),
  )
  const report = { rows: counter.rows(), today: '2026-12-24' }
  const results = messages.map((_, i) =>
    summarize(report, {
      period: 'custom',
      from: '2026-0' + (i + 1) + '-01',
      to: '2026-0' + (i + 1) + '-03',
    }),
  )
  assert.deepEqual(
    results.map((x) => x.score),
    [100, 91, 82, 64, 27],
  )
  assert.equal(summarize(report).score, 0)
  assert.equal(summarize(report, { strict: true }).score, 0)
  assert.deepEqual(summarize(report).comparison, { lower: 0, months: 5 })
  assert.equal(results[0].comparison, null)
  assert.equal(summarize(report, { agent: 'B' }).score, null)
})
test('years filter usage at its own timestamp, hide undated rows and keep missing counts distinct from zero', () => {
  const counter = createCounter(detector(lexicon))
  const usage = []
  for (const [year, tokens] of [
    [2024, 0],
    [2025, 56],
    [2026, 144],
    [null, 200],
  ]) {
    const d = year ? year + '-12-06' : ''
    counter.add({ agent: 'A', text: '卧槽', time: d ? d + 'T12:00:00' : null })
    usage.push({ agent: 'A', d, tokens })
  }
  counter.add({ agent: 'B', text: 'hi', time: now.valueOf() })
  const report = { rows: counter.rows(), usage, today: '2026-12-24' }
  assert.equal(summarize(report).tokens, 400)
  assert.equal(summarize(report, { period: 'year:2024' }).tokens, 0)
  assert.equal(summarize(report, { period: 'year:2025' }).tokens, 56)
  assert.equal(summarize(report, { period: 'year:2025' }).end, '2025-12-31')
  assert.equal(summarize(report, { period: 'year' }).tokens, 144)
  assert.equal(summarize(report, { period: 'year:2026' }).end, report.today)
  assert.equal(summarize(report, { agent: 'B' }).tokens, null)
})
test('a private favorite never goes to the aggregate report or PNG, even on opt in', () => {
  const privatePhrases = new Map()
  const counter = createCounter(detector(lexicon), privatePhrases)
  for (let i = 0; i < 3; i++) {
    for (const text of [
      'PRIVATE_ABC 这都不会？',
      '操你妈 /home/private',
      '你真笨 123456',
      'xxx@host.com 我服了',
      '又错了\nsecret',
    ]) {
      counter.add({ agent: 'A', text, time: now.getTime() })
    }
  }
  counter.add({ agent: 'A', text: '我服了', time: now.getTime() })
  const rows = counter.rows()
  assert.equal(privatePhrases.size, 1)
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE_ABC|secret|123456|host.com/)
  const r = summarize({ rows, today: '2026-12-24' })
  assert.equal(r.favorite.count, 3)
  assert.equal(privatePhrases.get(r.favorite.id), 'PRIVATE_ABC 这都不会？')
  assert.equal(summarize({ rows, today: '2026-12-24' }, { strict: true }).favorite, null)
  assert.deepEqual(shareData(r, true), shareData(r))
  assert.doesNotMatch(JSON.stringify(shareData(r, true)), /favorite|sayingId|PRIVATE_ABC|这都不会/)
})
test('fictional example produces a shareable annual review using the same rules', async () => {
  const privatePhrases = new Map()
  const report = await runReport({ demo: true, privatePhrases }, assert.fail, now)
  const result = summarize(report, { period: 'year:2026' })
  assert.equal(result.score, 17)
  assert.equal(result.insultMessages, 1327)
  assert.equal(result.tokens, 380436507)
  assert.equal(result.year, '2026')
  assert.equal(result.comparison.months, 12)
  assert.equal(result.favorite.count, 52)
  assert.equal(shareData(result).sayingId, undefined)
  assert.equal(sayings[shareData(result, true).sayingId], '我他妈让你改这个了吗？')
  assert.doesNotMatch(JSON.stringify(report), /我他妈让你改这个了吗/)
})
