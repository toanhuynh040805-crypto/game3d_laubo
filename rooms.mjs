import { tryMove } from './src/navigation.js'
import { randomInt, randomUUID } from 'node:crypto'
import { Shift } from './src/game.js'
import { ROSTER } from './src/roster.js'
import { modes } from './src/challenge.js'

const rooms = new Map()
function check(ok, message) {
  if (!ok) throw Error(message)
}
function advance(room, now) {
  for (const [key, p] of room.players)
    if (now - p.seen > 90000) room.players.delete(key)
  if (room.started) {
    const s = room.game.s
    for (const p of room.players.values()) {
      if (s.assignments.some((a) => a.npc === p.id) || s.ended) continue
      let dt = Math.max(0, Math.min(now, p.until) - room.tick) / 1000
      while (dt > 0) {
        const step = Math.min(0.04, dt) * 3.5
        s.staffHome[p.id] = tryMove(s.staffHome[p.id], p.dx * step, p.dy * step)
        dt -= 0.04
      }
    }
    let left = Math.min(390, (now - room.tick) / 1000)
    while (left > 0 && !room.game.s.ended) {
      room.game.advance(Math.min(1, left))
      left--
    }
    room.game.drain()
  }
  room.tick = now
}
export function command(
  { op, code, token, actor, mode, table, type, move },
  now = Date.now(),
) {
  for (const [k, r] of rooms) if (now - r.tick > 900000) rooms.delete(k)
  if (op === 'create') {
    check(
      rooms.size < 40 &&
        Object.hasOwn(modes, mode) &&
        ROSTER.some((x) => x.id === actor),
      'Không tạo được phòng',
    )
    do {
      code = String(randomInt(100000, 1000000))
    } while (rooms.has(code))
    const game = new Shift()
    game.reset(7, mode)
    game.advance(4)
    game.s.biz.hires = [13, 14, 15]
    game.s.biz.wages += 195000
    rooms.set(code, { game, players: new Map(), tick: now, started: false })
  }
  const room = rooms.get(code)
  check(room, 'Phòng không tồn tại hoặc đã đóng')
  advance(room, now)
  const { game, players } = room
  if (op === 'create' || op === 'join') {
    check(players.size < 4 && !game.s.ended, 'Phòng đã đủ người hoặc hết ca')
    const free = ROSTER.filter(
      (n) => !Array.from(players.values()).some((p) => p.id === n.id),
    )
    token = randomUUID()
    players.set(token, {
      id: (free.find((n) => n.id === actor) || free[0]).id,
      seen: now,
      dx: 0,
      dy: 0,
      until: 0,
      yaw: Math.PI,
    })
  }
  const me = players.get(token)
  check(me, 'Phiên đã hết hạn. Vào lại bằng mã phòng.')
  me.seen = now
  if (Array.isArray(move) && move.length === 2 && move.every(Number.isFinite)) {
    const length = Math.max(1, Math.hypot(...move))
    me.dx = move[0] / length
    me.dy = move[1] / length
    me.until = now + 500
    if (me.dx || me.dy) me.yaw = Math.atan2(me.dx, me.dy)
  }
  game.s.motion = Object.fromEntries(
    [...players.values()].map((p) => [
      p.id,
      { yaw: p.yaw, walking: !!(p.dx || p.dy) && p.until > now },
    ]),
  )
  const host = players.keys().next().value === token
  if (op === 'start') {
    check(host, 'Chỉ chủ phòng được bắt đầu')
    room.started = true
  }
  if (op === 'leave') {
    players.delete(token)
    if (!players.size) rooms.delete(code)
    return {}
  }
  let result
  if (op === 'job') {
    check(room.started && !game.s.ended, 'Ca chưa mở hoặc đã kết thúc')
    check(typeof table === 'string' && typeof type === 'string', 'Sai việc')
    result = game.assign(table, type, true, me.id)
  }
  return {
    code,
    token,
    host,
    started: room.started,
    actor: me.id,
    players: Array.from(players.values(), (p) => p.id),
    state: game.s,
    result,
  }
}
export async function api(req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  try {
    check(
      req.method === 'POST' &&
        req.headers['content-type'] === 'application/json',
      'Sai yêu cầu',
    )
    if (
      req.headers.origin &&
      !['https://localhost', 'capacitor://localhost'].includes(
        req.headers.origin,
      )
    )
      check(
        new URL(req.headers.origin).host === req.headers.host,
        'Sai máy chủ',
      )
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      check(raw.length <= 1024, 'Quá dài')
    }
    res.end(JSON.stringify(command(JSON.parse(raw))))
  } catch (e) {
    res.statusCode = 400
    res.end(JSON.stringify({ error: e.message }))
  }
}
