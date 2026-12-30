import * as T from 'three'
import { stations } from './service.js'

import { pointOnPath } from './navigation.js'
import { dish } from './dishes.js'
import { impactSound } from './ambience.js'

const V = T.Vector3,
  clamp = (x) => Math.max(0, Math.min(1, x))
const cube = new T.BoxGeometry(),
  disc = new T.CylinderGeometry(0.305, 0.29, 0.027, 28)
function box(root, x, y, z, w, h, d, color) {
  const m = new T.Mesh(cube, new T.MeshStandardMaterial({ color }))
  m.scale.set(w, h, d)
  m.position.set(x, y, z)
  root.add(m)
  return m
}
function board(label, bg = '#88261f') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const ctx = c.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 112)
  ctx.fillStyle = '#fff0c8'
  ctx.font = 'bold 54px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 256, 74, 490)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return new T.Mesh(
    new T.PlaneGeometry(1, 0.22),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  )
}
function menuCard() {
  const book = new T.Group()
  box(book, 0, 0, 0, 0.204, 0.279, 0.009, 0xf6d795)
  const title = board('LẨU BÒ   NHÀ GỖ')
  title.scale.setScalar(0.2)
  title.position.set(0, 0.095, -0.006)
  title.rotation.y = Math.PI
  book.add(title)
  for (let i = 0; i < 4; i++)
    box(
      book,
      0,
      0.034 - i * 0.038,
      -0.006,
      0.167,
      0.012,
      0.001,
      i % 2 ? 0x974329 : 0x275454,
    )
  return book
}
function extraBody(src, color, chef) {
  const o = src.clone()
  o.traverse((m) => {
    if (!m.isMesh) return
    if (m.material.map && m.geometry.type === 'PlaneGeometry') m.visible = false
    if (m.parent.userData.name?.includes('đồng phục')) {
      m.geometry = m.geometry.clone()
      if (chef) {
        const v = m.geometry.attributes.position
        for (let i = 0; i < v.count; i++) {
          const x = v.getX(i),
            y = v.getY(i),
            z = v.getZ(i)
          if (Math.abs(x) > 0.143 && y < 1.42) {
            const a = Math.min(1, (Math.abs(x) - 0.143) / 0.026) * 1.08
            v.setY(i, 1.42 + (y - 1.42) * Math.cos(a) - z * Math.sin(a))
            v.setZ(i, (y - 1.42) * Math.sin(a) + z * Math.cos(a))
          }
        }
      }
      if (/uniform|áo|đen|nâu/i.test(m.material.name))
        m.material = new T.MeshStandardMaterial({ color })
    }
  })
  if (chef) {
    box(o, 0, 1.815, 0, 0.27, 0.19, 0.25, 0xfff6df)
    box(o, 0, 1.9, 0, 0.32, 0.102, 0.3, 0xfff6df)
  }
  return o
}
function burst(scene) {
  const group = new T.Group()
  scene.add(group)
  for (let i = 0; i < 10; i++) {
    const ray = box(
      group,
      0,
      0,
      0,
      0.024,
      i % 2 ? 0.14 : 0.09,
      0.014,
      i % 2 ? 0xffd653 : 0xff6331,
    )
    ray.material = new T.MeshBasicMaterial({
      color: ray.material.color,
      transparent: true,
      depthWrite: false,
    })
    ray.rotation.z = (-i * Math.PI) / 5
  }
  let last
  return (point, u, key) => {
    group.visible = u >= 0 && u < 0.42
    if (!group.visible) return
    if (last !== key) {
      last = key
      impactSound()
    }
    group.position.copy(point)
    group.scale.setScalar(0.5 + u * 1.7)
    group.children.forEach((r, i) => {
      const a = (i * Math.PI) / 5
      r.position.set(
        Math.sin(a) * 0.29,
        Math.cos(a) * 0.29,
        Math.sin(a * 2) * 0.15,
      )
      r.material.opacity = 1 - u / 0.42
    })
  }
}
export function serviceView(scene, models, crew) {
  const cook = extraBody(crew[11], 0xfff4dc, true),
    buyer = extraBody(crew[13], 0x43a1bd, false)
  const cart = new T.Group(),
    bag = new T.Group()
  scene.add(cook, buyer, cart, bag)
  box(cart, 0, 0.88, 0, 0.68, 0.055, 0.5, 0xa6aaac)
  box(cart, 0, 0.24, 0, 0.65, 0.04, 0.48, 0x657172)
  for (const x of [-0.29, 0.29])
    for (const z of [-0.2, 0.2]) {
      box(cart, x, 0.49, z, 0.032, 0.88, 0.032, 0xbbbbbb)
      box(cart, x, 0.06, z, 0.08, 0.11, 0.08, 0x292522)
    }
  box(cart, 0, 1.01, 0.21, 0.65, 0.04, 0.035, 0xaababb)
  box(scene, -2.85, 0.52, -20.95, 1.49, 1.04, 0.73, 0x503326)
  box(scene, -2.85, 1.067, -20.95, 1.59, 0.065, 0.8, 0xbfa078)
  const sign = board('RA MÓN • MANG VỀ')
  sign.position.set(-2.85, 0.84, -20.565)
  sign.scale.setScalar(1.37)
  scene.add(sign)
  const customer = board('MUA MANG VỀ', '#19635f')
  customer.position.set(-5.5, 1.94, -19.65)
  scene.add(customer)
  box(bag, 0, 0.16, 0, 0.34, 0.32, 0.22, 0xb6874e)
  box(bag, 0, 0.17, 0, 0.29, 0.075, 0.226, 0x912920)
  for (const x of [-0.095, 0.095])
    box(bag, x, 0.367, 0, 0.018, 0.11, 0.022, 0xc79d65)
  box(bag, 0, 0.418, 0, 0.201, 0.019, 0.022, 0xc79d65)

  const books = {},
    toss = {},
    flashes = {},
    items = new Map()
  const book = menuCard()
  for (const m of models) {
    flashes[m.id] = burst(scene)
    if (m.id > 15) continue
    if (m.id !== 7) {
      box(m.body, 0, 0.93, -0.144, 0.33, 0.45, 0.018, 0x242222)
      box(m.body, 0, 0.91, -0.183, 0.26, 0.163, 0.014, 0x443631)
      box(m.body, 0, 0.99, -0.193, 0.27, 0.013, 0.012, 0xdba554)
    }
    const b = (books[m.id] = book.clone())
    b.position.set(0, 1.022, -0.171)
    b.scale.setScalar(0.84)
    m.body.add(b)
    toss[m.id] = book.clone()
    scene.add(toss[m.id])
  }
  const path = [
    [1, 26.5],
    [1, 20],
    [-2.85, 20],
  ]
  const trayMat = new T.MeshStandardMaterial({ color: 0x542d18 })
  function show(key, item, at, carry = false, scale = 1) {
    const tag = [item.id, item.extra, item.qty, carry].join()
    let group = items.get(key)
    if (group?.name !== tag) {
      group?.removeFromParent()
      group = new T.Group()
      items.set(key, group)
      scene.add(group)
      group.name = tag
      if (carry) group.add(new T.Mesh(disc, trayMat))
      const count = item.kind === 'drink' ? Math.min(6, item.qty) : 1
      for (let i = 0; i < count; i++) {
        const d = dish(item.id)
        d.position.set(
          count === 1 ? (item.extra ? -0.083 : 0) : ((i % 3) - 1) * 0.113,
          0.017,
          count === 1 ? 0 : Math.floor(i / 3) * 0.126 - 0.061,
        )
        group.add(d)
      }
      if (item.extra) {
        const e = dish(item.extra)
        e.scale.setScalar(0.54)
        e.position.set(0.195, 0.026, 0)
        group.add(e)
      }
    }
    group.visible = true
    group.position.copy(at)
    group.scale.setScalar(scale)
  }
  return (g, t, reacting, focus) => {
    const s = g.s,
      now = g.time,
      tables = stations(g)
    for (const o of items.values()) o.visible = false
    for (const m of models) {
      if (books[m.id]) {
        books[m.id].visible = m.id !== 7
        toss[m.id].visible = false
      }
      flashes[m.id](null, -1)
    }
    for (const clip of reacting.values()) {
      const back = clip.counter && clip.sec >= 2.19
      const p = clip.seat
        .clone()
        .add(
          new V(
            0,
            clip.key === 'kick' && !back ? 0.88 : 1.13,
            back ? 0.44 : 0.12,
          ).applyAxisAngle(new V(0, 1, 0), clip.yaw),
        )
      flashes[clip.actor](
        p,
        clip.sec - (back ? 2.19 : 1.02),
        clip.action + '-' + back,
      )
    }
    const c = s.counter
    const exit = c?.collected !== undefined ? (now - c.collected) / 2 : 1
    const leaving = exit < 1
    buyer.visible = !!c?.party || leaving
    customer.visible = !!c?.party
    buyer.position.set(-5.5, 0.03, -19.65)
    buyer.rotation.y = -0.38
    bag.visible =
      leaving || (!!c?.party && ['bill', 'paying'].includes(c.status))
    bag.position.set(-4.1, 1.15, -20.57)
    if (leaving) {
      buyer.position.z += exit * 1.46
      buyer.rotation.y = Math.PI
      bag.position.copy(buyer.position).add(new V(0.33, 0.5, 0.04))
    }
    let trip = null,
      slot = 0,
      handing = false
    const trays = { ...s.trays, [g.player.id]: s.carry }
    for (const a of s.assignments) {
      if (
        !['food', 'drink'].includes(a.type) ||
        (now - a.start) / (a.due - a.start) < a.via
      )
        continue
      const item = g.table(a.table)?.order?.[a.type]
      if (item) trays[a.npc] = { ...item, table: a.table, kind: a.type }
    }
    for (const table of tables) {
      const h = table.hand,
        body = crew[h?.actor],
        card = toss[h?.actor]
      if (body && card && table.status === 'waiting') {
        const f = clamp((now - h.start) / 1.1)
        if (h.actor === g.player.id) handing = true
        books[h.actor].visible = false
        card.visible = true
        card.position
          .copy(body.position)
          .add(
            new V(0, 1, -0.18).applyAxisAngle(new V(0, 1, 0), body.rotation.y),
          )
          .lerp(
            new V(
              table.takeout ? -5.55 : table.x + (table.rot ? 0 : -0.35),
              table.takeout ? 1.14 : 0.833,
              table.takeout ? -20.52 : -table.y + (table.rot ? 0.35 : 0),
            ),
            f,
          )
        card.position.y += 0.37 * Math.sin(Math.PI * f)
        card.rotation.set((Math.PI * f) / 2, 0, 0)
        if (f < 1) {
          body.rotation.y = -Math.atan2(
            table.x - body.position.x,
            table.y + body.position.z,
          )
          models[h.actor - 7].swing(t, false, 1.4 * Math.sin(f * Math.PI))
        }
      }
      const f = table.order?.food,
        d = table.order?.drink
      if (!f || !table.party) continue
      if (now >= f.depart && now < f.depart + 6) trip = f
      if (
        f.status === 'ready' &&
        !Object.values(trays).some(
          (x) => x?.table === table.id && x.kind === 'food',
        )
      ) {
        const n = slot++
        show(
          'pass' + n,
          f,
          new V(
            -2.85 + [0, -0.5, 0.5][n % 3],
            1.11 + Math.floor(n / 6) * 0.2,
            -20.78 - Math.floor((n % 6) / 3) * 0.36,
          ),
          false,
          0.84,
        )
      }
      if (!table.takeout && f.status === 'delivered')
        show('eat' + table.id, f, new V(table.x, 0.922, -table.y))
      if (!table.takeout && d.status === 'delivered')
        show(
          'cup' + table.id,
          { ...d, kind: 'drink' },
          new V(
            table.x + (table.rot ? 0 : -0.43),
            0.82,
            -table.y + (table.rot ? 0.43 : 0),
          ),
          false,
          0.8,
        )
    }
    const phase = trip ? now - trip.depart : 0
    const p = pointOnPath(path, phase < 4 ? phase / 4 : 1 - (phase - 4) / 2)
    cart.position.set(p.x, 0, -p.y)
    cart.rotation.y = -p.yaw
    cook.position.set(
      p.x - 0.56 * Math.sin(p.yaw),
      0.03,
      -p.y + 0.56 * Math.cos(p.yaw),
    )
    cook.rotation.y = -p.yaw
    for (const leg of cook.children)
      if (leg.name.includes('chân'))
        leg.rotation.x = trip
          ? 0.34 * Math.sin(10 * t) * (leg.name.endsWith('L') ? 1 : -1)
          : 0
    if (trip && phase < 4)
      show(
        'cart',
        trip,
        cart.position
          .clone()
          .add(new V(0, 0.92, 0))
          .lerp(new V(-2.85, 1.12, -20.9), clamp((phase - 3.55) / 0.45)),
        true,
      )
    for (const [id, item] of Object.entries(trays)) {
      if (!item || (+id === g.player.id && focus)) continue
      const b = crew[id],
        m = models[id - 7]
      m.swing(t, false, 1.02, true)
      show(
        'tray' + id,
        item,
        b.position
          .clone()
          .add(
            new V(0, m.height * 0.566, -0.45).applyAxisAngle(
              new V(0, 1, 0),
              b.rotation.y,
            ),
          ),
        true,
      )
    }
    for (const e of Object.values(s.nudges || {})) {
      const elapsed = now - e.at
      if (elapsed < 0 || elapsed > 1.4) continue
      const a = crew[e.actor],
        b = crew[e.id],
        v = b.position.clone().sub(a.position).setY(0),
        length = v.length()
      v.normalize()
      const w = Math.sin((Math.PI * elapsed) / 1.4)
      a.rotation.y = Math.atan2(-v.x, -v.z)
      a.position.addScaledVector(v, Math.max(0, length - 0.54) * w)
      models[e.actor - 7].swing(t, false, w * 1.55)
      b.position.addScaledVector(
        v,
        Math.sin(clamp((elapsed - 0.65) / 0.75) * Math.PI) *
          (e.kind === 'push' ? 0.24 : 0.08),
      )
      flashes[e.actor](
        b.position.clone().add(new V(0, 1.26, 0)),
        elapsed - 0.62,
        'tap' + e.at,
      )
    }

    return handing
  }
}
