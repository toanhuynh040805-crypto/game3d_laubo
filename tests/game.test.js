import { operate } from '../src/actions.js'
import { Shift } from '../src/game.js'
import { TABLES, STATIONS } from '../src/layout.js'
import { ROSTER } from '../src/roster.js'
import { findPath, approach, walkable } from '../src/navigation.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('All tables and service stations are accessible', () => {
  for (let t of [...TABLES, ...STATIONS]) {
    const p = approach(t)
    assert.ok(walkable(...p) && findPath([0, 0], p).length, t.id)
  }
  for (const n of ROSTER) assert.ok(walkable(...n.home))
})
test('Order, tray, save, wrong table, payment and clean', () => {
  let g = new Shift()
  g.reset()
  g.advance(4)
  const id = 'T02',
    q = g.table(id).request
  assert.ok(!g.order(id, q.food, q.foodQty, q.drink, q.drinkQty).ok)
  assert.ok(operate(g, 'menu', id).ok)
  assert.ok(!g.order(id, q.food, 8, q.drink, 1).ok)
  assert.ok(g.order(id, q.food, q.foodQty, q.drink, q.drinkQty).ok)
  assert.ok(!g.pickup(id, 'food').ok)
  g.advance(16)
  for (const k of ['drink', 'food']) {
    assert.ok(g.pickup(id, k).ok)
    assert.ok(!g.deliver('T03').ok)
    g = new Shift(g.snapshot())
    assert.ok(g.deliver(id).ok)
  }
  g.advance(19)
  assert.ok(g.requestPayment(id, 'transfer').ok)
  assert.ok(g.confirmPayment(id).ok)
  assert.ok(!g.confirmPayment(id).ok)
  assert.equal(g.s.stats.revenue, g.table(id).order.total)
  assert.ok(g.clean(id).ok)
})
test('Manager completes entire shift through staff', () => {
  const g = new Shift()
  g.reset(7)
  while (!g.s.ended) {
    for (const j of g.jobs()) if (!j.locked) g.assign(j.table, j.type)
    g.advance(1)
  }
  assert.equal(g.s.stats.completed, 15)
})
test('Unattended guests leave and shift ends', () => {
  const g = new Shift()
  g.reset()
  for (let i = 0; i < 390; i++) g.advance(1)
  assert.ok(g.s.ended && g.s.stats.lost > 0)
})

import { modes, plan, incidents, decide, support } from '../src/challenge.js'
test('All difficulty schedules are unique, playable and finish before close', () => {
  for (const [id, m] of Object.entries(modes)) {
    const g = new Shift()
    g.reset(7, id, 123)
    assert.deepEqual(g.s.plan, plan(id, 123))
    assert.equal(new Set(g.s.plan.map((x) => x.id)).size, m.count)
    while (!g.s.ended) {
      if (g.time >= incidents[g.s.incident]?.at) decide(g, 0)
      for (const j of g.jobs()) if (!j.locked) g.assign(j.table, j.type)
      g.advance(1)
    }
    assert.ok(g.s.stats.completed >= m.goal, id)
    assert.equal(g.s.incident, 3)
    assert.ok(g.s.tips > 0)
  }
})
test('Support charges, incident choices and streaks survive reload', () => {
  const g = new Shift()
  g.reset(16, 'rush', 888)
  assert.equal(support(g, 'prep'), false)
  assert.equal(g.s.help, 3)
  g.advance(8)
  assert.equal(support(g, 'wait'), true)
  g.advance(50)
  decide(g, 1)
  decide(g, 1)
  const resumed = new Shift(g.snapshot())
  assert.equal(resumed.s.incident, 1)
  assert.equal(resumed.s.help, 2)
  assert.deepEqual(resumed.s.plan, g.s.plan)
})
