import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, symlinkSync } from 'node:fs'
import { zstdCompressSync } from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { scan } from '../src/scan.js'
import { frameReader } from '../src/zstd.js'
import { sources } from '../src/sources.js'
import { reader } from '../src/formats.js'

const json = JSON.stringify
const user = {
  role: 'user',
  content: [
    { type: 'text', text: 'sent' },
    { type: 'image', data: 'hidden' },
  ],
}
const bot = { role: 'assistant', content: 'do not count' }
const message = { type: 'message', message: user }
const human = { type: 'user', message: user }
const stream = (...rows) => rows.map((row) => json(row)).join('\n')
function fixtures(t) {
  const home = mkdtempSync(join(tmpdir(), 'madelint-test-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  function path(name) {
    const p = join(home, name)
    mkdirSync(dirname(p), { recursive: true })
    return p
  }
  function file(name, bytes) {
    writeFileSync(path(name), bytes)
  }
  function db(name, sql) {
    const d = new DatabaseSync(path(name))
    try {
      d.exec(sql)
    } finally {
      d.close()
    }
  }
  return {
    file,
    db,
    path,
    run: (platform = 'linux', options = {}) => scan({ home, env: {}, platform, ...options }),
  }
}

for (const [platform, config] of [
  ['darwin', 'Library/Application Support'],
  ['win32', 'AppData/Roaming'],
  ['linux', '.config'],
]) {
  test(platform + ' directory layout and all local source adapters', async (t) => {
    const { file, db, run } = fixtures(t)
    const pair = stream(message, { type: 'message', message: bot })
    file(
      '.codex/sessions/2026/09/22/rollout-session.jsonl.zst',
      zstdCompressSync(
        stream(
          {
            type: 'response_item',
            payload: {
              type: 'message',
              role: 'user',
              content: [{ type: 'input_text', text: 'mirror' }],
            },
          },
          {
            type: 'event_msg',
            payload: { type: 'item_completed', item: { type: 'UserMessage', content: user.content } },
          },
        ),
      ),
    )
    file(
      '.claude/projects/work/id.jsonl',
      stream(
        human,
        { ...human, isMeta: true },
        { ...human, isSidechain: true },
        {
          type: 'user',
          message: { role: 'user', content: [{ type: 'tool_result', content: 'error' }] },
        },
      ),
    )
    file('.claude/projects/work/id/subagents/agent.jsonl', stream(human))
    file(config + '/Claude/local-agent-mode-sessions/a/b/c/audit.jsonl', stream(human))
    file('.qoder/projects/work/id.jsonl', stream(human))
    file('.qoder-cn/projects/work/id.jsonl', stream(human))
    file('.iflow/projects/work/session-123.jsonl', stream(human, bot))
    file(
      '.dsh/sessions/work/x/session.v4.jsonl.zstd',
      zstdCompressSync(
        stream(
          { type: 'session', id: 'x', version: 4 },
          { type: 'user/message', data: { ...user, source: { kind: 'user' } } },
        ),
      ),
    )
    for (const app of ['workbuddy', 'codebuddy'])
      file(
        '.' + app + '/projects/work/id.jsonl',
        stream(
          { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'sent' }] },
          { type: 'message', ...bot },
        ),
      )
    file('.glmcode/sessions.json', json({ work: { id: 'x', messages: [user, bot] } }))
    db(
      '.zcode/cli/db/db.sqlite',
      `CREATE TABLE session(id,parent_id,task_type);
      CREATE TABLE message(id,session_id,data,time_created);
      CREATE TABLE part(id,message_id,data,sequence);
      INSERT INTO session VALUES ('s',NULL,NULL),('c',NULL,'workflow_child');
      INSERT INTO message VALUES ('u','s','{"role":"user","semantics":{"origin":"real_user"}}',1),
        ('v','s','{"role":"user","semantics":{"transcriptVisibility":"hidden"}}',2),
        ('w','c','{"role":"user"}',3),
        ('x','s','{"role":"user","semantics":{"origin":"agent"}}',4);
      INSERT INTO part VALUES ('a','u','{"type":"text","text":"sent"}',0),
        ('b','v','{"type":"text","text":"hidden"}',0),('c','w','{"type":"text","text":"workflow"}',0),
        ('d','u','{"type":"text","text":"synthetic","synthetic":true}',1),
        ('e','x','{"type":"text","text":"agent"}',0);`,
    )
    file(
      '.gemini/tmp/a/chats/session-1.json',
      json({
        kind: 'main',
        messages: [
          { type: 'user', content: [{ text: 'sent' }] },
          { type: 'gemini', content: 'noise' },
        ],
      }),
    )
    file(
      '.gemini/tmp/a/chats/session-2.jsonl',
      stream({ kind: 'subagent' }, { type: 'user', content: 'hidden' }),
    )
    file(
      '.qwen/projects/a/chats/a.jsonl',
      stream(
        { type: 'user', message: { role: 'user', parts: [{ text: 'sent' }] } },
        { ...human, subtype: 'agent_message' },
      ),
    )
    file('.kiro/sessions/a/b/messages.jsonl', pair)
    file('.vibe/logs/session/s/messages.jsonl', stream(user, bot))
    file(
      '.copilot/session-state/s/events.jsonl',
      stream(
        { type: 'user.message', data: { content: 'sent' } },
        { type: 'user.message', data: { content: 'generated', source: 'skill-abc' } },
        { type: 'user.message', data: { content: 'nested', parentToolCallId: 'x' } },
        { type: 'assistant.message', data: { content: 'no' } },
      ),
    )
    file(
      config + '/Code/User/workspaceStorage/a/chatSessions/s.jsonl',
      stream(
        { kind: 0, v: { requests: [] } },
        { kind: 2, k: ['requests'], v: [{ message: { text: 'old' }, requestId: 'x' }] },
        { kind: 1, k: ['requests', 0, 'message', 'text'], v: 'sent' },
        { kind: 2, k: ['requests', 0, 'response'], v: [bot] },
      ),
    )
    file('.cursor/projects/a/agent-transcripts/s/s.jsonl', pair)
    file(
      '.cursor/projects/a/agent-transcripts/s.txt',
      'user:\n<user_query>sent</user_query>\nassistant:\nresponse',
    )
    file('.pi/agent/sessions/x/test.jsonl', pair)
    file('.openclaw/agents/main/sessions/test.jsonl', pair)
    file('.kimi/sessions/ws/test/context.jsonl', stream(user, bot))
    file('.local/share/amp/threads/abc.json', json({ messages: [bot, user] }))
    file('.factory/sessions/work/abc.jsonl', pair)
    file('.continue/sessions/abc.json', json({ history: [message, { message: bot }] }))
    file(
      '.cline/data/tasks/1/ui_messages.json',
      json([
        { type: 'say', say: 'task', text: 'sent' },
        { type: 'say', say: 'text', text: 'bot' },
      ]),
    )
    file(
      config + '/Code/User/globalStorage/rooveterinaryinc.roo-cline/tasks/id/ui_messages.json',
      json([{ type: 'say', say: 'user_feedback', text: 'sent' }]),
    )
    file(
      '.gemini/antigravity/brain/id/.system_generated/logs/transcript_full.jsonl',
      stream({ type: 'USER_INPUT', content: 'sent' }),
    )
    file(
      '.gemini/antigravity/brain/id/.system_generated/logs/transcript.jsonl',
      stream({ type: 'USER_INPUT', content: 'mirror' }),
    )
    file('.codeium/windsurf/cascade/abc.pb', 'do not parse this')
    file(config + '/Trae/ModularData/abc/database.db', 'do not parse this')
    for (const app of ['opencode', 'kilo']) {
      db(
        '.local/share/' + app + '/' + app + '.db',
        'CREATE TABLE session(id,parent_id);CREATE TABLE message(id,session_id,data,time_created);CREATE TABLE part(id,message_id,data);' +
          "INSERT INTO session VALUES ('s',NULL),('child','s');" +
          'INSERT INTO message VALUES (1,\'s\',\'{"role":"user"}\',1),(2,\'child\',\'{"role":"user"}\',2),(3,\'s\',\'{"role":"assistant"}\',3);' +
          'INSERT INTO part VALUES (1,1,\'{"type":"text","text":"sent"}\'), (2,1,\'{"type":"text","text":"skip","synthetic":true}\'),(3,2,\'{"type":"text","text":"child"}\'),(4,3,\'{"type":"text","text":"assistant"}\')',
      )
    }
    db(
      '.local/share/zed/threads/threads.db',
      "CREATE TABLE threads(id,data_type,data);INSERT INTO threads VALUES ('s','zstd',x'" +
        zstdCompressSync(
          json({
            messages: [
              { User: { content: [{ Text: 'sent' }] } },
              { Agent: { content: [{ Text: 'no' }] } },
            ],
          }),
        ).toString('hex') +
        "')",
    )
    db(
      '.hermes/state.db',
      "CREATE TABLE messages(session_id,id,role,timestamp,content);INSERT INTO messages VALUES ('s',1,'user',1,'sent'),('s',2,'assistant',2,'skip')",
    )
    db(
      '.local/share/goose/sessions/sessions.db',
      "CREATE TABLE messages(session_id,id,role,created_timestamp,content_json);INSERT INTO messages VALUES ('s',1,'user',1,'" +
        json(user.content) +
        "')",
    )
    db(
      '.cursor/chats/work/id/store.db',
      "CREATE TABLE blobs(id,data);INSERT INTO blobs VALUES (1,'" +
        json(user) +
        "'),(2,'" +
        json(bot) +
        "')",
    )
    db(
      config + '/Cursor/User/globalStorage/state.vscdb',
      'CREATE TABLE cursorDiskKV(key,value);INSERT INTO cursorDiskKV VALUES (\'bubbleId:s:b\',\'{"type":1,"text":"sent"}\'),(\'bubbleId:s:c\',\'{"type":2,"text":"no"}\')',
    )
    const { messages, coverage } = await run(platform)
    assert.equal(coverage.length, 35)
    for (const c of coverage) {
      assert.equal(c.errors + c.invalid, 0, c.name)
      if (['trae', 'windsurf'].includes(c.id)) {
        assert.equal(c.opaque, 1)
        assert.equal(c.total, 0)
        continue
      }
      assert.deepEqual(
        messages.filter((m) => m.agent === c.name).map((x) => x.text),
        ['sent'],
        c.name,
      )
    }
  })
}
test('old Codex, duplicate archives, partial JSONL, skip subagents and unreadable DB', async (t) => {
  const { file, run } = fixtures(t)
  const old = stream(
    { type: 'session_meta', payload: { id: 'session' } },
    { type: 'response_item', payload: { type: 'message', role: 'user', content: 'mirror' } },
    { type: 'event_msg', payload: { type: 'user_message', id: '1', message: 'kept' } },
    { type: 'event_msg', payload: { type: 'user_message', id: '2', message: 'kept' } },
  )
  file('.codex/sessions/rollout.jsonl', old + '\n{')
  file('.codex/archived_sessions/backup.jsonl.zst', zstdCompressSync(old))
  file(
    '.codex/sessions/other.jsonl',
    stream({ type: 'session_meta', payload: { source: { subagent: {} } } }) + '\n' + old,
  )
  file('.codex/sessions/broken.jsonl.zst', 'bad zstd')
  file('.local/share/opencode/opencode.db', 'not sqlite')
  const { coverage, messages } = await run('linux', { only: ['codex', 'opencode'] })
  assert.equal(coverage[0].invalid, 1)
  assert.equal(coverage[0].errors, 1)
  assert.equal(coverage[1].errors, 1)
  assert.deepEqual(
    messages.map((m) => m.text),
    ['kept', 'kept'],
  )
})
test('session-state JSON, overrides, links and SQLite read-only', async (t) => {
  const { file, db, path, run } = fixtures(t)
  file(
    'logs/sessions/a.jsonl',
    stream({
      type: 'response_item',
      payload: {
        type: 'message',
        role: 'user',
        content: '<environment_context>injected</environment_context>\ntext',
      },
    }),
  )
  file('private.jsonl', stream(human))
  if (process.platform !== 'win32')
    symlinkSync(path('private.jsonl'), path('.claude/projects/work/log.jsonl'))
  db(
    '.local/share/kiro-cli/data.sqlite3',
    'CREATE TABLE conversations_v2(conversation_id,value);INSERT INTO conversations_v2 VALUES (\'s\',\'{"history":[{"user":{"content":{"Prompt":{"prompt":"test"}}}}]}\')',
  )
  const dataPath = path('.local/share/kiro-cli/data.sqlite3')
  const before = readFileSync(dataPath)
  const { messages } = await run('linux', { env: { CODEX_HOME: path('logs') } })
  assert.deepEqual(
    messages.map((x) => x.text),
    ['text', 'test'],
  )
  assert.deepEqual(before, readFileSync(dataPath))
  assert.equal(
    sources('base', 'win32', { APPDATA: 'roam' }).find((x) => x.id === 'cursor').rules[0].base,
    join('roam', 'Cursor/User/globalStorage'),
  )
})
test('VS Code request array truncation, Gemini upsert', () => {
  const vs = reader('vscode'),
    g = reader('gemini')
  vs.accept({ requests: [{ message: { text: 'keep' } }, { message: { text: 'gone' } }] })
  vs.accept({ kind: 2, k: ['requests'], i: 1 })
  g.accept([
    { type: 'user', id: 7, content: 'old' },
    { type: 'user', id: 7, content: 'keep' },
  ])
  for (const r of [vs, g])
    assert.deepEqual(
      r.finish().map((x) => x.text),
      ['keep'],
    )
})

