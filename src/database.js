import { createRequire } from 'node:module'
import { zstdDecompressSync } from 'node:zlib'
import { clean, content, reader } from './formats.js'

export function database(path, format, invalid, onUsage) {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite')
  const db = new DatabaseSync(path, { readOnly: true, allowExtension: false })
  const rows = []
  function add(session, id, time, value) {
    const text = clean(content(value))
    if (text) rows.push({ session, id, time, text })
  }
  const parse = (raw) => {
    try {
      return JSON.parse(typeof raw === 'string' ? raw : Buffer.from(raw).toString())
    } catch {
      invalid()
      return null
    }
  }
  try {
    db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=1500')
    if (format === 'dsh') {
      const events = db.prepare(
        "SELECT seq,type,time,codec,data FROM session_events WHERE session_id=? AND seq>=? AND type IN ('user/message','assistant/message','compaction/summary') ORDER BY seq",
      )
      for (const session of db
        .prepare('SELECT session_id,header,inherited_count FROM sessions')
        .iterate()) {
        const header = parse(session.header)
        if (!header) continue
        const state = reader('dsh', onUsage)
        state.accept({ ...header, type: 'session', id: session.session_id })
        if (state.skip) continue
        for (const event of events.iterate(session.session_id, session.inherited_count)) {
          try {
            // External cold segments and corrupt payloads cannot be decoded here.
            if (![0, 1].includes(event.codec)) {
              invalid()
              continue
            }
            const data =
              event.codec === 1
                ? zstdDecompressSync(event.data, { maxOutputLength: 64 * 1024 * 1024 })
                : event.data
            state.accept({ ...event, data: parse(data) })
          } catch {
            invalid()
          }
        }
        for (const row of state.finish()) rows.push(row)
      }
    } else if (format === 'opencode' || format === 'zcode') {
      const columns = db
        .prepare('PRAGMA table_info(session)')
        .all()
        .map((c) => c.name)
      const exclude = []
      if (columns.includes('parent_id')) exclude.push('s.parent_id IS NOT NULL')
      if (format === 'zcode' && columns.includes('task_type'))
        exclude.push("s.task_type IN ('subagent_child','workflow_child')")
      const ordered =
        format === 'zcode' &&
        db
          .prepare('PRAGMA table_info(part)')
          .all()
          .some((c) => c.name === 'sequence')
      const parts = db.prepare(
        'SELECT data FROM part WHERE message_id=? ORDER BY ' + (ordered ? 'sequence, id' : 'id'),
      )
      const messages = db.prepare(
        'SELECT id, session_id, time_created, data FROM message ' +
          (exclude.length
            ? 'WHERE NOT EXISTS (SELECT 1 FROM session s WHERE s.id=message.session_id AND (' +
              exclude.join(' OR ') +
              '))'
            : ''),
      )
      for (const m of messages.iterate()) {
        const info = parse(m.data)
        if (info?.role === 'assistant')
          onUsage?.({ ...info, id: m.id, time_created: m.time_created }, m.session_id)
        if (info?.role !== 'user') continue
        if (
          format === 'zcode' &&
          (info.synthetic ||
            info.ignored ||
            info.semantics?.transcriptVisibility === 'hidden' ||
            (info.semantics?.origin && info.semantics.origin !== 'real_user'))
        )
          continue
        const blocks = parts
          .all(m.id)
          .map((p) => parse(p.data))
          .filter((p) => p?.type === 'text' && !p.synthetic && !p.ignored)
        add(m.session_id, m.id, m.time_created, blocks)
      }
    } else if (format === 'cursor') {
      const seen = new Map()
      function bubble(session, b) {
        if (b?.type !== 1 || b.isSynthetic) return
        const id = b.bubbleId ?? b.id
        const key = session + ':' + (id ?? seen.size)
        if (b.text || b.richText?.text)
          seen.set(key, [session, id, b.createdAt ?? b.timestamp, b.text || b.richText.text])
      }
      for (const row of db
        .prepare(
          "SELECT key, value FROM cursorDiskKV WHERE key GLOB 'composerData:*' OR key GLOB 'bubbleId:*'",
        )
        .iterate()) {
        const [, session, id] = row.key.split(':')
        const v = parse(row.value)
        if (!v) continue
        if (id) bubble(session, { bubbleId: id, ...v })
        else if (Array.isArray(v.conversation)) for (const b of v.conversation) bubble(session, b)
      }
      for (const args of seen.values()) add(...args)
    } else if (format === 'cursorcli') {
      for (const row of db
        .prepare("SELECT id,data FROM blobs WHERE substr(cast(data AS blob),1,1)=x'7B'")
        .iterate()) {
        const v = parse(row.data)
        if (v?.role === 'user' && !v.isSummary && !v.providerOptions?.cursor?.isSummary)
          add(null, v.providerOptions?.cursor?.requestId ?? String(row.id), v.timestamp, v.content)
      }
    } else if (format === 'kiro') {
      for (const row of db.prepare('SELECT conversation_id,value FROM conversations_v2').iterate()) {
        for (const step of parse(row.value)?.history || []) {
          const input = step?.user?.content ?? step?.user_input_message
          add(
            row.conversation_id,
            step.id,
            step.timestamp,
            input?.Prompt?.prompt ?? input?.Prompt ?? input?.content ?? input?.prompt,
          )
        }
      }
    } else if (format === 'zed') {
      const root = db
        .prepare('PRAGMA table_info(threads)')
        .all()
        .some((c) => c.name === 'parent_id')
      for (const row of db
        .prepare('SELECT id,data_type,data FROM threads' + (root ? ' WHERE parent_id IS NULL' : ''))
        .iterate()) {
        let raw = row.data
        try {
          if (row.data_type === 'zstd')
            raw = zstdDecompressSync(raw, { maxOutputLength: 256 * 1024 * 1024 })
        } catch {
          invalid()
          continue
        }
        for (const m of parse(raw)?.messages || []) {
          const user = m.User ?? m.user ?? (m.role === 'user' ? m : null)
          if (!user) continue
          const blocks = Array.isArray(user.content)
            ? user.content.map((c) => c?.Text ?? c)
            : user.content
          add(row.id, user.id, user.timestamp ?? user.created_at, blocks)
        }
      }
    } else if (format === 'goose') {
      for (const m of db
        .prepare("SELECT session_id,id,created_timestamp,content_json FROM messages WHERE role='user'")
        .iterate()) {
        add(m.session_id, m.id, m.created_timestamp, parse(m.content_json))
      }
    } else if (format === 'hermes') {
      for (const m of db
        .prepare("SELECT session_id,id,timestamp,content FROM messages WHERE role='user'")
        .iterate()) {
        let value = m.content
        if (typeof value === 'string' && value.startsWith('[{')) {
          try {
            value = JSON.parse(value)
          } catch {
            /* plain text */
          }
        }
        add(m.session_id, m.id, m.timestamp, value)
      }
    }
    return rows
  } finally {
    db.close()
  }
}
