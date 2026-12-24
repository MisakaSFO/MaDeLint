import { locales } from './i18n.js'
export const addDays = (date, n) => {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function bin(map, key, total, hits) {
  if (!map.has(key)) map.set(key, { key, total: 0, hits: 0 })
  const b = map.get(key)
  b.total += total
  b.hits += hits
}

export const bands = [90, 70, 50, 30, 10, 0]
export function grade(score) {
  return score === null ? null : bands.findIndex((lower) => score >= lower)
}
export function madeScore(total, penalty) {
  if (!total) return null
  return Math.max(0, Math.round(100 * (1 - penalty / (total + 10))))
}
export function summarize(
  { rows, today, demo, usage = [] },
  { agent = '', period = 'all', strict = false, from, to } = {},
  t = locales['zh-Hans'],
) {
  const insults = [0, 0, 0],
    wordInfo = new Map()
  const agents = new Map(),
    days = new Map(),
    hours = new Map(),
    words = new Map(),
    groups = new Map()
  const monthly = new Map(),
    phrases = new Map()
  let weighted = 0,
    profanity = 0
  const year =
    period === 'year' ? today.slice(0, 4) : /^year:\d{4}$/.test(period) ? period.slice(5) : null
  const custom = period === 'custom',
    all = period === 'all'
  let start = custom ? from : all ? '' : year ? year + '-01-01' : addDays(today, 1 - Number(period))
  let end = custom ? to : year && year < today.slice(0, 4) ? year + '-12-31' : today
  const invalid = custom && (!start || !end || start > end || start < '2000-01-01' || end > '2100-12-31')
  let hits = 0,
    total = 0,
    count = 0,
    undated = 0
  for (const row of rows) {
    if (invalid || (agent && agent !== row.agent)) continue
    if (!all && (!row.d || row.d < start || row.d > end)) continue
    const n = strict ? row.strict : row.hits
    const [mild, medium, severe] = row.insults
    const penalty = (row.profanity || 0) + 2 * mild + 4 * medium + 8 * severe
    weighted += penalty
    profanity += row.profanity || 0
    if (row.d) {
      const key = row.d.slice(0, 7)
      const month = monthly.get(key) ?? { total: 0, penalty: 0 }
      month.total += row.total
      month.penalty += penalty
      monthly.set(key, month)
    }
    for (const phrase of row.repeated ?? []) {
      if (strict && !phrase.strict) continue
      const entry = phrases.get(phrase.id) ?? { ...phrase, count: 0 }
      entry.count += phrase.count
      phrases.set(phrase.id, entry)
    }
    total += row.total
    hits += n
    bin(agents, row.agent, row.total, n)
    if (row.d) {
      bin(days, row.d, row.total, n)
      bin(hours, row.h, row.total, n)
    } else undated += row.total
    row.insults.forEach((n, i) => {
      insults[i] += n
    })
    for (const { word, group, rank, count: frequency } of row.terms) {
      if (strict && group === '吐槽') continue
      count += frequency
      if (!wordInfo.has(word)) wordInfo.set(word, { group, rank })
      words.set(word, (words.get(word) || 0) + frequency)
      groups.set(group, (groups.get(group) || 0) + frequency)
    }
  }
  if (all) {
    const dates = [...days.keys()].sort()
    start = dates[0]
    end = dates.at(-1)
  }
  const score = madeScore(total, weighted)
  const comparison =
    monthly.size < 3
      ? null
      : {
          lower: [...monthly.values()].filter((m) => madeScore(m.total, m.penalty) < score).length,
          months: monthly.size,
        }
  const tokenSources = new Map()
  for (const item of usage) {
    if (!agents.has(item.agent) || (!all && (!item.d || item.d < start || item.d > end))) continue
    tokenSources.set(item.agent, (tokenSources.get(item.agent) ?? 0) + item.tokens)
  }
  const tokens = tokenSources.size ? [...tokenSources.values()].reduce((sum, n) => sum + n, 0) : null
  let favorite = null
  for (const item of phrases.values())
    if (item.count >= 2 && (!favorite || item.count > favorite.count)) favorite = item
  const range = invalid
    ? t.invalid
    : !start
      ? t.all
      : (start === end ? start : start + ' — ' + end).replaceAll('-', '.')
  const desc = (a, b) => b[1] - a[1]
  return {
    hits,
    total,
    insults,
    wordInfo,
    count,
    year,
    score,
    comparison,
    profanity,
    favorite,
    tokens,
    tokenSources,
    insultMessages: insults.reduce((sum, n) => sum + n, 0),
    undated,
    days,
    hours,
    strict,
    range,
    start,
    end,
    demo,
    invalid,
    agents: [...agents.values()],
    words: [...words].sort(desc),
    groups: [...groups].sort(desc),
  }
}

export function series({ start, end, days, hours }, hourly) {
  const bins = new Map()
  const length = days.size ? (Date.parse(end) - Date.parse(start)) / 86400000 + 1 : 0
  const years = length > 1200,
    months = length > 50
  const unit = hourly ? 'hour' : years ? 'annual' : months ? 'month' : 'day'
  if (days.size && hourly) {
    for (let h = 0; h < 24; h++)
      bin(bins, String(h).padStart(2, '0') + ':00', hours.get(h)?.total || 0, hours.get(h)?.hits || 0)
  } else if (length) {
    for (let day = start; day <= end; day = addDays(day, 1)) {
      const key = day.slice(0, years ? 4 : months ? 7 : 10)
      bin(bins, key, days.get(day)?.total || 0, days.get(day)?.hits || 0)
    }
  }
  const list = Array.from(bins.values(), (b) => ({
    ...b,
    label: hourly
      ? b.key.slice(0, 2)
      : years
        ? b.key
        : months
          ? b.key.slice(5)
          : b.key.slice(5).replace('-', '/'),
  }))
  return { unit, list, peak: list.reduce((a, b) => (!a || b.hits > a.hits ? b : a), null) }
}

export function shareData(result, withSaying = false) {
  const {
    range,
    total,
    hits,
    count,
    strict,
    undated,
    demo,
    agents,
    score,
    year,
    comparison,
    tokens,
    insultMessages,
  } = result
  const data = {
    range,
    total,
    hits,
    count,
    strict,
    undated,
    demo,
    agents: agents.length,
    score,
    year,
    comparison,
    tokens,
    insultMessages,
  }
  // The only optional field is an index into a fixed, shipped set of public phrases.
  if (withSaying && Number.isInteger(result.favorite?.publicId)) data.sayingId = result.favorite.publicId
  return data
}