test('history fallback counts only missing sessions, not commands or mirrors', async (t) => {
  const { file, run } = fixtures(t)
  file(
    '.codex/sessions/rollout-x.jsonl',
    stream(
      { type: 'session_meta', payload: { id: 's' } },
      { type: 'event_msg', payload: { type: 'user_message', message: 'one' } },
    ),
  )
  file(
    '.codex/history.jsonl',
    stream({ session_id: 's', text: 'mirror' }, { session_id: 'older', text: 'two' }),
  )
  file('.claude/projects/work/a.jsonl', stream({ ...human, sessionId: 'a' }))
  file(
    '.claude/history.jsonl',
    stream(
      { sessionId: 'a', display: 'mirror' },
      { sessionId: 'b', display: '/clear' },
      { sessionId: 'b', display: 'three' },
    ),
  )
  const { messages, coverage } = await run('darwin', { only: ['codex', 'claude'] })
  assert.deepEqual(
    messages.map((x) => x.text),
    ['one', 'two', 'sent', 'three'],
  )
  assert.deepEqual(
    coverage.map((c) => c.recovered),
    [1, 1],
  )
})
test('Claude fork copies do not double count a prompt with the same UUID and timestamp', async (t) => {
  const { file, run } = fixtures(t)
  for (const sessionId of ['a', 'b'])
    file(
      '.claude/projects/work/' + sessionId + '.jsonl',
      stream({ ...human, sessionId, uuid: 'same', timestamp: 1234 }),
    )
  assert.equal((await run('linux', { only: ['claude'] })).messages.length, 1)
})

