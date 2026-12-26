import { randomUUID } from 'node:crypto'
import { sayings } from './sayings.js'

const normalized = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    // Turkish İ lowercases to i plus a combining dot.
    .replace(/i\u0307/gu, 'i')
    .replace(/[’‘]/gu, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/gu, '')

const entries = (s) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim().replace(/[ \t]+/g, ' '))
    .filter((x) => x && !x.startsWith('#'))
const levels = ['骂人·轻度', '骂人·中度', '骂人·重度']
const western = /[\p{Script=Latin}\p{Script=Cyrillic}\p{M}\d_]/u

// Guard short terms that also occur inside common neutral expressions.
function collision(text, start, end, word) {
  const next = text[end] || ''
  const prev = text[start - 1] || ''
  switch (word) {
    case '操':
    case '幹':
    case '淦':
    case '艹':
    case '썅':
      return /[\p{L}\p{N}_]/u.test(prev + next)
    case '靠北':
      return /[京面方边邊侧側部走站]/.test(next) || /[向依紧緊]/.test(prev)
    case '三小':
      return /[时時组組区區分]/.test(next) || /[二第前后後]/.test(prev)
    case '無能':
      return next === '力'
    case '低能':
      return /[耗量源级級見见]/.test(next)
    case '你是猪':
    case '你是豬':
      return /[肉年]/.test(next)
    case '沙雕':
      return /[像塑展艺术藝]/.test(next)
    case '병신':
      return next === '년'
    case '꺼져':
      return /^(서|도|요|야|있| 있| 버|버렸|가|진)/.test(text.slice(end, end + 2))
    case '죽어':
      return /^(서|도|요|야|있| 있|가|간|나|버렸)/.test(text.slice(end, end + 2))
    case '뒤져':
      return /^(서|보| 보|도|요|야)/.test(text.slice(end, end + 2))
    case 'puta madre':
      return text.slice(start - 3, start) === 'de '

    case '我操':
      return /[作控纵縱练練心办辦持盘盤刀劳勞场場]/.test(next)
    case '我日':
      return /[本常程志期历誌曆報报]/.test(next)
    case '我擦':
      return /[除掉拭干乾亮去]/.test(next)
    case '我靠':
      return /[近着边邊右左前后後背]/.test(next)
    case '我草':
      return /[稿拟擬]/.test(next)
    case '妈的':
    case '媽的':
      if (/[妈媽爸舅姑姨]/.test(prev)) return true
    // fall through for family contexts
    case '你妈的':
    case '你媽的':
    case '他妈的':
    case '他媽的':
    case '她妈的':
    case '她媽的':
      return /^(生日|名字|电话|電話|手机|手機|地址|照片|年龄|年齡|身体|身體|病历|病歷|账号|帳號|朋友|家人)/.test(
        text.slice(end, end + 2),
      )
    case '他妈':
    case '他媽':
      return /[妈媽爸亲親姓叫在是和跟说說]/.test(next)
    case '我服了':
      return /[药藥]/.test(next)
    case '去死':
      return /[循锁鎖重角码碼活]/.test(next)
    case '废物':
    case '廢物':
      return /[利处處回管分排清收]/.test(next) || /[险險弃棄]/.test(prev)
    case '시발':
      return /[점역지차]/.test(next)
    case '死ね':
    case '死ねばいい':
      return prev === '必' || /[なるま]/.test(next)
    case 'くそ':
      return /[や約]/.test(prev) || /[うく]/.test(next) || text.startsWith('まじめ', end)
    case 'ばか':
      return /[りらす]/.test(next)
    case '傻比':
      return next === '较' || next === '較'
    default:
      return false
  }
}

