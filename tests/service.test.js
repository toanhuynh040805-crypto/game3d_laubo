import test from 'node:test'
import assert from 'node:assert/strict'
import { Shift } from '../src/game.js'
import { MENU, MENU_BY_ID, STATION } from '../src/layout.js'
import { operate } from '../src/actions.js'
import { GO } from '../src/service.js'
import { dish } from '../src/dishes.js'
import { command } from '../rooms.mjs'

test('Menu variants and 3D meshes match separate ticket IDs', () => {
  const items = [...MENU.foods, ...MENU.drinks]
  assert.equal(new Set(items.map((i) => i.id)).size, 37)
  assert.deepEqual(
    MENU.foods.slice(0, 6).map((i) => i.price / 1000),
    [220, 280, 330, 390, 440, 500],
  )
  for (const item of items) {
    const m = dish(item.id)
    assert.ok(m.geometry.attributes.position.count > 10)
    assert.equal(m.geometry, dish(item.id).geometry)
  }
})
test('Hand over menu before order. Pick up the exact dish at the pass after transit', () => {
  const g = new Shift()
  g.reset(7)
  g.advance(4)
  const t = g.table('T02'),
    q = t.request
  const order = () =>
    operate(g, 'order', t.id, q.food, q.foodQty, q.drink, q.drinkQty)
  assert.equal(order().ok, false)
  assert.ok(operate(g, 'menu', t.id).ok)
  assert.equal(operate(g, 'menu', t.id).ok, false)
  assert.ok(order().ok)
  assert.equal(
    t.order.total,
    MENU_BY_ID[q.food].price +
      MENU_BY_ID[q.drink].price * q.drinkQty +
      MENU_BY_ID[q.extra].price,
  )
  g.advance(t.order.food.depart - g.time + 2)
  assert.equal(g.pickup(t.id, 'food').ok, false)
  g.advance(2)
  assert.equal(g.jobs().find((j) => j.type === 'food').target, STATION.kitchen)
  assert.ok(g.pickup(t.id, 'food').ok)
  assert.equal(g.s.carry.id, q.food)
  assert.equal(g.s.carry.extra, q.extra)
})
test('Takeout is packed, paid and collected once with no dirty table', () => {
  const g = new Shift()
  g.reset(7)
  g.advance(20)
  const q = g.table(GO).request
  assert.ok(operate(g, 'menu', GO).ok)
  assert.ok(operate(g, 'order', GO, q.food, 1, q.drink, 1).ok)
  g.advance(16)
  for (const k of ['food', 'drink']) {
    assert.ok(operate(g, 'pickup', GO, k).ok)
    assert.ok(operate(g, 'deliver', GO).ok)
  }
  assert.equal(g.table(GO).status, 'bill')
  assert.equal(g.s.stats.revenue, 0)
  assert.ok(operate(g, 'requestPayment', GO, 'cash').ok)
  assert.ok(operate(g, 'confirmPayment', GO).ok)
  assert.equal(operate(g, 'confirmPayment', GO).ok, false)
  assert.equal(g.s.stats.revenue, 116000)
  assert.equal(g.s.stats.toGo, 1)
  assert.equal(g.s.stats.completed, 0)
  assert.equal(
    g.jobs().some((j) => j.table === GO),
    false,
  )
  g.advance(60)
  assert.equal(g.table(GO).status, 'waiting')
})
test('Nearby prompt shortens an NPC route without jumping and has cooldown', () => {
  const g = new Shift()
  g.reset(7)
  g.advance(4)
  g.assign('T02', 'order')
  const task = g.s.assignments[0]
  g.advance(1)
  const p = g.staffPosition(task.npc),
    due = task.due
  assert.equal(operate(g, 'nudge', task.npc, 'tap').ok, false)
  g.s.staffHome[7] = [p.x + 0.5, p.y]
  assert.ok(operate(g, 'nudge', task.npc, 'tap').ok)
  assert.ok(task.due < due)
  const after = g.staffPosition(task.npc)
  assert.ok(Math.hypot(after.x - p.x, after.y - p.y) < 0.001)
  assert.equal(operate(g, 'nudge', task.npc, 'push').ok, false)
})
test('Co-op shares customer and menu handoff across sessions', () => {
  const now = 7100000
  const a = command({ op: 'create', actor: 7, mode: 'normal' }, now)
  const b = command({ op: 'join', actor: 9, code: a.code }, now)
  const send = (user, op, cmd, args, ms = 16000) =>
    command({ op, code: a.code, token: user.token, cmd, args }, now + ms)
  send(a, 'start', undefined, undefined, 0)
  const q = send(b, 'poll').state.counter.request
  assert.ok(send(b, 'play', 'menu', [GO]).result.ok)
  assert.equal(send(a, 'poll').state.counter.hand.actor, 9)
  assert.ok(send(a, 'play', 'order', [GO, q.food, 1, q.drink, 1]).result.ok)
  assert.equal(send(b, 'poll').state.counter.order.food.id, q.food)
})
