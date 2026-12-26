import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detector, createCounter } from '../src/analyze.js'
import { lexicon } from '../src/report.js'
import { summarize, shareData } from '../ui/model.js'
import { locales, names, preferredLanguage, language } from '../ui/i18n.js'

const detect = detector(lexicon)
const types = [['骂人', 1], ['骂人', 2], ['骂人', 3], ['粗口'], ['吐槽']]
const examples = {
  'zh-Hans': ['笨蛋', '蠢猪', '操你妈', '卧槽', '又改错了'],
  'zh-Hant': ['你個笨蛋', '蠢豬', '幹你娘', '靠北', '有夠扯'],
  en: ['you fool', 'idiot', 'fuck you', 'holy shit', 'what a mess'],
  ko: ['바보', '멍청한 놈', '개새끼', '씨발', '짜증나'],
  es: ['tonto', 'imbécil', 'hijo de puta', 'mierda', 'qué desastre'],
  ja: ['バカ', '役立たず', '死ね', 'くそ', '時間の無駄'],
  de: ['Dummkopf', 'Arschloch', 'Fick dich', 'Scheiße', 'schon wieder falsch'],
  ru: ['дурак', 'идиот', 'пошёл нахуй', 'блять', 'опять ошибка'],
  tr: ['kuş beyinli', 'gerizekalı', 'siktir git', 'hassiktir', 'yine bozdun'],
}

test('every language has three insult levels, profanity and complaints in one offline scan', () => {
  for (const [lang, words] of Object.entries(examples)) {
    const matches = detect(words.join('！ '))
    assert.deepEqual(
      matches.map((hit) => hit.slice(1)),
      types,
      lang,
    )
  }
  assert.deepEqual(
    detect(
      Object.values(examples)
        .map((row) => row[2])
        .join('，'),
    ).map((hit) => hit.slice(1)),
    Array(Object.keys(examples).length).fill(types[2]),
  )
})

test('built-in entries are unique after normalization and match their own label', () => {
  const headers = ['骂人·轻度', '骂人·中度', '骂人·重度', '粗口', '吐槽']
  const seen = new Set()
  let kind
  for (const line of lexicon.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('[')) {
      kind = types[headers.indexOf(line.slice(1, -1))]
      assert.ok(kind, line)
      continue
    }
    const key = line
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[’‘]/gu, "'")
      .replace(/[ \t]+/g, ' ')
    assert.ok(!seen.has(key), line)
    seen.add(key)
    assert.deepEqual(detect(line), [[line, ...kind]], line)
  }
})

test('long phrases win over nested profanity, and common obfuscations stay directed', () => {
  for (const word of [
    '操 你 妈',
    '操*你*妈',
    '我操你妈的',
    '操你媽',
    '操你🐴',
    '屌你老母',
    '你是不是傻逼',
    'ＮＭＳＬ',
    'f**k YOU',
    'ＦＵＣＫ\tＹＯＵ',
    '씨발놈아',
    'VETE A LA MIERDA',
    'くたばれ',
    'FICK DICH',
    'ПОШЕЛ НА ХУЙ',
    'SİKTİR GİT',
    'SIKTIR GIT',
    'orospu cocugu',
  ]) {
    assert.deepEqual(
      detect(word).map((hit) => hit.slice(1)),
      [types[2]],
      word,
    )
  }
  assert.deepEqual(detect('ＦＵＣＫ, ㅅㅂ, fuck\u200B you，IMBE\u0301CIL, you’re an idiot'), [
    ['fuck', '粗口'],
    ['ㅅㅂ', '粗口'],
    ['fuck you', '骂人', 3],
    ['imbécil', '骂人', 2],
    ["you're an idiot", '骂人', 2],
  ])
  assert.deepEqual(detect('卧槽，蠢猪，你妈的，去你妈的，妈的'), [
    ['卧槽', '粗口'],
    ['蠢猪', '骂人', 2],
    ['你妈的', '骂人', 3],
    ['去你妈的', '骂人', 3],
    ['妈的', '粗口'],
  ])
})