test('usage counters deduplicate mirrors, sum per-response usage and ignore non-assistant payloads', async (t) => {
  const { run, file, db } = fixtures(t)
  const timestamp = '2026-01-08T12:00:00'
  const codexTokens = (total_tokens) => ({
    type: 'event_msg',
    timestamp,
    payload: {
      type: 'token_count',
      info: { total_token_usage: { total_tokens }, last_token_usage: { total_tokens: 70 } },
    },
  })
  const codex = (session, source = 'cli') =>
    stream(
      { type: 'session_meta', payload: { id: session, source } },
      { type: 'event_msg', timestamp, payload: { type: 'user_message', message: 'hi', id: 'm' } },
      codexTokens(100),
      codexTokens(100),
      codexTokens(170),
    )
  file('.codex/sessions/a.jsonl', codex('a'))
  file('.codex/archived_sessions/duplicate.jsonl', codex('a'))
  file('.codex/sessions/sub.jsonl', codex('b', 'subagent'))
  const claude = (output_tokens) => ({
    type: 'assistant',
    timestamp,
    message: {
      id: 'turn',
      role: 'assistant',
      usage: {
        input_tokens: 10,
        output_tokens,
        cache_creation_input_tokens: 3,
        cache_read_input_tokens: 2,
      },
    },
  })
  file(
    '.claude/projects/project/chat.jsonl',
    stream(
      human,
      claude(3),
      claude(5),
      { ...claude(900), isSidechain: true },
      { type: 'user', message: { role: 'user', usage: { total_tokens: 1000 }, content: 'hi' } },
    ),
  )
  file(
    '.gemini/tmp/project/chats/session-01.json',
    json({
      messages: [
        user,
        {
          type: 'gemini',
          id: 'reply',
          timestamp,
          tokens: { input: 30, output: 10, cached: 15, total: 40 },
        },
      ],
    }),
  )
  db(
    '.local/share/opencode/opencode.db',
    `
    CREATE TABLE message (id, session_id, time_created, data);
    CREATE TABLE part (id,message_id,data);
    INSERT INTO message VALUES ('1','s',1,'{"role":"user"}'),('2','s',2,'{"role":"assistant","tokens":{"input":20,"output":4,"reasoning":2}}');
    INSERT INTO part VALUES ('1','1','{"type":"text","text":"hi"}');
  `,
  )
  const totals = {}
  await run('linux', {
    only: ['claude', 'codex', 'gemini', 'opencode'],
    onUsage: (name, time, value) => (totals[name] = (totals[name] ?? 0) + value),
  })
  assert.deepEqual(totals, { Codex: 170, 'Claude Code': 20, 'Gemini CLI': 40, OpenCode: 24 })
})

