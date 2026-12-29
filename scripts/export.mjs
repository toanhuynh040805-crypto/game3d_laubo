import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const dir = 'public/assets/'
const { chunks } = JSON.parse(readFileSync(dir + 'world-v06.manifest.json'))
writeFileSync(
  'world.glb',
  gunzipSync(Buffer.concat(chunks.map((c) => readFileSync(dir + c.file)))),
  { flag: 'wx' },
)
