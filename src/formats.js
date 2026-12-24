// Format readers receive plain parsed records. Only return user input, never tool output.
export function content(value) {
  if (typeof value === 'string') return value
  if (Array.isArray(value))
    return value
      .map((part) => {
        if (typeof part === 'string') return part
        if (
          part &&
          (!part.type || ['input_text', 'text', 'TEXT'].includes(part.type)) &&
          !part.thought &&
          !part.synthetic &&
          typeof part.text === 'string'
        )
          return part.text
        return ''
      })
      .filter(Boolean)
      .join('\n')
  if (Array.isArray(value?.parts)) return content(value.parts)
  if (value && (!value.type || value.type === 'text') && typeof value.text === 'string')
    return value.text
  return ''
}

export function clean(text) {
  let s = text.trim()
  if (!s) return ''
  const query = s.match(/<user_query>([\s\S]*?)<\/user_query>/i)
  if (query) s = query[1].trim()
  if (/^# (Context from my IDE|Files mentioned)/i.test(s))
    s = s.split(/#+ My request for Codex\s*:?\s*/i)[1] || ''
  s = s
    .replace(
      /<(system-reminder|environment_context|ide_opened_file|ide_selection|skill|codex_internal_context|hook_prompt|local-command-caveat|additional_data|environment_details|image|file_attachment)\b[^>]*>[\s\S]*?<\/\1>/gi,
      '',
    )
    .replace(/^\[(Image|Screenshot)(?: #?\d+)?\]\s*/gim, '')
    .trim()
  if (
    /^(?:# AGENTS\.md instructions|This session is being continued from a previous conversation|\[Request interrupted|<(?:environment_context|task-notification|command-name|command-message|local-command-stdout|turn_aborted|permissions instructions|subagent_notification|system_instruction|send_user_message_question_reply|hook_prompt|instructions|INSTRUCTIONS|user_instructions|codex_internal_context|ide_opened_file|context|system-reminder|image\b|\/image>))/i.test(
      s,
    )
  )
    return ''
  return s
}

const timeOf = (x) =>
  x?.timestampMs ??
  x?.timestamp ??
  x?.created_at ??
  x?.create_time ??
  x?.createTime ??
  x?.createdAt ??
  x?.created ??
  x?.ts ??
  x?._audit_timestamp ??
  x?.time?.created ??
  x?.time
function prompt(value, ...records) {
  const text = clean(content(value))
  if (!text) return
  const time = records.map(timeOf).find((t) => t != null)
  const id = records
    .map((x) => x?.uuid ?? x?.id ?? x?.requestId)
    .find((x) => typeof x === 'string' || typeof x === 'number')
  return { text, time, id }
}
function generic(r) {
  if (
    !r ||
    r.isMeta ||
    r.isSidechain ||
    r.isCompactSummary ||
    r.parent_tool_use_id ||
    r.toolUseResult ||
    r.isApiErrorMessage ||
    r.isSynthetic ||
    r.metadata?.is_user_system_message ||
    r.metadata?.is_visually_hidden_from_conversation
  )
    return
  const m = r.message && typeof r.message === 'object' ? r.message : r
  const role = m.role ?? m.author?.role ?? m.sender ?? r.role ?? r.type
  if (!['user', 'human', 'USER', 'USER_EXPLICIT', 'USER_INPUT', 'Human', 'User', '用户'].includes(role))
    return
  if (
    Array.isArray(m.content) &&
    m.content.some((x) => x?.type === 'tool_result' || x?.functionResponse)
  )
    return
  if (
    r.provenance === 'system' ||
    ['agent_message', 'agent_mention', 'agent_bootstrap', 'notification', 'cron'].includes(r.subtype)
  )
    return
  return prompt(
    m.contentParts ??
      m.parts ??
      (m.content?.length === 0 ? m.text : m.content) ??
      m.text ??
      m.display ??
      m.message ??
      m.input,
    r,
    m,
  )
}

function codex(r, state) {
  const p = r.payload
  if (!p) return
  if (r.type === 'session_meta') {
    if (p.source?.subagent || p.source === 'subagent' || p.thread_source?.subagent || p.agent_nickname)
      state.skip = true
    state.session = p.id ?? p.session_id
    return
  }
  if (r.metadata?.inherited_user_message) return
  // New versions emit completed items, older versions emit user_message events.
  // Both may be mirrored as response_item, alongside injected environment context.
  if (r.type === 'event_msg' && p.type === 'item_completed' && p.item?.type === 'UserMessage') {
    state.put(prompt(p.item.content, p.item, r), 3)
  } else if (r.type === 'event_msg' && p.type === 'user_message') {
    state.put(prompt(p.message ?? p.content, p, r), 2)
  } else if (r.type === 'response_item' && p.type === 'message' && p.role === 'user') {
    state.put(prompt(p.content, p, r), 1)
  }
}

function dsh(r, state, onUsage) {
  if (r.type === 'session') {
    state.session = r.id
    state.skip = r.origin === 'subagent' || r.delegationDepth > 0
    state.inherited = r.inheritedEventCount ?? r.inheritedCount ?? 0
    return
  }
  if (!r.data || r.seq < state.inherited) return
  const m = r.data.message ?? r.data
  if (r.type === 'user/message' && m.role === 'user' && m.source?.kind === 'user') {
    state.put(prompt(m.content, m, { id: r.seq, timestamp: timeOf(r) }))
  } else if (r.type === 'assistant/message' && m.role === 'assistant') {
    onUsage?.(
      {
        role: 'assistant',
        id: m.id ?? m.source?.replayState?.response?.responseId ?? r.seq,
        timestamp: timeOf(r) ?? timeOf(m),
        usage: r.data.usage,
      },
      state.session,
    )
  } else if (r.type === 'compaction/summary') {
    onUsage?.(
      { role: 'assistant', id: r.data.compactionId ?? r.seq, timestamp: timeOf(r), usage: r.data.usage },
      state.session,
    )
  }
}

function buddy(r, state, onUsage) {
  const m = r.message ?? r
  const provider = r.providerData ?? m.providerData
  state.session = r.sessionId ?? r.session_id ?? state.session
  if (
    [r, m, provider].some(
      (x) =>
        x &&
        (x.skipRun ||
          x.isMeta ||
          x.isCompactInternal ||
          x.isSummary ||
          x.isCompacted ||
          x.isSubAgent ||
          x.isSidechain ||
          x.isSynthetic),
    )
  )
    return
  const role = r.role ?? m.role ?? r.type
  if (['message', 'user'].includes(r.type) && role === 'user') {
    const item = generic({ ...r, message: { ...m, role, content: r.content ?? m.content } })
    if (item && !/^<teammate-message\b/i.test(item.text)) state.put(item)
  } else if (r.type === 'function_call' || role === 'assistant') {
    onUsage?.(
      {
        role: 'assistant',
        id: provider?.messageId ?? m.id ?? r.id,
        timestamp: timeOf(r) ?? timeOf(m),
        usage: provider?.usage ?? provider?.rawUsage ?? m.usage ?? r.usage,
      },
      state.session,
    )
  }
}

function vscode(r, state) {
  // Read only the requests subtree of VS Code's append-only object mutation log.
  if (r.kind === 0 || r.requests) {
    state.requests = (r.v ?? r).requests?.slice() ?? []
    return
  }
  const k = r.k
  if (!Array.isArray(k) || k[0] !== 'requests') return
  if (k.length === 1) {
    if (r.kind === 3) state.requests = []
    else if (r.kind === 2) {
      if (Number.isInteger(r.i) && r.i >= 0) state.requests.length = Math.min(r.i, state.requests.length)
      if (Array.isArray(r.v)) state.requests.push(...r.v)
    } else if (Array.isArray(r.v)) state.requests = r.v.slice()
  } else if (Number.isInteger(k[1]) && k[1] >= 0 && k[1] <= state.requests.length) {
    const i = k[1]
    if (k.length === 2) state.requests[i] = r.v
    else if (['message', 'timestamp', 'requestId'].includes(k[2])) {
      const req = (state.requests[i] ??= {})
      if (k.length === 3) req[k[2]] = r.v
      else if (k[2] === 'message' && k[3] === 'text') req.message = { text: r.v }
    }
  }
}

export function reader(format, onUsage) {
  // Store only candidate prompts while choosing the most authoritative representation.
  const result = new Map()
  let seq = 0,
    priority = 0
  const state = {
    requests: [],
    skip: false,
    put(item, rank = 1) {
      if (!item || rank < priority) return
      if (rank > priority) {
        priority = rank
        result.clear()
      }
      if (state.session != null) item.session = state.session
      result.set(item.id == null ? ++seq : JSON.stringify([item.session, item.id]), item)
    },
    accept(r) {
      if (!r || typeof r !== 'object' || state.skip) return
      if (Array.isArray(r)) {
        for (const row of r) state.accept(row)
        return
      }
      if (format === 'dsh') return dsh(r, state, onUsage)
      if (format === 'buddy') return buddy(r, state, onUsage)
      if (format === 'glmcode' && !r.role && !r.message) {
        // The CLI stores multiple sessions keyed by project/session in one JSON object.
        if (Array.isArray(r.messages)) {
          state.session = r.id ?? r.sessionId
          return state.accept(r.messages)
        }
        for (const [key, session] of Object.entries(r.sessions ?? r)) {
          if (!Array.isArray(session?.messages)) continue
          state.session = session.id ?? session.sessionId ?? key
          state.accept(session.messages)
        }
        return
      }
      onUsage?.(r, state.session)
      if (format === 'history') {
        const value = r.display ?? r.text
        const session = r.sessionId ?? r.session_id
        if (
          typeof value !== 'string' ||
          !session ||
          /^\s*(?:\/\w[\w:-]*(?:\s|$)|\[Pasted text #\d+[^\]]*\]\s*$)/i.test(value)
        )
          return
        state.session = session
        state.put(prompt(value, r))
        return
      }
      if (format === 'claude' && (r.sessionId || r.session_id))
        state.session = r.sessionId ?? r.session_id
      if (format === 'codex') return codex(r, state)
      if (format === 'vscode') return vscode(r, state)
      if (format === 'cline') {
        if (
          r.type === 'say' &&
          ['task', 'user_feedback', 'user_feedback_diff'].includes(r.say) &&
          !r.partial
        )
          state.put(prompt(r.text, r))
        return
      }
      if (format === 'copilot') {
        if (
          r.type === 'user.message' &&
          !r.data?.parentToolCallId &&
          !r.parentToolCallId &&
          !String(r.data?.source).startsWith('skill-')
        ) {
          state.put(prompt(r.data?.content, r))
        }
        return
      }
      if (format === 'gemini') {
        if (r.kind === 'subagent' || r.$set?.kind === 'subagent') {
          state.skip = true
          return
        }
        if (r.type === 'user') {
          state.put(prompt(r.displayContent ?? r.content, r))
          return
        }
        if (Array.isArray(r.$set?.messages)) state.accept(r.$set.messages)
      }
      if (format === 'continue' && Array.isArray(r.history)) {
        for (const step of r.history) state.put(generic(step))
        return
      }
      if (Array.isArray(r.messages)) return state.accept(r.messages)
      if (r.type === 'session' || r.type === 'session_meta') {
        state.session = r.id ?? r.payload?.id
        return
      }
      if (format === 'claude' && ((r.type ?? r.role) !== 'user' || r.isSidechain || r.isMeta)) return
      if (
        format === 'openclaw' &&
        r.message?.provenance?.kind &&
        r.message.provenance.kind !== 'external_user'
      )
        return
      state.put(generic(r))
    },
    finish() {
      if (state.skip) return []
      if (state.requests.length) {
        for (const req of state.requests) state.put(prompt(req?.message?.text ?? req?.message, req))
      }
      return [...result.values()]
    },
  }
  return state
}

export function transcript(text) {
  // Strict speaker headings for Cursor text transcripts and Markdown exports.
  const items = []
  const user = /^(?:user input|user|you|human|用户|我|提问|我的提问|用户提问|问题)$/i
  const assistant =
    /^(?:assistant|model|bot|ai|response|planner response|gemini|chatgpt|claude|grok|deepseek|qwen|kimi|copilot|cursor|cascade|windsurf|trae|助手|回答|助手回复|AI 回复|豆包|元宝|千问|通义千问|回复)$/i
  let lines,
    inCode = false
  function flush() {
    if (lines) {
      const m = prompt(lines.join('\n'))
      if (m) items.push(m)
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(?:\x60{3}|~~~)/.test(line)) inCode = !inCode
    const heading = /^(?:#{1,6}\s+|\*\*)/.test(line)
    const label = line.replace(/^(?:#{1,6}\s+)?(?:👤|🤖)?\s*(?:\*\*)?/u, '').replace(/\*\*/g, '')
    const match = !inCode && label.match(/^([^:：]{1,32})(?:[:：]\s*(.*)|$)/)
    const name = match && match[1].trim()
    const role =
      match && (heading || match[2] !== undefined) && (user.test(name) || assistant.test(name))
    if (role) {
      flush()
      lines = user.test(name) ? [match[2] || ''] : null
    } else if (lines) lines.push(line)
  }
  flush()
  return items
}
