// Run from a clean checkout of the application, after npm ci && npm run build.
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  chmodSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const { name, type, version } = JSON.parse(readFileSync('package.json', 'utf8'))
assert.equal(name, 'madelint')
assert.match(version, /^\d+\.\d+\.\d+$/)
const os = { win32: 'windows', darwin: 'macos', linux: 'linux' }[process.platform]
assert(os && ['x64', 'arm64'].includes(process.arch), 'Unsupported build platform')
const id = [name, version, os, process.arch].join('-')
const output = resolve(process.argv[2] || 'dist/packages')
const root = join(output, id)
const file = (...parts) => join(root, ...parts)
mkdirSync(output, { recursive: true })
mkdirSync(root)
for (const dir of ['src', 'runtime', 'licenses']) mkdirSync(file(dir))

// The worker, JSON dictionary metadata and lexicon stay relative to their modules.
// Only the already-compiled browser assets are needed, so no node_modules are shipped.
writeFileSync(file('package.json'), JSON.stringify({ name, type, version }) + '\n')
for (const item of readdirSync('src')) {
  if (item !== 'build.js' && (item.endsWith('.js') || item === 'lexicon.txt'))
    copyFileSync(join('src', item), file('src', item))
}
for (const asset of ['app.js', 'app.css']) copyFileSync(join('dist', asset), file(asset))
writeFileSync(
  file('src', 'build.js'),
  [
    "import { readFileSync } from 'node:fs'",
    'export function bundle() {',
    "  const read = (name) => readFileSync(new URL('../' + name, import.meta.url))",
    "  return { js: read('app.js'), css: read('app.css') }",
    '}',
    '',
  ].join('\n'),
)

const win = os === 'windows'
const exe = file('runtime', win ? 'node.exe' : 'node')
copyFileSync(process.execPath, exe)
if (!win) chmodSync(exe, 0o755)
const license = process.argv[3] || join(dirname(process.execPath), win ? '.' : '..', 'LICENSE')
if (existsSync(license)) copyFileSync(license, file('licenses', 'Node.txt'))
else {
  const response = await fetch(
    'https://raw.githubusercontent.com/nodejs/node/' + process.version + '/LICENSE',
  )
  assert(response.ok, 'Could not retrieve the Node.js license')
  const text = await response.text()
  assert(text.includes('Node.js contributors'))
  writeFileSync(file('licenses', 'Node.txt'), text)
}
for (const pkg of [
  'react',
  'react-dom',
  'scheduler',
  '@tanstack/query-core',
  '@tanstack/react-query',
  '@tanstack/table-core',
  '@tanstack/react-table',
]) {
  copyFileSync(join('node_modules', pkg, 'LICENSE'), file('licenses', pkg.replace('/', '-') + '.txt'))
}
for (const item of readdirSync('ui/brands')) {
  if (item.startsWith('LICENSE') || item === 'README.md')
    copyFileSync(join('ui/brands', item), file('licenses', item === 'README.md' ? 'icons.md' : item))
}

const launcher = win ? 'MaDeLint.cmd' : os === 'macos' ? 'MaDeLint.command' : 'madelint'
const lines = win
  ? [
      '@echo off',
      'setlocal',
      '"%~dp0runtime\\node.exe" "%~dp0src\\cli.js" %*',
      'set "code=%errorlevel%"',
      'if not "%code%"=="0" pause',
      'exit /b %code%',
      '',
    ]
  : [
      '#!/bin/sh',
      'base=$(CDPATH= cd -P "$(dirname "$0")" && pwd) || exit 1',
      'exec "$base/runtime/node" "$base/src/cli.js" "$@"',
      '',
    ]
writeFileSync(file(launcher), lines.join(win ? '\r\n' : '\n'), { mode: 0o755 })
writeFileSync(
  file('README.txt'),
  [
    '码德 MaDe ' + version + '  ·  ' + os + ' ' + process.arch + '  ·  Node.js ' + process.version,
    'https://github.com/MisakaSFO/MaDeLint',
    '',
    '完整解压后运行 ' + (win ? launcher : './' + launcher) + '，请保留同目录下的文件。',
    '浏览器打开后点击「开始扫描」。如未自动打开，请复制终端中的完整地址到本机浏览器。',
    '加 --demo 可使用虚构数据。关闭服务请在终端按 Ctrl+C。',
    '',
    'Extract the entire archive. Run ' +
      (win ? launcher : './' + launcher) +
      ' and keep the terminal open.',
    'Click Start scan in your browser. If needed, open the local URL printed in the terminal.',
    'Use --demo for fictional data. Press Ctrl+C in the terminal to stop the server.',
    '',
  ].join(win ? '\r\n' : '\n'),
)

const archive = id + (win ? '.zip' : '.tar.gz')
execFileSync(win ? 'tar.exe' : 'tar', [win ? '-acf' : '-czf', archive, id], {
  cwd: output,
  stdio: 'inherit',
})
console.log(join(output, archive))
