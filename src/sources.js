import { join } from 'node:path'

// Roots + bounded relative patterns. '*' is a single directory segment.
export function sources(home, platform = process.platform, env = process.env) {
  const dir = (...path) => join(home, ...path)
  const mac = platform === 'darwin',
    win = platform === 'win32'
  const config = win
    ? env.APPDATA || dir('AppData/Roaming')
    : mac
      ? dir('Library/Application Support')
      : env.XDG_CONFIG_HOME || dir('.config')
  const data = env.XDG_DATA_HOME || dir('.local/share')
  const local = env.LOCALAPPDATA || dir('AppData/Local')
  const catalog = []
  const add = (id, name, rules, format = id) => catalog.push({ id, name, format, rules })
  const rule = (base, pattern, mode) => ({ base, pattern, mode })
  const at = (base, pattern, mode) => rule(dir(base), pattern, mode)
  const file = (base, name, mode = 'db') => rule(base, name, mode)
  const codex = env.CODEX_HOME || dir('.codex')
  const claude = env.CLAUDE_CONFIG_DIR || dir('.claude')
  const editors = [
    'Code',
    'Code - Insiders',
    'Code - OSS',
    'VSCodium',
    'Cursor',
    'Windsurf',
    'Trae',
    'Trae CN',
    'Kiro',
    'Antigravity',
  ].map((editor) => join(config, editor, 'User'))
  add('codex', 'Codex', [
    ...['sessions', 'archived_sessions'].flatMap((folder) => [
      rule(join(codex, folder), '**/*.jsonl'),
      rule(join(codex, folder), '**/*.jsonl.zst'),
    ]),
    rule(codex, 'history.jsonl', 'history'),
  ])
  add('claude', 'Claude Code', [
    rule(join(claude, 'projects'), '*/*.jsonl'),
    rule(join(claude, 'transcripts'), '**/*.jsonl'),
    rule(claude, 'history.jsonl', 'history'),
  ])
  add(
    'cowork',
    'Claude Cowork',
    [rule(join(config, 'Claude/local-agent-mode-sessions'), '*/*/*/audit.jsonl')],
    'claude',
  )
  add('opencode', 'OpenCode', [
    file(join(data, 'opencode'), 'opencode.db'),
    ...(win ? [file(join(local, 'opencode'), 'opencode.db')] : []),
  ])
  add(
    'kilo',
    'Kilo Code',
    [
      file(join(data, 'kilo'), 'kilo.db'),
      ...editors.map((e) =>
        rule(join(e, 'globalStorage/kilocode.kilo-code/tasks'), '*/ui_messages.json', 'cline'),
      ),
    ],
    'opencode',
  )
  add('gemini', 'Gemini CLI', [
    at('.gemini/tmp', '*/chats/session-*.json'),
    at('.gemini/tmp', '*/chats/session-*.jsonl'),
  ])
  add('qwen', 'Qwen Code', [at('.qwen/projects', '*/chats/*.jsonl'), at('.qwen/tmp', '*/chats/*.json')])
  add('qoder', 'Qoder CLI', [at('.qoder/projects', '*/*.jsonl')], 'claude')
  add(
    'qodercn',
    'Qoder CLI CN',
    [rule(join(env.QODERCN_CONFIG_DIR || dir('.qoder-cn'), 'projects'), '*/*.jsonl')],
    'claude',
  )
  const dsh = join(env.DSH_HOME || dir('.dsh'), 'sessions')
  const jsonl = (base, pattern) =>
    ['', '.zstd', '.zst'].map((ext) => rule(base, pattern + '.jsonl' + ext))
  add('dsh', 'DeepSeek Harness', [
    ...jsonl(dsh, '*/*/session*'),
    file(join(dsh, '.segments'), 'sessions.sqlite'),
  ])
  add(
    'workbuddy',
    'WorkBuddy',
    jsonl(join(env.WORKBUDDY_HOME || dir('.workbuddy'), 'projects'), '*/*'),
    'buddy',
  )
  add(
    'codebuddy',
    'CodeBuddy Code',
    jsonl(join(env.CODEBUDDY_CONFIG_DIR || dir('.codebuddy'), 'projects'), '*/*'),
    'buddy',
  )
  add('glmcode', 'GLM Code', [
    at('.glmcode', 'sessions.json'),
    at('.glmcode/sessions', '*.json'),
    at('.glmcode/sessions', '*.jsonl'),
  ])
  add('zcode', 'ZCode', [file(dir('.zcode/cli/db'), 'db.sqlite')])
  add('iflow', 'iFlow CLI', [at('.iflow/projects', '*/session-*.jsonl')], 'claude')
  add('kiro', 'Kiro', [
    at('.kiro/sessions', '*/*/messages.jsonl'),
    ...[join(config, 'kiro-cli'), join(data, 'kiro-cli'), join(data, 'amazon-q')].map((path) =>
      file(path, 'data.sqlite3'),
    ),
  ])
  add('vibe', 'Mistral Vibe', [at('.vibe/logs/session', '*/messages.jsonl')])
  add(
    'zed',
    'Zed',
    [join(data, 'zed'), join(config, 'Zed'), join(local, 'Zed')].map((root) =>
      file(join(root, 'threads'), 'threads.db'),
    ),
  )
  add('copilot', 'Copilot CLI', [
    at('.copilot/session-state', '*/events.jsonl'),
    at('.copilot/session-state', '*.jsonl'),
  ])
  add(
    'vscode',
    'VS Code Copilot',
    editors
      .slice(0, 4)
      .flatMap((e) =>
        ['json', 'jsonl'].flatMap((ext) => [
          rule(join(e, 'workspaceStorage'), '*/chatSessions/*.' + ext),
          rule(join(e, 'globalStorage/emptyWindowChatSessions'), '*.' + ext),
        ]),
      ),
  )
  add('cursor', 'Cursor', [
    file(join(config, 'Cursor/User/globalStorage'), 'state.vscdb'),
    ...['jsonl', 'txt'].map((ext) => at('.cursor/projects', '*/agent-transcripts/**/*.' + ext)),
  ])
  add('cursorcli', 'Cursor CLI', [at('.cursor/chats', '*/*/store.db', 'db')])
  add('pi', 'Pi', [at('.pi/agent/sessions', '*/*.jsonl')])
  add('openclaw', 'OpenClaw', [
    at('.openclaw/agents', '*/sessions/*.jsonl'),
    at('.clawdbot/agents', '*/sessions/*.jsonl'),
  ])
  add('hermes', 'Hermes Agent', [
    file(dir('.hermes'), 'state.db'),
    rule(dir('.hermes/profiles'), '*/state.db', 'db'),
  ])
  add('goose', 'Goose', [
    file(join(data, 'goose/sessions'), 'sessions.db'),
    file(join(config, 'Block/goose/data/sessions'), 'sessions.db'),
  ])
  add('kimi', 'Kimi Code', [at('.kimi/sessions', '*/*/context.jsonl')])
  add('amp', 'Amp', [rule(join(data, 'amp/threads'), '*.json')])
  add('factory', 'Factory Droid', [
    at('.factory/sessions', '*/*.jsonl'),
    at('.factory/sessions', '*.jsonl'),
  ])
  add('continue', 'Continue', [at('.continue/sessions', '*.json')])
  for (const [id, name, extension] of [
    ['cline', 'Cline', 'saoudrizwan.claude-dev'],
    ['roo', 'Roo Code', 'rooveterinaryinc.roo-cline'],
  ]) {
    add(
      id,
      name,
      [
        at('.' + id + '/data/tasks', '*/ui_messages.json'),
        ...editors.map((e) => rule(join(e, 'globalStorage', extension, 'tasks'), '*/ui_messages.json')),
      ],
      'cline',
    )
  }
  add('antigravity', 'Antigravity', [
    ...['.gemini/antigravity', '.gemini/antigravity-cli'].flatMap((dir) => [
      at(dir + '/brain', '*/.system_generated/logs/transcript_full.jsonl'),
      at(dir + '/brain', '*/.system_generated/logs/transcript.jsonl'),
      at(dir + '/conversations', '*.pb', 'opaque'),
    ]),
  ])
  add('windsurf', 'Windsurf', [at('.codeium/windsurf/cascade', '*.pb', 'opaque')])
  add(
    'trae',
    'Trae',
    ['Trae', 'Trae CN'].map((e) => rule(join(config, e, 'ModularData'), '*/database.db', 'opaque')),
  )
  return catalog
}