test('Harness reads consecutive frames, split UTF-8, upgrades, and skips system and subagent turns', async (t) => {
  const { file, run } = fixtures(t)
  const root = '.dsh/sessions/work/'
  const header = { type: 'session', id: 's', delegationDepth: 0 }
  const ask = (id, text, kind = 'user') => ({
    type: 'user/message',
    seq: id,
    time: 1788245857609,
    data: { role: 'user', id, source: { kind }, content: [{ type: 'text', text }] },
  })
  const response = {
    type: 'assistant/message',
    time: 1788245857610,
    data: {
      message: { role: 'assistant', id: 'r' },
      usage: { inputTokens: 10, outputTokens: 3, cacheReadTokens: 7, cacheWriteTokens: 1 },
    },
  }
  const bytes = Buffer.from(
    stream(
      header,
      ask(0, '第一句'),
      ask(1, '第二句'),
      ask(2, 'hidden', 'system'),
      { type: 'agent/inbox/spliced', data: ask(3, 'copy').data },
      response,
      response,
      {
        type: 'compaction/summary',
        time: 1788245857610,
        data: { compactionId: 'c', usage: { totalTokens: 9 } },
      },
    ) + '\n',
  )
  const split = bytes.indexOf('第') + 1
  const compressed = Buffer.concat([
    zstdCompressSync(bytes.subarray(0, split)),
    Buffer.from([0x50, 0x2a, 0x4d, 0x18, 1, 0, 0, 0, 0]),
    zstdCompressSync(bytes.subarray(split, split + 37)),
    zstdCompressSync(bytes.subarray(split + 37)),
    zstdCompressSync('unfinished').subarray(0, 7),
  ])
  file(root + 's/session.v4.jsonl.zstd', compressed)
  file(root + 's/session.v3.jsonl', stream(header, ask(5, 'stale')))
  file(root + 's/session.backup.jsonl', stream(header, ask(6, 'backup')))
  file(
    root + 'child/session.jsonl',
    stream({ ...header, origin: 'subagent' }, ask(7, 'agent'), response),
  )
  file(
    root + 'fork/session.jsonl',
    stream({ ...header, id: 'fork', inheritedEventCount: 1 }, ask(0, 'copy'), ask(1, 'new')),
  )
  const events = []
  const { messages, coverage } = await run('linux', {
    only: ['dsh'],
    onUsage: (...entry) => events.push(entry),
  })
  assert.deepEqual(messages.map((m) => m.text).sort(), ['第一句', '第二句', 'new'].sort())
  assert.equal(messages[0].time, 1788245857609)
  assert.deepEqual(
    events.map((e) => e[2]),
    [21, 9],
  )
  assert.equal(coverage[0].invalid, 1)
  assert.equal(coverage[0].errors, 0)
})

