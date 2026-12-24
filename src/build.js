import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export async function bundle(write = false) {
  const result = await build({
    absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
    entryPoints: { app: 'ui/main.jsx' },
    jsx: 'automatic',
    bundle: true,
    outdir: 'dist',
    minify: true,
    target: ['es2022'],
    platform: 'browser',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.svg': 'dataurl', '.png': 'dataurl' },
    write,
  })
  if (!write) {
    const asset = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).contents
    return { js: asset('.js'), css: asset('.css') }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await bundle(true)
  console.log('React 客户端已构建到 dist/')
}
