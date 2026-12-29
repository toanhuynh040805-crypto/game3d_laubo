import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Shift } from '../src/game.js'
import { command } from '../rooms.mjs'
import { buy, profit, answer } from '../src/business.js'

test('Rain transfers the existing order, tray and NPC without double payment', () => {
  const g = new Shift()
  g.reset(7)
  g.s.plan = []
  g.s.minute = 52
  g.spawn('T25')
  g.advance(4)
  const t = g.table('T25'),
    r = t.request
  assert.ok(g.order(t.id, r.food, r.foodQty, r.drink, r.drinkQty).ok)
  const ticket = t.order.id
  g.advance(18)
  assert.ok(g.pickup('T25', 'food').ok)
  assert.ok(g.assign('T25', 'drink').ok)
  g.advance(1)
  const id = g.s.carry.table
  assert.notEqual(id, 'T25')
  assert.equal(g.s.assignments[0].table, id)
  assert.equal(g.table(id).order.id, ticket)
  assert.equal(t.status, 'empty')
  assert.ok(g.deliver(id).ok)
  g.advance(32)
  g.advance(19)
  assert.ok(g.requestPayment(id, 'cash').ok)
  assert.ok(g.confirmPayment(id).ok)
  assert.ok(!g.confirmPayment(id).ok)
  assert.equal(g.s.stats.completed, 1)
})
test('Training cap, optional hires, purchases and conversation cannot be repeated for free', () => {
  const g = new Shift()
  g.reset(7)
  g.advance(4)
  const s = g.s,
    initial = profit(s)
  assert.equal(buy(s, 'hire', 13), true)
  assert.equal(buy(s, 'hire', 13), false)
  for (let i = 0; i < 3; i++) assert.ok(buy(s, 'train', 13))
  assert.equal(buy(s, 'train', 13), false)
  buy(s, 'food')
  assert.equal(profit(s), initial - 65000 - 120000 - 225000)
  answer(g, g.table('T02'), true)
  answer(g, g.table('T02'), true)
  assert.equal(s.stats.score, 15)
  assert.deepEqual(new Shift(g.snapshot()).s.biz, s.biz)
})
test('Room ownership, unique actors, capacity and duplicate jobs', () => {
  const at = 3000
  const host = command({ op: 'create', mode: 'easy', actor: 7 }, at)
  const join = () => command({ op: 'join', code: host.code, actor: 7 }, at)
  const guest = join()
  assert.notEqual(guest.actor, host.actor)
  join()
  join()
  assert.throws(join)
  const call = (who, op, time = at) =>
    command(
      { op, code: host.code, token: who.token, table: 'T02', type: 'order' },
      time,
    )
  assert.throws(() => call(guest, 'start'))
  call(host, 'start')
  assert.equal(call(guest, 'job').result.ok, true)
  assert.equal(call(host, 'job').result.ok, false)
  assert.equal(call(host, 'poll', at + 15000).state.tables[1].status, 'ordered')
  call(host, 'leave', at + 16000)
  assert.equal(call(guest, 'poll', at + 16000).host, true)
})