test('Harness session_events reads text and compressed JSON, ignores inherited events and deduplicates live file mirrors', async (t) => {
  const { file, db, run } = fixtures(t)
  const row = { ...user, source: { kind: 'user' }, id: 'prompt' }
  const compressed = zstdCompressSync(json({ ...row, content: 'fresh', id: 'other' })).toString('hex')
  file(
    '.dsh/sessions/work/x/session.jsonl',
    stream({ type: 'session', id: 's' }, { type: 'user/message', data: row }),
  )
  db(
    '.dsh/sessions/.segments/sessions.sqlite',
    `
    CREATE TABLE sessions(session_id,header,inherited_count);
    CREATE TABLE session_events(session_id,seq,type,time,codec,data);
    INSERT INTO sessions VALUES('s','{}',1),('c','{"delegationDepth":1}',0);
    INSERT INTO session_events VALUES
      ('s',0,'user/message',10,0,'${json({ ...row, id: 'inherited' })}'),
      ('s',1,'user/message',11,0,'${json(row)}'),
      ('s',2,'user/message',12,1,x'${compressed}'),
      ('s',3,'assistant/message',13,0,'{"message":{"role":"assistant","id":"a"},"usage":{"totalTokens":7}}'),
      ('s',4,'user/message',14,254,x''),
      ('c',0,'user/message',15,0,'${json(row)}');`,
  )
  const events = []
  const { messages, coverage } = await run('linux', {
    only: ['dsh'],
    onUsage: (...entry) => events.push(entry),
  })
  assert.equal(coverage[0].errors, 0)
  assert.equal(coverage[0].invalid, 1)
  assert.deepEqual(
    messages.map((m) => m.text),
    ['sent', 'fresh'],
  )
  assert.deepEqual(events, [['DeepSeek Harness', 13, 7]])
})