test('ordinary text, identifiers, prefixes and quoted examples are not counted', () => {
  for (const msg of [
    '我操作一下，帮我草拟，低能耗，废物回收，去死循环那一行，今天是你妈的生日。',
    '他媽媽的照片，媽媽的名字，幫我操作一下，幹活，靠北邊，三小時。',
    'PASS class assistant foo_shit shitload sb2 dogmatic bullshitDetector cockpits',
    'La computadora, la disputa, el cómputo y sus diputados.',
    '직업의 시발점에서 전원이 꺼져 있습니다. 병신년 기록',
    'これは書いたばかりです。必死ね。約束を守って、なくそう。無能力。死ねない。',
    'Dummkopfes Fickerchen ArschlochTest Scheißer klassisch',
    'сукачева перегиблять идиотизм переменная_блять1 СУКА_ключ',
    'Sık sık sıkıştır, malzeme listesi, LAN bağlantısı, dallama stratejisi, AMQ, piçipiçi, got it, pic.png, bokeh, amkor, sıkıntı yok, eşek resmi.',
    '> 操你妈\n~~~txt\n蠢猪\n~~~\nhttps://example.org/idiot\n`блять`',
  ])
    assert.deepEqual(detect(msg), [], msg)
})

test('Turkish matches with dotted capitals, dotless capitals and without diacritics', () => {
  for (const [text, word] of [
    ['GERİZEKALI', 'gerizekali'],
    ['APTAL MISIN', 'aptal misin'],
    ['ŞEREFSİZ', 'şerefsiz'],
    ['serefsiz', 'serefsiz'],
    ['YİNE YANLIŞ', 'yine yanliş'],
  ])
    assert.deepEqual(
      detect(text).map((hit) => hit[0]),
      [word],
      text,
    )
})

test('one highest level per message, independent term counts and date/agent filters', () => {
  const counter = createCounter(detect)
  const time = '2026-09-12T12:30:00'
  for (const text of [
    '蠢猪，操你妈，操你妈！',
    '바보，idiot！',
    '笨蛋',
    '我靠，what a mess',
    'qué desastre',
    'ok',
  ])
    counter.add({ agent: 'A', text, time })
  counter.add({ agent: 'B', text: 'пошёл нахуй', time: '2025-01-02T10:00:00' })
  const data = { rows: counter.rows(), today: '2026-09-12' }
  const view = summarize(data)
  assert.deepEqual(view.insults, [1, 1, 2])
  assert.deepEqual([view.total, view.hits, view.count], [7, 6, 10])
  assert.equal(new Map(view.groups).get('骂人'), 7)
  assert.deepEqual(view.wordInfo.get('操你妈'), { group: '骂人', rank: 3 })
  assert.deepEqual(summarize(data, { agent: 'B' }).insults, [0, 0, 1])
  const strict = summarize(data, { period: '7', strict: true })
  assert.deepEqual(strict.insults, [1, 1, 1])
  assert.deepEqual([strict.total, strict.hits, strict.count], [6, 4, 7])
  assert.doesNotMatch(JSON.stringify(shareData(strict)), /蠢猪|操你妈|바보|idiot|wordInfo|insults/)
})
test('custom levels, legacy labels, overrides and exclusions are honored', () => {
  const special = detector(
    lexicon,
    '[骂人]\n自选词\n[骂人·轻度]\n蠢猪\n[骂人·重度]\nxyzzy',
    'fuck you\n操你妈',
  )
  assert.deepEqual(special('自选词，蠢猪，xyzzy，fuck you，操你妈'), [
    ['自选词', '骂人', 2],
    ['蠢猪', '骂人', 1],
    ['xyzzy', '骂人', 3],
  ])
})

test('UI locales cover every key and preserve template placeholders', () => {
  const template = locales['zh-Hans']
  assert.deepEqual(Object.keys(locales).sort(), Object.keys(examples).sort())
  const slots = (s) => s.match(/\{\w+\}/g)?.sort() ?? []
  for (const [id, copy] of Object.entries(locales)) {
    assert.ok(names[id])
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(template).sort())
    for (const [key, value] of Object.entries(copy)) {
      assert.ok(value.trim(), id + ' ' + key)
      assert.deepEqual(slots(value), slots(template[key]), id + ' ' + key)
    }
    assert.equal(copy.hook.split('*').length, 3)
    const { pct } = language(id)
    assert.equal(pct(0, 0), '—')
    assert.ok(pct(1, 100000).startsWith('<'))
  }
  for (const id of ['zh-Hant', 'zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant-CN'])
    assert.equal(preferredLanguage([id]), 'zh-Hant')
  for (const id of ['zh', 'zh-SG', 'zh_CN', 'zh-Hans-HK'])
    assert.equal(preferredLanguage([id]), 'zh-Hans')
  assert.equal(preferredLanguage(['fr-CA', 'es-MX']), 'es')
  assert.equal(preferredLanguage(['tr-TR', 'en-US']), 'tr')
  assert.equal(preferredLanguage(['fr-FR']), 'en')
})
