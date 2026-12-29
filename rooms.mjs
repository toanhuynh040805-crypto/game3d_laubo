import { operate, covers } from './src/actions.js'
import { walkable, tryMove } from './src/navigation.js'
import { randomInt, randomUUID } from 'node:crypto'
import { Shift } from './src/game.js'
import { ROSTER } from './src/roster.js'
import { modes } from './src/challenge.js'

const rooms = new Map()
function check(ok, message) {
  if (!ok) throw Error(message)
}
function remove(room, key) {
  const s = room.game.s,
    id = room.players.get(key).id,
    c = s.trays?.[id]
  if (c) {
    const item = room.game.table(c.table)?.order?.[c.kind]
    if (item?.status === 'carried') item.status = 'ready'
    delete s.trays[id]
  }
  room.players.delete(key)
}
function advance(room, now) {
  for (const [key, p] of room.players)
    if (now - p.seen > 180000) remove(room, key)
  if (room.started) {
    const s = room.game.s
    s.online = Array.from(room.players.values(), (p) => p.id)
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
    for (const [id, c] of Object.entries(s.trays || {}))
      if (c && room.game.table(c.table)?.order?.[c.kind]?.status !== 'carried')
        delete s.trays[id]
    if (!s.ended && !s.online.includes(7))
      for (const j of room.game.jobs()) {
        if (
          !j.locked &&
          !s.online.some((id) =>
            covers(id, j.type, room.game.table(j.table), s.online),
          )
        )
          room.game.assign(j.table, j.type, true)
      }
    room.game.drain()
  }
  room.tick = now
}
export function command(
  {
    op,
    code,
    token,
    actor,
    mode,
    table,
    type,
    move,
    cmd,
    args,
    position,
    heading,
  },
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
  code = String(code).trim()
  const room = rooms.get(code)
  check(room, 'Phòng không tồn tại hoặc đã đóng')
  advance(room, now)
  const { game, players } = room
  if (op === 'create' || op === 'join') {
    check(players.size < 4 && !game.s.ended, 'Phòng đã đủ người hoặc hết ca')
    const free = ROSTER.filter(
      (n) =>
        !game.s.assignments.some((a) => a.npc === n.id) &&
        !Array.from(players.values()).some((p) => p.id === n.id),
    )
    check(free.length, 'Nhân viên đang bận, vui lòng thử lại')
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
  const elapsed = (now - me.seen) / 1000
  me.seen = now
  game.s.online = Array.from(players.values(), (p) => p.id)
  if (
    room.started &&
    Array.isArray(position) &&
    position.length === 2 &&
    position.every(Number.isFinite) &&
    walkable(...position)
  ) {
    const [x, y] = game.s.staffHome[me.id],
      d = Math.hypot(position[0] - x, position[1] - y)
    if (d < Math.max(2, elapsed * 6 + 1)) {
      game.s.staffHome[me.id] = position
      me.walking = d > 0.01
      if (Number.isFinite(heading)) me.yaw = heading
    }
  }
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
      {
        yaw: p.yaw,
        walking:
          (p.walking && now - p.seen < 600) ||
          (!!(p.dx || p.dy) && p.until > now),
      },
    ]),
  )
  const host = players.keys().next().value === token
  if (op === 'start') {
    check(host, 'Chỉ chủ phòng được bắt đầu')
    room.started = true
  }
  if (op === 'leave') {
    remove(room, token)
    if (!players.size) rooms.delete(code)
    return {}
  }
  let result
  if (op === 'play') {
    check(room.started && !game.s.ended, 'Ca chưa mở hoặc đã kết thúc')
    const s = game.s
    s.trays ??= {}
    s.carry = s.trays[me.id] || null
    s.playerId = me.id
    try {
      check(
        typeof cmd === 'string' &&
          Array.isArray(args) &&
          args.length <= 5 &&
          (cmd === 'layout' ||
            args.every(
              (x) =>
                ['number', 'string', 'boolean'].includes(typeof x) ||
                x === null,
            )),
        'Sai thao tác',
      )
      if (cmd === 'incident') check(host, 'Chỉ chủ phòng được chọn')
      result = operate(game, cmd, ...args)
    } finally {
      s.trays[me.id] = s.carry
      s.carry = null
      s.playerId = 7
    }
  }
  if (op === 'job') {
    check(room.started && !game.s.ended, 'Ca chưa mở hoặc đã kết thúc')
    check(typeof table === 'string' && typeof type === 'string', 'Sai việc')
    check(
      covers(me.id, type, game.table(table) || {}, game.s.online),
      'Sai vai',
    )
    result = game.assign(table, type, true, me.id)
  }
  return {
    code,
    token,
    host,
    started: room.started,
    actor: me.id,
    players: Array.from(players.values(), (p) => p.id),
    state: { ...game.s, carry: game.s.trays?.[me.id] || null, playerId: me.id },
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
      check(raw.length <= 3000, 'Quá dài')
    }
    res.end(JSON.stringify(command(JSON.parse(raw))))
  } catch (e) {
    res.statusCode = 400
    res.end(JSON.stringify({ error: e.message }))
  }
}
