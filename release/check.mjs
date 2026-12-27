// Test a fresh extraction away from the source checkout and its node_modules.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as pause } from 'node:timers/promises'

const win = process.platform === 'win32'
const platform = win ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
const arch = process.arch
const launcher = win ? 'MaDeLint.cmd' : platform === 'macos' ? './MaDeLint.command' : './madelint'

if (process.argv[2] === '--extracted') {
  assert.equal(process.platform, process.argv[3])
  assert.equal(arch, process.argv[4])
  const load = (file) => import(pathToFileURL(resolve('src', file)))
  const { bundle } = await load('build.js')
  const { createSession, serve } = await load('server.js')
  const assets = await bundle()
  assert(assets.js.length > 10000 && assets.css.length > 1000)
  assert(assets.js.includes('MaDe raporum'), 'Missing Turkish UI in bundled app')
  const { detector } = await load('analyze.js')
  const { lexicon } = await load('report.js')
  assert.deepEqual(detector(lexicon)('YİNE YANLIŞ'), [['yine yanliş', '吐槽']])
  const options = { home: tmpdir(), demo: true, env: {} }
  const session = createSession(options)
  try {
    assert.equal(session.read().status, 'idle')
    session.start()
    for (let i = 0; i < 200 && session.read().status === 'scanning'; i++) await pause(50)
    assert.equal(session.read().status, 'ready')
    assert.equal(session.read().report.demo, true)
    assert(session.read().report.rows.length > 0)
  } finally {
    await session.close()
  }
  if (process.env.GITHUB_ACTIONS) {
    const app = await serve(options)
    try {
      assert.equal((await fetch(app.url)).status, 200)
      for (const key of ['js', 'css']) {
        const response = await fetch(app.url + 'app.' + key)
        assert.equal(response.status, 200)
        assert.equal((await response.arrayBuffer()).byteLength, assets[key].length)
      }
    } finally {
      await app.close()
    }
  }
} else {
  const [dir, version] = process.argv.slice(2)
  const id = ['madelint', version, platform, arch].join('-')
  const archive = resolve(dir, id + (win ? '.zip' : '.tar.gz'))
  const temp = mkdtempSync(join(tmpdir(), 'MaDeLint test '))
  const cwd = join(temp, id)
  try {
    execFileSync(win ? 'tar.exe' : 'tar', ['-xf', archive, '-C', temp])
    assert.deepEqual(readdirSync(temp), [id])
    const result = win
      ? execFileSync(process.env.ComSpec, ['/d', '/c', launcher + ' --version'], { cwd, timeout: 15000 })
      : execFileSync(launcher, ['--version'], { cwd, timeout: 15000 })
    assert.equal(result.toString().trim(), version)
    const exe = join(cwd, 'runtime', win ? 'node.exe' : 'node')
    execFileSync(exe, [fileURLToPath(import.meta.url), '--extracted', process.platform, arch], {
      cwd,
      stdio: 'inherit',
      timeout: 30000,
    })
    console.log('Verified', id)
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
  }
}
