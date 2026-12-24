import { lstatSync, readdirSync, readFileSync, createReadStream } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { createZstdDecompress } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { StringDecoder } from 'node:string_decoder'
import { sources } from './sources.js'
import { frameReader } from './zstd.js'
import { reader, transcript } from './formats.js'
import { usageReader } from './usage.js'
import { database } from './database.js'

function* files(base, pattern, fail, depth = 0) {
  if (depth > 10) return
  let entries
  try {
    if (!lstatSync(base).isDirectory()) return
    entries = readdirSync(base, { withFileTypes: true })
  } catch (e) {
    if (e.code !== 'ENOENT') fail()
    return
  }
  const [first, ...tail] = pattern.split('/')
  if (first === '**') yield* files(base, tail.join('/'), fail, depth)
  const test = new RegExp('^' + first.replaceAll('.', '\\.').replaceAll('*', '.*') + '$')
  for (const entry of entries) {
    if (entry.isSymbolicLink() || !test.test(entry.name)) continue
    const p = join(base, entry.name)
    if (entry.isFile() && !tail.length) yield p
    else if (
      entry.isDirectory() &&
      tail.length &&
      !['subagents', 'subagent', 'node_modules', '.git'].includes(entry.name)
    )
      yield* files(p, first === '**' ? pattern : tail.join('/'), fail, depth + 1)
  }
}

async function loadFile(path, format, mode, invalid, onUsage) {
  if (mode === 'db') return database(path, format, invalid, onUsage)
  if (mode) format = mode
  if (/\.(md|txt)$/i.test(path)) return transcript(readFileSync(path, 'utf8'))
  const state = reader(format, onUsage)
  if (/\.(jsonl|ndjson)(\.zstd?)?$/i.test(path)) {
    // Streaming also keeps compressed sessions and large tool responses off the heap.
    const streams = [createReadStream(path, { highWaterMark: 256 * 1024 })]
    if (/\.zstd?$/.test(path) && ['dsh', 'buddy'].includes(format)) streams.push(frameReader(invalid))
    else if (path.endsWith('.zst')) streams.push(createZstdDecompress({ chunkSize: 256 * 1024 }))
    await pipeline(...streams, async (input) => {
      const decoder = new StringDecoder('utf8')
      let pending = ''
      function accept(line) {
        if (!line.trim()) return
        try {
          state.accept(JSON.parse(line))
        } catch {
          invalid()
        }
      }
      for await (const chunk of input) {
        const lines = (pending + decoder.write(chunk)).split('\n')
        pending = lines.pop()
        for (const line of lines) {
          accept(line)
          if (state.skip) return
        }
      }
      accept(pending + decoder.end())
    }).catch((e) => {
      if (!state.skip) throw e
    })
  } else {
    state.accept(JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')))
  }
  return state.finish()
}

function identity(path, format) {
  if (format === 'dsh') return basename(dirname(path))
  if (format === 'antigravity') return dirname(path)
  return basename(path).replace(/\.(jsonl|json|txt)(\.zstd?)?$/i, '')
}

export async function scan(options) {
  const { home, env, platform, only, onMessage, progress = () => {} } = options
  const all = sources(home, platform, env)
  if (only)
    for (const key of only)
      if (!all.some((a) => a.id === key)) throw Error('未知来源 ' + key + '，用 --list 查看')
  const list = all.filter((a) => !only || only.includes(a.id))
  const messages = [],
    coverage = [],
    visited = new Set()
  for (const { name, id, format, rules } of list) {
    const s = { name, id, files: 0, errors: 0, invalid: 0, opaque: 0, total: 0 }
    coverage.push(s)
    const fail = () => s.errors++,
      invalid = () => s.invalid++
    const usageEvents = new Map()
    const fingerprints = new Set(),
      sessions = new Set()
    const candidates = []
    for (const rule of rules) {
      const paths = files(rule.base, rule.pattern, fail)
      for (const path of paths) {
        if (
          format === 'dsh' &&
          rule.mode !== 'db' &&
          !/^session(?:\.v\d+)?\.jsonl(?:\.zstd?)?$/.test(basename(path))
        )
          continue
        if (['buddy', 'claude'].includes(format) && basename(path).startsWith('agent-')) continue
        if (visited.has(path)) continue
        visited.add(path)
        if (rule.mode === 'opaque') {
          s.opaque++
          continue
        }
        candidates.push({ path, mode: rule.mode })
      }
    }
    if (!candidates.length) continue
    // Harness upgrades leave older snapshots next to the active log. Try the
    // newest version first, falling back if the new copy cannot be read.
    if (format === 'dsh') {
      const version = (path) => Number(basename(path).match(/\.v(\d+)\./)?.[1] ?? 0)
      candidates.sort((a, b) => version(b.path) - version(a.path))
    }
    progress({ name, done: 0, total: candidates.length })
    for (const { path, mode } of candidates) {
      const session = identity(path, format)
      if (['cursor', 'antigravity'].includes(format) && sessions.has(session)) continue
      if (format === 'dsh' && mode !== 'db' && sessions.has(dirname(path))) continue
      s.files++
      if (s.files % 10 === 0) progress({ name, done: s.files - 1, total: candidates.length })
      try {
        const usage =
          options.onUsage && !['history', 'opaque'].includes(mode)
            ? usageReader(mode === 'db' ? format : (mode ?? format), session)
            : null
        const rows = await loadFile(path, format, mode, invalid, usage?.accept)
        if (format === 'dsh' && mode !== 'db' && rows.length) sessions.add(dirname(path))
        if (usage && rows.length) {
          for (const [key, event] of usage.events) {
            if (!usageEvents.has(key) || usageEvents.get(key).value < event.value)
              usageEvents.set(key, event)
          }
        }
        if (mode !== 'history' && (id === 'codex' || id === 'claude')) {
          sessions.add(session.replace(/^rollout-.*?([a-f0-9-]{36})$/i, '$1'))
          for (const row of rows) if (row.session) sessions.add(row.session)
        }
        for (const { text, time, id: messageId, session: dbSession } of rows) {
          if (mode === 'history') {
            if (sessions.has(dbSession)) continue
            s.recovered = (s.recovered || 0) + 1
          }
          if (format === 'cursor' || format === 'antigravity') sessions.add(dbSession || session)
          // Repeated identical prompts with independent IDs are legitimate.
          if (messageId != null) {
            // Claude copies existing prompts into forks with their original UUID and timestamp.
            const scope =
              format === 'claude' ? time : (dbSession ?? (format === 'cursorcli' ? '' : session))
            const key = JSON.stringify([scope, messageId])
            if (fingerprints.has(key)) continue
            fingerprints.add(key)
          }
          if (onMessage) onMessage({ agent: name, time, text })
          else messages.push({ agent: name, time, text })
          s.total++
        }
      } catch {
        fail()
      }
    }
    for (const { time, value } of usageEvents.values()) options.onUsage(name, time, value)
  }
  return { messages, coverage }
}
