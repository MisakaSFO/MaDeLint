import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { JSDOM, VirtualConsole } from 'jsdom'
import { locales, names } from '../ui/i18n.js'
import { bundle } from '../src/build.js'
import { createHandler, createSession, serve } from '../src/server.js'

const host = '127.0.0.1:42000',
  base = '/test-session/',
  origin = 'http://' + host
function transport(session, assets = {}) {
  const handler = createHandler({ session, assets, host, base })
  return (route, method = 'GET', headers = {}) => {
    const res = {
      writeHead(status, h) {
        this.status = status
        this.headers = h
      },
      end(body) {
        this.body = body
      },
    }
    handler(
      { url: base + route, method, headers: { host, origin, 'x-madelint': 'local', ...headers } },
      res,
    )
    return new Response(res.body, { status: res.status, headers: res.headers })
  }
}
async function waitFor(check) {
  for (let i = 0; i < 200; i++) {
    if (check()) return
    await pause(25)
  }
  assert.fail('Timed out waiting for ' + check)
}

test('serving the UI never starts a scan, invalid requests are rejected', async (t) => {
  const session = createSession({ home: tmpdir(), demo: true })
  t.after(() => session.close())
  const request = transport(session)
  assert.equal(request('').status, 200)
  assert.equal((await request('api/report').json()).status, 'idle')
  assert.equal(request('api/scan').status, 404)
  assert.equal(request('api/scan', 'POST', { origin: 'https://example.org' }).status, 403)
  assert.equal(request('api/report', 'GET', { host: 'example.org' }).status, 403)
  assert.equal(request('api/report', 'GET', { 'sec-fetch-site': 'cross-site' }).status, 403)
  assert.equal(request('api/scan', 'POST', { 'content-length': '10' }).status, 400)
  assert.equal(request('api/scan?home=/', 'POST').status, 404)
  assert.equal(request('api/scan', 'POST', { 'x-madelint': '' }).status, 403)
  assert.equal(request('../src/lexicon.txt').status, 404)
  assert.equal(session.read().status, 'idle')
  assert.equal(request('api/scan', 'POST').status, 202)
  const state = session.read()
  assert.equal(session.start(), state)
  await waitFor(() => session.read().status === 'ready')
  assert.equal(session.read().report.demo, true)
})

