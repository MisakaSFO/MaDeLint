import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { once } from 'node:events'
import { bundle } from './build.js'
import { sources } from './sources.js'

// The document only mounts React. Reports and user data are never written into this shell.
const shell = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MaDe</title><link rel="stylesheet" href="./app.css">
<script src="./app.js" defer></script></head><body><div id="root"></div></body></html>`

export function createSession(options) {
  const catalog = sources(options.home, options.platform, options.env)
    .filter((s) => !options.only || options.only.includes(s.id))
    .filter((s) => s.rules.some((r) => r.mode !== 'opaque'))
    .map((s) => s.name)
  const idle = { status: 'idle', demo: !!options.demo, catalog }
  let state = idle
  let running
  let phrases = new Map()
  return {
    read: () => state,
    phrase: (id) => phrases.get(id),
    start() {
      if (state.status === 'scanning') return state
      const worker = new Worker(new URL('./worker.js', import.meta.url), { workerData: options })
      phrases.clear()
      running = worker
      state = { status: 'scanning' }
      worker.on('message', (next) => {
        if (running !== worker) return
        const { privatePhrases, ...status } = next
        if (privatePhrases) phrases = privatePhrases
        state = status
      })
      worker.on('error', () => {
        if (running === worker) state = { status: 'failed' }
      })
      worker.on('exit', () => {
        if (running !== worker) return
        if (state.status === 'scanning') state = { status: 'failed' }
        running = undefined
      })
      return state
    },
    close() {
      phrases.clear()
      state = idle
      const worker = running
      running = undefined
      return worker?.terminate()
    },
  }
}

// No directory server, CORS, file paths or arbitrary job options supplied by the page.
export function createHandler({ host, base, assets, session }) {
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  }
  return (req, res) => {
    const send = (code, body = '', type = 'text/plain') => {
      res.writeHead(code, { ...headers, 'Content-Type': type + '; charset=utf-8' })
      res.end(body)
    }
    const { method, url, headers: h } = req
    if (h.host !== host || (h.origin && h.origin !== 'http://' + host)) return send(403)
    if (!url.startsWith(base)) return send(404)
    const route = url.slice(base.length)
    if (method === 'GET') {
      if (!route) return send(200, shell, 'text/html')
      if (route === 'app.js') return send(200, assets.js, 'text/javascript')
      if (route === 'app.css') return send(200, assets.css, 'text/css')
    }
    if (h['x-madelint'] !== 'local' || (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin'))
      return send(403)
    if (route === 'api/report' && method === 'GET')
      return send(200, JSON.stringify(session.read()), 'application/json')
    if (method === 'GET' && /^api\/phrase\/[\da-f-]{36}$/.test(route)) {
      const line = session.phrase(route.slice('api/phrase/'.length))
      return line ? send(200, JSON.stringify({ line }), 'application/json') : send(404)
    }
    if (route === 'api/scan' && method === 'POST') {
      if (h.origin !== 'http://' + host) return send(403)
      if (h['transfer-encoding'] || Number(h['content-length'] || 0) !== 0) return send(400)
      try {
        return send(202, JSON.stringify(session.start()), 'application/json')
      } catch {
        return send(500)
      }
    }
    return send(404)
  }
}

export async function serve(options) {
  const assets = await bundle()
  const session = createSession(options)
  const base = '/' + randomBytes(24).toString('hex') + '/'
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = '127.0.0.1:' + server.address().port
  server.on('request', createHandler({ host, base, assets, session }))
  return {
    url: 'http://' + host + base,
    async close() {
      server.close()
      server.closeAllConnections()
      await session.close()
    },
  }
}
