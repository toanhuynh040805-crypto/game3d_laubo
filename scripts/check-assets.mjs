import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const dir = 'public/assets/'
const m = JSON.parse(readFileSync(dir + 'world-v06.manifest.json'))
const data = gunzipSync(
  Buffer.concat(
    m.chunks.map((c) => {
      const bytes = readFileSync(dir + c.file)
      assert.equal(
        createHash('sha256').update(bytes).digest('hex'),
        c.sha256,
        c.file,
      )
      return bytes
    }),
  ),
)
assert.equal(data.length, m.uncompressedBytes)
const scene = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)))
for (const [type, count] of [
  ['Staff', 11],
  ['DiningTable', 28],
])
  assert.equal(
    scene.nodes.filter((n) => n.extras?.gameplay_type === type).length,
    count,
  )
console.log('GLB OK')