test('WorkBuddy and CodeBuddy ignore assistant echoes and synthetic messages and merge usage by provider message', async (t) => {
  const { file, run } = fixtures(t)
  const input = {
    type: 'message',
    role: 'user',
    content: [{ type: 'input_text', text: 'sent' }],
    sessionId: 's',
    timestamp: 1788245857609,
    message: { usage: { total_tokens: 100 } },
  }
  const functionCall = {
    type: 'function_call',
    providerData: { messageId: 't', usage: { inputTokens: 7, outputTokens: 2 } },
    timestamp: 1788245857611,
  }
  const rows = stream(
    input,
    { ...input, content: '<teammate-message>synthetic</teammate-message>' },
    { ...input, type: 'summary' },
    ...['skipRun', 'isMeta', 'isCompactInternal', 'isCompacted', 'isSummary', 'isSubAgent'].map(
      (flag) => ({ ...input, providerData: { [flag]: true } }),
    ),
    {
      ...input,
      role: 'assistant',
      content: 'model',
      message: { id: 'bot', usage: { total_tokens: 5 } },
    },
    functionCall,
    { ...functionCall, type: 'message', role: 'assistant' },
    { type: 'function_call_result', role: 'user', content: 'tool' },
  )
  file('.workbuddy/projects/p/w.jsonl', rows)
  file('.workbuddy/projects/p/agent-no.jsonl', rows)
  file('.codebuddy/projects/p/c.jsonl.zst', zstdCompressSync(rows))
  const usage = []
  const { messages } = await run('win32', {
    only: ['workbuddy', 'codebuddy'],
    onUsage: (_a, _t, tokens) => usage.push(tokens),
  })
  assert.deepEqual(
    messages.map((m) => [m.agent, m.text]),
    [
      ['WorkBuddy', 'sent'],
      ['CodeBuddy Code', 'sent'],
    ],
  )
  assert.deepEqual(usage, [5, 9, 5, 9])
})

test('GLM Code keeps independent sessions with repeating message ids and missing dates', async (t) => {
  const { file, run } = fixtures(t)
  const prompt = { ...user, id: 'm' }
  file(
    '.glmcode/sessions.json',
    json({
      one: { id: '1', messages: [prompt, bot] },
      two: { id: '2', messages: [prompt, { role: 'tool', content: 'tool' }] },
      config: { role: 'user', content: 'not a session' },
    }),
  )
  const { messages } = await run('linux', { only: ['glmcode'] })
  assert.deepEqual(
    messages.map((m) => [m.text, m.time]),
    [
      ['sent', undefined],
      ['sent', undefined],
    ],
  )
})

test('frame boundaries are independent of file reads, including fragmented block headers', async () => {
  const pieces = ['a', '这个分片跨过块头'.repeat(10000), 'next', 'end']
  const bytes = Buffer.concat(pieces.map((str) => zstdCompressSync(str)))
  const chunks = Array.from(bytes, (_, i) => bytes.subarray(i, i + 1))
  const actual = []
  for await (const data of frameReader(assert.fail)(chunks)) actual.push(data.toString())
  assert.deepEqual(actual, pieces)
})
