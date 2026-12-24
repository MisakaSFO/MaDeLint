import { readFileSync } from 'node:fs'
import { createCounter, detector, dayOf } from './analyze.js'
import { usageTotals } from './usage.js'
import { scan } from './scan.js'

export const lexicon = readFileSync(new URL('./lexicon.txt', import.meta.url), 'utf8')

export async function runReport(options, progress, now = new Date()) {
  const { demo = false, dict, ignore } = options
  const read = (path) => (path ? readFileSync(path, 'utf8') : '')
  const counter = createCounter(detector(lexicon, read(dict), read(ignore)), options.privatePhrases)
  const usage = usageTotals()
  let coverage
  if (demo) {
    const fixture = sample(now)
    coverage = fixture.coverage
    fixture.messages.forEach((message, i) => {
      counter.add(message)
      usage.add(message.agent, message.time, 60000 + ((i * 7919) % 42000))
    })
  } else {
    const result = await scan({ ...options, onMessage: counter.add, onUsage: usage.add, progress })
    coverage = result.coverage
  }
  return {
    rows: counter.rows(),
    usage: usage.rows(),
    coverage,
    demo,
    today: dayOf(now),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
}

export function sample(now = new Date()) {
  const messages = [],
    coverage = []
  let seed = 2026
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // A fictional high-heat year. Generate messages, then run the ordinary detector and scoring code.
  const pool = []
  function repeat(n, choices) {
    for (let i = 0; i < n; i++) pool.push(choices[i % choices.length])
  }
  repeat(820, [
    '笨蛋',
    '傻帽',
    'バカ',
    '바보',
    '阿呆',
    '笨比',
    'ばか',
    'アホ',
    '馬鹿',
    'あほ',
    '你太菜',
    '笨死了',
    '你真笨',
    '蠢死了',
    '太蠢',
    '你真蠢',
    '你個笨蛋',
    '你怎麼這麼笨',
    'you fool',
    'tonto',
    'du depp',
    'дурак',
  ])
  repeat(460, [
    '蠢猪',
    '蠢豬',
    '蠢蛋',
    '废物',
    'idiot',
    'Arschloch',
    '白痴',
    'imbécil',
    'идиот',
    '役立たず',
    '멍청한 놈',
    '你真是个垃圾',
  ])
  repeat(47, [
    '操你妈',
    '幹你娘',
    'fuck you',
    '개새끼',
    'hijo de puta',
    '死ね',
    'fick dich',
    'пошёл нахуй',
  ])
  repeat(52, ['我他妈让你改这个了吗？'])
  repeat(167, [
    '又错了',
    '我服了',
    '太离谱了',
    '你在搞什么',
    '又錯了',
    'what a mess',
    '짜증나',
    'qué desastre',
    '時間の無駄',
    'schon wieder falsch',
    'опять ошибка',
  ])
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const days = Math.min(
    365,
    Math.floor(
      (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) /
        86400000,
    ) + 1,
  )
  const weighted = []
  for (const [name, total, ratio] of [
    ['Codex', 1820, 0.04],
    ['Claude Code', 1265, 0.022],
    ['Cursor', 804, 0.067],
    ['Gemini CLI', 405, 0.03],
    ['OpenCode', 279, 0.024],
    ['Copilot CLI', 125, 0.02],
  ]) {
    coverage.push({ name, total, id: 'demo', files: 1, opaque: 0, errors: 0, invalid: 0 })
    for (let i = 0; i < total; i++) {
      const when = new Date(now)
      when.setDate(when.getDate() - Math.floor(random() * days))
      when.setHours(Math.floor(9 + random() * 15), 0, 0, 0)
      const message = { agent: name, time: when.getTime(), text: '帮我看一下这段代码' }
      messages.push(message)
      weighted.push({ message, order: random() / (ratio * (when.getMonth() % 3 === 0 ? 1.3 : 1)) })
    }
  }
  weighted.sort((a, b) => a.order - b.order)
  pool.forEach((text, i) => {
    weighted[i].message.text = text
  })
  return { messages, coverage, demo: true }
}