test('real React app, TanStack hooks, scan worker, filters, PNG actions and rescan', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'madelint-web-'))
  const session = createSession({ home, env: {} })
  t.after(async () => {
    await session.close()
    rmSync(home, { recursive: true, force: true })
  })
  const request = transport(session, await bundle())
  const failures = [],
    calls = [],
    drawn = [],
    downloads = []
  const dom = new JSDOM(await request('').text(), {
    url: origin + base,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole().on('jsdomError', (err) => failures.push(err.message)),
  })
  t.after(() => dom.window.close())
  const w = dom.window,
    doc = w.document
  w.fetch = async (url, { method, headers, body }) => {
    assert.equal(body, undefined)
    calls.push([method, url])
    return request(url.slice(2), method, { 'x-madelint': headers['X-Madelint'] })
  }
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  w.Image = class {
    async decode() {
      assert.match(this.src, /^data:image\/svg/)
    }
  }
  w.HTMLCanvasElement.prototype.getContext = () => ({
    fillRect() {},
    strokeRect() {},
    drawImage() {},
    fillText(s) {
      drawn.push(String(s))
    },
  })
  w.HTMLCanvasElement.prototype.toBlob = function (cb, type) {
    cb(new w.Blob(['png'], { type }))
  }
  w.URL.createObjectURL = () => 'blob:local'
  w.HTMLAnchorElement.prototype.click = function () {
    downloads.push(this.download)
  }
  Object.defineProperty(w.navigator, 'languages', { value: ['zh-SG'] })
  w.eval(await request('app.js').text())
  const button = (label) =>
    Array.from(doc.querySelectorAll('button')).find((b) => b.textContent === label)
  await waitFor(() => button('开始扫描'))
  const trigger = () => doc.querySelector('#language')
  const menu = () => doc.querySelector('#language-options')
  const openLanguages = async () => {
    trigger().click()
    await waitFor(() => !menu().hidden)
    assert.equal(trigger().getAttribute('aria-expanded'), 'true')
    assert.equal(menu().querySelectorAll('[role=option]').length, Object.keys(names).length)
    assert.equal(menu().querySelector('[aria-selected=true]').lang, doc.documentElement.lang)
  }
  const key = (key) =>
    trigger().dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  const highlighted = () => trigger().getAttribute('aria-activedescendant')
  await openLanguages()
  key('ArrowUp')
  await waitFor(() => highlighted() === 'lang-tr')
  key('Home')
  await waitFor(() => highlighted() === 'lang-zh-Hans')
  key('ArrowDown')
  await waitFor(() => highlighted() === 'lang-zh-Hant')
  key('Escape')
  await waitFor(() => menu().hidden)
  assert.equal(doc.documentElement.lang, 'zh-Hans')
  assert.equal(doc.activeElement, trigger())
  key('Enter')
  await waitFor(() => !menu().hidden)
  key('End')
  await waitFor(() => highlighted() === 'lang-tr')
  key(' ')
  await waitFor(() => menu().hidden && doc.documentElement.lang === 'tr')
  key(' ')
  await waitFor(() => !menu().hidden)
  key('Escape')
  await waitFor(() => menu().hidden)
  key('e')
  await waitFor(() => highlighted() === 'lang-en')
  key('e')
  await waitFor(() => highlighted() === 'lang-es')
  key('Enter')
  await waitFor(() => menu().hidden && doc.documentElement.lang === 'es')
  assert.equal(w.localStorage.getItem('madelint.lang'), 'es')
  await openLanguages()
  doc.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }))
  await waitFor(() => menu().hidden)
  await openLanguages()
  button(locales.es.scan).focus()
  await waitFor(() => menu().hidden)
  assert.equal(doc.documentElement.lang, 'es')
  const choose = async (lang) => {
    await openLanguages()
    doc.getElementById('lang-' + lang).click()
    await waitFor(() => menu().hidden && doc.documentElement.lang === lang)
    assert.equal(trigger().textContent, names[lang])
    assert.equal(trigger().getAttribute('aria-expanded'), 'false')
    assert.equal(doc.activeElement, trigger())
    assert.equal(doc.title, locales[lang].brand + ' · ' + locales[lang].title)
    const footer = doc.querySelector('footer')
    assert.equal(doc.querySelectorAll('footer').length, 1)
    assert.ok(
      footer.textContent.includes(
        doc.querySelector('.landing') ? locales[lang].privacy : locales[lang].footer,
      ),
    )
    assert.equal(
      footer.querySelector('.copyright').textContent,
      '© ' + new Date().getFullYear() + ' MisakaSFO',
    )
    const author = footer.querySelector('a')
    assert.equal(author.href, 'https://github.com/MisakaSFO')
    assert.equal(author.target, '_blank')
    assert.ok(author.relList.contains('noreferrer') && author.relList.contains('noopener'))
  }
  for (const [lang, t] of Object.entries(locales)) {
    await choose(lang)
    assert.ok(button(t.scan))
    button(t.method).click()
    assert.ok(doc.querySelector('#method').textContent.includes(t.methodText))
    doc.querySelector('#method .close').click()
  }
  await choose('zh-Hans')
  assert.deepEqual(calls, [['GET', './api/report']])
  const checkIcons = (selector, count) => {
    const icons = doc.querySelectorAll(selector + ' .rname img')
    assert.equal(icons.length, count)
    for (const icon of icons) {
      assert.match(icon.src, /^data:image\/(svg\+xml|png)[;,]/, icon.parentNode.title)
      assert.equal(icon.alt, '')
    }
  }
  checkIcons('.agent-list', 33)
  checkIcons('.logos', 6)
  assert.match(doc.querySelector('.logos').textContent, /DeepSeek HarnessWorkBuddyGLM Code/)
  assert.equal(doc.querySelector('input[type=file],textarea'), null)
  assert.equal(session.read().status, 'idle')
  // Add data after the page is mounted, before the explicit action.
  const path = join(home, '.claude', 'projects', 'work')
  mkdirSync(path, { recursive: true })
  const log = join(path, 'session.jsonl')
  const msg = (content, type = 'user') =>
    JSON.stringify({ type, message: { role: type, content }, timestamp: '2026-02-01T10:30:00Z' })
  writeFileSync(log, [msg('PRIVATE_ABC 又错了'), msg('ok'), msg('wtf', 'assistant')].join('\n'))
  button('开始扫描').click()
  await waitFor(() => button('重新扫描'))
  assert.equal(calls.filter(([method]) => method === 'POST').length, 1)
  assert.doesNotMatch(JSON.stringify(session.read()), /PRIVATE_ABC|session\.jsonl|\.claude|wtf/)
  assert.match(doc.querySelector('#headline').textContent, /2 条消息里，有1条冒了火/)
  assert.match(doc.querySelector('#summary').textContent, /50%/)
  checkIcons('#coverage', 35)
  assert.ok(doc.querySelector('#coverage').textContent.includes('Claude Code'))
  button('按时段').click()
  await waitFor(() => doc.querySelectorAll('#chart [role=img]').length === 24)
  doc.querySelector('input[type=checkbox]').click()
  await waitFor(() => doc.querySelector('#headline').textContent.includes('一条都没命中'))
  doc.querySelector('input[type=checkbox]').click()
  await waitFor(() => button('隐藏词语'))
  button('隐藏词语').click()
  await waitFor(() => !doc.querySelector('#terms').textContent.includes('又错了'))
  button('导出分享图').click()
  for (const [name, height] of [
    ['竖版 4:5', 1350],
    ['方形 1:1', 1080],
    ['长图 9:16', 1920],
  ]) {
    button(name).click()
    await waitFor(() => doc.querySelector('canvas')?.height === height && !button('保存 PNG').disabled)
    assert.equal(doc.querySelector('canvas').width, 1080)
    button('保存 PNG').click()
  }
  assert.equal(downloads.length, 3)
  assert.doesNotMatch(drawn.join(' '), /又错了|Claude|PRIVATE_ABC|session\.jsonl/)
  assert.match(drawn.join(' '), /50%/)
  doc.querySelector('#poster .close').click()
  writeFileSync(
    log,
    [msg('PRIVATE_ABC 蠢猪，操你妈'), msg('蠢豬'), msg('바보'), msg('what a mess')].join('\n'),
  )
  button('重新扫描').click()
  await waitFor(() => doc.querySelector('#headline')?.textContent.includes('4 条消息里，有4条冒了火'))
  assert.deepEqual(
    Array.from(doc.querySelectorAll('.severity dd'), (x) => x.textContent),
    ['1 条', '1 条', '1 条'],
  )
  assert.match(doc.querySelector('#terms').textContent, /蠢猪\s*× 1骂人 · 中度/)
  assert.match(doc.querySelector('#terms').textContent, /操你妈\s*× 1骂人 · 重度/)
  doc.querySelector('input[type=checkbox]').click()
  await waitFor(() => doc.querySelector('#headline').textContent.includes('有3条冒了火'))
  button('隐藏词语').click()
  await waitFor(() => button('显示词语'))
  for (const [lang, t] of Object.entries(locales)) {
    await choose(lang)
    assert.equal(doc.querySelector('#headline b').textContent, '3')
    assert.equal(doc.querySelector('input[type=checkbox]').checked, true)
    assert.ok(doc.querySelector('#coverage').textContent.includes(t.ok))
    assert.ok(doc.querySelector('.severity').textContent.includes(t.severe))
    assert.ok(doc.querySelector('#terms').textContent.includes(t.insult))
    assert.doesNotMatch(doc.querySelector('#terms').textContent, /蠢猪|操你妈|바보/)
    drawn.length = 0
    button(t.export).click()
    await waitFor(() => button(t.save) && !button(t.save).disabled)
    assert.ok(drawn.includes(t.rate), lang)
    assert.ok(drawn.includes(t.strict), lang)
    assert.doesNotMatch(drawn.join(' '), /蠢猪|操你妈|바보|PRIVATE_ABC|Claude|MisakaSFO/)
    doc.querySelector('#poster .close').click()
    await waitFor(() => !doc.querySelector('canvas'))
  }
  assert.equal(calls.filter(([method]) => method === 'POST').length, 2)
  await choose('zh-Hans')
  const preset = '我他妈让你改这个了吗？'
  writeFileSync(log, [msg(preset), msg(preset)].join('\n'))
  button('重新扫描').click()
  await waitFor(() => button('查看原句（仅本机）'))
  assert.equal(doc.querySelector('.points strong').textContent, '83')
  assert.ok(doc.querySelector('.badge').textContent.includes('情绪稳定'))
  assert.doesNotMatch(JSON.stringify(session.read()), /我他妈让你改这个了吗/)
  assert.doesNotMatch(doc.body.textContent, /我他妈让你改这个了吗/)
  button('查看原句（仅本机）').click()
  await waitFor(() => doc.querySelector('.favorite q')?.textContent === preset)
  const revealUrl = calls.find(([, url]) => url.includes('api/phrase/'))[1].slice(2)
  assert.equal(request(revealUrl, 'GET', { origin: 'https://example.org' }).status, 403)
  assert.equal(request(revealUrl, 'GET', { 'x-madelint': '' }).status, 403)
  button('收起原句').click()
  await waitFor(() => !doc.querySelector('.favorite q'))
  drawn.length = 0
  button('导出分享图').click()
  await waitFor(() => button('保存 PNG') && !button('保存 PNG').disabled)
  assert.doesNotMatch(drawn.join(' '), /我他妈让你改这个了吗/)
  assert.ok(drawn.includes('代码是 AI 写的，脏话是你说的。'))
  doc.querySelector('.quote-option input').click()
  await waitFor(() => drawn.some((x) => x.includes(preset)))
  doc.querySelector('#poster .close').click()
  await waitFor(() => !doc.querySelector('canvas'))
  writeFileSync(log, msg('new message'))
  button('重新扫描').click()
  await waitFor(() => doc.querySelector('#headline')?.textContent.includes('1 条消息里，一条都没命中'))
  assert.equal(request(revealUrl).status, 404)
  assert.deepEqual(failures, [])
})

test('localhost smoke test when the environment permits loopback binding', async (t) => {
  let app
  try {
    app = await serve({ home: tmpdir(), demo: true })
  } catch (e) {
    if (['EPERM', 'EACCES'].includes(e.code)) return t.skip('loopback sockets unavailable')
    throw e
  }
  t.after(() => app.close())
  const headers = { 'X-Madelint': 'local', Origin: new URL(app.url).origin }
  assert.equal((await fetch(app.url)).status, 200)
  assert.equal((await fetch(app.url + 'api/report', { headers }).then((r) => r.json())).status, 'idle')
  assert.equal((await fetch(app.url + 'api/scan', { headers, method: 'POST' })).status, 202)
  assert.equal((await fetch(new URL('/', app.url))).status, 404)
})
