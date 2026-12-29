import { api } from './rooms.mjs'
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, extname, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || 5173)
const MIME = {
  '.mjs': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}
createServer(async (req, res) => {
  try {
    if (req.url === '/room') {
      if (
        ['capacitor://localhost', 'https://localhost'].includes(
          req.headers.origin,
        )
      ) {
        res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
        res.setHeader('Vary', 'Origin')
        res.setHeader('Access-Control-Allow-Headers', 'content-type')
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
        if (req.method === 'OPTIONS') {
          res.writeHead(204)
          res.end()
          return
        }
      }
      return api(req, res)
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405)
      res.end()
      return
    }
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path === '/') path = '/index.html'
    const loc = resolve(
      root,
      path.startsWith('/assets/') ? 'public' + path : '.' + path,
    )
    const allowed = [
      resolve(root, 'index.html'),
      resolve(root, 'src') + sep,
      resolve(root, 'node_modules/three/build') + sep,
      resolve(root, 'node_modules/three/examples/jsm') + sep,
      resolve(root, 'node_modules/fflate/esm') + sep,
      resolve(root, 'public') + sep,
    ]
    if (
      !(loc === allowed[0] || allowed.slice(1).some((p) => loc.startsWith(p)))
    ) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    const info = await stat(loc)
    if (!info.isFile()) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': MIME[extname(loc)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': path.startsWith('/assets/')
        ? 'public, max-age=86400'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') res.end()
    else createReadStream(loc).pipe(res)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(port, '0.0.0.0', () =>
  console.log(
    'Nhà Gỗ 4D Simulator: http://localhost:' +
      port +
      '\nCùng Wi-Fi: http://<IP máy tính>:' +
      port,
  ),
)
