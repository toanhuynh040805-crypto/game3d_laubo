import { build } from 'esbuild'
import { mkdir, readFile, writeFile, cp, copyFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
await mkdir('www/src', { recursive: true })
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  target: ['safari16', 'chrome105'],
  outfile: 'www/src/main.js',
  minify: true,
})
const html = (await readFile('index.html', 'utf8')).replace(
  /<script type="importmap">[\s\S]*?<\/script>/,
  '',
)
await writeFile('www/index.html', html)
await copyFile('src/style.css', 'www/src/style.css')
await cp('public', 'www/public', { recursive: true })
const platform = process.argv[2]
if (platform) {
  if (!['android', 'ios'].includes(platform)) throw Error('Invalid platform')
  const run = (...args) =>
    execFileSync(
      process.execPath,
      ['node_modules/@capacitor/cli/bin/capacitor', ...args],
      { stdio: 'inherit' },
    )
  if (!existsSync(platform)) run('add', platform)
  run('sync', platform)
}