export function detector(source, extra = '', ignore = '') {
  // A trie keeps longest-phrase matching independent of dictionary order and size.
  const root = new Map()
  function insert(word, group) {
    const key = normalized(word)
    if (!key) return
    let node = root
    for (let i = 0; i < key.length; i++) {
      if (!node.has(key[i])) node.set(key[i], new Map())
      node = node.get(key[i])
    }
    const rank = group === '骂人' ? 2 : levels.indexOf(group) + 1
    // Keep the dictionary spelling (not the message text), including Korean jamo.
    const display = word.toLowerCase()
    node.entry = {
      key,
      hit: !group ? null : rank ? [display, '骂人', rank] : [display, group],
      left: western.test(key[0]),
      right: western.test(key.at(-1)),
    }
  }
  let group = '自定义'
  for (const line of entries(source + '\n[自定义]\n' + extra)) {
    if (line.startsWith('[') && line.endsWith(']')) group = line.slice(1, -1)
    else insert(line, group)
  }
  // An ignored phrase also consumes the shorter terms it contains.
  for (const word of entries(ignore)) insert(word, null)
  return (text) => {
    // Ignore pasted binary lines and fenced code, retaining the surrounding prompt.
    let fence = ''
    const cleaned = normalized(
      text
        .split(/\r?\n/)
        .filter((line) => {
          const block = line.match(/^\s*(`{3,}|~{3,})/)
          if (block) {
            if (!fence) fence = block[1]
            else if (block[1].startsWith(fence)) fence = ''
            return false
          }
          if (fence || /^\s*>/.test(line)) return false
          const controls = line.match(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ufffd]/g)
          return !controls || controls.length < 3
        })
        .join('\n'),
    )
      .replace(/`[^`\n]+`/g, ' ')
      .replace(/https?:\/\/[^\s<>]+/gu, ' ')
      .replace(/([操草艹肏日干幹])[ *·.]*你[ *·.]*([妈媽娘马馬🐴])/gu, '$1你$2')
    const hits = []
    for (let start = 0; start < cleaned.length; start++) {
      let node = root.get(cleaned[start])
      let match, end
      for (let j = start + 1; node; j++) {
        const entry = node.entry
        if (
          entry &&
          !(entry.left && western.test(cleaned[start - 1] || '')) &&
          !(entry.right && western.test(cleaned[j] || ''))
        ) {
          match = entry
          end = j
        }
        node = node.get(cleaned[j])
      }
      if (!match) continue
      if (match.hit && !collision(cleaned, start, end, match.key)) hits.push(match.hit)
      start = end - 1
    }
    return hits
  }
}

export function dateOf(value) {
  if (value == null || value === '') return null
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) value = Number(value)
  if (typeof value === 'number' && value < 1e11) value *= 1000
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const date = new Date(value)
  return date.getFullYear() >= 2000 && date.getFullYear() <= 2100 ? date : null
}
export function dayOf(date) {
  const pad = (x) => String(x).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}

const phraseKey = (value) =>
  normalized(value)
    .trim()
    .replace(/[?!.。…]+$/u, '')
const publicIndex = new Map(sayings.map((s, i) => [phraseKey(s), i]))

// Short repeated messages are available locally on explicit reveal. The report only gets opaque IDs.
export function createCounter(detect, privatePhrases) {
  const buckets = new Map(),
    phrases = new Map()
  function remember(text, bucket, strict) {
    if (!privatePhrases) return
    const line = text.trim()
    if (line.length > 80 || line.length < 3 || /[\n\r\x60@/\\<>{}=]|\d{5}|[a-zA-Z0-9_-]{20}/u.test(line))
      return
    const key = phraseKey(line)
    if (!key) return
    if (!phrases.has(key)) phrases.set(key, { line, strict, count: 0, publicId: publicIndex.get(key) })
    const phrase = phrases.get(key)
    phrase.count++
    bucket.phrases.set(phrase, (bucket.phrases.get(phrase) ?? 0) + 1)
  }
  function add({ agent, time, text }) {
    const when = dateOf(time)
    const d = when ? dayOf(when) : '',
      h = when ? when.getHours() : -1
    const key = JSON.stringify([agent, d, h])
    if (!buckets.has(key))
      buckets.set(key, {
        agent,
        d,
        h,
        total: 0,
        hits: 0,
        strict: 0,
        insults: [0, 0, 0],
        profanity: 0,
        phrases: new Map(),
        terms: new Map(),
      })
    const bucket = buckets.get(key)
    bucket.total++
    const matches = detect(text)
    if (!matches.length) return
    bucket.hits++
    const strict = matches.some(([, group]) => group !== '吐槽')
    if (strict) bucket.strict++
    remember(text, bucket, strict)
    let highest = 0
    for (const [word, group, rank = 0] of matches) {
      highest = Math.max(highest, rank)
      if (!bucket.terms.has(word)) bucket.terms.set(word, { word, group, rank, count: 0 })
      bucket.terms.get(word).count++
    }
    if (highest) bucket.insults[highest - 1]++
    else if (matches.some(([, group]) => group === '粗口')) bucket.profanity++
  }
  function rows() {
    return Array.from(buckets.values(), ({ terms, phrases, ...bucket }) => {
      const repeated = []
      for (const [phrase, count] of phrases) {
        if (phrase.count < 2) continue
        if (!phrase.id) {
          phrase.id = randomUUID()
          privatePhrases.set(phrase.id, phrase.line)
        }
        repeated.push({ id: phrase.id, count, strict: phrase.strict, publicId: phrase.publicId })
      }
      return { ...bucket, terms: [...terms.values()], ...(repeated.length ? { repeated } : {}) }
    })
  }
  return { add, rows }
}
