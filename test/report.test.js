import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCounter, detector } from '../src/analyze.js'
import { lexicon, runReport } from '../src/report.js'
import { shareData, summarize, series } from '../ui/model.js'

test('avoid identifiers, quotes, code, binary data and overlaps, support Unicode and extra terms', () => {
  const detect = detector(lexicon, 'f.oo\n自定义词', '他妈的\nholy shit')
  const input =
    'ＳＨＩＴ 我服了，他妈的 holy shit, 什么垃圾 foo_shit \n> shit\nhttps://url.test/shit\n~~~sh\nshit\n~~~\n' +
    'xi_sb bugwtf 操作系统 我日本的朋友 妈妈的 手机靠近 \u0060fuck\u0060\n\u0089\u0082\u0001 SB TMD\n自定义词 F.OO'
  assert.deepEqual(detect(input), [
    ['shit', '粗口'],
    ['我服了', '吐槽'],
    ['什么垃圾', '吐槽'],
    ['自定义词', '自定义'],
    ['f.oo', '自定义'],
  ])
  assert.deepEqual(detect('WHAT  THE\tFUCK!'), [['what the fuck', '粗口']])
})
function fixture() {
  const counter = createCounter(detector(lexicon))
  const time = '2026-09-01T12:00:00'
  counter.add({ agent: 'alpha', text: '我服了 private-message', time })
  counter.add({ agent: 'alpha', text: '我服了 卧槽 卧槽', time })
  counter.add({ agent: 'beta', text: 'ordinary prompt', time: null })
  counter.add({ agent: 'beta', text: '又错了', time: '2025-09-11T13:00:00' })
  return { rows: counter.rows(), today: '2026-09-01', demo: false }
}
test('per-message counts, missing time, no original text, strict and date filters', () => {
  const report = fixture()
  assert.doesNotMatch(JSON.stringify(report), /private-message|ordinary prompt/)
  const view = summarize(report)
  assert.deepEqual([view.hits, view.total, view.count, view.undated], [3, 4, 5, 1])
  assert.deepEqual(summarize(report, { strict: true }).words, [['卧槽', 2]])
  assert.equal(summarize(report, { strict: true }).hits, 1)
  assert.equal(summarize(report, { agent: 'alpha' }).total, 2)
  assert.equal(summarize(report, { period: '30' }).total, 2)
  assert.equal(summarize(report, { period: 'custom', from: '2025-09-01', to: '2025-09-30' }).hits, 1)
  assert.ok(summarize(report, { period: 'custom', from: '', to: '' }).invalid)
  assert.equal(series(view, true).list.length, 24)
  assert.equal(series(view, false).list.length, 13)
  assert.equal(series(view, false).peak.hits, 2)
})
test('poster receives only aggregate metrics', () => {
  const result = summarize(fixture())
  assert.deepEqual(shareData(result), {
    hits: 3,
    total: 4,
    count: 5,
    agents: 2,
    year: null,
    score: 93,
    comparison: null,
    tokens: null,
    insultMessages: 0,
    strict: false,
    demo: false,
    range: '2025.09.11 — 2026.09.01',
    undated: 1,
  })
})
test('demo is deterministic and independent from the filesystem', async () => {
  const report = await runReport({ demo: true }, assert.fail, new Date('2026-12-23T12:00:00'))
  assert.equal(summarize(report).total, 4698)
  assert.equal(report.demo, true)
})
