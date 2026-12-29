import { TABLES, STATION } from './layout.js'
// World coordinates: x east, y toward rear of restaurant, metres.
// Collision volumes represent footprint of furniture + pedestrian clearance, not camera clipping.
const obstacles = TABLES.map((t) => ({
  x: t.x,
  y: t.y,
  hx: t.rot ? 0.94 : t.seats === 8 ? 1.1 : 0.71,
  hy: t.rot ? 1.1 : 0.92,
  id: t.id,
}))
const extra = [
  { x: -4.85, y: 20.72, hx: 1.2, hy: 0.43 },
  { x: -2.85, y: 20.95, hx: 0.73, hy: 0.4 },
  { x: 4.3, y: 20.85, hx: 2.1, hy: 0.46 },
  { x: 6.2, y: 17.05, hx: 0.5, hy: 0.94 },
  { x: 6.35, y: 19.45, hx: 0.4, hy: 1.1 },
]
obstacles.push(...extra)
const radius = 0.16
const inside = (x, y, a, b, c, d) => x >= a && x <= b && y >= c && y <= d
export function walkable(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  const hall = inside(x, y, -6.48, 6.47, -3.7, 21.47)
  const porch = inside(x, y, -10.9, -6.49, -3.7, 20.86)
  const front = inside(x, y, -6.6, 6.55, -4.3, -0.1)
  const service = inside(x, y, 0.36, 1.66, 21.42, 26.6)
  const side = inside(x, y, -8.7, -7.15, 20.6, 30.1)
  const back = inside(x, y, -6.6, 6.42, 26.28, 31.65)
  const join = inside(x, y, -8.65, -6.35, 28.65, 30.05)
  if (!(hall || porch || front || service || side || back || join)) return false
  // Hall/porch is open under timber columns. The right wall and back storage are not traversable.
  return !obstacles.some(
    (o) =>
      Math.abs(x - o.x) < o.hx + radius && Math.abs(y - o.y) < o.hy + radius,
  )
}
export function tryMove(pos, dx, dy) {
  let [x, y] = pos
  if (walkable(x + dx, y + dy)) return [x + dx, y + dy]
  if (walkable(x + dx, y)) x += dx
  if (walkable(x, y + dy)) y += dy
  return [x, y]
}
const minX = -11,
  minY = -4.5,
  step = 0.3,
  nx = 60,
  ny = 123
const idx = (ix, iy) => iy * nx + ix,
  point = (i) => [minX + (i % nx) * step, minY + Math.floor(i / nx) * step]
let walkGrid = null
function grid() {
  if (!walkGrid) {
    walkGrid = new Uint8Array(nx * ny)
    for (let i = 0; i < walkGrid.length; i++)
      walkGrid[i] = +walkable(...point(i))
  }
  return walkGrid
}
function nearestGrid(pos) {
  const g = grid(),
    ix = Math.round((pos[0] - minX) / step),
    iy = Math.round((pos[1] - minY) / step)
  let best = -1,
    dist = Infinity
  for (let r = 0; r <= 12; r++) {
    for (let y = Math.max(0, iy - r); y <= Math.min(ny - 1, iy + r); y++) {
      for (let x = Math.max(0, ix - r); x <= Math.min(nx - 1, ix + r); x++) {
        if (Math.max(Math.abs(x - ix), Math.abs(y - iy)) !== r) continue
        const k = idx(x, y)
        if (!g[k]) continue
        const p = point(k),
          d = Math.hypot(p[0] - pos[0], p[1] - pos[1])
        if (d < dist) {
          best = k
          dist = d
        }
      }
    }
    if (best >= 0 && r >= 2) return best
  }
  return best
}
function clearLine(a, b) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.ceil(d / 0.1))
  for (let i = 0; i <= n; i++) {
    if (
      !walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)
    )
      return false
  }
  return true
}
export function approach(target, from = [0, 0]) {
  if (target.kind) return [target.x, target.y]
  const offsets = target.rot
    ? [
        [1.4, 0],
        [-1.4, 0],
        [0, 1.52],
        [0, -1.52],
      ]
    : [
        [target.seats === 8 ? 1.36 : 1.0, 0],
        [-(target.seats === 8 ? 1.36 : 1.0), 0],
        [0, 1.2],
        [0, -1.2],
      ]
  return (
    offsets
      .map(([a, b]) => [target.x + a, target.y + b])
      .filter((p) => walkable(...p))
      .sort(
        (a, b) =>
          Math.hypot(a[0] - from[0], a[1] - from[1]) -
          Math.hypot(b[0] - from[0], b[1] - from[1]),
      )[0] || [target.x, target.y]
  )
}
export function findPath(start, end) {
  if (walkable(...start) && walkable(...end) && clearLine(start, end))
    return [start, end]
  const s = nearestGrid(start),
    e = nearestGrid(end)
  if (s < 0 || e < 0) return []
  const g = grid(),
    cost = new Float64Array(g.length)
  cost.fill(Infinity)
  cost[s] = 0
  const prev = new Int32Array(g.length)
  prev.fill(-1)
  const open = [s],
    inOpen = new Uint8Array(g.length)
  inOpen[s] = 1
  const goal = point(e),
    h = (i) => Math.hypot(point(i)[0] - goal[0], point(i)[1] - goal[1])
  let found = false
  while (open.length) {
    let best = 0
    for (let k = 1; k < open.length; k++)
      if (cost[open[k]] + h(open[k]) < cost[open[best]] + h(open[best]))
        best = k
    const c = open.splice(best, 1)[0]
    inOpen[c] = 0
    if (c === e) {
      found = true
      break
    }
    const cx = c % nx,
      cy = Math.floor(c / nx)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      const x = cx + dx,
        y = cy + dy
      if (x < 0 || y < 0 || x >= nx || y >= ny) continue
      const k = idx(x, y)
      if (!g[k] || (dx && dy && (!g[idx(cx + dx, cy)] || !g[idx(cx, cy + dy)])))
        continue
      const a = cost[c] + step * Math.hypot(dx, dy)
      if (a >= cost[k]) continue
      cost[k] = a
      prev[k] = c
      if (!inOpen[k]) {
        open.push(k)
        inOpen[k] = 1
      }
    }
  }
  if (!found) return []
  let raw = []
  for (let k = e; k !== -1; k = prev[k]) {
    raw.push(point(k))
    if (k === s) break
  }
  raw.reverse()
  if (walkable(...start) && clearLine(start, raw[0])) raw.unshift(start)
  if (walkable(...end) && clearLine(raw.at(-1), end)) raw.push(end)
  const path = [raw[0]]
  for (let i = 0; i < raw.length - 1; ) {
    let j = raw.length - 1
    while (j > i + 1 && !clearLine(raw[i], raw[j])) j--
    path.push(raw[j])
    i = j
  }
  return path
}
export const pathLength = (p) =>
  p
    .slice(1)
    .reduce((n, b, i) => n + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0)
export function pointOnPath(p, f) {
  if (!p.length) return { x: 0, y: 0, yaw: 0 }
  let remain = pathLength(p) * Math.max(0, Math.min(1, f))
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy)
    if (remain <= d || i === p.length - 1) {
      let u = d ? Math.min(1, remain / d) : 0
      return { x: a[0] + u * dx, y: a[1] + u * dy, yaw: Math.atan2(dx, dy) }
    }
    remain -= d
  }
  return { x: p[0][0], y: p[0][1], yaw: 0 }
}
export function stationRoute(start, id) {
  return findPath(start, approach(STATION[id], start))
}
