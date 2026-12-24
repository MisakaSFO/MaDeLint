import { dateOf, dayOf } from './analyze.js'

// Only accept recorded token counts. Never infer usage from text or tool output.
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null)
function tokens(usage, format) {
  if (!usage || typeof usage !== 'object') return null
  const total = count(usage.total_tokens) ?? count(usage.totalTokens) ?? count(usage.total)
  if (total !== null) return total
  const input =
    count(usage.inputTokens) ??
    count(usage.input_tokens) ??
    count(usage.prompt_tokens) ??
    count(usage.input)
  const output =
    count(usage.outputTokens) ??
    count(usage.output_tokens) ??
    count(usage.completion_tokens) ??
    count(usage.output)
  if (input === null || output === null) return null
  if (format === 'dsh')
    return count(
      input + output + (count(usage.cacheReadTokens) ?? 0) + (count(usage.cacheWriteTokens) ?? 0),
    )
  // Cached prompt counts nested in input details are subsets, as are reasoning counts.
  return count(
    input +
      output +
      (count(usage.cache_creation_input_tokens) ?? 0) +
      (count(usage.cache_read_input_tokens) ?? 0),
  )
}

// One collector per file. Its data is discarded with skipped subagent sessions or incomplete reads.
export function usageReader(format, fileId) {
  let session = fileId,
    cumulative = 0,
    fork = false
  const events = new Map()
  function accept(row, sessionId) {
    if (row.type === 'session_meta' || row.type === 'session') {
      session = sessionId ?? row.payload?.id ?? row.id ?? session
      cumulative = 0
      fork = Boolean(row.payload?.forked_from_id)
    }
    if (
      row.isSidechain ||
      row.isMeta ||
      row.isSynthetic ||
      row.isApiErrorMessage ||
      row.parent_tool_use_id
    )
      return
    let time = row.timestamp ?? row.createdAt ?? row.time_created ?? row.ts ?? row.time?.created
    let value, id
    if (format === 'codex') {
      if (row.type !== 'event_msg' || row.payload?.type !== 'token_count') return
      const info = row.payload.info
      const total = tokens(info?.total_token_usage)
      const last = tokens(info?.last_token_usage)
      if (total !== null) {
        if (total <= cumulative) return
        value = cumulative === 0 && fork ? Math.min(last ?? 0, total) : total - cumulative
        cumulative = total
        id = ['codex', session, total]
      } else if (last !== null && time != null) {
        value = last
        id = ['last', session, time, last]
      } else return
    } else {
      const m = row.message && typeof row.message === 'object' ? row.message : row
      if (!['assistant', 'model', 'gemini'].includes(m.role ?? row.role ?? row.type)) return
      const usage = m.usage ?? m.tokens ?? row.usage ?? row.tokens
      value = tokens(usage, format)
      time ??= m.timestamp ?? m.time?.created
      const mid = m.id ?? row.id ?? row.uuid ?? row.requestId
      if (mid != null)
        id = [
          'message',
          ['dsh', 'buddy', 'glmcode'].includes(format) ? (sessionId ?? session) : null,
          mid,
        ]
      else if (time != null) id = ['event', sessionId ?? session, time, value]
      else return
    }
    if (value === null || value === undefined) return
    const key = JSON.stringify(id)
    // Streaming and file mirrors can repeat a response. Keep the largest snapshot.
    if (!events.has(key) || events.get(key).value < value) events.set(key, { time, value })
  }
  return { accept, events }
}

export function usageTotals() {
  const totals = new Map()
  function add(agent, time, value) {
    const when = dateOf(time),
      d = when ? dayOf(when) : ''
    const key = JSON.stringify([agent, d])
    if (!totals.has(key)) totals.set(key, { agent, d, tokens: 0 })
    totals.get(key).tokens += value
  }
  return { add, rows: () => [...totals.values()] }
}
