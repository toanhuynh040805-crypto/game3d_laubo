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
