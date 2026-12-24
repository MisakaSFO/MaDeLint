#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import manifest from '../package.json' with { type: 'json' }
import { sources } from './sources.js'
import { serve } from './server.js'

const help = `码德 MaDe · 在网页点击「开始扫描」后才读取会话
  npx madelint
  npx madelint [选项]
  --version              显示版本号
  --list                 列出当前平台的已知位置，不读取记录
  --only codex,claude    设置允许扫描的助手
  --home 目录            使用指定用户目录，忽略默认环境路径
  --demo                 仅使用虚构样例，不读取真实历史
  --dict 文件            扩展词表，每行一个词
  --ignore 文件          排除词表，每行一个词
  --no-open              只打印本机网址，不自动打开浏览器`

async function main() {
  const flags = ['demo', 'help', 'list', 'no-open', 'version']
  const params = ['only', 'home', 'dict', 'ignore']
  const { values: v } = parseArgs({
    options: {
      ...Object.fromEntries(flags.map((k) => [k, { type: 'boolean' }])),
      ...Object.fromEntries(params.map((k) => [k, { type: 'string' }])),
    },
  })
  if (v.version) return console.log(manifest.version)
  if (v.help) return console.log(help)
  const home = v.home ? resolve(v.home) : homedir()
  const env = v.home ? {} : undefined
  const catalog = sources(home, process.platform, env)
  if (v.list) {
    for (const s of catalog) {
      console.log(s.id + '   ' + s.name)
      for (const r of s.rules)
        console.log('  ' + r.base + '/' + r.pattern + (r.mode === 'opaque' ? '  （仅识别文件）' : ''))
    }
    return
  }
  const only = v.only?.split(',').map((x) => x.trim())
  if (only && only.some((id) => !catalog.some((s) => s.id === id)))
    throw Error('来源无效，请用 --list 查看')
  if (v.demo && (only || v.dict || v.ignore || v.home)) throw Error('演示模式只使用内置样例')
  const app = await serve({ home, env, only, demo: v.demo, dict: v.dict, ignore: v.ignore })
  console.log('码德 MaDe · ' + app.url)
  console.log('请在网页中开始扫描。按 Ctrl+C 关闭本机服务。')
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => app.close())
  if (!v['no-open']) {
    const cmd =
      process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'rundll32.exe' : 'xdg-open'
    const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', app.url] : [app.url]
    execFile(cmd, args, (err) => {
      if (err) console.error('请在本机浏览器中打开上面的网址。')
    }).unref()
  }
}
main().catch((e) => {
  console.error(
    e.code === 'EPERM' || e.code === 'EACCES'
      ? '无法启动，请检查当前环境是否允许监听 127.0.0.1。'
      : e.message,
  )
  process.exitCode = 1
})
